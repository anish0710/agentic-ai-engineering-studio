export default {
  summary:
    "Audio is a continuous pressure wave turned into a sequence of frames or discrete tokens, so a model can 'listen'. Learn the path from waveform to spectrogram to tokens, why cost scales with seconds rather than words, when to transcribe first versus send audio natively, and why voice systems are judged on latency and tone, not just words.",
  difficulty: "beginner",
  estMinutes: 75,
  whyInterviewersAsk: [
    "Voice agents, meeting transcription and call analytics are everywhere, and interviewers can tell within two questions whether you know audio is billed per second rather than per word.",
    "The transcribe-then-prompt vs audio-native decision is the audio version of the multimodal architecture question: it trades cost and auditability against tone, emphasis and latency.",
    "Audio is the clearest example of a latency-sensitive product surface; real-time voice interviews test whether you can budget every millisecond of a cascaded pipeline.",
    "Speech recognition failure modes (accents, code-switching, jargon, noise, silence) are common 'what would you do in production' probes.",
  ],
  keyTerms: [
    { term: "Sample rate", definition: "How many pressure measurements per second (Hz). Speech models typically take 16 kHz; music-quality audio is 44.1 or 48 kHz." },
    { term: "Nyquist limit", definition: "Sampling at frequency fs captures frequencies up to fs/2. At 16 kHz that is 8 kHz, which covers most speech energy but not bright consonants or music." },
    { term: "Frame and hop", definition: "A short analysis window (e.g. 25 ms) moved forward by a hop (e.g. 10 ms). At 16 kHz a 10 ms hop produces 100 frames per second." },
    { term: "Log-mel spectrogram", definition: "A time × frequency map of energy: each frame gets an FFT, frequencies are grouped on the mel scale (finer at low pitch), and magnitudes are log-compressed." },
    { term: "Audio codec token", definition: "A neural codec (EnCodec, SoundStream) compresses sound into discrete tokens using residual vector quantization, roughly 12.5–75 tokens per second per codebook." },
    { term: "Audio-native model", definition: "A model that consumes audio directly as encoder embeddings or codec tokens and interleaves them with text tokens, instead of reading only a transcript." },
    { term: "ASR", definition: "Automatic speech recognition: converting speech to text (Whisper, Deepgram, AssemblyAI, gpt-4o-transcribe, etc.)." },
    { term: "VAD", definition: "Voice activity detection: a tiny model that marks which chunks contain speech so you can skip silence and cut turns at the right moment." },
    { term: "Endpointing", definition: "Deciding that the speaker has finished a turn, usually after 300–800 ms of silence combined with VAD." },
    { term: "Streaming", definition: "Returning partial transcripts or audio tokens while the input is still arriving, which is the only way to hit conversational latency." },
  ],
  concept: {
    analogy:
      "Think of a sound as a recipe being dictated over the phone. A **microphone and ADC** jot down the exact height of the pressure wave 16,000 times a second. A **spectrogram** is the same recording turned into a musical score: for each 10 ms slice, which low, mid and high notes are loud. An **encoder or codec** turns each slice of the score into a compact chord symbol (a token), and the LLM reads a stream of chord symbols next to the words. If you **transcribe first**, you throw the score away and hand the LLM typed lyrics only: you get the words but not whether the singer whispered, paused or panicked.",
    plain:
      "Models cannot hear continuous air pressure. The audio goes through a fixed pipeline: sample it, chop it into short overlapping frames, convert each frame into frequency energy (a spectrogram), then either feed those vectors into an audio encoder or compress them into discrete audio tokens. Those tokens sit in the same context window as text tokens. **Every second of audio becomes a predictable number of tokens**, so cost, context length and latency all scale with duration, not with how many words were spoken. You then choose whether to keep the sound itself (audio-native, preserves tone and timing) or convert it to text first (transcription, cheaper and inspectable).",
    precise:
      "Let x(t) be the pressure wave, sampled as x[n] = x(n/fs). A short-time Fourier transform over frames of length L (25 ms) with hop H (10 ms) yields magnitude spectra; a mel filterbank maps each spectrum to M bands (80 for Whisper) and log compression gives a spectrogram S ∈ R^{M×T} with T ≈ fs/H frames per second (100/s at 10 ms hop). Whisper's encoder consumes 30 s padded log-mel input (80 × 3000) and two stride-2/1 convolutions reduce it to 1500 positions of hidden states, so a 5-second clip still costs a full 30-second encoder pass. Audio-native chat models either use this style of continuous encoder or neural-codec tokens (RVQ; 75 tokens/s per codebook at 24 kHz) projected into the LLM embedding space. Batch ASR APIs bill per audio second/minute; audio-native APIs bill audio tokens (for example Gemini audio ≈ 32 tokens per second), so duration is the dominant cost driver in both.",
    internals: [
      {
        heading: "1. Sampling, framing and the raw numbers",
        body:
          "A 16 kHz, 16-bit, mono recording is 32 kB per second: about 1.92 MB per minute. The same minute at 48 kHz stereo 16-bit is 11.5 MB — six times larger — while carrying mostly the same speech. Speech models standardise on 16 kHz mono (Whisper resamples internally), and resampling is a low-pass filter: frequencies above 8 kHz are gone. That is fine for intelligibility, but it is why music and some fricatives lose brightness.\n\n| Format | Bytes per second | One minute |\n|---|---|---|\n| 16 kHz mono 16-bit PCM | 32,000 | 1.92 MB |\n| 44.1 kHz stereo 16-bit PCM | 176,400 | 10.6 MB |\n| MP3 128 kbps (compressed upload) | 16,000 | 0.96 MB |\n\nCompression reduces storage and upload time, not the duration billed by a model; the provider decodes it back to samples before inference.",
      },
      {
        heading: "2. Frames become a spectrogram, spectrogram becomes tokens",
        body:
          "At 16 kHz, a 25 ms window is 400 samples and a 10 ms hop is 160 samples. The FFT of each 400-sample window gives energy per frequency band; a mel filterbank groups those into 80 (Whisper-scale) or 128 bands, and a log turns loudness into a usable scale. The result is a grid with **80 rows and 100 columns per second**.\n\n- **Encoder-style audio model (Whisper, Gemini, gpt-4o audio):** conv/transformer layers turn the grid into vectors, a projector maps them into the LLM's embedding dimension, and they are interleaved with text token embeddings.\n- **Codec-style audio model (Moshi, many speech-to-speech systems):** a neural codec such as EnCodec quantises each 10–20 ms slice into a few discrete tokens (75 tokens/s per codebook at 24 kHz), so audio literally becomes a token stream the transformer predicts like text.\n\nEither way, a **second of audio is dozens of tokens** in the context window, not one token and not zero.",
      },
      {
        heading: "3. Cost is per second, not per word",
        body:
          "Two speakers can convey the same sentence in 2 seconds or 12 seconds. The model processes every frame of both, so the slow speaker costs six times more in audio tokens. Silence, hold music, dead air on a conference line and background noise are all frames too.\n\n1 minute of audio ≈ 32 audio tokens (Gemini API rate) to 1,500–4,500 encoder frames depending on model and stride, and providers price in audio tokens or audio seconds. Batch ASR is priced per minute (single-digit tenths of a cent to a few cents per minute depending on model); audio-native turns are priced per token and typically cost several times more per minute, which is why high-volume transcription pipelines still transcribe first.\n\nPractical rule: measure **effective audio seconds** (after VAD and trimming) and **words per second**; captioning a 60-minute meeting is cheap, sending 60 minutes to an audio-native model is not.",
      },
      {
        heading: "4. Why latency is a product feature",
        body:
          "Text chat tolerates 3–5 seconds to first token. A spoken conversation does not: natural turn-taking in human conversation is roughly 200–500 ms. A cascaded voice agent adds stages: endpointing silence (300–500 ms), final ASR (200–500 ms), LLM first token (200–600 ms), TTS first audio (150–400 ms), plus network. Sequential, non-streamed stages easily total 2–4 seconds and feel broken.\n\nFixes: stream **every** stage, start the LLM from a partial/near-final transcript and correct if needed, stream TTS sentence by sentence, pre-warm connections, play an earcon or filler only if latency exceeds budget, and support **barge-in** (cancel LLM/TTS when the caller starts speaking). Measure p50 and p95 **time to first audio**, not just ASR accuracy.",
      },
    ],
  },
  animations: [
    {
      title: "From pressure wave to audio tokens",
      nodes: [
        { id: "mic", label: "Microphone", sub: "air pressure → voltage", icon: "user" },
        { id: "adc", label: "ADC + framing", sub: "16 kHz · 25 ms / 10 ms hop", icon: "code" },
        { id: "mel", label: "Log-mel / codec", sub: "80 bins × 100 frames/s", icon: "chart" },
        { id: "enc", label: "Audio encoder", sub: "frames → vectors / tokens", icon: "brain" },
        { id: "llm", label: "Transformer", sub: "audio + text in one context", icon: "llm" },
        { id: "out", label: "Text answer", sub: "tokens out", icon: "doc" },
      ],
      steps: [
        { from: "mic", to: "adc", label: "Sample the wave 16,000×/s", detail: "An analog-to-digital converter records pressure at fixed intervals. 16-bit adds 32 kB of raw audio per second. Frequencies above 8 kHz are filtered out before sampling (Nyquist)." },
        { from: "adc", to: "adc", label: "Frame: 25 ms window, 10 ms hop", detail: "Each 400-sample window is analysed, then the window slides 160 samples. That yields 100 frames for every second of audio, including silence." },
        { from: "adc", to: "mel", label: "FFT + mel filterbank + log", detail: "The spectrum of each frame is grouped into 80 mel bands and log-compressed. One second of speech becomes an 80 × 100 log-mel picture." },
        { from: "mel", to: "enc", label: "Encode frames into token-like vectors", detail: "Whisper-style encoders run convolutions + transformer layers and emit one vector per ~20 ms; codec-style models quantise frames into discrete tokens (dozens per second)." },
        { from: "enc", to: "llm", label: "Project into the LLM's embedding space", detail: "A small projector maps the encoder output to the same dimension as text token embeddings, so audio sits inside the same context window as the prompt." },
        { from: "llm", to: "llm", label: "Attend across sound and words", detail: "Every second of audio is in the context, so the model can use tone, pauses and emphasis — if the audio tokens were kept rather than replaced by a transcript." },
        { from: "llm", to: "out", label: "Decode the answer", detail: "The LLM emits text tokens the usual way. Max tokens, temperature and hallucination all behave as in text, and input token usage includes the audio." },
      ],
    },
    {
      title: "Realtime voice loop and its latency budget",
      nodes: [
        { id: "caller", label: "Caller", sub: "speech + barge-in", icon: "user" },
        { id: "vad", label: "VAD + endpointing", sub: "end of turn", icon: "shield" },
        { id: "asr", label: "Streaming ASR", sub: "partial + final text", icon: "brain" },
        { id: "llm", label: "LLM", sub: "streamed response", icon: "llm" },
        { id: "tts", label: "Streaming TTS", sub: "first audio chunk", icon: "tool" },
        { id: "out", label: "Audio out", sub: "telephony / WebRTC", icon: "queue" },
      ],
      steps: [
        { from: "caller", to: "vad", label: "Speech starts; audio streams continuously", detail: "Audio chunks (e.g. 20 ms of PCM) flow over a WebSocket or WebRTC. VAD marks speech versus silence so silence is not sent to ASR." },
        { from: "vad", to: "asr", label: "Partials arrive while the caller talks", detail: "Streaming ASR emits interim hypotheses every 100–300 ms. These are cheap to compute but not stable enough for a final answer." },
        { from: "vad", to: "vad", label: "Endpoint: 300–500 ms of silence", detail: "This hangover alone costs 0.3–0.5 s of perceived latency. Too short cuts the caller off; too long feels sluggish." },
        { from: "asr", to: "llm", label: "Final transcript → prompt", detail: "The stable transcript plus recent dialogue history goes to the LLM. Time to first token is typically 200–600 ms depending on model size and load." },
        { from: "llm", to: "llm", label: "Stream the first sentence", detail: "Do not wait for the whole answer. As soon as a sentence boundary appears, hand it to TTS." },
        { from: "llm", to: "tts", label: "Synthesise chunk 1", detail: "Streaming TTS returns first audio in roughly 150–400 ms, then keeps synthesising while the LLM finishes." },
        { from: "tts", to: "out", label: "Play to caller", detail: "Streamed audio frames reach the caller. Well-engineered loops land around 0.8–1.5 s from end of speech to first audio — noticeably slower than a human reply but acceptable." },
        { from: "out", to: "vad", label: "Caller interrupts (barge-in)", detail: "VAD detects new speech, immediately cancels the in-flight LLM and TTS tasks, stops playback and starts a new turn. Without this, callers talk over the bot and the bot keeps talking." },
      ],
    },
  ],
  codeExamples: [
    {
      title: "1. Inspect and normalise audio with ffmpeg",
      language: "bash",
      code: `# Inspect duration, sample rate, channels and codec
ffprobe -v error -show_entries format=duration,size,bit_rate \\
  -show_entries stream=codec_name,sample_rate,channels \\
  -of default=noprint_wrappers=1 voicemail.m4a

# Normalise to what speech models expect: 16 kHz, mono, 16-bit PCM WAV
ffmpeg -y -i voicemail.m4a -ac 1 -ar 16000 -c:a pcm_s16le voicemail_16k.wav

# Trim the first 30 seconds for quick experiments or fixed API windows
ffmpeg -y -ss 0 -t 30 -i voicemail_16k.wav clip_30s.wav`,
      explanation:
        "Check the source before you send it anywhere: a 48 kHz stereo file is six times larger than 16 kHz mono and can push you past upload limits or trigger unpredictable provider resampling. Converting to 16 kHz mono makes size and cost predictable: **32 kB per second**, so a 10-minute call is about 19.2 MB of WAV, or under 1 MB as compressed upload.",
      output: "codec_name=aac\nsample_rate=44100\nchannels=2\nduration=185.400000\nsize=2981234",
    },
    {
      title: "2. Compute a log-mel spectrogram and count frames",
      language: "python",
      code: `# uv add numpy librosa soundfile
import librosa
import numpy as np

y, sr = librosa.load("voicemail_16k.wav", sr=16000, mono=True)
print(f"duration {len(y) / sr:.1f}s, samples {len(y):,}, sr {sr}")

frame, hop = 400, 160                    # 25 ms window, 10 ms hop at 16 kHz
S = librosa.feature.melspectrogram(
    y=y, sr=sr, n_fft=512, win_length=frame, hop_length=hop,
    n_mels=80, fmin=0, fmax=8000,
)
log_mel = librosa.power_to_db(S, ref=np.max)
print("frames per second:", sr // hop)        # 100/s
print("log-mel shape:", log_mel.shape)        # (80, frames)

# How much of the clip is actually speech? A crude energy-based VAD.
frame_energy = S.mean(axis=0)
speech_ratio = float((frame_energy > frame_energy.max() * 0.01).mean())
print(f"speech-like frames: {speech_ratio:.0%}")
print(f"padded to Whisper 30 s: {int(30 * (sr // hop))} frames regardless of length")`,
      explanation:
        "This is the exact representation a Whisper-style encoder consumes: 80 mel bands per frame, 100 frames per second, log-compressed. The last two lines show why cost is a duration question: the tensor has a column for every 10 ms, and a fixed-window model pads short clips up to 30 seconds (3000 frames) anyway. The crude speech ratio hints at how much silence a VAD could remove before you pay for it.",
      output: "duration 8.0s, samples 128,000, sr 16000\nframes per second: 100\nlog-mel shape: (80, 801)\nspeech-like frames: 72%\npadded to Whisper 30 s: 3000 frames regardless of length",
    },
    {
      title: "3. Transcribe with VAD and stream segments",
      language: "python",
      code: `# uv add faster-whisper
import time
from faster_whisper import WhisperModel

model = WhisperModel("small.en", device="cpu", compute_type="int8")
t0 = time.perf_counter()
segments, info = model.transcribe(
    "voicemail_16k.wav",
    beam_size=5,
    vad_filter=True,                              # skip silence, avoid hallucinations
    vad_parameters={"min_silence_duration_ms": 500},
)
print(f"lang={info.language} p={info.language_probability:.2f} audio={info.duration:.1f}s")
for seg in segments:                               # generator: decodes incrementally
    print(f"[{seg.start:5.2f} → {seg.end:5.2f}] {seg.text.strip()}")
print(f"wall clock {time.perf_counter() - t0:.2f}s")`,
      explanation:
        "`vad_filter=True` removes silence before decoding, which both speeds up the pass and prevents Whisper's well-known habit of inventing boilerplate subtitles on silence. `segments` is a generator, so you receive text as decoding progresses rather than after the whole file. Opening the file before sending it is the cheap pipeline path: you now have searchable, inspectable text for every second of audio.",
      output: "lang=en p=0.99 audio=8.0s\n[ 0.00 → 3.20] Remind me to send the revised invoice to Priya before Friday.\n[ 3.90 → 7.80] The number is four two seven, one eight one.\nwall clock 1.35s",
    },
    {
      title: "4. Transcribe-then-prompt vs audio-native, side by side",
      language: "python",
      code: `# uv add openai
import base64
import time
from openai import OpenAI

client = OpenAI()
path = "voicemail_16k.wav"
audio_b64 = base64.b64encode(open(path, "rb").read()).decode()

# A) Pipeline: speech → text → text LLM. Cheap, searchable, tone is gone.
with open(path, "rb") as f:
    tr = client.audio.transcriptions.create(model="whisper-1", file=f)
print("TRANSCRIPT:", tr.text)

# B) Audio-native: the sound itself becomes tokens in the context window.
t0 = time.perf_counter()
resp = client.chat.completions.create(
    model="gpt-4o-audio-preview",       # any current audio-capable model
    modalities=["text"],
    messages=[{
        "role": "user",
        "content": [
            {"type": "text", "text": "How did the caller sound (calm, rushed, upset)? Quote evidence."},
            {"type": "input_audio", "input_audio": {"data": audio_b64, "format": "wav"}},
        ],
    }],
)
print("AUDIO-NATIVE:", resp.choices[0].message.content)
print("prompt tokens:", resp.usage.prompt_tokens,
      "| audio tokens:", resp.usage.prompt_tokens_details.audio_tokens)
print(f"latency {time.perf_counter() - t0:.2f}s")`,
      explanation:
        "Both calls take the same bytes but pay for them differently. The transcription API returns text and bills per audio minute; the audio-native call converts the clip into audio tokens (visible in `usage`) and can comment on pace, emphasis and pitch because those features survived. Use the pipeline when you need cheap, searchable text; use audio-native when the question is about **how** something was said, or when waiting for a separate ASR hop would break your latency budget.",
      output: "TRANSCRIPT: Remind me to send the revised invoice to Priya before Friday. The number is four two seven, one eight one.\nAUDIO-NATIVE: The caller sounds rushed but not angry. The pace quickens noticeably on \"before Friday\", and \"Priya\" is emphasised; there is a short sigh before the number. Tone reads as mildly stressed.\nprompt tokens: 412 | audio tokens: 398\nlatency 1.42s",
    },
  ],
  gotchas: [
    { title: "Silence is not free", body: "Audio-native models bill every second, including hold music and dead air. A 45-minute conference line with 35 minutes of silence costs the same as 45 minutes of speech. Run VAD or trim before sending, and record **effective speech minutes** as a metric." },
    { title: "Whisper's fixed 30-second window", body: "Whisper pads every input to 30 s and splits longer audio into 30 s windows. A 3-second clip costs almost the same encoder compute as a 30-second one, and naive wrappers can leave seam errors at the 30 s boundary. Chunk on silence (VAD) rather than at arbitrary timestamps." },
    { title: "Hallucinated text on silence or noise", body: "Whisper-family models sometimes output 'Thank you for watching', 'Subscribe to my channel' or repeated tokens on silence, music or heavy noise. Keep VAD on, set a no-speech threshold, and never trust a transcript from an all-noise segment. Cross-check segments with very low speech probability." },
    { title: "Treating the transcript as the conversation", body: "A transcript keeps words and rough order only. It loses tone, sarcasm, emphasis, hesitation, overlapping speakers and timing. If your feature is 'detect frustration' or 'who interrupted whom', a transcript-only pipeline will confidently answer from the wrong signal; use audio-native or add diarisation, timing and prosody features." },
    { title: "Serial, non-streamed voice stages", body: "ASR waits for silence, then runs to completion, then the LLM finishes, then TTS starts: each stage adds 0.5–2 s and users hear dead air. Stream partial transcripts, stream LLM tokens into sentence chunks, stream TTS, and measure p95 end-of-turn to first audio. Also make sure a blocking call (sync HTTP, `time.sleep`) does not stall the realtime event loop." },
    { title: "Barge-in that does not actually cancel", body: "Detecting the caller's voice is not enough: you must cancel the in-flight LLM stream and TTS playback and discard their remaining output, or the bot talks over the caller and then replies to stale text. Tag each turn with an id and drop chunks from cancelled turns." },
  ],
  productionReality:
    "**Typical failures:** a 45-minute call upload fails the API's file-size limit; a voicemail is transcribed into 'Thanks for watching'; a support bot takes 3.5 seconds per turn because stages are not streamed; a recording at 48 kHz stereo costs six times more to upload than necessary; frustration detection built on transcripts returns nonsense; the bot keeps talking over callers because TTS was not cancelled on barge-in.\n\n**How to diagnose:** log **audio seconds received**, **speech seconds after VAD**, **sample rate/channels/codec**, **ASR model and WER on a small labelled set**, **partial vs final transcript timing**, **per-stage latency** (endpoint → ASR final → LLM first token → TTS first audio), and token usage broken down by audio vs text. Compare transcript against audio-native answers on a 20-clip set with obvious moods. When a word is wrong, listen to the clip; when a turn is slow, look at which stage waited on another.",
  tradeoffs: [
    { option: "Transcribe-then-prompt (batch or streaming)", pros: "Cheapest per minute; transcript is searchable, auditable, redactable and reusable; works with any text LLM; easy to unit-test", cons: "Tone, overlap, emphasis and timing are gone; errors from ASR propagate; an extra stage adds latency unless streamed", useWhen: "Meetings, voicemail summaries, podcasts, search over call recordings, any task whose answer lives in the words" },
    { option: "Streaming ASR → text LLM → streaming TTS", pros: "Full control over each component and vendor; text transcript available for guardrails and audit; can mix models per task", cons: "Three-plus stages to orchestrate; latency adds up; error compounds; barge-in and echo cancellation are real engineering", useWhen: "Voice bots that need tool calls, structured logic, compliance logging or a specific text LLM" },
    { option: "Audio-native realtime model", pros: "Preserves tone, pace and emotion; direct speech-to-speech removes the ASR→LLM→TTS serial chain; simpler orchestration for natural conversation", cons: "Highest token cost per minute; harder to inspect/guardrail (no transcript unless generated); vendor lock-in; tool calling can be less deterministic", useWhen: "Natural conversation, emotion-aware triage, low-latency voice UX, or questions about how something was said" },
    { option: "On-device tiny ASR / KWS (see M12.12)", pros: "Works offline, zero marginal cost, audio never leaves the device, instant wake-word response", cons: "Lower accuracy on accents/noise; battery and memory limits; larger app download; model update overhead", useWhen: "Wake words, dictation, offline notes, privacy-sensitive snippets; hand hard audio to the cloud" },
  ],
  interview: [
    { level: "basic", q: "Why do speech models usually take 16 kHz mono audio?", a: "Human speech energy that matters for intelligibility is mostly below 8 kHz, and 16 kHz sampling captures up to 8 kHz by Nyquist. Speech models are trained on that format, so handing them 48 kHz stereo either costs 6× the bytes and gets resampled anyway or introduces distribution mismatch. Standardising to 16 kHz mono 16-bit PCM makes cost predictable: 32 kB/s, 1.92 MB/min." },
    { level: "basic", q: "What is a spectrogram and why is it the input to an audio model?", a: "It is a time × frequency map: slice audio into 25 ms frames every 10 ms, take an FFT of each frame, group frequencies with a mel filterbank, and log-compress the magnitudes. Each frame becomes one column of 80 energy values. It preserves when energy appears in each frequency band (formants, fricatives, pitch) while shrinking raw samples into a compact sequence a conv/transformer encoder can read." },
    { level: "basic", q: "Why do we say audio cost is per second rather than per word?", a: "Every second of audio becomes a fixed number of frames or audio tokens regardless of how many words it contains. A slow speaker, a pause, hold music or silence all produce frames and are billed. Two clips with the same 20 words can differ in cost by 5× if one is 4 seconds and the other 20 seconds. Contradicts the text habit where cost scales with tokens/words." },
    { level: "intermediate", q: "Compare transcribe-then-prompt with an audio-native model. When do you choose each?", a: "**Transcribe-then-prompt** converts audio to text with ASR and sends text to a text LLM. It is much cheaper per minute, gives you inspectable searchable text you can redact and index, and lets you use any text model; but tone, emphasis, overlapping speakers and timing are discarded before the LLM sees anything. Choose it for meetings, voicemail summaries, call-centre search and bulk transcription. **Audio-native** puts the sound (via encoder or codec tokens) directly in the LLM context, so it can hear tone, pace and emotion and avoids an ASR hop. It costs more per minute and is harder to audit. Choose it for emotion-aware triage, 'why did the customer sound upset?', or low-latency natural voice agents. Hybrid is common: transcribe for search, route flagged calls to audio-native." },
    { level: "intermediate", q: "What does a transcript discard, and how would you recover some of it?", a: "It discards prosody (pitch, pace, stress), tone and emotion, volume, hesitation and fillers, pauses and timing, overlapping speakers and who interrupted whom, and non-verbal sounds like sighs or laughter. Recovery: for simple features use timing and speaker labels from word timestamps and diarisation; for pitch/energy add prosody features; for questions about how something was said, send audio natively or run a dedicated emotion/prosody model. Do not ask a text LLM to infer mood it never received." },
    { level: "intermediate", q: "Why is audio latency-sensitive, and what is a realistic budget for a voice agent?", a: "Conversation turn-taking in humans is roughly 200–500 ms, so delays above ~1 s feel like the bot is slow or broken. Budget from the end of the caller's speech: endpointing 300–500 ms, final ASR 200–500 ms, LLM first token 200–600 ms, TTS first audio 150–400 ms, plus network. That is ~0.8–1.5 s if everything is streamed; 2–4 s if stages run sequentially to completion. Target p95 time to first audio under ~1.5 s for a snappy agent, and shorter if the UX allows (e.g. pre-recorded acknowledgements)." },
    { level: "intermediate", q: "Where does speech recognition break, and what do you do about each?", a: "**Accents and dialects:** WER jumps; evaluate per accent on your own data and fine-tune or pick a stronger model. **Code-switching:** multilingual models mislabel the language per word; enable multilingual decoding and pass the whole transcript to a multilingual LLM. **Domain jargon and names:** add custom vocabulary/boosting or post-process with a domain glossary. **Poor microphones and noise:** KWS/VAD threshold, noise suppression, band-pass filtering, prefer ASR models trained on noisy telephony. **Long silences:** Whisper hallucinates; VAD with no-speech detection. **Overlapping speech:** use diarisation or audio-native models, or accept that the transcript merges speakers." },
    { level: "intermediate", q: "How would you process a 45-minute customer support call recording cheaply and reliably?", a: "Normalise to 16 kHz mono, run VAD to skip silence and music, chunk at silence points into ≤30 s segments, and transcribe with a batch ASR model (concurrency-limited, retries with backoff). Store the transcript with word/segment timestamps and speaker diarisation. Run the LLM over the transcript for summary, topics and QA. If mood or escalation matters, run an audio-native model only on flagged segments (or extract prosody features) instead of paying for all 45 minutes. Track audio seconds, speech seconds, WER on a labelled sample and cost per call." },
    { level: "advanced", q: "Design a real-time support voice agent with p95 time-to-first-audio under 1.5 seconds. What are the hard parts?", a: "Architecture: realtime transport (WebRTC or WebSocket with 20 ms PCM frames), client-side or server-side VAD, streaming ASR with partials, a fast LLM with tool calls, streaming TTS, and a turn manager that tags utterances and supports barge-in. Hard parts: (1) **endpointing** — 300–500 ms silence is a big chunk of the budget and too-short thresholds cut callers off; tune with real audio; (2) **streaming everywhere** — wait for partials or near-final ASR, stream LLM tokens, send sentence chunks to TTS immediately; (3) **cancellation** — on barge-in, cancel LLM and TTS, discard stale chunks by turn id, stop playback; (4) **echo and noise** — TTS audio must not be picked up by the mic; use AEC or half-duplex handling; (5) **tool latency** — run lookups in parallel and speak a filler only if the tool is slow; (6) **measurement** — instrument each stage, track p50/p95 time to first audio, WER, task success and cost per call; (7) **fallbacks** — model timeouts, retry, hand off to a human. Also log transcripts for audit and apply guardrails to both text output and tool arguments." },
    { level: "advanced", q: "When is an audio-native model the wrong choice, and how would you evaluate whether it is worth it?", a: "Wrong choice when the answer lives entirely in the words and volume is high (bulk transcription, compliance search), when you need a cheap auditable transcript for every second, when the provider's audio model is unavailable in your region or lacks tool-calling guarantees, or when per-minute cost dwarfs value. To evaluate, build a 30–100 clip labelled set with the real task metric (transcript WER, answer accuracy, emotion classification, task success), and compare pipeline vs audio-native on accuracy, p95 latency, cost per interaction and failure categories. Audio-native should win on questions that depend on non-text signal or on latency; if it does not, ship the pipeline and route only hard/flagged clips to the audio model." },
  ],
  quiz: [
    { q: "Approximately how large is one minute of 16 kHz, 16-bit, mono PCM audio?", options: ["192 kB", "1.92 MB", "11.5 MB", "96 kB"], answer: 1, explain: "16,000 samples/s × 2 bytes = 32 kB/s; × 60 s = 1.92 MB. It is 11.5 MB at 48 kHz stereo." },
    { q: "A 10 ms hop at a 16 kHz sample rate produces how many frames per second before any model stride?", options: ["16", "100", "160", "1,000"], answer: 1, explain: "1000 ms / 10 ms = 100 frames per second, i.e. one frame per hop." },
    { q: "Which question requires an audio-native model rather than a transcript-only pipeline?", options: ["What is the invoice number?", "Was the customer irritated or calm?", "Summarise the three action items.", "What date did the caller mention?"], answer: 1, explain: "Emotion lives in tone, pace and emphasis, which a transcript discards." },
    { q: "What is the main reason to run VAD before an audio-native or ASR call?", options: ["It improves the sample rate", "It removes silence/noise so you do not pay for or decode frames that contain no speech", "It translates the audio", "It increases the bit depth"], answer: 1, explain: "Cost and compute scale with duration; silence is billed and can trigger ASR hallucinations." },
    { q: "Why does a 5-second clip cost almost as much encoder compute as a 30-second clip in a Whisper-style model?", options: ["The model pads/trims every input to a fixed 30-second window", "Short audio is upsampled to 48 kHz", "Whisper runs twice for short clips", "Audio is charged per word"], answer: 0, explain: "Whisper's input is a fixed 30 s log-mel window, padded if shorter and split if longer." },
    { q: "Which change most directly reduces a voice agent's end-of-turn-to-first-audio latency?", options: ["Increasing the TTS sample rate to 48 kHz", "Waiting for the full LLM answer before calling TTS", "Streaming LLM output into TTS sentence by sentence", "Transcribing the full answer for logs first"], answer: 2, explain: "Streaming lets TTS start on the first sentence while the LLM generates the rest; waiting for the full answer serialises the two stages." },
  ],
  cheatsheet: [
    { k: "Normalise audio", v: "ffmpeg -i in.m4a -ac 1 -ar 16000 -c:a pcm_s16le out.wav" },
    { k: "Raw size", v: "16 kHz mono 16-bit = 32 kB/s = 1.92 MB/min; 48 kHz stereo = 6× that" },
    { k: "Frames", v: "25 ms window / 10 ms hop at 16 kHz = 400-sample window, 160-sample hop, 100 frames/s" },
    { k: "Whisper input", v: "30 s fixed window, 80 log-mel bins × 3000 frames; conv stride 2 → 1500 positions" },
    { k: "Audio tokens", v: "audio-native token rates vary: codecs ~12.5–75/s per codebook; Gemini audio ≈ 32 tokens/s; check usage details" },
    { k: "ASR defence", v: "VAD first (skip silence), chunk on silence ≤ 30 s, low speech-probability filter" },
    { k: "Tone question", v: "audio-native or prosody features; transcripts drop tone, overlap, emphasis, timing" },
    { k: "Voice latency budget", v: "endpoint 0.3–0.5 s + ASR 0.2–0.5 s + LLM TTFT 0.2–0.6 s + TTS first chunk 0.15–0.4 s ≈ 0.8–1.5 s if streamed" },
    { k: "Stream everything", v: "partial ASR → LLM tokens → sentence chunks to TTS; never wait for full completions" },
    { k: "Barge-in", v: "VAD detects caller speech → cancel LLM+TTS tasks by turn id → stop playback" },
    { k: "Breakages", v: "accents, code-switching, jargon → domain lexicon/boosting or fine-tune; noise → better mic/VAD; long silence → hallucination" },
    { k: "Metrics to log", v: "audio seconds, speech seconds after VAD, WER, per-stage latency p50/p95, audio tokens, cost per call" },
  ],
  commonWrongAnswers: [
    { wrong: "\"Audio costs the same as text because it is just another input.\"", right: "Every second of audio expands into many frames/tokens, and silence counts. Cost scales with duration, not with words or content." },
    { wrong: "\"A transcript captures the conversation; I can run sentiment analysis on it.\"", right: "A transcript keeps words and rough order only. Tone, emphasis, hesitation, interruption and timing are gone; use audio-native or prosody/diarisation features for those." },
    { wrong: "\"Streaming ASR is enough to make a voice agent fast.\"", right: "You must stream the whole chain (ASR → LLM → TTS), keep endpointing short but safe, and cancel work on barge-in; one non-streamed stage adds hundreds of milliseconds to seconds." },
    { wrong: "\"If I send 48 kHz stereo WAV, the model hears better.\"", right: "Speech encoders are trained on 16 kHz mono and resample anyway; the extra bytes add upload time and can trigger mismatched preprocessing." },
  ],
  topicNotes: {
    "Waveform to spectrogram to tokens":
      "A microphone turns air pressure into a waveform; an ADC samples it at a fixed rate (16 kHz for speech), and a frame/hop split (25 ms window, 10 ms hop) turns it into ~100 frames per second. Each frame's FFT energy is grouped into 80 mel bands and log-compressed into a log-mel spectrogram. A convolutional/transformer audio encoder then maps frames to vectors (or a neural codec maps them to discrete tokens), which a projector places into the LLM's embedding space alongside text tokens.\n\n```python\n# shape sanity check: 80 mel bins × 100 frames for every second of audio\nframes_per_sec = 16000 // 160      # hop = 160 samples = 10 ms\nmel_shape = (80, frames_per_sec)   # one second\n```",
    "Cost per second, not per word":
      "Because the unit of audio input is the frame or audio token, every second of duration produces a roughly fixed amount of input regardless of how many words were spoken. A 10-second clip and a 30-second clip of the same sentence differ 3× in cost, and silence, hold music and background noise are billed too. Provider pricing differs (batch ASR per minute vs audio-native per audio token), so compute **effective speech seconds after VAD** and compare cost per successful interaction, not per word. A 45-minute call is cheap to transcribe and expensive to send to an audio-native model.",
    "Transcribe-then-prompt vs audio-native":
      "The pipeline converts speech to text first (cheap, searchable, auditable, works with any text LLM) but loses every non-verbal signal. The audio-native path feeds the sound itself as tokens to the model, so tone, pace and emphasis remain available and there is no separate ASR hop. Audio-native costs more per minute, is harder to guardrail (you may need to generate a transcript anyway), and ties you to a vendor's audio model. Choose based on where the answer lives: if it is in the words, transcribe; if it is in how they were said, or the ASR hop breaks latency, go audio-native.",
    "What a transcript discards":
      "Transcription keeps the words (with some errors) and approximate order, and throws away everything paralinguistic: pitch, loudness, pace, emphasis, emotion, sarcasm, sighs and laughter, hesitation, pauses, and overlapping speakers. It also flattens timing, so you cannot tell who interrupted whom or how long the caller waited. If a feature needs those, do not infer them from text; use an audio-native model, add diarisation and word timestamps, or compute prosody features (pitch/energy) directly from the waveform.",
    "Why audio is latency-sensitive":
      "Conversation runs on tight turn-taking (humans respond in ~200–500 ms); a text-chat pause of several seconds feels broken when spoken. A cascaded voice agent pays endpointing (waiting for 300–500 ms of silence), final ASR, LLM time to first token and TTS time to first audio, so a serial implementation easily reaches 2–4 seconds. Streaming every stage, handing sentence chunks to TTS as the LLM generates them, pre-warming connections and cancelling work on barge-in gets a good loop to roughly 0.8–1.5 seconds. Optimise p95, not the average.",
    "Where speech recognition breaks":
      "WER rises sharply with strong accents, dialect, code-switching, domain jargon or names, poor microphones, background noise, overlapping speech and long silences (Whisper-style models sometimes hallucinate boilerplate text). Fixes include dropping or flagging low-confidence segments, VAD before decoding, custom vocabulary or keyword boosting, choosing a multilingual or telephony-trained model, and testing WER per accent/noise bucket on your own audio. For code-switching or overlap, keep audio-native or diarisation in the loop rather than assuming a clean text stream.",
  },
  videos: [
    { id: "BjRVS2wTtcA", note: "Refresher on the transformer that consumes audio tokens: what happens after frames/embeddings enter self-attention." },
    { id: "FtsMOzlwxws", note: "How transformer inference works: useful for understanding why streaming and time-to-first-token dominate voice latency." },
    { id: "nA9Ze8v4yt0", note: "Tracing multimodal LLM calls: how to see audio/image inputs, token usage and per-stage latency in a real pipeline." },
    { id: "0FjtD6AQNgM", note: "Troubleshooting multimodal search applications: debugging when one modality silently dominates or breaks retrieval." },
    { id: "N-PW7ll-T7w", note: "A hands-on transcription-and-summarisation project: see a batched speech pipeline built end to end." },
  ],
  practice: {
    title: "Build and measure a 'how did they sound?' audio pipeline",
    steps: [
      "Record or download three 20–40 second clips: one calm voicemail with a number in it, one clearly frustrated or rushed complaint, and one clip with 15 seconds of silence or noise around the speech.",
      "Normalise each clip to 16 kHz mono WAV with ffmpeg and record its duration and raw size; compute a log-mel spectrogram and print the frame count and the speech ratio.",
      "Transcribe each clip with a VAD-enabled ASR model, save the transcript with timestamps, and measure wall-clock latency and estimated cost per minute.",
      "Send each clip to an audio-native model asking (a) for a summary and (b) for the speaker's mood with quoted evidence. Record input tokens, audio tokens, latency and cost.",
      "Run the transcript through a text LLM with the same mood question to prove what is lost, and build a four-row comparison table (method × mood accuracy, latency, cost, auditability).",
      "Write a decision rule: which method you would use for bulk voicemail summaries and which for escalation triage, and at what monthly volume the audio-native path stops paying for itself.",
    ],
    stretch: [
      "Add a realtime WebSocket prototype that streams 20 ms PCM chunks, emits partial transcripts and cancels the LLM/TTS tasks when you start speaking.",
      "Measure how much silence VAD removed across the clips and estimate the monthly saving on 10,000 calls.",
    ],
  },
};
