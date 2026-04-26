from __future__ import annotations

import os
import re
from typing import Dict, List, Set

import io
import requests
from bs4 import BeautifulSoup
from docx import Document
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from .analyzer import Analyzer
from .models import (
    AnalyzeResponse,
    AnalyzeRequest,
    ExportDocxRequest,
    FeedbackRequest,
    FixAllRequest,
    FixAllResponse,
    HealthResponse,
    UrlExtractRequest,
    UrlExtractResponse,
)


def _create_app() -> FastAPI:
    app = FastAPI(title="GrammarAI", version="0.1.0")

    frontend_origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[frontend_origin],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    analyzer = Analyzer()

    # Note: we intentionally avoid warming up heavy NLP components at startup.
    # This keeps the server reliable on more environments (e.g., limited RAM/Java).

    @app.get("/api/health", response_model=HealthResponse)
    def health() -> HealthResponse:
        return HealthResponse(
            status="ok",
            requests_processed=analyzer.requests_processed(),
        )

    @app.post("/api/analyze", response_model=AnalyzeResponse)
    def analyze(req: AnalyzeRequest) -> AnalyzeResponse:
        text = req.text or ""
        analyzer.increment_requests()
        errors, stats = analyzer.analyze(text=text)
        return AnalyzeResponse(grammar_errors=errors, stats=stats)

    @app.post("/api/fix-all", response_model=FixAllResponse)
    def fix_all(req: FixAllRequest) -> FixAllResponse:
        analyzer.increment_requests()
        text = req.text or ""
        selected: Set[str] = set(req.error_ids or [])
        suggestion_index_by_error_id: Dict[str, int] = req.suggestion_index_by_error_id or {}

        if not selected:
            return FixAllResponse(corrected_text=text, changes_made=0)

        errors, _stats = analyzer.analyze(text=text)
        by_id = {e.id: e for e in errors}
        to_apply: List = []
        for error_id in selected:
            e = by_id.get(error_id)
            if e and e.suggestions:
                to_apply.append(e)

        if not to_apply:
            return FixAllResponse(corrected_text=text, changes_made=0)

        # Apply from end backwards to keep offsets stable.
        to_apply.sort(key=lambda e: e.start_index, reverse=True)
        corrected = text
        changes = 0
        closest_applied_start = None
        applied_ranges: List = []

        for e in to_apply:
            if e.start_index < 0 or e.end_index < 0:
                continue
            if e.end_index <= e.start_index:
                continue
            if e.end_index > len(corrected):
                continue

            if closest_applied_start is not None and e.end_index > closest_applied_start:
                # Overlap with a later replacement; skip to avoid mangling.
                continue

            repl = (e.suggestions[0] or "").strip()
            if not repl:
                continue
            chosen_idx = suggestion_index_by_error_id.get(e.id, 0)
            repl = (e.suggestions[chosen_idx] or repl).strip()
            if not repl:
                continue

            corrected = corrected[: e.start_index] + repl + corrected[e.end_index :]
            changes += 1
            closest_applied_start = e.start_index
            applied_ranges.append((e.start_index, e.end_index))

        return FixAllResponse(corrected_text=corrected, changes_made=changes)

    @app.post("/api/feedback")
    def feedback(req: FeedbackRequest) -> Dict[str, str]:
        analyzer.increment_requests()
        analyzer.record_feedback(req.model_dump())
        return {"status": "ok"}

    @app.post("/api/scrape-url", response_model=UrlExtractResponse)
    def scrape_url(req: UrlExtractRequest) -> UrlExtractResponse:
        analyzer.increment_requests()
        url = str(req.url)
        try:
            resp = requests.get(url, timeout=10, headers={"User-Agent": "GrammarAI/1.0"})
            resp.raise_for_status()
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to fetch URL: {e}")

        soup = BeautifulSoup(resp.text, "html.parser")

        # Prefer article/main content; fallback to all paragraphs.
        text_parts: List[str] = []
        for sel in ["article", "main", "[role='main']"]:
            node = soup.select_one(sel)
            if node:
                text_parts = [p.get_text(" ", strip=True) for p in node.find_all("p") if p.get_text(strip=True)]
                break

        if not text_parts:
            text_parts = [p.get_text(" ", strip=True) for p in soup.find_all("p") if p.get_text(strip=True)]

        # Clean and normalize whitespace.
        text = "\n\n".join([re.sub(r"\s+", " ", t).strip() for t in text_parts if t.strip()])
        return UrlExtractResponse(text=text)

    @app.post("/api/export-docx")
    def export_docx(req: ExportDocxRequest) -> Response:
        analyzer.increment_requests()
        text = req.text or ""

        doc = Document()
        # Split into paragraphs by blank lines
        parts = re.split(r"\n\s*\n", text.strip()) if text.strip() else []
        if not parts:
            doc.add_paragraph("")
        for p in parts:
            p = re.sub(r"\s+", " ", p).strip()
            doc.add_paragraph(p)

        buf = io.BytesIO()
        doc.save(buf)
        content = buf.getvalue()

        headers = {
            "Content-Disposition": "attachment; filename=grammarai-corrected.docx"
        }
        return Response(
            content=content,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers=headers,
        )

    return app


app = _create_app()

