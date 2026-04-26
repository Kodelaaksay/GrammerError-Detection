import axios from "axios";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "./useDebounce.js";

function groupErrors(errors) {
  const grouped = { grammar: [], style: [], spelling: [] };
  for (const e of errors || []) {
    const key = e.type || "grammar";
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(e);
  }
  return grouped;
}

export function useAnalyzer(text) {
  const debouncedText = useDebounce(text, 500);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [analysis, setAnalysis] = useState(null);

  const lastReqId = useRef(0);

  useEffect(() => {
    const value = debouncedText || "";
    // Avoid hammering backend on empty input.
    if (!value.trim()) {
      setAnalysis({
        grammar_errors: [],
        stats: {
          word_count: 0,
          sentence_count: 0,
          character_count: 0,
          readability_score: 0,
          grammar_score: 0,
          reading_time_minutes: 0,
          quality_rating: "Poor",
        },
      });
      setApiError(null);
      setLoading(false);
      return;
    }

    const reqId = ++lastReqId.current;
    const controller = new AbortController();

    setLoading(true);
    setApiError(null);

    axios
      .post(
        "/api/analyze",
        { text: value },
        { signal: controller.signal, timeout: 12000 },
      )
      .then((res) => {
        if (reqId !== lastReqId.current) return;
        setAnalysis(res.data);
      })
      .catch((err) => {
        if (reqId !== lastReqId.current) return;
        setApiError(err?.message || "Failed to analyze text.");
        setAnalysis({
          grammar_errors: [],
          stats: {
            word_count: 0,
            sentence_count: 0,
            character_count: value.length,
            readability_score: 0,
            grammar_score: 0,
            reading_time_minutes: 0,
            quality_rating: "Poor",
          },
        });
      })
      .finally(() => {
        if (reqId !== lastReqId.current) return;
        setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedText]);

  const { grouped, errorCount } = useMemo(() => {
    const errors = analysis?.grammar_errors || [];
    return { grouped: groupErrors(errors), errorCount: errors.length };
  }, [analysis]);

  return {
    loading,
    apiError,
    analysis,
    groupedErrors: grouped,
    errorCount,
  };
}

