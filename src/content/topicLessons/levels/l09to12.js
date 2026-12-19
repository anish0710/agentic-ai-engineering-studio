// Deep multi-example Programiz-style lessons for Levels 9–12:
// L9: AI System Design | L10: LLMOps | L11: Managed AI Platforms | L12: Multimodal 101

export const L09_TO_12_LESSONS = {
  // === L9: AI System Design ===
  'M9.1': {
    'Capacity, throughput & cost estimation': {
      overview:
        'Before writing infrastructure code, AI system designers estimate **peak concurrency, requests/sec (RPS), token throughput, and monthly spend**. Averages lie—always design for **peak traffic bursts plus retry overhead**.',
      subtopics: [
        {
          title: '1. Back-of-the-Envelope RPS & Peak Concurrency (Little\'s Law)',
          body:
            'Little\'s Law: **`Concurrency = RPS × Avg Latency (seconds)`**. Even modest traffic holds many simultaneous open connections when an LLM takes 3–5 seconds per call.',
          code: {
            title: 'Calculating peak RPS and concurrent connections',
            language: 'python',
            code: `def capacity_plan(daily_reqs: int, peak_factor: float = 3.0, avg_latency_s: float = 2.5):
    avg_rps = daily_reqs / 86_400
    peak_rps = avg_rps * peak_factor
    peak_concurrency = peak_rps * avg_latency_s
    return round(avg_rps, 2), round(peak_rps, 2), round(peak_concurrency, 1)

avg_rps, peak_rps, conc = capacity_plan(daily_reqs=500_000, peak_factor=4.0, avg_latency_s=3.0)
print(f"Avg RPS: {avg_rps} | Peak RPS: {peak_rps} | Peak in-flight calls: {conc}")`,
            output: `Avg RPS: 5.79 | Peak RPS: 23.15 | Peak in-flight calls: 69.4`,
            explanation: 'Holding ~70 concurrent slow LLM streams requires async I/O and careful provider rate-limit budgeting.',
          },
        },
      ],
      useCases: [
        'System design interviews, launch readiness reviews, and provider quota requests.',
      ],
      pitfalls: [
        'Forgetting retry storms can multiply peak load 2×–3× right when a provider is slow.',
      ],
      practice: [
        'Recompute `peak_concurrency` if streaming keeps each request open for `6.0` seconds instead of `3.0`.',
      ],
    },
  },
  // === L10: LLMOps ===
  'M10.1': {
    'Tracing, structured logs & observability': {
      overview:
        'When an LLM answer goes wrong in production, plain `"200 OK"` logs tell you nothing. **Observability** links every request via a shared **`trace_id`** recording model version, prompt version, retrieved source IDs, token counts, and stage latencies—while redacting PII/secrets.',
      subtopics: [
        {
          title: '1. Structured Trace Record with Version Provenance',
          body:
            'Without recording `prompt_version` and `index_version`, you cannot tell whether a quality dip came from a code change, prompt edit, or stale document index.',
          code: {
            title: 'Building a safe structured LLM trace event',
            language: 'python',
            code: `import time

def make_trace(trace_id: str, model: str, prompt_v: str, in_tok: int, out_tok: int, start_t: float) -> dict:
    return {
        "trace_id": trace_id,
        "model": model,
        "prompt_version": prompt_v,
        "input_tokens": in_tok,
        "output_tokens": out_tok,
        "latency_ms": round((time.perf_counter() - start_t) * 1000, 1),
    }

t0 = time.perf_counter()
print(make_trace("tr-8f21", "gpt-4o-mini-2024-07-18", "rag-v3", 1240, 185, t0))`,
            output: `{'trace_id': 'tr-8f21', 'model': 'gpt-4o-mini-2024-07-18', 'prompt_version': 'rag-v3', 'input_tokens': 1240, 'output_tokens': 185, 'latency_ms': 0.0}`,
            explanation: 'Notice zero raw prompt text or API keys are logged—only safe metadata needed to debug regressions.',
          },
        },
      ],
      useCases: [
        'Debugging latency spikes, cost anomalies, and answer quality regressions in production.',
      ],
      pitfalls: [
        'Logging raw user prompts or PII directly into shared observability tools.',
      ],
      practice: [
        'Add `"retrieved_doc_ids"` and `"status"` fields to `make_trace()`.',
      ],
    },
  },
  // === L11: Managed AI Platforms ===
  'M11.1': {
    'Model routing & provider fallback': {
      overview:
        'A **model gateway / router** sits between your app and LLM providers (OpenAI, Anthropic, Bedrock, Vertex AI). It routes simple tasks to cheap fast models, complex tasks to frontier models, and **fails over cleanly** when a primary provider errors out.',
      subtopics: [
        {
          title: '1. Complexity-Based Router with Safe Fallback',
          body:
            'Always ensure your fallback model matches the **privacy, region, and quality** requirements of the primary model—never silently fail over private enterprise data to a disallowed tier.',
          code: {
            title: 'Simple task router with fallback chain',
            language: 'python',
            code: `ROUTES = {
    "simple": ["fast-small", "balanced-mid"],
    "complex": ["reasoning-xl", "balanced-mid"],
}

def pick_model(task_type: str, unhealthy: set[str]) -> str:
    for candidate in ROUTES.get(task_type, ["balanced-mid"]):
        if candidate not in unhealthy:
            return candidate
    raise RuntimeError("No healthy model available")

print("Simple (all up):", pick_model("simple", set()))
print("Complex (xl down):", pick_model("complex", {"reasoning-xl"}))`,
            output: `Simple (all up): fast-small\nComplex (xl down): balanced-mid`,
            explanation: 'Routing keeps 80% of traffic on fast/cheap models while preserving uptime during outages.',
          },
        },
      ],
      useCases: [
        'Multi-region resilience, cost optimization, and centralizing API rate limits & audit logs.',
      ],
      pitfalls: [
        'Failing over across incompatible prompt/JSON formats without re-running evals on the fallback model.',
      ],
      practice: [
        'Add a `require_eu_region=True` filter so fallback skips non-compliant providers.',
      ],
    },
  },
  // === L12: Multimodal 101 ===
  'M12.1': {
    'Vision, audio & multimodal pipelines': {
      overview:
        'Multimodal models process **images, audio, and video** alongside text. In production, **preprocessing decides what the model can actually see**: over-compressing scanned PDFs blurs tiny numbers, and long audio must be chunked with **timestamps preserved**.',
      subtopics: [
        {
          title: '1. Preparing Validated Multimodal Request Metadata',
          body:
            'Validate file format, size limits, and duration **before** sending media payloads to expensive vision or transcription APIs.',
          code: {
            title: 'Media validation guard before calling a vision/audio API',
            language: 'python',
            code: `ALLOWED_EXT = {".png", ".jpg", ".jpeg", ".webp", ".wav", ".mp3"}

def validate_media(filename: str, size_mb: float, max_mb: float = 20.0) -> dict:
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_EXT:
        raise ValueError(f"Unsupported format: {ext}")
    if size_mb <= 0 or size_mb > max_mb:
        raise ValueError(f"File size {size_mb}MB outside (0, {max_mb}MB]")
    modality = "audio" if ext in {".wav", ".mp3"} else "image"
    return {"file": filename, "modality": modality, "size_mb": size_mb}

print(validate_media("invoice_scan.png", 2.4))
print(validate_media("call_recording.wav", 8.1))`,
            output: `{'file': 'invoice_scan.png', 'modality': 'image', 'size_mb': 2.4}\n{'file': 'call_recording.wav', 'modality': 'audio', 'size_mb': 8.1}`,
            explanation: 'Early validation fails fast on huge or unsupported files before incurring API cost or timeouts.',
          },
        },
      ],
      useCases: [
        'OCR/table extraction from invoices, chart Q&A, voice assistants, and meeting transcription.',
      ],
      pitfalls: [
        'Downscaling high-density document scans to thumbnails where digits become unreadable.',
      ],
      practice: [
        'Extend `validate_media()` to reject `.png` files above `5MB` while allowing `.wav` up to `25MB`.',
      ],
    },
  },
};
