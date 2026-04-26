from __future__ import annotations

import difflib
import hashlib
import os
import re
import time
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple


@dataclass(frozen=True)
class LTMatch:
    rule_id: str
    message: str
    category: str
    offset: int
    length: int
    replacements: List[str]


class GrammarChecker:
    """
    T5-based grammar correction wrapper replacing LanguageTool.
    """

    def __init__(self) -> None:
        self._tokenizer = None
        self._model = None
        self._cache: Dict[str, Tuple[float, List[LTMatch]]] = {}
        self._cache_ttl_s = float(os.getenv("GRAMMAR_CACHE_TTL_S", "30"))
        self._cache_max = int(os.getenv("GRAMMAR_CACHE_MAX", "128"))
        self._enabled = os.getenv("ENABLE_LANGUAGETOOL", "1") == "1"
        self._model_id = "vennify/t5-base-grammar-correction"

    def _init_tool(self):
        from transformers import AutoTokenizer, AutoModelForSeq2SeqLM
        self._tokenizer = AutoTokenizer.from_pretrained(self._model_id)
        self._model = AutoModelForSeq2SeqLM.from_pretrained(self._model_id)

    def warmup(self) -> None:
        try:
            _ = self.check("This is a warmup sentence.")
        except Exception:
            return

    def _key(self, text: str) -> str:
        return hashlib.sha1(text.encode("utf-8")).hexdigest()

    def _split_sentences(self, text: str) -> List[Tuple[int, int, str]]:
        spans: List[Tuple[int, int, str]] = []
        for m in re.finditer(r"[^.!?\n]+[.!?\n]*", text):
            s = m.group(0)
            cleaned = s.strip()
            if cleaned:
                start = m.start() + s.find(cleaned)
                end = start + len(cleaned)
                spans.append((start, end, cleaned))
        return spans

    def check(self, text: str) -> List[LTMatch]:
        if not self._enabled or not text.strip():
            return []

        key = self._key(text)
        now = time.time()

        cached = self._cache.get(key)
        if cached and (now - cached[0]) <= self._cache_ttl_s:
            return cached[1]

        if self._tokenizer is None or self._model is None:
            self._init_tool()

        out: List[LTMatch] = []
        sentences = self._split_sentences(text)
        
        # Late import to prevent circular issues
        import joblib
        import pandas as pd
        from .ml_pipeline.feature_extraction import extract_features
        
        model_path = os.path.join(os.path.dirname(__file__), "ml_pipeline", "grammar_rf_model.joblib")
        ml_detector = None
        if os.path.exists(model_path):
            ml_detector = joblib.load(model_path)

        for start_idx, end_idx, sentence_text in sentences:
            # Step 1: Detect using ML model (Scikit-learn + NLTK)
            has_error = True # default to True if ML fails
            if ml_detector:
                try:
                    feats = extract_features(sentence_text)
                    df = pd.DataFrame([feats])
                    pred = ml_detector.predict(df)
                    has_error = (pred[0] == 1)
                except Exception:
                    pass
            
            if not has_error:
                continue
                
            # Step 2: Correct using T5 Model
            inputs = self._tokenizer("grammar: " + sentence_text, return_tensors="pt")
            outputs = self._model.generate(**inputs, max_length=128)
            corrected = self._tokenizer.decode(outputs[0], skip_special_tokens=True)

            matcher = difflib.SequenceMatcher(None, sentence_text, corrected)
            for tag, i1, i2, j1, j2 in matcher.get_opcodes():
                if tag != 'equal':
                    orig_span = sentence_text[i1:i2]
                    corr_span = corrected[j1:j2]
                    
                    # Convert sentence offset to global offset
                    global_offset = start_idx + i1
                    global_length = i2 - i1
                    
                    out.append(
                        LTMatch(
                            rule_id="T5_GRAMMAR_CORRECTION",
                            message="Possible grammar or spelling mistake.",
                            category="Grammar",
                            offset=global_offset,
                            length=global_length,
                            replacements=[corr_span] if corr_span else [],
                        )
                    )

        self._cache[key] = (now, out)
        if len(self._cache) > self._cache_max:
            try:
                oldest_key = next(iter(self._cache.keys()))
                self._cache.pop(oldest_key, None)
            except StopIteration:
                pass
        return out

    def apply_matches(
        self, text: str, only_rule_ids: Optional[List[str]] = None
    ) -> Tuple[str, int]:
        matches = self.check(text)
        if only_rule_ids:
            allowed = set(only_rule_ids)
            matches = [m for m in matches if m.rule_id in allowed]

        changes = 0
        corrected = text
        for m in sorted(matches, key=lambda x: x.offset, reverse=True):
            if not m.replacements:
                continue
            start = max(0, m.offset)
            end = max(start, m.offset + max(0, m.length))
            if start > len(corrected):
                continue
            end = min(end, len(corrected))
            corrected = corrected[:start] + m.replacements[0] + corrected[end:]
            changes += 1
        return corrected, changes
