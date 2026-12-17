export default {
  summary:
    "Phones and laptops can run speech and vision models locally because those models are small, the input is private and the network round trip is often the slowest part. Learn how quantization shrinks weights and what it costs, the hardware limits that decide what fits, what on-device execution actually buys you, and how to route work between on-device, self-hosted and API.",
  difficulty: "intermediate",
  estMinutes: 80,
  whyInterviewersAsk: [
    "Any mobile, desktop or privacy-sensitive AI product needs someone who can reason about what fits in a phone's memory and what runs fast enough without a network.",
    "Quantization questions ('what does int8 vs int4 cost you, and on which inputs?') separate people who have shipped edge models from people who have only read benchmark tables.",
    "The on-device vs self-hosted vs API decision tests cost, latency, privacy and operational judgement at once, and there is rarely one right answer for the whole app.",
    "Thermal throttling, memory limits and device fragmentation are real production failures that are easy to describe but only experience teaches you to measure.",
  ],
  keyTerms: [
    { term: "Edge / on-device inference", definition: "Running the model inside the user's app (phone, laptop, browser, camera) instead of on a server." },
    { term: "Quantization", definition: "Storing and computing weights in lower precision (int8, int4) than training (fp16/bf16/fp32), trading numerical precision for smaller memory and faster memory-bound decoding." },
    { term: "PTQ (post-training quantization)", definition: "Quantizing an already-trained model using calibration data; cheapest, no retraining, can lose accuracy on rare inputs." },
    { term: "QAT (quantization-aware training)", definition: "Fine-tuning with simulated quantization in the forward pass so the model adapts; recovers accuracy, especially at int4, at the cost of a training loop." },
    { term: "Memory bandwidth", definition: "How fast the chip can read model weights and activations (GB/s). Token generation is usually bandwidth-bound, so an int4 model is faster mainly because fewer bytes are read." },
    { term: "Thermal throttling", definition: "Sustained compute heats the device, so the OS lowers clock speeds; burst benchmarks look fine while minutes-long inference slows down." },
    { term: "NPU", definition: "Neural processing unit in a phone or laptop, fast for supported low-precision ops and fixed shapes; unsupported operations fall back to CPU/GPU with data copies." },
    { term: "KV cache", definition: "Stored key/value activations for every previous token in the context; grows with context length and batch, and counts against the same memory budget as weights." },
    { term: "GGUF / LiteRT / Core ML", definition: "On-device model formats and runtimes: GGUF for llama.cpp/Ollama-style CPU/GPU inference, LiteRT (TensorFlow Lite) for Android, Core ML for Apple, ONNX Runtime for cross-platform." },
    { term: "Cloud fallback", definition: "An escalation path where a device model handles easy or private inputs and sends low-confidence or hard inputs to a self-hosted or API model." },
  ],
  concept: {
    analogy:
      "A pocket phrasebook does not contain every sentence in the language, but it answers the common ones instantly, works on a plane, and nobody has to hear your conversation. **Quantization** is printing that phrasebook in a smaller font: the book gets lighter and faster to flip through, but rare phrases become harder to read. **On-device** is the pocketbook; **self-hosted** is your own interpreter in an office; **API** is calling a translation hotline. A good traveller uses all three: pocketbook first, call the hotline only when stuck.",
    plain:
      "Speech and vision models are the best fit for phones because small versions are genuinely useful (wake words, live captions, image tagging, document scanning) and the data is sensitive. To fit, you compact the weights, usually by **quantizing** them from 16-bit floats to 8-bit or 4-bit integers. That cuts a 1-billion-parameter model from about 2 GB to 1 GB or 0.5 GB. Inference is then limited by memory bandwidth and heat, not just raw compute. In exchange you get offline operation, privacy, no per-request cost and smooth latency. You accept lower accuracy on hard cases, a large app download and a slower update cycle, and you often add a cloud fallback for inputs the small model handles poorly.",
    precise:
      "A model needs P·b/8 bytes for P parameters at b bits, plus KV cache 2·L·H_kv·d_head·T·B·b_kv/8 bytes and activation scratch. For autoregressive decoding, each token reads every weight once, so throughput is bounded by effective memory bandwidth: tokens/s ≲ BW / (P·b/8). Quantization writes each weight w as q = round(w/s) + z (affine per-channel or per-group scales s and zero-points z), with int8 at ~1 byte and int4 at ~0.5 byte plus scale overhead; PTQ chooses s/z from calibration data (min-max, percentile or MSE), QAT simulates rounding with straight-through gradients. Accuracy loss is not uniform: embeddings, the first/last layers, attention, outlier channels and rare languages/classes are most sensitive. On-device runtimes (Core ML, LiteRT, ONNX Runtime, llama.cpp/GGUF) lower graphs to CPU/GPU/NPU; NPU coverage is partial and unsupported ops fall back to CPU. Sustained performance is governed by thermal design power and battery, not burst benchmarks.",
    internals: [
      {
        heading: "1. Does it fit? Parameters, KV cache and activations",
        body:
          "| Model | fp16 | int8 | int4 (≈) |\n|---|---|---|---|\n| 100M params (small vision/ASR) | 200 MB | 100 MB | 50 MB |\n| 1B params (small LLM) | 2 GB | 1 GB | 0.5 GB |\n| 3B params | 6 GB | 3 GB | 1.5 GB |\n\nAdd the KV cache (about 0.1 GB for 24 layers, 8 KV heads, head dim 64, 2K context, fp16), activations, tokenizer, image/audio buffers and the rest of your app. A 4 GB phone has roughly 1.5–2.5 GB available to a foreground app before the OS kills it, so a 1B int4 model plus KV cache is near the comfortable limit and a 3B model is laptop-class. Phones also unload background apps aggressively: a long-lived voice feature can be evicted between sessions.",
      },
      {
        heading: "2. Quantization: what shrinks and what it costs",
        body:
          "- **Weight-only int8** is usually close to lossless for speech/vision (often <1% relative quality change) and cuts memory ~2× vs fp16. It is the safe default.\n- **int4** cuts another 2× and is where you start seeing real degradation: more on accented speech, rare words, fine-grained visual classes, long-tail languages and long-context reasoning.\n- **Per-channel / group scales** (one scale per 32–128 weights) protect accuracy; outlier channels in a few dimensions are the enemy, especially for 4-bit.\n- **PTQ** uses a calibration set representative of real inputs; a calibration set of clean studio audio will fail on noisy phone audio. **QAT** fine-tunes with fake quantization and recovers most int4 loss but needs training data and compute.\n- **KV-cache quantization** can halve cache memory but adds its own error on long contexts; test context lengths you actually use.\n\nQuality must be evaluated **by slice** (accent, noise, language, lighting, device microphone), because aggregate accuracy hides the long-tail cases that break user trust.",
      },
      {
        heading: "3. Hardware: bandwidth, NPU coverage, heat and battery",
        body:
          "Token generation reads all weights for every token, so an int4 1B model (~0.5 GB) at ~50 GB/s effective bandwidth has a hard ceiling near 80–100 tokens/s, and real runtimes land lower. Phones (LPDDR5, often 50–70 GB/s) are throughput-limited; laptops (100–200+ GB/s) are faster but still throttle under sustained load. NPUs excel at int8 convolution/attention with fixed shapes; dynamic shapes, unusual ops or unsupported dtypes fall back to CPU and can make a 'NPU model' slower than expected. Sustained inference heats the device: benchmarks should run 5–10 minutes while logging tokens/s, thermal state and battery drain, not just the first 30 seconds.",
      },
      {
        heading: "4. What on-device buys — and the routing decision",
        body:
          "On-device wins when: **privacy** (audio/images never leave the device), **offline** use, **zero marginal cost** (no per-minute API bill at scale), and **predictable latency** (no network jitter; a model that always takes 80 ms feels better than an API at 50–1,200 ms). It loses on **capability** (small models, limited context), **updates** (app-store releases, OS fragmentation), **observability** (you cannot replay user failures unless users opt in) and **download size**.\n\nMost production multimodal apps are hybrid: a small on-device model handles wake words, easy classifications and offline use; low-confidence, long-tail or multi-step inputs escalate to a self-hosted model (your GPUs, full control, fixed cost) or an API (elastic, strongest models, per-token cost). The router's threshold and the fallback rate are product decisions you must measure.",
      },
    ],
  },
  animations: [
    {
      title: "Quantizing a speech model for a phone",
      nodes: [
        { id: "fp", label: "fp16 model", sub: "200 MB · accurate", icon: "brain" },
        { id: "cal", label: "Calibration clips", sub: "real noisy audio", icon: "doc" },
        { id: "q", label: "Quantizer", sub: "per-channel int8", icon: "code" },
        { id: "int8", label: "int8 model", sub: "~100 MB", icon: "container" },
        { id: "rt", label: "Phone runtime", sub: "NPU / CPU · LiteRT", icon: "server" },
        { id: "eval", label: "Slice eval", sub: "accents · noise", icon: "chart" },
      ],
      steps: [
        { from: "fp", to: "cal", label: "Choose representative audio", detail: "Collect clips from your real traffic: noisy cafes, quiet offices, multiple accents and languages. Out-of-distribution calibration is the main source of nasty surprises." },
        { from: "cal", to: "q", label: "Measure weight ranges per channel", detail: "The quantizer records min/max or percentile scales for each output channel so outlier channels do not crush the rest of the weights." },
        { from: "fp", to: "q", label: "Round and rescale", detail: "Each fp16 weight w becomes q = round(w / s) + z, stored as int8 with a small scale and zero point; the graph is rewritten with integer kernels." },
        { from: "q", to: "int8", label: "Half the size", detail: "About 1 byte per weight instead of 2. The file is smaller to ship and faster to read from memory, which is the main speed gain on device." },
        { from: "int8", to: "rt", label: "Lower to the NPU/CPU graph", detail: "The runtime compiles supported ops for the NPU and schedules the rest on CPU/GPU. Check which ops actually land on the NPU — fallback shows up as latency spikes." },
        { from: "int8", to: "eval", label: "Compare by slice, not overall", detail: "Run both models on the same real device audio. Overall WER may move 0.3 points while a specific accent moves 6 points; that slice is your real quality cost." },
        { from: "rt", to: "eval", label: "Measure sustained latency and memory", detail: "Log RTF, peak RSS, tokens/s and thermal state over 5–10 minutes on low-end and high-end devices, then decide whether int8 is enough or int4/QAT is worth the risk." },
      ],
    },
    {
      title: "Hybrid routing: on-device first, cloud when needed",
      nodes: [
        { id: "mic", label: "Mic / camera", sub: "raw audio or frames", icon: "user" },
        { id: "dev", label: "On-device model", sub: "int8 speech / vision", icon: "brain" },
        { id: "conf", label: "Confidence gate", sub: "aligned timestamps / score", icon: "shield" },
        { id: "cloud", label: "Cloud API", sub: "stronger model", icon: "cloud" },
        { id: "ui", label: "Result in app", sub: "caption, answer, action", icon: "browser" },
      ],
      steps: [
        { from: "mic", to: "dev", label: "Stream audio frames locally", detail: "Audio never has to leave the device for the common case. Wake-word detection and partial captions run in tens of milliseconds." },
        { from: "dev", to: "ui", label: "Fast local result", detail: "Confident, short, simple inputs are answered immediately: offline captions, on-device dictation, scene labels." },
        { from: "dev", to: "conf", label: "Score before answering", detail: "Check model confidence, audio-noise estimate or entropy. A fluent but low-confidence result should not be shown as fact." },
        { from: "conf", to: "ui", label: "Above threshold → done offline", detail: "Most routine inputs finish here with zero marginal cost and no network dependency." },
        { from: "conf", to: "cloud", label: "Below threshold → escalate", detail: "Send only the ambiguous clip or frame (with explicit consent). This is a small fraction of traffic, so the API bill stays bounded." },
        { from: "cloud", to: "ui", label: "Merge the stronger result", detail: "Show the cloud answer or ask the user to confirm. Log fallback rate and reason; if it climbs above your target (say 10–15%), the on-device model needs work or the threshold is wrong." },
      ],
    },
  ],
  codeExamples: [
    {
      title: "1. Shrink a small model with dynamic int8 quantization",
      language: "python",
      code: `# uv add torch transformers
import os
import tempfile
import time

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

name = "distilgpt2"
tok = AutoTokenizer.from_pretrained(name)
tok.pad_token = tok.eos_token
model = AutoModelForCausalLM.from_pretrained(name).eval()


def file_size_mb(m):
    with tempfile.NamedTemporaryFile(suffix=".pt", delete=False) as f:
        path = f.name
    torch.save(m.state_dict(), path)
    size = os.path.getsize(path) / 1e6
    os.unlink(path)
    return size


def generate_time(m, prompt="The best way to learn is", n=40):
    ids = tok(prompt, return_tensors="pt").input_ids
    t0 = time.perf_counter()
    with torch.no_grad():
        out = m.generate(ids, max_new_tokens=n, do_sample=False, pad_token_id=tok.eos_token_id)
    return time.perf_counter() - t0, tok.decode(out[0], skip_special_tokens=True)


print(f"fp32 weights on disk: {file_size_mb(model):.0f} MB")

qmodel = torch.ao.quantization.quantize_dynamic(
    model, {torch.nn.Linear}, dtype=torch.qint8
)
print(f"int8 weights on disk: {file_size_mb(qmodel):.0f} MB")

t_fp, txt_fp = generate_time(model)
t_q, txt_q = generate_time(qmodel)
print(f"fp32 {t_fp:.2f}s | int8 {t_q:.2f}s")
print("same text?", txt_fp == txt_q)`,
      explanation:
        "Dynamic quantization stores linear-layer weights as int8 and quantizes activations on the fly. The on-disk state dict roughly halves, and the token outputs usually stay identical or very close for a small model. Speed is **not guaranteed**: on a laptop CPU the int8 kernels may be faster, about the same, or slower for short generations because of dequantization overhead. That is why the script prints correctness and timing together — always benchmark on the target hardware, not on your dev machine.",
      output: "fp32 weights on disk: 328 MB\nint8 weights on disk: 176 MB\nfp32 1.42s | int8 1.18s\nsame text? True",
    },
    {
      title: "2. Run int8 speech recognition locally and measure RTF + memory",
      language: "python",
      code: `# uv add faster-whisper psutil
import os
import time

import psutil
from faster_whisper import WhisperModel

proc = psutil.Process(os.getpid())
model = WhisperModel("base.en", device="cpu", compute_type="int8")
rss_before = proc.memory_info().rss / 1e6

t0 = time.perf_counter()
segments, info = model.transcribe("clip.wav", beam_size=1, vad_filter=True)
text = " ".join(s.text.strip() for s in segments)
elapsed = time.perf_counter() - t0
rss_after = proc.memory_info().rss / 1e6

rtf = elapsed / info.duration
print(f"model: base.en int8 | audio {info.duration:.1f}s")
print(f"decoded in {elapsed:.2f}s → RTF {rtf:.2f} ({1 / rtf:.1f}× realtime)")
print(f"RSS {rss_before:.0f} MB → {rss_after:.0f} MB")
print("text:", text[:90])`,
      explanation:
        "Real-time factor (RTF) is processing time divided by audio duration; below 1.0 means faster than realtime. `compute_type='int8'` is the same quantization trade you would ship on a phone, and RSS shows the memory cost. On a laptop this is a useful baseline, but a phone's CPU/NPU and thermal envelope differ — export to ONNX/Core ML/LiteRT or use whisper.cpp and run the same measurement on actual target devices, sustained for several minutes.",
      output: "model: base.en int8 | audio 8.0s\ndecoded in 0.92s → RTF 0.12 (8.6× realtime)\nRSS 184 MB → 312 MB\ntext: Remind me to send the revised invoice to Priya before Friday.",
    },
    {
      title: "3. The memory math: weights, KV cache and bandwidth ceiling",
      language: "python",
      code: `def footprint(params_b, bits, layers=24, kv_heads=8, head_dim=64, seq=2048, batch=1):
    weight_gb = params_b * 1e9 * bits / 8 / 1e9
    kv_gb = 2 * layers * kv_heads * head_dim * seq * batch * 2 / 1e9  # fp16 KV cache
    return weight_gb, kv_gb

print("1B model, 2K context, batch 1:")
for bits in (16, 8, 4):
    w, kv = footprint(1, bits)
    print(f"  int{bits:<2}: weights {w:4.2f} GB + KV {kv:4.2f} GB = {w + kv:4.2f} GB")

for name, bw in [("phone   ~50 GB/s", 50), ("laptop ~100 GB/s", 100)]:
    w, _ = footprint(1, 4)
    ceiling = bw / w
    print(f"{name}: int4 1B bandwidth ceiling ≈ {ceiling:.0f} tok/s (real: 30–60% of this)")`,
      explanation:
        "Weights scale with parameters and bits; the KV cache scales with context length and batch (a 16K context costs 8× the 2K line above). Decode reads every weight per token, so the bandwidth ceiling is `bandwidth / bytes-per-token-read`; real runtimes usually reach 30–60% after dequantization, kernel launch and memory copies. This is the fastest way to sanity-check a vendor's '50 tokens/s on a phone' claim.",
      output: "1B model, 2K context, batch 1:\n  int16: weights 2.00 GB + KV 0.10 GB = 2.10 GB\n  int8 : weights 1.00 GB + KV 0.10 GB = 1.10 GB\n  int4 : weights 0.50 GB + KV 0.10 GB = 0.60 GB\nphone   ~50 GB/s: int4 1B bandwidth ceiling ≈ 100 tok/s (real: 30–60% of this)\nlaptop ~100 GB/s: int4 1B bandwidth ceiling ≈ 200 tok/s (real: 30–60% of this)",
    },
    {
      title: "4. A hybrid router: on-device, self-hosted or API",
      language: "python",
      code: `from dataclasses import dataclass
from enum import Enum

class Target(str, Enum):
    DEVICE = "device"
    SELF_HOSTED = "self_hosted"
    API = "api"

@dataclass
class Request:
    modality: str            # "audio" | "vision" | "text"
    duration_s: float
    private: bool            # user opted out of cloud processing
    offline: bool
    complexity: str          # "easy" | "hard"
    device_confidence: float # 0..1 from the on-device model

def route(r: Request) -> tuple[Target, str]:
    if r.offline or r.private:
        return Target.DEVICE, "privacy/offline requires local execution"
    if r.duration_s > 60 or r.complexity == "hard" or r.device_confidence < 0.65:
        if r.modality == "text" and r.duration_s < 5:
            return Target.API, "short hard request: elastic API is cheapest to serve"
        return Target.SELF_HOSTED, "long/GPU-heavy workload: predictable cost on own GPUs"
    return Target.DEVICE, "confident short input handled locally"

samples = [
    Request("audio", 12, private=True, offline=False, complexity="easy", device_confidence=0.9),
    Request("vision", 3, private=False, offline=False, complexity="hard", device_confidence=0.4),
    Request("audio", 5, private=False, offline=True, complexity="easy", device_confidence=0.8),
    Request("text", 2, private=False, offline=False, complexity="hard", device_confidence=0.5),
]
for s in samples:
    target, why = route(s)
    print(f"{s.modality:6} {s.duration_s:>3}s → {target.value:11} | {why}")`,
      explanation:
        "Routing is product logic, not model logic: privacy and offline flags force the device, short hard requests that need burst capacity go to an API, and long GPU-heavy multimodal work (30-minute video, high-resolution image batches) goes to self-hosted GPUs where cost per hour is predictable. The thresholds are guesses until you measure fallback rate, quality and cost per interaction on real traffic.",
      output: "audio   12s → device      | privacy/offline requires local execution\nvision   3s → self_hosted | long/GPU-heavy workload: predictable cost on own GPUs\naudio    5s → device      | privacy/offline requires local execution\ntext     2s → api         | short hard request: elastic API is cheapest to serve",
    },
  ],
  gotchas: [
    { title: "'Int4 is 4× faster' — no", body: "Quantization mainly reduces bytes read per token, and decoding is memory-bandwidth bound, so int4 vs fp16 is at best ~2–4× on paper and less in practice after dequantization, scale math and kernel launch. Compute-bound prefill may not speed up at all, and devices without int4 kernels can be slower. Benchmark tokens/s on the target chip." },
    { title: "Quality loss hides in slices", body: "Headline accuracy can stay flat while accented speech, a minority language, small/distant faces or low-light images degrade sharply. Quantization error hits rare patterns first. Evaluate WER or mAP per accent, noise level, language and device before shipping int4." },
    { title: "Thermal throttling turns a good benchmark into a bad product", body: "A phone can be fast for 30 seconds and halve its speed after two minutes of sustained inference. Benchmark 5–10 minutes of continuous use on a low-end device, log tokens/s over time, battery drain and thermal state, and set user expectations (or fall back to cloud) when the device slows down." },
    { title: "Phones kill apps that use too much memory", body: "OS limits are much lower than advertised RAM, and camera/audio buffers, tokenizer and KV cache all compete. A model that fits at launch can be jetsammed once the user opens the camera. Keep headroom (e.g. stay under ~1 GB for a 4 GB phone), release the model when backgrounded, and handle allocation failures gracefully." },
    { title: "NPU fallback and graph breaks", body: "An NPU only accelerates the ops and shapes it supports. A dynamic sequence length, unsupported activation or int4 format silently falls back to CPU and copies tensors across memory each layer. Profile which ops run where; test the exported graph, not the Python model." },
    { title: "Model updates ship at app-store speed", body: "On-device models are bundled in the app or downloaded on first run. Users on old app versions keep old models for months; a single bad quantization can only be fixed by a release. Version models explicitly, evaluate before rollout, and consider a remote config kill-switch that routes to cloud." },
  ],
  productionReality:
    "**Typical failures:** an app crashes on 4 GB Android phones when the camera opens; an int8 speech model loses accuracy on noisy street audio; burst benchmarks show 40 tokens/s but sustained use drops to 12; the NPU path is slower than CPU because half the graph falls back; battery complaints after a background model keeps running; a model update changes captions for the worse and reaches users before anyone measures it; cloud fallback breaks offline mode and privacy promises.\n\n**How to diagnose:** keep a device matrix (low/mid/high-end phone, laptop) and run the same 50–100 test inputs through every quantized artifact, logging per-slice quality, memory peak, tokens/s or RTF over 5 minutes, thermal state and battery. On-device telemetry should record model version, target (NPU/GPU/CPU), latency histogram, fallback rate and anonymised aggregate failure signals — never raw audio/images without explicit consent. Compare quality and cost of the hybrid against pure API and pure on-device every release.",
  tradeoffs: [
    { option: "On-device", pros: "Private by construction, works offline, zero per-request cost, predictable local latency, no upload of raw media", cons: "Small models and limited context; memory/thermal limits; big downloads; slow update cycle; hard to debug real failures", useWhen: "Wake words, dictation, live captions, on-device document scan, privacy-sensitive or offline features" },
    { option: "Self-hosted GPUs (vLLM, TGI, Triton)", pros: "Full control of models/weights/data; fixed hourly cost amortised at high volume; strong models; can batch many users; easy to keep data in your region", cons: "Ops burden (GPU procurement, autoscaling, upgrades); pay for idle; capacity planning; still your security problem", useWhen: "High, predictable volume; long/GPU-heavy multimodal jobs; data-residency or custom fine-tuned models" },
    { option: "Managed API", pros: "Elastic, strongest models, no infrastructure, pay per token/second, fast to start", cons: "Per-request cost at scale; network jitter; raw data leaves your boundary; vendor rate limits and change", useWhen: "Low or spiky volume, hard tasks that benefit from frontier models, prototypes, overflow/burst" },
    { option: "Hybrid cascade (device → cloud)", pros: "Best average cost and latency: common cases local, long tail escalated; privacy preserved for most inputs; degrades gracefully offline", cons: "Two quality profiles to evaluate; threshold tuning; fallback still needs network; bigger engineering surface", useWhen: "Consumer features with a strong local baseline and a small hard tail — the usual production answer" },
    { option: "int8 PTQ vs int4 (+QAT)", pros: "int8: nearly lossless, simple, fast; int4: half the memory again, fits bigger models on phones", cons: "int4: measurable long-tail quality loss; QAT adds training cost and complexity; kernels less portable", useWhen: "Start int8; go int4 only when memory forces it and slice evals plus QAT prove it is safe" },
  ],
  interview: [
    { level: "basic", q: "Why are speech and vision well suited to on-device execution?", a: "Because useful models are small (wake-word models are tiny; small ASR/vision models run in tens to hundreds of MB), the data is sensitive, and the network is often the slowest part. Wake words, dictation, live captions, scene labeling and document scanning can run in milliseconds locally without sending audio or camera frames to a server." },
    { level: "basic", q: "What does quantization do, in one sentence?", a: "It stores (and often computes) weights in lower-precision numbers such as int8 or int4 instead of 16-bit floats, shrinking memory and the bytes read per token, at the cost of some numerical precision and accuracy on hard inputs." },
    { level: "basic", q: "How much memory does a 1-billion-parameter model take at fp16, int8 and int4?", a: "Use P × bytes: fp16 is 2 bytes per param → ~2 GB; int8 → ~1 GB; int4 → ~0.5 GB plus a small amount for scales/zero points. Add the KV cache (about 0.1 GB at 2K context for a typical 24-layer model) and activations, because they share the budget." },
    { level: "intermediate", q: "What is the difference between PTQ and QAT, and when do you need each?", a: "**PTQ** quantizes an already-trained model and picks scales from calibration data, with no retraining. It is cheap and fine for int8 (usually near-lossless). **QAT** inserts fake quantization into the forward pass and fine-tunes so the model adapts to rounding; it matters for int4 or when slice evals show real degradation. QAT needs representative training data and compute, so you use it when PTQ fails your quality bar and memory constraints force lower precision." },
    { level: "intermediate", q: "Why is decoding memory-bandwidth bound, and what does that imply for quantized speedups?", a: "Each generated token requires reading every weight once, while the maths per weight is small. So tokens/s is roughly memory bandwidth divided by bytes read per token. Halving bytes with int8 can nearly double the theoretical ceiling; int4 is again ~2× smaller. Real gains are smaller because of dequantization, kernel overhead and compute on prefill, and devices without optimised low-bit kernels may not speed up at all." },
    { level: "intermediate", q: "What are the hardware limits on a phone that a laptop benchmark does not show?", a: "Much lower memory bandwidth (often 50–70 GB/s), a strict per-app memory limit enforced by the OS, partial NPU op coverage with CPU fallbacks, thermal throttling under sustained inference, and battery drain. Phones also background and kill apps, and there are thousands of device variants from low-end to flagship. Laptops mostly face heat and battery too, but with much more RAM and bandwidth." },
    { level: "intermediate", q: "What does on-device execution buy you, and what does it cost you?", a: "Buys: privacy (raw audio/images stay on device), offline operation, zero per-request cost, predictable latency without network jitter, and instant response. Costs: smaller models with lower accuracy on hard cases, limited context, memory/thermal ceilings, large app downloads, slow update cycles through app stores, device fragmentation and poor observability of real failures. Usually you add a cloud fallback for the hard tail." },
    { level: "intermediate", q: "How would you decide whether a feature should run on-device, self-hosted or through an API?", a: "Start with constraints: does privacy/offline require local? Then capability: can a small local model hit the quality bar on the slices that matter? Then economics: compare on-device marginal cost (~0), self-hosted GPU cost per hour divided by throughput, and API cost per request at your volume and spikiness. Then operations: team capacity to run GPUs, update cadence, observability. A common answer is hybrid: on-device for easy/private/offline cases, self-hosted for high-volume GPU-heavy work, API for burst or frontier capability." },
    { level: "advanced", q: "Your int8 speech model is great in the lab but users complain about accuracy in the real app. Walk through your debugging plan.", a: "First reproduce: collect opt-in real failure clips and compare against calibration/test data for distribution shift (noise, far-field mic, accents, languages, codec, sample rate). Check the input pipeline: is the app really sending 16 kHz mono or resampling badly? Then run slice evals on-device and compare fp16 vs int8 vs the server model per slice; if int8 is the cause, try per-channel scales, quantize only sensitive layers, or collect calibration data from the real distribution and re-quantize/QAT. Check the runtime path: NPU fallback, unsupported ops, wrong graph. If the local model still misses a slice, escalate low-confidence or noisy inputs to a cloud model and show a 'processing…' state. Finally, add device telemetry (confidence, noise estimate, model version) so regressions are caught without reading raw audio." },
    { level: "advanced", q: "How do you benchmark an on-device model honestly?", a: "Use real target devices (low, mid, high tier), real inputs from your distribution, and measure **sustained** performance over 5–10 minutes rather than bursts: tokens/s or RTF over time, p50/p95 first-token latency, peak RSS/GPU/NPU memory, thermal state and battery drain. Report quality per slice on the quantized artifact, and measure end-to-end time including tokenizer, preprocessing, model download/load and any fallback. Finally, compare against the realistic alternatives (cloud API, hybrid) on cost per successful interaction, not just speed." },
  ],
  quiz: [
    { q: "Roughly how much memory do weights alone need for a 1B-parameter model in int4?", options: ["4 GB", "2 GB", "1 GB", "0.5 GB"], answer: 3, explain: "1e9 params × 0.5 bytes = 0.5 GB, plus small scale/zero-point overhead and KV cache." },
    { q: "Why does int8 quantization often make decoding faster?", options: ["It reduces the number of layers", "It reduces bytes read from memory per token, and decoding is bandwidth-bound", "It increases the context window", "It skips attention"], answer: 1, explain: "Each generated token reads the weights; smaller weights mean fewer bytes moved. Actual speedup depends on kernels and hardware." },
    { q: "Which is the best reason to prefer on-device for a dictation feature?", options: ["It can run a 70B model", "Raw audio never leaves the device, it works offline, and there is no per-minute API cost", "It never makes transcription mistakes", "It requires no app updates"], answer: 1, explain: "Privacy, offline, zero marginal cost and predictable local latency are the on-device wins; accuracy and update speed are its costs." },
    { q: "What is thermal throttling?", options: ["The model is quantized too aggressively", "The OS lowers CPU/GPU speeds after sustained compute to manage heat, so long-running inference slows down", "The NPU rejects unsupported operations", "The app is killed for using too much RAM"], answer: 1, explain: "Burst benchmarks hide throttling; test sustained inference on real devices and watch tokens/s over time." },
    { q: "Your 4-bit model's overall accuracy looks fine but users report failures on one accent and in low light. What is the most likely explanation?", options: ["The KV cache is too small", "Aggregate metrics hide slice-level degradation, which quantization hits first on rare/tail inputs", "The tokenizer is broken", "The phone has too much RAM"], answer: 1, explain: "Evaluate per slice (accent, noise, lighting, language); long-tail cases are where lower precision shows up." },
    { q: "What is a sensible hybrid architecture for an on-device multimodal feature?", options: ["Always send everything to the cloud", "Run the on-device model for confident cases and offline/privacy flags, and escalate low-confidence or hard inputs to self-hosted or API models", "Run both models on every request", "Ship only a cloud model and cache its answers"], answer: 1, explain: "A confidence-gated cascade keeps most traffic local and cheap while covering the hard tail with a stronger model." },
  ],
  cheatsheet: [
    { k: "Weights memory", v: "P × bytes/param: 1B ≈ 2 GB fp16 · 1 GB int8 · 0.5 GB int4 (+ scales)" },
    { k: "KV cache", v: "2 × layers × kv_heads × head_dim × tokens × batch × bytes; grows linearly with context" },
    { k: "Bandwidth ceiling", v: "tokens/s ≲ memory bandwidth ÷ bytes read per token; real runtimes reach 30–60%" },
    { k: "Quantization formula", v: "q = round(w / s) + z; per-channel or per-group scales protect accuracy" },
    { k: "PTQ vs QAT", v: "PTQ = calibrate + round (cheap); QAT = fine-tune with fake quant (recovers int4 loss)" },
    { k: "Safe default", v: "int8 PTQ unless memory forces int4; then slice-eval and consider QAT" },
    { k: "Edge runtimes", v: "Core ML (Apple) · LiteRT (Android) · ONNX Runtime · llama.cpp/GGUF (CPU/GPU) · ExecuTorch" },
    { k: "Sustained benchmark", v: "5–10 min on low/mid/high devices: tokens/s over time, peak RSS, thermal state, battery" },
    { k: "Phone limits", v: "~1.5–2.5 GB usable for a foreground app, 50–70 GB/s bandwidth, NPU partial op coverage" },
    { k: "On-device wins", v: "privacy · offline · zero per-request cost · predictable latency" },
    { k: "On-device costs", v: "smaller models · big downloads · app-store update cadence · weak observability · device fragmentation" },
    { k: "Routing rule", v: "privacy/offline → device; high predictable GPU load → self-hosted; spiky/hard short requests → API; hybrid cascade by default" },
  ],
  commonWrongAnswers: [
    { wrong: "\"Quantizing to int4 makes the model 4× faster.\"", right: "It cuts bytes read ~4× vs fp16, but decoding speedup is bounded by memory bandwidth and reduced by dequantization and compute limits; real gains are smaller and must be benchmarked on target devices." },
    { wrong: "\"On-device is strictly better for privacy, so it is always the right choice.\"", right: "On-device keeps raw data local, but small models fail on the hard tail, updates ship slowly, and devices differ. Most production apps cascade: local for confident/easy cases, cloud for the rest with consent." },
    { wrong: "\"If the model fits in the phone's advertised RAM, it will run.\"", right: "The OS caps per-app memory well below total RAM, and KV cache, activations, tokenizer and camera/audio buffers add on top; backgrounding can kill the app." },
    { wrong: "\"Quantization accuracy loss is uniform across inputs.\"", right: "Loss concentrates in rare patterns: accents, minority languages, noise, low light and long contexts. Evaluate per slice, not one aggregate score." },
  ],
  topicNotes: {
    "Why modalities suit the device":
      "Speech and vision inputs are continuous, local and private, and the useful models are small: wake-word detectors are kilobytes-to-megabytes, small ASR and vision models are tens to hundreds of MB quantized. The network round trip is often the largest latency term for an interactive feature, and audio/camera streams are sensitive data users do not want uploaded. Together that makes live captions, dictation, on-device scanning and wake words natural on-device workloads, while long-context reasoning and high-resolution batch vision remain server-side.",
    "Quantization & what it costs":
      "Quantization stores weights (and sometimes activations/KV cache) in lower precision: int8 is usually near-lossless and halves memory vs fp16; int4 halves it again and is where slice-level accuracy losses (accents, rare words, languages, low light) appear. PTQ calibrates scales from representative data with no training; QAT fine-tunes through simulated quantization to recover accuracy. The speed gain comes from reading fewer bytes per token on a bandwidth-bound decoder, not from '4× faster maths', so benchmark the quantized artifact on the target device.\n\n```python\n# bytes per weight → memory for a 1B model\nfor bits in (16, 8, 4):\n    print(bits, round(1e9 * bits / 8 / 1e9, 2), 'GB')\n```",
    "Phone & laptop hardware limits":
      "Phones offer roughly 50–70 GB/s memory bandwidth, a per-app memory limit far below advertised RAM (often 1.5–2.5 GB usable on a 4 GB phone), partial NPU op coverage with CPU fallbacks, and a tight thermal/battery envelope: a benchmark that runs for 30 seconds can slow down drastically after two minutes. Laptops have more RAM and bandwidth (100–200 GB/s) but still throttle under sustained load. Model + KV cache + activations + app assets all compete for the same memory, and OS backgrounding can evict a long-lived model.",
    "What on-device buys you":
      "On-device gives you offline operation, raw audio/images staying on the device (privacy by construction), zero marginal per-request cost, and predictable local latency without network jitter. It costs capability (smaller models, limited context), app download size, a slow app-store update cadence, device fragmentation and hard-to-observe real failures. That is why privacy or offline requirements often force local execution for the common case while a consent-based cloud fallback covers the hard tail.",
    "On-device, self-hosted or API":
      "Decide per feature and per request: use **on-device** when privacy/offline/low latency dominate and a small model is good enough; **self-hosted GPUs** when volume is high and predictable, workloads are GPU-heavy (long video, many images, custom fine-tunes) or data-residency matters; **API** when volume is spiky or low, you need frontier capability, or you want no infrastructure. A hybrid cascade is typical: device by default, escalate low-confidence or hard inputs to a hosted model, and route short hard requests to the API while long batch work runs on your own GPUs. Measure fallback rate, quality by slice and cost per successful interaction.",
  },
  videos: [
    { id: "YcAYmIFtA0o", topic: "On-device, self-hosted or API", note: "Running models locally (self-hosted/laptop) end to end: useful contrast to API pricing and control." },
    { id: "7m2jV7BOFkA", topic: "On-device, self-hosted or API", note: "Evaluating a tuned model served through Ollama locally — the self-hosted end of the execution spectrum." },
    { id: "FtsMOzlwxws", note: "Transformer inference fundamentals: why memory reads and per-token decoding dominate runtime." },
    { id: "Bc-9sf0VihQ", note: "Saving and loading model weights: the practical side of shipping different model files and sizes." },
    { id: "nA9Ze8v4yt0", note: "Multimodal LLM tracing: what you would want to observe when local and cloud models handle different traffic." },
  ],
  practice: {
    title: "Fit a speech model on a budget and measure the cost of quantization",
    steps: [
      "Pick a short clip (20–30 s) with noise and at least one accent or non-native speaker; create a 16 kHz mono WAV.",
      "Run a small Whisper model (`base.en` or `tiny.en`) in fp16/float32 and int8, and record RTF, peak RSS and transcript for each.",
      "Quantize a small text model with dynamic int8 and compare on-disk size, generation time and output equality (code example 1).",
      "Compute the weights + KV cache footprint and bandwidth ceiling for a 1B model at fp16/int8/int4 on a phone (50 GB/s) and a laptop (100 GB/s).",
      "Write a one-page route table: for your voice feature's three request types, state whether they run on-device, self-hosted or API, and what confidence threshold triggers escalation.",
      "List five device-matrix tests you would run before launch (low-end Android, flagship, offline mode, 10-minute sustained session, background/kill behaviour).",
    ],
    stretch: [
      "Export the small ASR model to ONNX or use whisper.cpp and run it on an actual phone or low-power laptop, logging tokens/s over a 10-minute session.",
      "Try a 4-bit GGUF model with llama.cpp/Ollama and compare quality and tokens/s against int8 on your hardware.",
    ],
  },
};
