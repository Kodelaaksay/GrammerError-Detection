from __future__ import annotations

import json
import os
import re
import time
import hashlib
from pathlib import Path
from typing import Dict, List, Tuple

from spellchecker import SpellChecker
from textstat import textstat

from .grammar_checker import GrammarChecker
from .models import GrammarError, Stats
from .style_checker import StyleChecker


def _safe_quality_rating(grammar_score: int) -> str:
    if grammar_score >= 90:
        return "Excellent"
    if grammar_score >= 75:
        return "Good"
    if grammar_score >= 55:
        return "Fair"
    return "Poor"


class Analyzer:
    """
    Coordinates:
    - LanguageTool grammar matches
    - Spell checking
    - Custom style checks
    - Optional CoLA acceptability signal (kept lightweight for latency)
    """

    def __init__(self) -> None:
        self.grammar = GrammarChecker()
        self.style = StyleChecker()
        self.spell = SpellChecker()

        self._cola = None
        self._cola_ready = False
        self._cola_enabled = os.getenv("ENABLE_COLA", "1") == "1"
        self._cola_max_sentences = int(os.getenv("COLA_MAX_SENTENCES", "24"))

        self._requests_path = Path(os.getenv("REQUEST_COUNTER_PATH", "backend/request_counter.json"))
        self._feedback_path = Path(os.getenv("FEEDBACK_PATH", "backend/feedback.json"))
        self._ensure_files()

    def _ensure_files(self) -> None:
        self._requests_path.parent.mkdir(parents=True, exist_ok=True)
        if not self._requests_path.exists():
            self._requests_path.write_text(json.dumps({"requests_processed": 0}, indent=2), encoding="utf-8")
        if not self._feedback_path.exists():
            self._feedback_path.write_text(json.dumps([], indent=2), encoding="utf-8")

    def increment_requests(self) -> int:
        data = json.loads(self._requests_path.read_text(encoding="utf-8"))
        data["requests_processed"] = int(data.get("requests_processed", 0)) + 1
        self._requests_path.write_text(json.dumps(data, indent=2), encoding="utf-8")
        return int(data["requests_processed"])

    def requests_processed(self) -> int:
        data = json.loads(self._requests_path.read_text(encoding="utf-8"))
        return int(data.get("requests_processed", 0))

    def record_feedback(self, payload: Dict) -> None:
        existing = json.loads(self._feedback_path.read_text(encoding="utf-8"))
        existing.append({"ts": time.time(), **payload})
        # Keep file bounded
        existing = existing[-2000:]
        self._feedback_path.write_text(json.dumps(existing, indent=2), encoding="utf-8")

    def warmup(self) -> None:
        self.grammar.warmup()
        if self._cola_enabled:
            self._load_cola(best_effort=True)

    def _load_cola(self, best_effort: bool) -> None:
        if self._cola_ready or not self._cola_enabled:
            return
        try:
            # Lazy import to keep app startup fast/stable.
            from transformers import AutoModelForSequenceClassification, AutoTokenizer, pipeline

            tok = AutoTokenizer.from_pretrained("textattack/bert-base-uncased-CoLA")
            mdl = AutoModelForSequenceClassification.from_pretrained("textattack/bert-base-uncased-CoLA")
            self._cola = pipeline("text-classification", model=mdl, tokenizer=tok, top_k=None)
            self._cola_ready = True
        except Exception:
            if best_effort:
                self._cola_enabled = False
                return
            raise

    def _split_sentences_fast(self, text: str) -> List[Tuple[int, int, str]]:
        # Fast-ish sentence splitter; indices are for rough alignment.
        spans: List[Tuple[int, int, str]] = []
        for m in re.finditer(r"[^.!?]+[.!?]+|\s*[^.!?]+$", text, flags=re.MULTILINE):
            s = m.group(0)
            start, end = m.start(), m.end()
            cleaned = s.strip()
            if cleaned:
                spans.append((start, end, cleaned))
        return spans

    def _cola_penalty(self, text: str) -> int:
        """
        Returns a small penalty (0-10) based on acceptability predictions.
        Kept bounded so it doesn't dominate grammar_score.
        """
        if not self._cola_enabled:
            return 0
        self._load_cola(best_effort=True)
        if not self._cola_ready or self._cola is None:
            return 0

        spans = self._split_sentences_fast(text)[: self._cola_max_sentences]
        if not spans:
            return 0
        preds = self._cola([s for _, __, s in spans], truncation=True)
        # preds: List[List[{'label':..., 'score':...}, ...]] depending on pipeline; normalize.
        bad = 0
        total = 0
        for p in preds:
            total += 1
            # Find "LABEL_0" vs "LABEL_1": CoLA typically uses 0=unacceptable, 1=acceptable.
            if isinstance(p, list):
                scores = {x.get("label"): float(x.get("score", 0.0)) for x in p}
                if scores.get("LABEL_0", 0.0) >= scores.get("LABEL_1", 0.0):
                    bad += 1
        if total == 0:
            return 0
        ratio = bad / total
        return int(min(10, round(ratio * 10)))

    def analyze(self, text: str) -> Tuple[List[GrammarError], Stats]:
        text = text or ""

        # Basic stats
        word_count = len(re.findall(r"\b\w+\b", text))
        sentence_count = max(0, len([s for s in re.split(r"[.!?]+", text) if s.strip()]))
        char_count = len(text)
        reading_time = round(word_count / 200.0, 2) if word_count else 0.0
        try:
            readability = float(textstat.flesch_kincaid_grade(text)) if text.strip() else 0.0
        except Exception:
            readability = 0.0

        def _error_id(kind: str, parts: List[str]) -> str:
            raw = "|".join([kind, *parts])
            return hashlib.sha1(raw.encode("utf-8")).hexdigest()

        errors: List[GrammarError] = []

        # Grammar via LT
        lt_matches = self.grammar.check(text)
        for m in lt_matches:
            start = int(m.offset)
            end = int(m.offset + max(0, m.length))
            original = text[start:end] if 0 <= start <= end <= len(text) else ""
            err_id = _error_id(
                "grammar",
                [
                    m.rule_id or "",
                    str(start),
                    str(end),
                    m.message or "",
                    "|".join(m.replacements or []),
                ],
            )
            errors.append(
                GrammarError(
                    id=err_id,
                    type="grammar",
                    original=original,
                    message=m.message,
                    suggestions=m.replacements[:2],
                    start_index=start,
                    end_index=end,
                    severity="error",
                    rule_id=m.rule_id,
                    category=m.category,
                )
            )

        # Spelling (token-based)
        # Keep it fast: skip very long documents beyond 10k words.
        if word_count <= 10_000:
            words = re.findall(r"\b[^\W\d_]{2,}\b", text)
            misspelled = list(self.spell.unknown([w.lower() for w in words]))[:250]
            if misspelled:
                for w in misspelled:
                    idx = text.lower().find(w.lower())
                    if idx < 0:
                        continue
                    sug = list(self.spell.candidates(w))[:2]
                    err_id = _error_id(
                        "spelling",
                        [
                            str(idx),
                            str(idx + len(w)),
                            w,
                            "|".join([str(x) for x in sug]),
                        ],
                    )
                    errors.append(
                        GrammarError(
                            id=err_id,
                            type="spelling",
                            original=text[idx : idx + len(w)],
                            message="Possible spelling mistake.",
                            suggestions=[s for s in sug if isinstance(s, str) and s][:2],
                            start_index=idx,
                            end_index=idx + len(w),
                            severity="warning",
                            rule_id="SPELLCHECK",
                            category="Spelling",
                        )
                    )

        # Style rules
        for s in self.style.check(text):
            start = int(s.offset)
            end = int(s.offset + max(0, s.length))
            original = text[start:end] if 0 <= start <= end <= len(text) else ""
            err_id = _error_id(
                "style",
                [s.rule_id or "", str(start), str(end), s.message or "", "|".join(s.suggestions or [])],
            )
            errors.append(
                GrammarError(
                    id=err_id,
                    type="style",
                    original=original,
                    message=s.message,
                    suggestions=s.suggestions[:2],
                    start_index=start,
                    end_index=end,
                    severity="warning" if s.severity == "warning" else "info",
                    rule_id=s.rule_id,
                    category="Style",
                )
            )

        # Score (simple, bounded)
        grammar_penalty = min(60, len([e for e in errors if e.severity == "error"]) * 2)
        style_penalty = min(20, len([e for e in errors if e.type == "style"]) // 2)
        spell_penalty = min(20, len([e for e in errors if e.type == "spelling"]) // 2)
        cola_penalty = self._cola_penalty(text)

        raw = 100 - grammar_penalty - style_penalty - spell_penalty - cola_penalty
        grammar_score = int(max(0, min(100, raw)))
        quality = _safe_quality_rating(grammar_score)

        stats = Stats(
            word_count=word_count,
            sentence_count=sentence_count,
            character_count=char_count,
            readability_score=round(readability, 2),
            grammar_score=grammar_score,
            reading_time_minutes=reading_time,
            quality_rating=quality,
        )
        return errors, stats

