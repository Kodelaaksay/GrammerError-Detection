from __future__ import annotations

from enum import Enum
from typing import Dict, List, Optional

from pydantic import BaseModel, Field, HttpUrl


class ErrorType(str, Enum):
    grammar = "grammar"
    style = "style"
    spelling = "spelling"


class Severity(str, Enum):
    error = "error"
    warning = "warning"
    info = "info"


class GrammarError(BaseModel):
    id: str
    type: ErrorType
    original: str
    message: str
    suggestions: List[str] = Field(default_factory=list)
    start_index: int
    end_index: int
    severity: Severity = Severity.error

    rule_id: Optional[str] = None
    category: Optional[str] = None


class Stats(BaseModel):
    word_count: int
    sentence_count: int
    character_count: int
    readability_score: float
    grammar_score: int
    reading_time_minutes: float
    quality_rating: str


class AnalyzeRequest(BaseModel):
    text: str = Field(min_length=0, max_length=200_000)


class AnalyzeResponse(BaseModel):
    grammar_errors: List[GrammarError]
    stats: Stats


class FixAllRequest(BaseModel):
    text: str = Field(min_length=0, max_length=200_000)
    error_ids: List[str] = Field(default_factory=list)
    suggestion_index_by_error_id: Optional[Dict[str, int]] = None


class FixAllResponse(BaseModel):
    corrected_text: str
    changes_made: int


class HealthResponse(BaseModel):
    status: str
    requests_processed: int


class FeedbackRequest(BaseModel):
    error_id: str
    vote: str = Field(pattern="^(up|down)$")
    original: Optional[str] = None
    suggestion: Optional[str] = None
    context: Optional[str] = None


class UrlExtractRequest(BaseModel):
    url: HttpUrl


class UrlExtractResponse(BaseModel):
    text: str


class ExportDocxRequest(BaseModel):
    text: str = Field(min_length=0, max_length=200_000)
