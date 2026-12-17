export default {
  summary:
    'Turn speech into text you can trust (Whisper-style transcription with timestamps, diarization and WER) and text back into natural speech (Kokoro-style TTS with voice, prosody, pronunciation and streaming), and know where each step loses accuracy and time.',
  difficulty: 'intermediate',
  estMinutes: 120,
  whyInterviewersAsk: [
    'Voice features (meeting notes, call analytics, voice agents) are now a common product ask, and they all start with a transcript.',
    'Interviewers want to hear that a transcript is a noisy measurement with timestamps and confidence, not clean ground truth.',
    'Knowing WER, diarization and pronunciation control separates people who have shipped audio from people who ran a demo.',
    'Hosted vs local speech models is a classic cost / privacy / latency trade-off question.',
  ],
  keyTerms: [
    { term: 'ASR / STT', definition: 'Automatic speech recognition, also called speech-to-text: audio in, text (plus timing) out.' },
    { term: 'TTS', definition: 'Text-to-speech: text in, a waveform of sampled audio out, in a chosen voice.' },
    { term: 'Segment', definition: 'A chunk of transcript (usually a phrase or sentence) with a start time, end time and confidence signals.' },
    { term: 'Word timestamps', definition: 'Start/end time for every word, so you can align text to audio, cut clips or build subtitles.' },
    { term: 'Diarization', definition: '"Who spoke when": splitting audio into speaker turns labelled SPEAKER_00, SPEAKER_01 and so on.' },
    { term: 'WER', definition: 'Word error rate = (substitutions + deletions + insertions) / words in the reference transcript.' },
    { term: 'Prosody', definition: 'The music of speech: pace, pitch, pauses and emphasis.' },
    { term: 'G2P', definition: 'Grapheme-to-phoneme: converting spelling into pronunciation symbols before synthesis. Most mispronunciations happen here.' },
    { term: 'Sample rate', definition: 'Audio samples per second. Whisper works at 16 kHz mono; Kokoro outputs 24 kHz.' },
    { term: 'Time to first audio', definition: 'Delay from sending text to hearing the first sound. The number users actually feel in TTS.' },
  ],
  concept: {
    analogy:
      'Think of a **court stenographer** and a **newsreader**. The stenographer (STT) listens and writes down what was said, marking the time and who said it, and sometimes writes "[inaudible]" or guesses a name wrong. The newsreader (TTS) is handed a script and reads it aloud in a particular voice; if the script says "Dr. Iyer, 3/4 of AWS", they need to know how to say it. Your app sits between them, and each one makes its own kind of mistake.',
    plain:
      'Speech-to-text turns a recording into **text with timing**: segments, optional word timestamps and signals about how sure the model was. It gets worse with accents, mixed languages, noise and bad microphones, and it does not know who is speaking (that is a separate step called diarization). Text-to-speech does the reverse: it turns text into an **audio waveform** in a voice you pick. The hard parts are sounding natural (prosody), saying names and numbers correctly, and starting to talk quickly (streaming).',
    precise:
      'Whisper is an encoder-decoder Transformer trained on ~680k hours of weakly supervised multilingual audio. It converts 16 kHz audio into 30-second log-Mel spectrogram windows, encodes them, and autoregressively decodes text tokens interleaved with special timestamp tokens. Per segment it exposes `avg_logprob`, `no_speech_prob` and `compression_ratio`, which are the main confidence/hallucination signals. TTS models such as Kokoro (82M parameters, StyleTTS2-style architecture with an iSTFTNet vocoder) run text normalisation → G2P (phonemes via the Misaki library) → an acoustic model conditioned on a voice style vector → a vocoder that emits 24 kHz PCM samples.',
    internals: [
      {
        heading: '1. The STT pipeline end to end',
        body:
          '```text\nfile/mic → decode (ffmpeg) → resample 16 kHz mono → VAD (drop silence)\n  → 30 s windows → log-Mel spectrogram → encoder → decoder (text + timestamp tokens)\n  → segments [{start, end, text, avg_logprob, no_speech_prob}] → (optional) word alignment\n  → (optional) diarization merge → normalised transcript\n```\n\nEvery arrow is a place to lose quality: bad resampling, VAD clipping the first syllable, a window boundary cutting a word, or alignment drifting on long files.',
      },
      {
        heading: '2. Reading the confidence signals',
        body:
          '| Signal | What it means | Typical rule |\n|---|---|---|\n| `no_speech_prob` | Probability the window is silence/noise | > 0.6 and low logprob → drop segment |\n| `avg_logprob` | Mean token log-probability | < -1.0 → low confidence, flag for review |\n| `compression_ratio` | How repetitive the text is (gzip ratio) | > 2.4 → probable repetition hallucination |\n| word `probability` | Per-word confidence (faster-whisper, whisper word timestamps) | < 0.5 → highlight in UI |\n\nThese are **heuristics**, not calibrated probabilities. Tune thresholds on your own audio.',
      },
      {
        heading: '3. The TTS pipeline end to end',
        body:
          '```text\ntext → normalise ("Rs 2,500" → "two thousand five hundred rupees")\n  → split into sentences/chunks → G2P (phonemes) → acoustic model + voice embedding\n  → vocoder → PCM float32 @ 24 kHz → encode (wav/mp3/opus) or stream raw PCM\n```\n\nNormalisation and G2P decide *what* is said; the acoustic model and voice decide *how* it sounds. Fix pronunciation bugs at the earliest stage that can fix them.',
      },
      {
        heading: '4. Where time goes',
        body:
          'Batch STT on a GPU runs many times faster than real time (an hour of audio in a minute or two with faster-whisper large-v3 on a modern GPU); on CPU, small/int8 models are roughly real time or a few times faster. TTS latency is dominated by **time to first audio**: generating the first sentence, not the whole paragraph. That is why both directions stream in interactive products.',
      },
    ],
  },
  animations: [
    {
      title: 'From a recording to a speaker-labelled transcript',
      nodes: [
        { id: 'audio', label: 'Recording', sub: 'mp3 / wav / mic', icon: 'user' },
        { id: 'prep', label: 'Pre-process', sub: 'ffmpeg 16 kHz + VAD', icon: 'tool' },
        { id: 'asr', label: 'Whisper', sub: 'segments + words', icon: 'llm' },
        { id: 'diar', label: 'Diarization', sub: 'pyannote', icon: 'brain' },
        { id: 'out', label: 'Transcript', sub: 'JSON + SRT', icon: 'doc' },
      ],
      steps: [
        { from: 'audio', to: 'prep', label: 'Decode & resample', detail: 'ffmpeg converts any format to 16 kHz mono PCM, the input Whisper was trained on. Stereo call recordings may be split per channel instead (one channel per speaker is free diarization).' },
        { from: 'prep', to: 'prep', label: 'Voice activity detection', detail: 'A VAD (e.g. Silero) removes long silences. Less silence means fewer hallucinated phrases like "Thank you for watching" and faster processing.' },
        { from: 'prep', to: 'asr', label: '30 s windows', detail: 'Audio is cut into windows, turned into log-Mel spectrograms and encoded. An initial prompt with domain words ("pgvector, Kubernetes, Iyer") biases decoding.' },
        { from: 'asr', to: 'asr', label: 'Decode text + timestamps', detail: 'The decoder emits text tokens and timestamp tokens. Each segment carries avg_logprob, no_speech_prob and compression_ratio.' },
        { from: 'audio', to: 'diar', label: 'Who spoke when', detail: 'A separate diarization model embeds short frames of the original audio, clusters voices and returns speaker turns with start/end times.' },
        { from: 'diar', to: 'out', label: 'Merge by time overlap', detail: 'Each word is assigned to the speaker turn it overlaps most. Overlapping speech and short back-channels ("haan", "ok") are where this goes wrong.' },
        { from: 'asr', to: 'out', label: 'Flag low confidence', detail: 'Segments with low logprob or high compression ratio are marked for review instead of being silently trusted downstream.' },
      ],
    },
    {
      title: 'Streaming TTS: first sound before the last word',
      nodes: [
        { id: 'llm', label: 'LLM text', sub: 'token stream', icon: 'llm' },
        { id: 'chunk', label: 'Sentence chunker', icon: 'code' },
        { id: 'tts', label: 'TTS model', sub: 'Kokoro / hosted', icon: 'server' },
        { id: 'play', label: 'Speaker', sub: 'audio buffer', icon: 'user' },
      ],
      steps: [
        { from: 'llm', to: 'chunk', label: 'Tokens arrive', detail: 'Text streams in token by token. Synthesising single tokens sounds robotic, so we buffer.' },
        { from: 'chunk', to: 'chunk', label: 'Normalise & split', detail: 'Expand numbers and acronyms, then cut at sentence or clause boundaries (". ", "? ", ", " after ~8 words).' },
        { from: 'chunk', to: 'tts', label: 'Sentence 1', detail: 'The first complete sentence is sent immediately. This is what sets time to first audio.' },
        { from: 'tts', to: 'play', label: 'PCM chunk 1', detail: 'Audio for sentence 1 starts playing (~100–300 ms after it was sent) while the LLM is still writing sentence 2.' },
        { from: 'chunk', to: 'tts', label: 'Sentence 2, 3...', detail: 'Subsequent sentences are synthesised while earlier audio plays, so playback never starves.' },
        { from: 'tts', to: 'play', label: 'Gapless playback', detail: 'A small jitter buffer joins chunks without clicks. If the user interrupts, the remaining queue is dropped.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Hosted transcription with OpenAI: segments, words and vocabulary hints',
      language: 'python',
      code: `# uv add openai
from openai import OpenAI

client = OpenAI()  # reads OPENAI_API_KEY

with open("standup_hinglish.mp3", "rb") as f:
    result = client.audio.transcriptions.create(
        model="whisper-1",                 # verbose_json + timestamps need whisper-1
        file=f,
        response_format="verbose_json",
        timestamp_granularities=["segment", "word"],
        prompt="Standup notes. Terms: pgvector, Kubernetes, FastAPI, Priya Iyer, sprint.",
    )

print("language:", result.language, "duration:", round(result.duration, 1), "s")
for seg in result.segments:
    flag = "LOW" if seg.avg_logprob < -1.0 or seg.compression_ratio > 2.4 else "ok "
    print(f"[{seg.start:6.2f}-{seg.end:6.2f}] {flag} {seg.text.strip()}")

print("first words:", [(w.word, round(w.start, 2)) for w in result.words[:5]])`,
      explanation:
        'Ask for `verbose_json` so you get **segments with confidence signals**, not just a string. The `prompt` is a vocabulary hint: it biases spelling of names and jargon, but it is not an instruction (Whisper only uses the last ~224 tokens of it). Newer models such as `gpt-4o-transcribe` / `gpt-4o-mini-transcribe` are usually more accurate and support `stream=True`, but return plain `json`/`text` without segment timestamps, so pick the model by what you need downstream.',
      output: 'language: hindi duration: 312.4 s\n[  0.00-  4.12] ok  Good morning, aaj ka standup start karte hain.\n[  4.12-  9.80] ok  Priya, pgvector migration ka status kya hai?\n[ 51.30- 53.02] LOW Thank you. Thank you. Thank you.\nfirst words: [(\'Good\', 0.0), (\'morning\', 0.42), ...]',
    },
    {
      title: 'Local transcription with faster-whisper + VAD + per-word confidence',
      language: 'python',
      code: `# uv add faster-whisper   (ffmpeg not required: it decodes with PyAV)
from faster_whisper import WhisperModel

model = WhisperModel("small", device="cpu", compute_type="int8")  # "large-v3", device="cuda", compute_type="float16" on GPU

segments, info = model.transcribe(
    "standup_hinglish.mp3",
    vad_filter=True,                       # Silero VAD drops silence -> fewer hallucinations
    word_timestamps=True,
    initial_prompt="pgvector, Kubernetes, FastAPI, Priya Iyer",
    beam_size=5,
)
print(f"detected {info.language} (p={info.language_probability:.2f})")

transcript = []
for seg in segments:                       # a generator: decoding happens as you iterate
    if seg.no_speech_prob > 0.6 and seg.avg_logprob < -1.0:
        continue                           # probably noise, skip it
    shaky = [w.word.strip() for w in seg.words if w.probability < 0.5]
    transcript.append({"start": seg.start, "end": seg.end, "text": seg.text.strip(), "shaky": shaky})
    print(f"[{seg.start:6.2f}] {seg.text.strip()}  shaky={shaky}")`,
      explanation:
        '`segments` is **lazy**: nothing is transcribed until you iterate, which also lets you stream results to a UI in batch jobs. `int8` on CPU is the standard cheap configuration; on GPU use `float16`. Keep the `shaky` words: they are exactly the ones to highlight for a human reviewer or to re-check against a glossary.',
      output: 'detected hi (p=0.71)\n[  0.00] Good morning, aaj ka standup start karte hain.  shaky=[]\n[  4.12] Priya, PG vector migration ka status kya hai?  shaky=[\'PG\', \'vector\']',
    },
    {
      title: 'Measure WER properly (normalise first) with jiwer',
      language: 'python',
      code: `# uv add jiwer
import re
import jiwer

def normalise(s: str) -> str:
    s = s.lower()
    s = re.sub(r"[^a-z0-9' ]+", " ", s)    # drop punctuation
    return " ".join(s.split())

reference  = "Priya, the pgvector migration is done; deploy at 5 pm."
hypothesis = "Priya the PG vector migration is done deploy at five pm"

raw = jiwer.wer(reference, hypothesis)
clean = jiwer.wer(normalise(reference), normalise(hypothesis))
out = jiwer.process_words(normalise(reference), normalise(hypothesis))
print(f"raw WER={raw:.2f}  normalised WER={clean:.2f}")
print("S/D/I =", out.substitutions, out.deletions, out.insertions)
print("CER =", round(jiwer.cer(normalise(reference), normalise(hypothesis)), 3))`,
      explanation:
        'Without normalisation, punctuation and casing inflate WER and make model comparisons meaningless. Even after normalising, "5" vs "five" and "pgvector" vs "PG vector" count as errors; decide whether they matter for *your* downstream use (search? summaries? legal record?). **CER** (character error rate) is fairer for languages without clear word boundaries and for code-mixed text.',
      output: 'raw WER=0.60  normalised WER=0.40\nS/D/I = 3 0 1\nCER = 0.081',
    },
    {
      title: 'Text to speech: local Kokoro and streaming hosted TTS',
      language: 'python',
      code: `# uv add "kokoro>=0.9" soundfile numpy openai   (Linux: apt install espeak-ng for fallback G2P)
import numpy as np
import soundfile as sf
from kokoro import KPipeline

pipeline = KPipeline(lang_code="a")        # 'a' American English, 'b' British, 'h' Hindi
text = "Your order ships on 12 March. Call [Iyer](/ˈaɪjər/) if the AWS invoice looks wrong."

chunks = []
for i, (graphemes, phonemes, audio) in enumerate(pipeline(text, voice="af_heart", speed=1.0)):
    print(i, graphemes, "->", phonemes[:40])
    chunks.append(audio)                    # float32 samples @ 24 kHz, one chunk per sentence-ish
sf.write("reply.wav", np.concatenate(chunks), 24000)

# Hosted alternative that streams raw PCM as it is generated
from openai import OpenAI
client = OpenAI()
with client.audio.speech.with_streaming_response.create(
    model="gpt-4o-mini-tts",
    voice="coral",
    input="Your order ships on the twelfth of March.",
    instructions="Warm, calm, unhurried. Short pause after 'order'.",
    response_format="pcm",                  # 24 kHz 16-bit mono, lowest latency to play
) as resp:
    with open("reply.pcm", "wb") as f:
        for chunk in resp.iter_bytes(4096):
            f.write(chunk)                  # in a real app: push to the audio device`,
      explanation:
        'Kokoro yields one `(graphemes, phonemes, audio)` tuple per chunk, so you can **play the first chunk while the rest is generated**. The `[word](/phonemes/)` markdown-link syntax overrides pronunciation for a single word. Printing phonemes is the fastest way to debug a mispronunciation. The hosted call shows the other lever: `instructions` steers tone and pacing on `gpt-4o-mini-tts`, and `pcm` avoids encoder latency.',
      output: '0 Your order ships on 12 March. -> jʊɹ ˈɔɹdəɹ ʃˈɪps ɑn twˈɛlv mˈɑɹʧ.\n1 Call Iyer if the AWS invoice looks wrong. -> kˈɔl ˈaɪjəɹ ɪf ðə ˌAdəbᵊljuˈɛs ...',
    },
  ],
  gotchas: [
    { title: 'Hallucinations on silence', body: 'Whisper was trained on subtitles, so on silence or music it can emit "Thank you for watching" or repeat a line many times. Use VAD, drop segments with high `no_speech_prob`, and flag `compression_ratio > 2.4`.' },
    { title: 'The prompt is not an instruction', body: 'Whisper\'s `prompt`/`initial_prompt` is treated as *previous transcript text*. "Please spell names correctly" does nothing; a list of the names does. It is also truncated to the last ~224 tokens.' },
    { title: 'Code-mixed speech gets translated or transliterated', body: 'Hindi-English audio may come back in Devanagari, romanised Hindi, or partly translated to English, and can switch mid-file. Decide the output script you want, set `language` explicitly where it helps, and measure CER on real samples.' },
    { title: 'Diarization labels are not identities', body: '`SPEAKER_00` in one file is not `SPEAKER_00` in the next. Overlapping speech and short interjections are often mis-assigned. Mapping labels to names needs enrolment or a human.' },
    { title: 'Sample rate mismatches', body: 'Writing 24 kHz Kokoro audio as 16 kHz makes everyone sound slow and deep; feeding 8 kHz telephony audio without care hurts STT. Always carry the sample rate alongside the samples.' },
    { title: 'Synthesising the whole reply before playing', body: 'Generating a 30-second answer then playing it adds seconds of silence. Chunk by sentence and stream.' },
  ],
  productionReality:
    '**Typical failures:** a confident but wrong transcript of a product name that breaks search; repeated-phrase hallucinations on long silences; diarization merging two similar voices; TTS reading "Dr." as "drive", "2/3" as a date, or Hindi names with an American accent; a 2 s gap before the voice starts.\n\n**How to diagnose:** keep a small **gold set** (20–50 real clips with hand-corrected transcripts) and compute normalised WER/CER per model and per condition (accent, noise, channel). Log per segment: start/end, `avg_logprob`, `no_speech_prob`, model and version. For TTS, log the normalised text and phonemes you sent and measure time to first audio, not total synthesis time.',
  tradeoffs: [
    { option: 'Hosted STT/TTS API (OpenAI, Deepgram, AssemblyAI, ElevenLabs, cloud speech)', pros: 'Best accuracy and voices with zero ops, streaming and diarization often built in', cons: 'Per-minute cost, audio leaves your infra, rate limits', useWhen: 'Prototypes, moderate volume, no strict residency rules' },
    { option: 'Local faster-whisper + Kokoro', pros: 'No per-minute cost, private, works offline, full control', cons: 'You run GPUs/CPUs, fewer voices, you own quality tuning', useWhen: 'High volume batch jobs, sensitive audio, on-prem requirements' },
    { option: 'Hybrid', pros: 'Cheap local first pass, hosted fallback for low-confidence segments', cons: 'Two systems to monitor', useWhen: 'Large archives where only some audio is hard' },
  ],
  interview: [
    { level: 'basic', q: 'What does Whisper actually return?', a: 'Not just a string. With verbose output you get the detected language, duration and a list of **segments**, each with start/end time, text and confidence signals (`avg_logprob`, `no_speech_prob`, `compression_ratio`). Optionally you get **word-level timestamps** with per-word probability. It is raw, lightly punctuated transcript: no speaker labels, fillers and false starts may be kept or dropped, and numbers may come back as digits or words.' },
    { level: 'basic', q: 'Batch vs streaming transcription: when do you use each?', a: 'Batch when you have the whole recording (meetings, podcasts, call archives): higher accuracy because the model sees full context, cheaper, simpler. Streaming when someone is still speaking and you need text now (live captions, voice agents): you get **partial** hypotheses that may be revised, then **final** segments. Streaming trades some accuracy and more complexity for latency.' },
    { level: 'basic', q: 'How is WER computed and what are its limits?', a: 'WER = (S + D + I) / N, edits needed to turn the hypothesis into the reference divided by reference word count. It can exceed 100% because of insertions. Limits: it weights every word equally (a wrong drug name counts the same as a dropped "um"), it is sensitive to normalisation, and it is awkward for code-mixed or unsegmented languages, where CER or entity-level accuracy is more meaningful.' },
    { level: 'intermediate', q: 'Users say transcripts of Hinglish sales calls are bad. How do you improve them?', a: 'First measure: build a gold set of 30 real calls, compute normalised WER/CER, and break errors down (names, numbers, code-switches, noise). Then fix the biggest bucket: domain vocabulary via prompt/hotwords, set or auto-detect language per segment, apply VAD and noise suppression, use per-channel audio if the call is stereo, try a stronger model (large-v3 or a hosted model tuned for Indic languages) and finally consider fine-tuning on a few hours of labelled in-domain audio. Re-measure after each change.' },
    { level: 'intermediate', q: 'Why is diarization a separate step, and how do you combine it with ASR?', a: 'ASR models decide *what* was said; they are not trained to tell voices apart. Diarization models (e.g. pyannote) embed short frames of audio into speaker vectors and cluster them into turns. You then merge by timestamp: assign each word to the speaker turn with the most overlap. It fails on overlapping speech, very short turns and similar-sounding voices, and the number of speakers is often wrong unless you pass min/max speakers.' },
    { level: 'intermediate', q: 'How do you make TTS pronounce names, acronyms and numbers correctly?', a: 'Normalise text before synthesis (expand "Rs 2,500", "3/4", dates, units) with explicit rules for your locale; keep a pronunciation lexicon that maps tricky words to phonemes (Kokoro accepts `[word](/phonemes/)`, many hosted engines accept SSML `<phoneme>` or custom dictionaries); decide whether acronyms are spelled ("A-W-S") or read ("NASA"); and for code-mixed text pick a voice/language that covers both scripts. Test with a fixed list of hard strings on every voice change.' },
    { level: 'intermediate', q: 'What controls do you actually have over prosody?', a: 'It depends on the model. Kokoro exposes voice choice and a `speed` factor, and punctuation drives pauses. SSML engines expose `<break>`, `<emphasis>`, `<prosody rate pitch>`. Instruction-following TTS such as `gpt-4o-mini-tts` takes natural-language style instructions. In practice the strongest lever is writing for the ear: short sentences, commas where you want pauses, no parentheses or bullet lists.' },
    { level: 'advanced', q: 'Design streaming TTS for an LLM reply with sub-500 ms time to first audio.', a: 'Stream LLM tokens into a chunker that emits at sentence or clause boundaries (with a minimum length so the first chunk is not one word), normalise each chunk, and send it to a streaming TTS that returns raw PCM. Start playback on the first chunk with a small jitter buffer; synthesise later chunks while earlier ones play. Keep a queue so an interruption can cancel pending chunks. Measure TTFA = time from first LLM token to first audio sample, and keep the TTS model warm (or use a hosted endpoint close to the user).' },
    { level: 'advanced', q: 'When would you run speech models locally instead of using an API?', a: 'When volume makes per-minute pricing dominate (thousands of hours a month), when audio is sensitive or must stay in a region (health, legal, call centres with consent constraints), when you need offline operation, or when you need full control over versions. Stay hosted when volume is low, you need best-in-class voices or languages, or you do not have GPU ops capacity. Often the answer is per workload: local batch STT for archives, hosted streaming TTS for the live product.' },
    { level: 'advanced', q: 'Your transcripts occasionally contain a sentence nobody said. Debug it.', a: 'That is a classic Whisper hallucination. Check where it happens: usually on silence, music, hold tones or the end of a file. Look at the segment signals: high `no_speech_prob`, low `avg_logprob`, high `compression_ratio` for repeats. Fixes: VAD filtering, dropping low-confidence segments, disabling `condition_on_previous_text` to stop repetition loops, trimming hold music, and using temperature fallback. Add those clips to the gold set so the regression is caught.' },
  ],
  quiz: [
    { q: 'A reference has 20 words. The hypothesis has 2 substitutions, 1 deletion and 3 insertions. WER?', options: ['15%', '25%', '30%', '6%'], answer: 2, explain: '(2 + 1 + 3) / 20 = 0.30. Insertions count, which is why WER can exceed 100%.' },
    { q: 'Which signal most directly suggests a repetition hallucination in a Whisper segment?', options: ['High compression_ratio', 'High language_probability', 'Low sample rate', 'Many word timestamps'], answer: 0, explain: 'Repetitive text compresses very well, so a compression ratio above ~2.4 is the standard repetition flag.' },
    { q: 'What is the best way to help Whisper spell "pgvector" and "Iyer"?', options: ['Instruct it in the prompt: "spell names correctly"', 'Put the words themselves in the prompt as prior text', 'Raise the temperature', 'Convert audio to 48 kHz'], answer: 1, explain: 'The prompt is treated as preceding transcript, so listing the terms biases decoding toward them.' },
    { q: 'Speaker diarization tells you...', options: ['What language each segment is in', 'The identity (name) of each speaker', 'When each anonymous speaker was talking', 'The emotional tone of each segment'], answer: 2, explain: 'Diarization labels turns as SPEAKER_00, SPEAKER_01... It does not know names without enrolment.' },
    { q: 'For an interactive TTS reply, which number matters most to the user?', options: ['Total synthesis time', 'Time to first audio', 'Output bitrate', 'Model parameter count'], answer: 1, explain: 'Users hear silence before the first sound; once audio is playing, later chunks only need to keep up.' },
    { q: 'Kokoro produces audio for a sentence, but it sounds slowed down and deep. Most likely cause?', options: ['Wrong voice id', 'It was saved at 16 kHz instead of 24 kHz', 'Too much punctuation', 'Missing espeak-ng'], answer: 1, explain: 'Playing 24 kHz samples at a lower declared rate slows and lowers the voice.' },
  ],
  cheatsheet: [
    { k: 'STT output', v: 'segments {start, end, text, avg_logprob, no_speech_prob, compression_ratio} + optional words' },
    { k: 'Whisper input', v: '16 kHz mono, 30 s windows, log-Mel spectrogram' },
    { k: 'Hallucination guards', v: 'VAD, drop high no_speech_prob, flag compression_ratio > 2.4' },
    { k: 'Vocabulary hints', v: 'prompt / initial_prompt = list of terms, not instructions (~224 tokens)' },
    { k: 'WER', v: '(S + D + I) / N, normalise case and punctuation first; CER for code-mixed' },
    { k: 'Diarization', v: 'pyannote → speaker turns; merge words by max time overlap' },
    { k: 'faster-whisper CPU', v: 'WhisperModel("small", device="cpu", compute_type="int8")' },
    { k: 'Kokoro', v: 'KPipeline(lang_code="a")(text, voice="af_heart") → 24 kHz float32 chunks' },
    { k: 'Pronunciation', v: 'normalise text → lexicon/phoneme overrides → test a fixed hard-word list' },
    { k: 'Streaming TTS', v: 'chunk at sentence boundaries, play chunk 1 while synthesising chunk 2' },
    { k: 'Hosted vs local', v: 'hosted = quality & zero ops; local = volume, privacy, offline' },
  ],
  commonWrongAnswers: [
    { wrong: '"The transcript is the ground truth of what was said."', right: 'It is a noisy estimate with confidence signals; treat low-confidence spans as uncertain.' },
    { wrong: '"Whisper tells you who is speaking."', right: 'Speaker attribution needs a separate diarization model or per-channel audio.' },
    { wrong: '"Lower WER always means a better product."', right: 'Only errors that matter downstream count; a model with lower WER can still miss the names your search depends on.' },
  ],
  topicNotes: {
    'What Whisper actually returns':
      'A detected language plus **segments**: start/end times, text, and confidence signals (`avg_logprob`, `no_speech_prob`, `compression_ratio`), with optional word timestamps and per-word probability. Punctuation and casing are model guesses, fillers may or may not appear, and there are no speaker labels. Treat it as a measurement to validate, not edited prose.',
    'Batch vs streaming transcription':
      'Batch transcribes a complete file with full context: most accurate, cheapest, simplest. Streaming emits **partial** text that may be revised and **final** segments once the model is confident, which live captions and voice agents need. Hosted models like `gpt-4o-transcribe` support `stream=True`; locally you stream by running VAD + short windows.',
    'Accents, code-mixing & noise':
      'Accuracy drops with accents underrepresented in training data, Hindi-English code-switching (script and language can flip mid-sentence), background noise, far-field and telephony microphones. Mitigate with VAD and denoising, an explicit `language` where helpful, vocabulary hints, larger or domain-tuned models, and measure per condition on your own clips.\n\n```python\nmodel.transcribe("call.wav", initial_prompt="Razorpay, UPI, KYC, Bengaluru", vad_filter=True)\n```',
    'Speaker diarization':
      'Diarization answers "who spoke when" with anonymous labels, using a separate model such as pyannote. Merge it with the transcript by time overlap. It fails on overlapping speech, short interjections and similar voices; for stereo call recordings, splitting channels is cheaper and more reliable.\n\n```python\nfrom pyannote.audio import Pipeline\npipe = Pipeline.from_pretrained("pyannote/speaker-diarization-3.1", use_auth_token=HF_TOKEN)\nfor turn, _, spk in pipe("call.wav", max_speakers=2).itertracks(yield_label=True):\n    print(f"{turn.start:.1f}-{turn.end:.1f} {spk}")\n```',
    'Word error rate in practice':
      'WER = (S + D + I) / N after normalising case, punctuation and number formatting. Compare models on the **same gold set** from your domain, and also track the errors that matter downstream (entity accuracy for names, amounts, product terms). Use CER for code-mixed or unsegmented text.',
    'What Kokoro turns text into':
      'Kokoro (82M parameters, Apache-2.0) turns text into phonemes via G2P and then into **24 kHz float32 audio samples** in a chosen voice. Its pipeline yields one chunk per sentence-ish segment, so you can write a file in one pass or play chunks as they are produced. It runs comfortably on CPU.',
    'Voice choice & prosody':
      'Pick a voice for the audience and language (Kokoro voice ids like `af_heart`, `bm_george`, `hf_alpha`). Control pace with `speed`, pauses with punctuation and sentence length, and emphasis with word order. SSML engines and instruction-tuned TTS (`instructions="calm, slower"`) expose more, but always check what the model honours rather than assuming.',
    'Pronunciation control':
      'Normalise numbers, dates, currencies and acronyms into words before synthesis, maintain a lexicon for names, and override phonemes where supported (Kokoro: `[Iyer](/ˈaɪjər/)`; SSML: `<phoneme alphabet="ipa" ph="...">`). Keep a regression list of hard strings and listen to it whenever you change voice or model.',
    'Streaming synthesis':
      'Split text at sentence boundaries, synthesise the first chunk immediately and play it while later chunks are generated; request raw PCM to avoid encoder delay. Measure **time to first audio**. Keep the queue cancellable so an interruption stops playback cleanly.',
    'Hosted vs local speech models':
      'Hosted APIs give top accuracy, many voices and streaming with no ops, at a per-minute price and with audio leaving your control. Local faster-whisper and Kokoro cost only compute, keep data private and work offline, but you own scaling and quality. Choose per workload: e.g. local batch STT for archives, hosted streaming TTS for a customer-facing voice.',
  },
  videos: [
    { id: 'N-PW7ll-T7w', topic: 'What Whisper actually returns', note: 'Builds an agent that transcribes a video and summarises the transcript.' },
    { id: 'biSZAy04GgY', topic: 'Batch vs streaming transcription', note: 'Generates captions from video audio, a batch transcription use case with timestamps.' },
  ],
  practice: {
    title: 'Hinglish round trip: transcribe, score, speak back',
    steps: [
      'Record or collect a five-minute clip that mixes Hindi and English, ideally with two speakers.',
      'Hand-correct the first two minutes to create a reference transcript.',
      'Transcribe with a hosted model and with faster-whisper (small, int8); compute normalised WER and CER for both.',
      'Run pyannote diarization and merge speakers into the transcript by time overlap.',
      'Summarise the transcript with an LLM and speak the summary with Kokoro, streaming sentence by sentence.',
      'Write down where each step broke: names, code-switches, speaker swaps, mispronunciations, and the time to first audio.',
    ],
    stretch: ['Add a pronunciation lexicon for the five names Kokoro got wrong and re-listen.', 'Re-run STT with VAD off and count hallucinated segments.'],
  },
};
