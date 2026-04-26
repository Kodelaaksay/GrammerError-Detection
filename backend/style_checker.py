from __future__ import annotations

import re
from dataclasses import dataclass
from typing import List, Optional, Tuple

@dataclass(frozen=True)
class StyleIssue:
    rule_id: str
    message: str
    offset: int
    length: int
    suggestions: List[str]
    severity: str  # "warning" | "info"


WORDY_PHRASES: List[Tuple[re.Pattern, str]] = [
    (re.compile(r"\bdue to the fact that\b", re.IGNORECASE), "because"),
    (re.compile(r"\bin order to\b", re.IGNORECASE), "to"),
    (re.compile(r"\bat this point in time\b", re.IGNORECASE), "now"),
    (re.compile(r"\bfor the purpose of\b", re.IGNORECASE), "for"),
    (re.compile(r"\bhas the ability to\b", re.IGNORECASE), "can"),
]


class StyleChecker:
    """
    Custom style rules: regex-based.
    We intentionally avoid spaCy at runtime here because spaCy can be fragile
    across Python/Pydantic combinations on some local setups.
    """

    def __init__(self) -> None:
        return

    def check(self, text: str) -> List[StyleIssue]:
        issues: List[StyleIssue] = []

        # Sentence length > 30 words
        for m in re.finditer(r"[^.!?]+[.!?]+|\s*[^.!?]+$", text, flags=re.MULTILINE):
            sent = m.group(0)
            sent_start = m.start()
            sent_end = m.end()
            cleaned = sent.strip()
            if not cleaned:
                continue
            words = re.findall(r"\b\w+\b", cleaned)
            if len(words) > 30:
                issues.append(
                    StyleIssue(
                        rule_id="STYLE_SENTENCE_TOO_LONG",
                        message=f"Long sentence ({len(words)} words). Consider splitting it.",
                        offset=sent_start,
                        length=max(1, sent_end - sent_start),
                        suggestions=[],
                        severity="info",
                    )
                )

        # Repeated word detection within each paragraph (simple window)
        paragraphs = re.split(r"\n\s*\n", text)
        base = 0
        for p in paragraphs:
            tokens = re.findall(r"[A-Za-z']+", p.lower())
            seen = {}
            for i, w in enumerate(tokens):
                if w in seen and i - seen[w] <= 12:
                    m = re.search(rf"\\b{re.escape(w)}\\b", p, re.IGNORECASE)
                    if m:
                        issues.append(
                            StyleIssue(
                                rule_id="STYLE_REPEATED_WORD",
                                message=f"Repeated word '{w}'. Consider removing repetition.",
                                offset=base + m.start(),
                                length=m.end() - m.start(),
                                suggestions=[],
                                severity="info",
                            )
                        )
                    break
                seen[w] = i
            base += len(p) + 2  # account for split newlines

        # Wordiness phrases
        for pat, replacement in WORDY_PHRASES:
            for m in pat.finditer(text):
                issues.append(
                    StyleIssue(
                        rule_id="STYLE_WORDINESS",
                        message="Wordy phrase. Consider a concise alternative.",
                        offset=m.start(),
                        length=max(1, m.end() - m.start()),
                        suggestions=[replacement],
                        severity="warning",
                    )
                )

        # Passive voice heuristic: "was|were|is|are|been" + past participle (VBN-ish).
        # spaCy POS tags are only available in full models; fallback to regex heuristic.
        passive_pat = re.compile(
            r"\b(?:was|were|is|are|been|be)\b\s+\b\w+(?:ed|en)\b",
            re.IGNORECASE,
        )
        for m in passive_pat.finditer(text):
            issues.append(
                StyleIssue(
                    rule_id="STYLE_PASSIVE_VOICE",
                    message="Possible passive voice. Consider rewriting in active voice.",
                    offset=m.start(),
                    length=max(1, m.end() - m.start()),
                    suggestions=[],
                    severity="info",
                )
            )

        return issues

