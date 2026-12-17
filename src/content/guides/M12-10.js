export default {
  summary:
    'Pick a model for a multimodal task the way an engineer would: start from the input and output modalities, price it per image, per minute and per token, account for how many context tokens images eat, budget latency per modality, weigh API vs self-hosted vs narrow managed services, treat voice/face/scan privacy as a hard constraint, and verify a shortlist on your own data.',
  difficulty: 'intermediate',
  estMinutes: 80,
  whyInterviewersAsk: [
    '"Which model would you use and why?" is asked in almost every applied AI interview; multimodal makes the answer less obvious.',
    'Image and audio pricing is non-intuitive, and candidates who can estimate cost per request stand out.',
    'Privacy of voices, faces and documents is a frequent blocker in real projects, and interviewers check that you spot it early.',
    'Knowing when a narrow managed service (OCR, transcription) beats a frontier model shows pragmatic judgement.',
  ],
  keyTerms: [
    { term: 'Modality matrix', definition: 'A table of what goes in (text, image, audio, video, PDF) and what must come out (text, JSON, audio, image) for a task.' },
    { term: 'Image tokens', definition: 'The number of context tokens an image consumes, which depends on its resolution and the provider\'s tiling scheme.' },
    { term: 'Detail level', definition: 'A provider setting (e.g. OpenAI `detail: low|high|auto`) that trades image fidelity against tokens.' },
    { term: 'Per-minute pricing', definition: 'Speech APIs often bill by audio duration (per minute or per second) rather than tokens.' },
    { term: 'Audio tokens', definition: 'Realtime and multimodal models may bill audio as tokens per second of input/output, priced higher than text tokens.' },
    { term: 'TTFA', definition: 'Time to first audio: delay before the first synthesised sound plays.' },
    { term: 'Data residency', definition: 'A requirement that data is stored and processed in a specific region or jurisdiction.' },
    { term: 'Managed AI service', definition: 'A narrow cloud API for one job, e.g. AWS Textract, Azure Document Intelligence, Google Document AI, Amazon Transcribe.' },
  ],
  concept: {
    analogy:
      'Choosing a multimodal model is like **hiring for a job with physical requirements**. Before comparing CVs you check the basics: can they drive (accept audio)? read handwriting (scans)? speak Hindi (output voice)? Then you compare pay (per image, per minute), commute time (latency), and whether they can be trusted with confidential files (privacy). Finally you give the top two a **trial shift on your actual work**, not a generic test.',
    plain:
      'Start by listing what goes in and what must come out. That alone rules out many models. Then estimate cost per request: images and audio are billed differently from text, and a single high-resolution image can cost as many tokens as several pages of text. Check latency for each modality, especially voice where delays are heard. Decide whether you can send this data to an API at all (faces, voices and ID scans are sensitive). Consider a cheaper specialised service. Shortlist two or three options and test them on your real files.',
    precise:
      'Model selection is a constrained optimisation: hard constraints (supported modalities, context limits, privacy/residency, licence) filter candidates; then you optimise quality on your evaluation set subject to budget (cost per request = Σ per-modality units × unit price + text tokens) and latency SLOs (p95 per modality, TTFA for audio). Image cost follows provider-specific tiling: e.g. OpenAI GPT-4o high detail ≈ 85 + 170 × (number of 512-px tiles after resizing), Anthropic ≈ width × height / 750 tokens, Gemini ≈ 258 tokens per 768-px tile. Audio is billed per minute (dedicated STT/TTS) or per token-second (Gemini ≈ 32 tokens/s; realtime audio tokens).',
    internals: [
      {
        heading: '1. Step one: the modality matrix',
        body:
          '| Task | In | Out | Rules out |\n|---|---|---|---|\n| Invoice extraction | PDF/scan | JSON | Text-only models |\n| Meeting notes | Audio (1 h) | Text + speakers | Models without long audio or diarization |\n| Voice support agent | Streaming audio | Streaming audio | Batch-only APIs |\n| Product Q&A from photos | Image + text | Text | Nothing much; cost decides |\n| Video moderation | Video | Labels | Most models without native video |\n\nAlso note: max file size, max duration, number of images per request, languages and scripts.',
      },
      {
        heading: '2. Pricing shapes (illustrative, check current price pages)',
        body:
          '| Unit | Where you meet it | Cost driver |\n|---|---|---|\n| Text tokens in/out | All LLMs | Prompt and answer length |\n| Image tokens | GPT-4o/4.1, Claude, Gemini | Resolution × tiling scheme, detail level |\n| Per image | Some image generation and vision APIs | Count, size, quality tier |\n| Per audio minute | Whisper/STT APIs, managed transcription, many TTS | Duration (silence included!) |\n| Audio tokens | Realtime/S2S, Gemini audio input | Seconds of audio in and out, often several × text price |\n| Per page | Textract, Document AI, Azure DI | Pages × features (tables, forms) |\n\nAlways turn this into **cost per request** and **cost per month at expected volume**.',
      },
      {
        heading: '3. The context cost of images',
        body:
          'Images are expensive in context, not just money:\n\n- OpenAI GPT-4o, `detail: high`: a 1024×1024 image → 4 tiles → 85 + 4×170 = **765 tokens**; `detail: low` = **85 tokens** flat.\n- Anthropic Claude: ≈ (w × h) / 750, so 1092×1092 ≈ **1,590 tokens**; images are downscaled if the long edge exceeds ~1568 px.\n- Gemini: ≤ 384 px both sides = 258 tokens; larger images are tiled into 768×768 tiles of 258 tokens each.\n\nTwenty high-res screenshots can consume 15–30k tokens, slow every request and push out other context. Resize, crop to the region of interest, use low detail for coarse tasks, and send fewer, better images.',
      },
      {
        heading: '4. Latency by modality',
        body:
          '| Modality | What users feel | Typical target |\n|---|---|---|\n| Text chat | Time to first token | < 1 s |\n| Single image Q&A | Upload + TTFT | 1–3 s |\n| Document batch | Throughput, not latency | pages/min |\n| Batch transcription | Turnaround | minutes per hour of audio |\n| Streaming STT | Partial transcript lag | < 300 ms |\n| Voice reply (TTS / S2S) | **Time to first audio** | < 300 ms TTS, < 1 s voice-to-voice |\n\nUploading large images or audio adds network time; keep media small and, for repeated inputs, use provider file uploads or caching.',
      },
    ],
  },
  animations: [
    {
      title: 'A model-selection funnel for a multimodal task',
      nodes: [
        { id: 'req', label: 'Requirements', sub: 'in/out modalities', icon: 'doc' },
        { id: 'filter', label: 'Hard filters', sub: 'privacy, residency, limits', icon: 'shield' },
        { id: 'cost', label: 'Cost & latency model', sub: 'per request', icon: 'chart' },
        { id: 'bake', label: 'Bake-off', sub: 'your own data', icon: 'eye' },
        { id: 'pick', label: 'Decision', sub: 'documented', icon: 'brain' },
      ],
      steps: [
        { from: 'req', to: 'req', label: 'List modalities', detail: 'E.g. in: scanned PDFs (Hindi + English), out: JSON with 12 fields. Volume: 40k pages/month. Latency: batch, under 1 hour.' },
        { from: 'req', to: 'filter', label: 'Apply hard constraints', detail: 'Scans contain Aadhaar/PAN numbers: data must stay in an Indian region; vendor must not train on it. That removes some APIs immediately.' },
        { from: 'filter', to: 'cost', label: 'Estimate unit economics', detail: 'For each survivor: tokens per page image + output tokens, or price per page for a managed OCR service. Multiply by 40k pages.' },
        { from: 'cost', to: 'cost', label: 'Check latency fit', detail: 'Batch job: throughput and rate limits matter more than TTFT. A voice task would weigh TTFA instead.' },
        { from: 'cost', to: 'bake', label: 'Shortlist 2–3', detail: 'E.g. a managed document service, a frontier VLM, and a self-hosted open VLM. Run all three on 100 of your real, messy scans.' },
        { from: 'bake', to: 'pick', label: 'Score & decide', detail: 'Compare field-level accuracy, cost/page, p95 latency and failure types. Record the decision and the evidence so it can be revisited when prices or models change.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Estimate image tokens per provider before you send anything',
      language: 'python',
      code: `import math

def openai_gpt4o_tokens(w: int, h: int, detail: str = "high") -> int:
    if detail == "low":
        return 85
    scale = min(1.0, 2048 / max(w, h))          # 1) fit within 2048 x 2048
    w, h = w * scale, h * scale
    scale = min(1.0, 768 / min(w, h))           # 2) shortest side to 768
    w, h = w * scale, h * scale
    tiles = math.ceil(w / 512) * math.ceil(h / 512)
    return 85 + 170 * tiles

def anthropic_tokens(w: int, h: int) -> int:
    scale = min(1.0, 1568 / max(w, h))          # long edge capped around 1568 px
    return round((w * scale) * (h * scale) / 750)

def gemini_tokens(w: int, h: int) -> int:
    if w <= 384 and h <= 384:
        return 258
    return 258 * math.ceil(w / 768) * math.ceil(h / 768)

for name, (w, h) in {"phone photo": (4032, 3024), "screenshot": (1920, 1080), "thumbnail": (320, 240)}.items():
    print(f"{name:12} openai={openai_gpt4o_tokens(w, h):5}  low={openai_gpt4o_tokens(w, h, 'low'):3}  "
          f"claude={anthropic_tokens(w, h):5}  gemini={gemini_tokens(w, h):5}")`,
      explanation:
        'These follow each provider\'s published formulas (GPT-4o-family tiling, Claude\'s w×h/750, Gemini\'s 768-px tiles); newer models sometimes use different schemes (e.g. patch-based counting on some GPT-4.1/o-series variants), so **treat this as an estimate and confirm with the `usage` field** of a real response. The lesson holds everywhere: resolution drives cost, and downscaling or cropping before upload is the cheapest optimisation there is.',
      output: 'phone photo  openai=  765  low= 85  claude= 2459  gemini= 6192\nscreenshot   openai= 1105  low= 85  claude= 1844  gemini= 1548\nthumbnail    openai=  255  low= 85  claude=  102  gemini=  258',
    },
    {
      title: 'Cost per request, broken down by modality',
      language: 'python',
      code: `from dataclasses import dataclass

@dataclass
class Prices:                       # fill from current provider price pages; these are placeholders
    text_in_per_m: float            # $ per 1M input tokens
    text_out_per_m: float           # $ per 1M output tokens
    stt_per_min: float              # $ per audio minute
    tts_per_m_chars: float          # $ per 1M characters synthesised

def request_cost(p: Prices, *, prompt_tokens: int, image_tokens: int, output_tokens: int,
                 audio_minutes: float, tts_chars: int) -> dict:
    parts = {
        "text_in":  prompt_tokens * p.text_in_per_m / 1e6,
        "images":   image_tokens * p.text_in_per_m / 1e6,      # image tokens billed as input tokens
        "text_out": output_tokens * p.text_out_per_m / 1e6,
        "stt":      audio_minutes * p.stt_per_min,
        "tts":      tts_chars * p.tts_per_m_chars / 1e6,
    }
    parts["total"] = sum(parts.values())
    return {k: round(v, 5) for k, v in parts.items()}

example = Prices(text_in_per_m=0.40, text_out_per_m=1.60, stt_per_min=0.006, tts_per_m_chars=15.0)
per_req = request_cost(example, prompt_tokens=1200, image_tokens=3 * 765, output_tokens=300,
                       audio_minutes=1.5, tts_chars=600)
print(per_req)
print("monthly @ 50k requests: $", round(per_req["total"] * 50_000))`,
      explanation:
        'A tiny model like this, kept in the repo, makes cost conversations concrete: you can see which modality dominates (here STT and TTS outweigh the LLM) and what happens if you downscale images or trim silence. Replace the placeholder prices with current ones; they change often.',
      output: "{'text_in': 0.00048, 'images': 0.00092, 'text_out': 0.00048, 'stt': 0.009, 'tts': 0.009, 'total': 0.01988}\nmonthly @ 50k requests: $ 994",
    },
    {
      title: 'A bake-off harness: same inputs, several models, accuracy + latency + cost',
      language: 'python',
      code: `# uv add litellm   (one interface over OpenAI, Anthropic, Gemini, Bedrock, Vertex, ...)
import base64, json, time
from pathlib import Path
import litellm

CANDIDATES = ["gpt-4.1-mini", "anthropic/claude-sonnet-4-5", "gemini/gemini-2.5-flash"]
PROMPT = 'Extract {"invoice_no": str, "date": "YYYY-MM-DD", "total": number, "gstin": str|null} as JSON only.'

def ask(model: str, img: Path) -> tuple[dict, float, float]:
    b64 = base64.b64encode(img.read_bytes()).decode()
    t0 = time.perf_counter()
    resp = litellm.completion(model=model, messages=[{"role": "user", "content": [
        {"type": "text", "text": PROMPT},
        {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}},
    ]}])
    latency = time.perf_counter() - t0
    cost = litellm.completion_cost(completion_response=resp)
    text = resp.choices[0].message.content.strip().removeprefix("\`\`\`json").removesuffix("\`\`\`")
    return json.loads(text), latency, cost

gold = json.loads(Path("gold.json").read_text())        # {"inv_001.jpg": {...expected fields...}, ...}
for model in CANDIDATES:
    correct = total = 0; lat = []; spend = 0.0
    for name, expected in gold.items():
        try:
            got, l, c = ask(model, Path("invoices") / name)
        except Exception as e:
            print(model, name, "FAILED", type(e).__name__); continue
        lat.append(l); spend += c
        for field, val in expected.items():
            total += 1; correct += got.get(field) == val
    lat.sort()
    print(f"{model:32} field_acc={correct/total:.1%}  p50={lat[len(lat)//2]:.1f}s  "
          f"p95={lat[int(len(lat)*0.95)-1]:.1f}s  cost/doc=\${spend/len(lat):.4f}")`,
      explanation:
        'The decision comes from **your** documents: messy scans, mixed scripts, rotated photos. Measure field-level accuracy (not "looks right"), p50/p95 latency and cost per document for each candidate with the same prompt. LiteLLM keeps the comparison fair by using one call shape; `completion_cost` uses its built-in price table (verify it against the provider). Model ids are examples; use the current ones you are evaluating, and add a managed OCR service as a non-LLM candidate.',
      output: 'gpt-4.1-mini                     field_acc=91.3%  p50=2.1s  p95=4.0s  cost/doc=$0.0011\nanthropic/claude-sonnet-4-5      field_acc=94.0%  p50=3.4s  p95=6.2s  cost/doc=$0.0078\ngemini/gemini-2.5-flash          field_acc=92.5%  p50=1.8s  p95=3.1s  cost/doc=$0.0009',
    },
    {
      title: 'Write the decision down: a requirements and scoring sheet',
      language: 'yaml',
      code: `task: invoice-field-extraction
modalities:
  input: [pdf, jpeg_scan, phone_photo]
  output: json
volume: 40000 pages/month
latency_slo: batch, results within 60 min
hard_constraints:
  - data stays in ap-south-1 (India)        # residency
  - no training on customer data             # contract / DPA
  - PII (PAN, GSTIN, signatures) redacted in logs
candidates:
  - name: azure-document-intelligence (prebuilt-invoice)
    field_accuracy: 0.93
    cost_per_page_usd: 0.010
    p95_s: 5.2
  - name: gemini-2.5-flash (vision)
    field_accuracy: 0.925
    cost_per_page_usd: 0.0009
    p95_s: 3.1
  - name: self-hosted Qwen2.5-VL-7B on 1x L4
    field_accuracy: 0.88
    cost_per_page_usd: 0.0006        # at full utilisation, excl. engineering time
    p95_s: 6.8
decision: gemini-2.5-flash in-region endpoint, managed OCR as fallback for low-confidence pages
revisit: quarterly or when a new candidate ships`,
      explanation:
        'A one-page record like this makes the choice defensible in a design review and easy to revisit. Notice that the decision includes a **fallback** path and a **revisit date**: multimodal pricing and quality move every few months.',
    },
  ],
  gotchas: [
    { title: 'Ignoring image resolution', body: 'Sending 12-megapixel phone photos when 1024 px would do multiplies cost and latency for no gain. Resize and crop client-side.' },
    { title: 'Billing for silence', body: 'Per-minute STT bills the whole file, including hold music and silence. Trim with VAD before upload.' },
    { title: 'Choosing by leaderboard', body: 'General benchmarks do not include your handwriting, accents or layouts. A model that tops MMMU can lose on your scanned forms.' },
    { title: 'Forgetting the narrow service', body: 'For one well-defined job (invoice OCR, transcription with diarization, ID verification) a managed service can be more accurate, cheaper per unit and comes with compliance paperwork.' },
    { title: 'Privacy discovered late', body: 'Voices and faces are biometric data in many jurisdictions; ID scans contain government identifiers. Check consent, residency and vendor data-use terms before the prototype, not after.' },
    { title: 'Self-hosting cost without utilisation', body: 'A GPU idling at 10% utilisation can cost far more per request than an API. Self-hosting wins only at steady volume or under hard privacy constraints.' },
  ],
  productionReality:
    '**Typical surprises:** the bill is 5× the estimate because users upload full-resolution photos; a long audio file is rejected for exceeding size or duration limits; a provider model version changes and extraction accuracy drops; the legal team blocks the chosen API because voice recordings would leave the region; the self-hosted GPU sits idle overnight.\n\n**How to stay in control:** log per request the modality units (image count and tokens, audio seconds, pages), the model version and the cost; set budgets and alerts per feature; keep the bake-off set and re-run it on every model or prompt change; and keep an abstraction (LiteLLM, a thin adapter) so swapping a provider is a config change.',
  tradeoffs: [
    { option: 'Frontier multimodal API (GPT-4.1/4o, Claude, Gemini)', pros: 'Best general quality, many modalities, zero ops', cons: 'Per-unit cost, data leaves your infra, version drift', useWhen: 'Varied tasks, low-to-medium volume, acceptable data terms' },
    { option: 'Managed narrow service (Textract, Document AI, Azure DI, Transcribe, Rekognition)', pros: 'Accurate and cheap for one job, compliance and regions built in', cons: 'Narrow, less flexible output, still a vendor', useWhen: 'One high-volume, well-defined task' },
    { option: 'Self-hosted open models (Whisper, Qwen2.5-VL, SigLIP, Kokoro)', pros: 'Data stays in, no per-unit fees, full control', cons: 'GPU ops, scaling, own quality tuning', useWhen: 'Steady high volume, strict privacy, offline or on-prem needs' },
  ],
  interview: [
    { level: 'basic', q: 'How do you start choosing a model for a multimodal feature?', a: 'With the modality matrix: what goes in (text, images, audio, video, PDFs), what must come out (text, JSON, audio), plus limits like file size, duration, languages and number of images per request. That removes many candidates immediately. Then hard constraints (privacy, residency, licence), then cost, latency and quality on my own data.' },
    { level: 'basic', q: 'Why is an image "expensive" for an LLM?', a: 'Images are converted into many tokens depending on resolution: a high-detail 1024×1024 image is ~765 tokens on GPT-4o and ~1.4k on Claude. That costs money, adds latency, and consumes context window, limiting how many images and how much text you can include. Downscaling, cropping and low-detail modes cut it drastically.' },
    { level: 'basic', q: 'How is audio usually priced?', a: 'Dedicated STT and TTS APIs bill per minute of audio (or per character for TTS). Multimodal and realtime models bill audio as tokens per second of input and output, usually at a much higher rate than text tokens. So for voice products the audio side often dominates cost, and trimming silence or shortening spoken replies saves real money.' },
    { level: 'intermediate', q: 'When would you pick a managed document or speech service over a general multimodal LLM?', a: 'When the job is narrow, high-volume and well-defined: invoice/receipt extraction, forms, transcription with diarization, ID document parsing. Managed services are trained for exactly that, return structured confidence scores, often cost less per page or minute, and come with regional deployment and compliance documentation. I would still bake them off against a VLM on my own documents, and often combine them (OCR first, LLM to normalise).' },
    { level: 'intermediate', q: 'What privacy issues are specific to multimodal data?', a: 'Voices and faces are biometric identifiers in many laws (GDPR special category, India\'s DPDP Act obligations, Illinois BIPA); scanned documents carry government IDs, signatures and addresses. That means explicit consent, purpose limitation, data residency, vendor terms that forbid training on your data, retention limits, and redaction in logs and traces. Sometimes it pushes the decision toward self-hosted or on-device models.' },
    { level: 'intermediate', q: 'How do you compare latency for a voice feature vs an image feature?', a: 'For voice I care about time to first audio and voice-to-voice latency at p95, because users hear every pause; streaming support is mandatory. For single-image Q&A I care about upload time plus time to first token, a couple of seconds is fine. For document batches I care about throughput and rate limits. So the latency metric itself differs by modality.' },
    { level: 'advanced', q: 'Your multimodal feature costs 5× the estimate in production. How do you investigate?', a: 'Break cost down per request by modality from logs: image tokens, number of images, audio seconds, output tokens. Typical culprits: full-resolution uploads (no client-side resize), multiple images per turn being re-sent every turn in chat history, high detail where low would do, silence billed in audio, retries on failures. Fix with resizing, sending images once and referencing summaries, detail tuning, VAD trimming, caching, and per-feature budget alerts.' },
    { level: 'advanced', q: 'When does self-hosting vision or speech models make sense?', a: 'When volume is steady and high enough to keep GPUs busy (e.g. tens of thousands of audio hours per month), when data cannot leave your environment, or when you need offline/on-prem. Open models are strong here (Whisper large-v3, Qwen2.5-VL, SigLIP). I would compute fully loaded cost: GPUs at realistic utilisation, engineering time, monitoring, and compare with API cost per unit at forecast volume. Below that break-even, APIs win.' },
    { level: 'advanced', q: 'Walk me through a model bake-off for scanned forms.', a: 'Collect 100–200 real scans including bad ones (rotated, low light, handwriting, Hindi). Hand-label the target fields. Pick 2–3 candidates spanning types: a managed document service, a frontier VLM, an open VLM. Use the same prompt and JSON schema, run all, and measure field-level accuracy, structured-output validity, p50/p95 latency and cost per page, plus a failure taxonomy. Choose with a documented trade-off and a fallback for low-confidence pages, and rerun the set on every model update.' },
  ],
  quiz: [
    { q: 'What is the right first step when choosing a multimodal model?', options: ['Check the leaderboard', 'List input and output modalities and limits', 'Pick the cheapest API', 'Fine-tune an open model'], answer: 1, explain: 'Modality support and limits are hard filters; everything else comes after.' },
    { q: 'With OpenAI GPT-4o, `detail: "low"` costs how many tokens per image?', options: ['85', '170', '765', 'Depends on resolution'], answer: 0, explain: 'Low detail is a flat 85 tokens regardless of size.' },
    { q: 'Which change most reduces cost for a feature that sends phone photos?', options: ['Increasing max_tokens', 'Resizing/cropping images before upload', 'Using a longer system prompt', 'Switching to JSON mode'], answer: 1, explain: 'Image tokens scale with resolution; downscaling is the cheapest fix.' },
    { q: 'Per-minute STT pricing means you also pay for...', options: ['Speaker count', 'Silence and hold music in the file', 'Punctuation', 'Output tokens only'], answer: 1, explain: 'Duration is billed, so trim silence with VAD first.' },
    { q: 'Why might a managed service like Textract or Document AI beat a frontier VLM?', options: ['It supports more modalities', 'It is specialised for one job, cheaper per page and has compliance built in', 'It never makes mistakes', 'It does not need evaluation'], answer: 1, explain: 'Narrow services excel at their one task; still evaluate on your data.' },
    { q: 'Voice recordings are harder to process with third-party APIs mainly because...', options: ['They are large files', 'Voices can be biometric personal data with consent and residency obligations', 'APIs do not accept audio', 'They need GPUs'], answer: 1, explain: 'Privacy and legal obligations often dominate the decision for voices, faces and ID scans.' },
  ],
  cheatsheet: [
    { k: 'Order of decisions', v: 'modalities → hard constraints → cost/latency model → bake-off → documented choice' },
    { k: 'GPT-4o image tokens', v: 'low = 85; high = 85 + 170 × 512-px tiles (after fit 2048, short side 768)' },
    { k: 'Claude image tokens', v: '≈ width × height / 750 (long edge capped ~1568 px)' },
    { k: 'Gemini image tokens', v: '258 per image ≤ 384 px, else 258 per 768-px tile; audio ≈ 32 tokens/s' },
    { k: 'Audio pricing', v: 'per minute (STT/TTS APIs) or per audio token-second (realtime)' },
    { k: 'Latency metric', v: 'text: TTFT · voice: TTFA / voice-to-voice · docs: throughput' },
    { k: 'Cut cost', v: 'resize/crop, low detail, VAD-trim silence, send images once, cache' },
    { k: 'Managed services', v: 'Textract, Document AI, Azure DI, Transcribe, Rekognition: narrow, cheap, compliant' },
    { k: 'Self-host when', v: 'steady high volume, strict privacy, offline; count GPU utilisation' },
    { k: 'Privacy', v: 'voices & faces = biometric; scans = IDs → consent, residency, no-training terms' },
    { k: 'Bake-off', v: '100+ real files, field accuracy, p95 latency, cost/unit, failure taxonomy' },
  ],
  commonWrongAnswers: [
    { wrong: '"Use the model at the top of the multimodal leaderboard."', right: 'Leaderboards are a starting point; your own files decide.' },
    { wrong: '"Images cost about the same as a sentence of text."', right: 'A single high-resolution image can cost hundreds to thousands of tokens.' },
    { wrong: '"Self-hosting is always cheaper."', right: 'Only at sustained utilisation; idle GPUs and engineering time often make APIs cheaper.' },
  ],
  topicNotes: {
    'Start from the modalities':
      'Write the modality matrix first: inputs (text, images, audio, video, PDFs, scans) and outputs (text, JSON, audio, images), plus limits like file size, audio duration, images per request, languages and scripts. This filters candidates before any benchmarking and avoids discovering late that a model cannot stream audio or read multi-page PDFs.',
    'Per-image & per-minute pricing':
      'Multimodal bills mix units: text tokens, image tokens (or per-image fees), per-minute audio for STT/TTS, audio tokens for realtime models and per-page fees for document services. Convert everything to **cost per request** and cost per month at expected volume, broken down by modality, so you can see which part dominates.',
    'The context cost of images':
      'Images become many tokens, scaling with resolution: GPT-4o high detail ≈ 85 + 170 per 512-px tile (765 for 1024×1024), Claude ≈ w×h/750, Gemini 258 per 768-px tile. That eats context and adds latency. Resize, crop to the relevant region, use low detail when coarse understanding is enough, and avoid re-sending the same images every turn.\n\n```python\n{"type": "image_url", "image_url": {"url": data_url, "detail": "low"}}  # 85 tokens\n```',
    'Latency by modality':
      'Each modality has its own user-felt metric: TTFT for text, upload + TTFT for images, throughput for document batches, partial-transcript lag for streaming STT and time to first audio for speech output. Voice delays are heard rather than seen, so voice features need streaming models and the strictest budgets.',
    'API vs self-hosting':
      'Open speech and vision models (Whisper, Kokoro, Qwen2.5-VL, SigLIP) are strong enough that self-hosting is realistic. It wins at steady high volume, strict privacy or offline needs; APIs win at low or spiky volume and when you lack GPU ops capacity. Compare fully loaded cost per unit at realistic utilisation.',
    'Privacy for voice, faces & scans':
      'Voices and faces can be biometric data; scanned documents carry IDs, signatures and addresses. Expect consent requirements, data-residency rules, vendor no-training terms, retention limits and log redaction. These are hard constraints that can rule out an API or push work on-device.',
    'Managed speech, vision & document services':
      'Cloud services such as AWS Textract/Transcribe/Rekognition, Google Document AI/Speech-to-Text and Azure Document Intelligence/Speech are specialised for one job, return structured output with confidences, run in chosen regions and are often cheaper per unit. Include at least one in your shortlist for narrow, high-volume tasks.',
    'Shortlist, then test your own data':
      'Pick two or three candidates of different types and run them on 100+ of your own real files with the same prompt and schema. Measure task-level accuracy, p50/p95 latency, cost per unit and a failure taxonomy, then write down the decision with a fallback and a revisit date.',
  },
  videos: [],
  practice: {
    title: 'Run a three-way bake-off on your own files',
    steps: [
      'Pick a task: receipts to JSON, photo Q&A, or meeting audio to notes.',
      'Write the modality matrix and hard constraints (privacy, residency, volume, latency).',
      'Estimate cost per request for three candidates with the token and cost calculators above.',
      'Collect 50 real inputs including bad ones and hand-label the expected outputs.',
      'Run the bake-off harness and record accuracy, p50/p95 latency and cost per unit.',
      'Write a one-page decision sheet with a fallback and a revisit date.',
    ],
    stretch: ['Add a managed cloud service as a fourth candidate.', 'Re-run after downscaling images to 1024 px and compare cost and accuracy.'],
  },
};
