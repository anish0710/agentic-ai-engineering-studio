export default {
  summary:
    'Build voice agents that feel human: treat end-to-end latency as the design constraint, choose between cascaded STT → LLM → TTS and speech-to-speech realtime APIs, get turn-taking (VAD, endpointing, barge-in) right, and survive silence, noise, slow tools and dropped calls.',
  difficulty: 'advanced',
  estMinutes: 150,
  whyInterviewersAsk: [
    'Voice agents (support lines, booking, tutoring, drive-through) are a fast-growing product category, and they fail in ways text chat never does.',
    'A latency budget broken down by stage is the clearest signal that someone has actually built one.',
    'Turn-taking and barge-in test whether you can reason about concurrency, cancellation and state consistency.',
    'Cascaded vs speech-to-speech is a genuine architecture trade-off with no single right answer.',
  ],
  keyTerms: [
    { term: 'Voice-to-voice latency', definition: 'Time from the user finishing speaking to the first sound of the reply. Above ~1 s the conversation feels broken.' },
    { term: 'Cascaded pipeline', definition: 'Speech-to-text, then an LLM, then text-to-speech, run as separate streaming components.' },
    { term: 'Speech-to-speech (S2S)', definition: 'One realtime model that takes audio in and returns audio out (e.g. OpenAI Realtime API, Gemini Live).' },
    { term: 'VAD', definition: 'Voice activity detection: a small model that classifies each 10–32 ms audio frame as speech or not.' },
    { term: 'Endpointing', definition: 'Deciding the user\'s turn is over, using VAD silence duration and optionally semantic cues.' },
    { term: 'Barge-in', definition: 'The user interrupts while the agent is talking; the agent must stop playback and listen.' },
    { term: 'Partial transcript', definition: 'An interim STT hypothesis emitted while the user is still speaking; it can change.' },
    { term: 'Truncation', definition: 'Cutting the agent\'s last message in conversation history to what the user actually heard.' },
    { term: 'Holding phrase', definition: 'A short spoken filler ("Let me check that for you") that covers tool latency.' },
    { term: 'WebRTC', definition: 'Browser/real-time media transport with jitter buffers, echo cancellation and low-latency audio over UDP.' },
  ],
  concept: {
    analogy:
      'A good voice agent is like a **skilled phone receptionist**. They know you have finished your sentence even when you pause to think, they stop mid-sentence when you cut in, they say "one moment, let me pull that up" instead of going silent while the computer loads, and if the line drops they call back. None of that is about knowing the answer; it is about **timing**.',
    plain:
      'In text chat a 3-second wait is fine. In a voice call, 3 seconds of silence feels like the line is dead. So a voice agent is designed backwards from latency: every stage (capturing audio, sending it, transcribing, thinking, speaking, playing) gets a budget, and as many stages as possible run **at the same time** rather than one after another. The other half is **turn-taking**: deciding when the user stopped, letting them interrupt, and keeping the conversation history honest about what was actually said out loud.',
    precise:
      'A realtime voice agent is a full-duplex streaming system. Audio frames (typically 20 ms, 16–24 kHz PCM or Opus) flow continuously over WebRTC or WebSocket. A VAD + endpointing policy segments user turns; on end-of-turn the agent either (a) feeds a streaming STT transcript to an LLM whose token stream is chunked into a streaming TTS (**cascaded**), or (b) lets a speech-to-speech model generate audio directly from the audio context (**S2S**). Playback runs concurrently with input capture so barge-in can be detected; on barge-in the agent cancels generation, flushes the audio queue, and truncates its last turn to the played audio offset.',
    internals: [
      {
        heading: '1. A realistic latency budget (cascaded, good network)',
        body:
          '| Stage | Typical | Notes |\n|---|---|---|\n| Mic capture + frame buffering | 20–40 ms | 20 ms frames |\n| Network uplink | 30–100 ms | WebRTC beats WebSocket on lossy mobile |\n| Endpointing wait | 200–800 ms | **The biggest knob.** Silence the VAD must observe before deciding |\n| STT finalisation | 50–300 ms | Streaming STT already has most text |\n| LLM time to first token | 200–700 ms | Model size, prompt length, region, prompt caching |\n| TTS time to first audio | 100–300 ms | First sentence only |\n| Network downlink + jitter buffer + playback | 50–150 ms | |\n| **Total** | **~0.7–2.3 s** | Target: < 1 s at p50, < 1.5 s at p95 |\n\nS2S models collapse STT + LLM + TTS into one hop, often reaching ~300–800 ms total, but you still pay for endpointing and network.',
      },
      {
        heading: '2. What can overlap',
        body:
          '- **STT runs while the user talks** (streaming), so the transcript is ~ready at end of turn.\n- **LLM can start speculatively** on a stable partial transcript, then be discarded if the user keeps talking.\n- **TTS starts on the first sentence** of the LLM stream, not the full answer.\n- **Playback overlaps generation**: sentence 1 plays while sentence 3 is generated.\n- **Tool calls overlap a holding phrase**: speak "let me check" while the API call runs.\n\nThe serial parts you cannot hide are endpointing silence and time to first token.',
      },
      {
        heading: '3. Turn-taking state machine',
        body:
          '```text\nLISTENING --speech start--> USER_SPEAKING --silence >= T_end (and semantic end)--> THINKING\nTHINKING --first audio--> AGENT_SPEAKING --playback done--> LISTENING\nAGENT_SPEAKING --user speech > 200-300 ms--> (barge-in) cancel LLM+TTS, flush audio,\n                 truncate history to played_ms --> USER_SPEAKING\nTHINKING --tool > 700 ms--> speak holding phrase (still THINKING)\nany --no audio for N s--> RECONNECT / graceful exit\n```\n\nEach transition should be logged with a timestamp; that log is how you reconstruct bad calls.',
      },
      {
        heading: '4. Cascaded vs speech-to-speech in one table',
        body:
          '| | Cascaded (STT → LLM → TTS) | Speech-to-speech realtime |\n|---|---|---|\n| Latency | 0.8–2 s typical | 0.3–0.8 s typical |\n| Control | Swap any component, any LLM, custom TTS voice | Vendor\'s model and voices |\n| Tool calling / RAG | Same as text agents | Supported, but fewer knobs |\n| Debuggability | Text at every hop, easy evals | Audio-native; transcripts are a side product |\n| Paralinguistics (tone, laughter) | Lost at STT | Preserved |\n| Cost | Often cheaper per minute, tunable | Audio tokens priced higher |\n\nFrameworks like **LiveKit Agents** and **Pipecat** implement both patterns, including VAD, interruption handling and transports.',
      },
    ],
  },
  animations: [
    {
      title: 'One cascaded voice turn, with overlap',
      nodes: [
        { id: 'user', label: 'Caller', sub: 'mic / phone', icon: 'user' },
        { id: 'vad', label: 'VAD + endpoint', sub: 'Silero / semantic', icon: 'eye' },
        { id: 'stt', label: 'Streaming STT', icon: 'api' },
        { id: 'llm', label: 'LLM', sub: 'token stream', icon: 'llm' },
        { id: 'tts', label: 'Streaming TTS', icon: 'server' },
      ],
      steps: [
        { from: 'user', to: 'stt', label: '20 ms audio frames', detail: 'Audio streams continuously over WebRTC. STT emits partial transcripts while the user is still speaking, so text is nearly ready when they stop.' },
        { from: 'user', to: 'vad', label: 'Same frames to VAD', detail: 'Each frame gets a speech probability. Speech start is easy; speech end is the hard decision.' },
        { from: 'vad', to: 'vad', label: 'Wait for end of turn', detail: 'Silence must last T_end (e.g. 500 ms), optionally confirmed by a semantic model that the sentence is complete. Too short cuts people off; too long feels sluggish.' },
        { from: 'vad', to: 'stt', label: 'Finalise transcript', detail: 'End of turn triggers the final transcript: "Can I move my appointment to Friday?"' },
        { from: 'stt', to: 'llm', label: 'Prompt + history', detail: 'The final text is appended to history and sent to the LLM. Time to first token is the next big chunk of the budget.' },
        { from: 'llm', to: 'tts', label: 'First sentence', detail: 'As soon as "Sure, let me check Friday." is complete it goes to TTS, while the LLM keeps writing.' },
        { from: 'tts', to: 'user', label: 'First audio (~800 ms)', detail: 'The caller hears the reply start. Remaining sentences are synthesised during playback, so there are no gaps.' },
      ],
    },
    {
      title: 'Barge-in: stopping cleanly and keeping state honest',
      nodes: [
        { id: 'user', label: 'Caller', icon: 'user' },
        { id: 'agent', label: 'Agent runtime', sub: 'state machine', icon: 'agent' },
        { id: 'player', label: 'Audio player', sub: 'queue', icon: 'tool' },
        { id: 'hist', label: 'History', sub: 'conversation', icon: 'db' },
      ],
      steps: [
        { from: 'agent', to: 'player', label: 'Playing a 12 s answer', detail: 'The agent is reading out three available slots. 4.2 s of audio has been played so far.' },
        { from: 'user', to: 'agent', label: '"No, Friday morning!"', detail: 'VAD detects sustained speech (> 250 ms, above the echo-cancelled noise floor) while the agent is speaking: a barge-in.' },
        { from: 'agent', to: 'player', label: 'Stop & flush', detail: 'Playback stops within ~100 ms; queued audio chunks are discarded and the in-flight LLM/TTS requests are cancelled.' },
        { from: 'agent', to: 'hist', label: 'Truncate to 4.2 s', detail: 'The assistant message is cut to the words actually heard (via word timestamps or the Realtime API conversation.item.truncate with audio_end_ms). Otherwise the model believes it offered slots the user never heard.' },
        { from: 'user', to: 'agent', label: 'New user turn', detail: 'The interruption becomes the next user turn and the loop restarts from listening.' },
        { from: 'agent', to: 'agent', label: 'Log the event', detail: 'Record barge-in time, played_ms and the discarded text, so you can later spot answers that are too long or false barge-ins caused by noise.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Instrument a cascaded turn: where do the milliseconds go?',
      language: 'python',
      code: `# uv add openai
import time
from openai import OpenAI

client = OpenAI()

def timed_turn(wav_path: str, history: list[dict]) -> dict:
    t = {"t0_end_of_speech": time.perf_counter()}  # in a live system: the endpointing timestamp

    with open(wav_path, "rb") as f:
        text = client.audio.transcriptions.create(model="gpt-4o-mini-transcribe", file=f).text
    t["stt_done"] = time.perf_counter()

    history.append({"role": "user", "content": text})
    stream = client.chat.completions.create(model="gpt-4.1-mini", messages=history, stream=True)
    reply, first_sentence = "", None
    for chunk in stream:
        if not chunk.choices:
            continue
        delta = chunk.choices[0].delta.content or ""
        if delta and "llm_first_token" not in t:
            t["llm_first_token"] = time.perf_counter()
        reply += delta
        if first_sentence is None and any(p in reply for p in ".?!"):
            first_sentence = reply
            break                                   # a real agent keeps streaming in parallel

    with client.audio.speech.with_streaming_response.create(
        model="gpt-4o-mini-tts", voice="coral", input=first_sentence, response_format="pcm"
    ) as resp:
        for _ in resp.iter_bytes(2048):
            t["tts_first_audio"] = time.perf_counter()
            break

    base = t["t0_end_of_speech"]
    return {k: round((v - base) * 1000) for k, v in t.items()}

print(timed_turn("question.wav", [{"role": "system", "content": "Be brief. One sentence answers."}]))`,
      explanation:
        'This is a **latency probe**, not a production loop: it runs stages in sequence so you can see each cost. In production the STT is streaming (so `stt_done` is near zero after end of speech) and the LLM keeps streaming while TTS plays. Log these marks for every turn and plot p50/p95; the stage that dominates is where to spend effort. Add the endpointing silence (e.g. 500 ms) on top, because the user experiences that too.',
      output: "{'t0_end_of_speech': 0, 'stt_done': 410, 'llm_first_token': 930, 'tts_first_audio': 1240}",
    },
    {
      title: 'VAD-based endpointing with Silero',
      language: 'python',
      code: `# uv add silero-vad soundfile    (pulls torch)
import soundfile as sf
import torch
from silero_vad import load_silero_vad, VADIterator

SR = 16000
FRAME = 512                                  # Silero expects 512 samples per call at 16 kHz (32 ms)
model = load_silero_vad()
vad = VADIterator(model, threshold=0.5, sampling_rate=SR, min_silence_duration_ms=500, speech_pad_ms=100)

audio, sr = sf.read("caller_16k_mono.wav", dtype="float32")
assert sr == SR

for i in range(0, len(audio) - FRAME, FRAME):
    frame = torch.from_numpy(audio[i : i + FRAME])
    event = vad(frame, return_seconds=True)
    if event and "start" in event:
        print(f"{event['start']:6.2f}s  speech start  -> stop agent audio if it is talking (barge-in)")
    if event and "end" in event:
        print(f"{event['end']:6.2f}s  end of turn   -> finalise transcript, call LLM")
vad.reset_states()`,
      explanation:
        '`min_silence_duration_ms` is the **endpointing threshold**: 500 ms is a common starting point. Lower it (300 ms) for snappy Q&A and raise it (700–900 ms) for users who think aloud, elderly callers or dictating numbers. Pure silence-based endpointing is why agents cut people off mid-thought; production stacks add a **semantic turn detector** (a small model that judges whether the transcript sounds finished) or use the Realtime API\'s `semantic_vad`.',
      output: '  0.42s  speech start  -> stop agent audio if it is talking (barge-in)\n  3.10s  end of turn   -> finalise transcript, call LLM\n  5.86s  speech start  -> ...',
    },
    {
      title: 'Barge-in, truncation and holding phrases with asyncio',
      language: 'python',
      code: `import asyncio
import time

class VoiceAgent:
    def __init__(self, tts, player, llm, tools):
        self.tts, self.player, self.llm, self.tools = tts, player, llm, tools
        self.history: list[dict] = []
        self.speaking: asyncio.Task | None = None

    async def speak(self, text: str) -> None:
        started = time.monotonic()
        try:
            async for pcm in self.tts.stream(text):           # sentence-chunked streaming TTS
                await self.player.play(pcm)
            self.history.append({"role": "assistant", "content": text})
        except asyncio.CancelledError:
            heard_s = time.monotonic() - started - self.player.buffered_seconds()
            heard = self.tts.text_until(text, heard_s)        # map seconds -> words via word timings
            self.history.append({"role": "assistant", "content": heard + " [interrupted]"})
            raise

    async def on_user_speech_start(self) -> None:             # VAD callback = barge-in
        if self.speaking and not self.speaking.done():
            self.speaking.cancel()
            self.player.flush()

    async def call_tool_with_filler(self, name: str, args: dict, filler_after: float = 0.7):
        task = asyncio.create_task(self.tools[name](**args))
        try:
            return await asyncio.wait_for(asyncio.shield(task), timeout=filler_after)
        except asyncio.TimeoutError:
            await self.speak("One moment, let me check that for you.")
        try:
            return await asyncio.wait_for(task, timeout=8)
        except Exception:
            return {"error": "lookup_failed"}                 # LLM turns this into an honest apology

    async def on_end_of_turn(self, transcript: str) -> None:
        self.history.append({"role": "user", "content": transcript})
        reply = await self.llm(self.history, tool_runner=self.call_tool_with_filler)
        self.speaking = asyncio.create_task(self.speak(reply))`,
      explanation:
        'Three production habits in ~40 lines: (1) **cancellation is the barge-in mechanism**: one `cancel()` stops TTS streaming and the player is flushed; (2) **history is truncated to what was heard**, not what was generated, using elapsed playback minus still-buffered audio; (3) **tools get a filler deadline**: fast lookups (< 700 ms) stay silent, slow ones trigger a holding phrase, and failures come back as structured errors the LLM can explain. `tts`, `player` and `llm` are your adapters (LiveKit/Pipecat provide equivalents).',
    },
    {
      title: 'Speech-to-speech: OpenAI Realtime session and truncate events',
      language: 'text',
      code: `// client -> server after the WebRTC/WebSocket session opens
{
  "type": "session.update",
  "session": {
    "type": "realtime",
    "model": "gpt-realtime",
    "instructions": "You are a clinic booking assistant. Keep answers under two sentences.",
    "audio": {
      "input":  { "turn_detection": { "type": "semantic_vad", "eagerness": "low" } },
      "output": { "voice": "marin" }
    },
    "tools": [{ "type": "function", "name": "find_slots",
                "description": "Find free appointment slots",
                "parameters": { "type": "object", "properties": { "day": { "type": "string" } }, "required": ["day"] } }]
  }
}

// server -> client when the caller starts talking over the agent
{ "type": "input_audio_buffer.speech_started", "audio_start_ms": 18240, "item_id": "item_042" }

// client -> server: tell the model only 4200 ms of its answer was actually heard
{ "type": "conversation.item.truncate", "item_id": "item_041", "content_index": 0, "audio_end_ms": 4200 }`,
      explanation:
        'With S2S you configure turn detection instead of building it: `server_vad` (silence-based, tune `silence_duration_ms`) or `semantic_vad` (judges whether the user sounds finished; `eagerness` trades speed for fewer interruptions). Over WebRTC the server handles playback interruption, but over WebSocket **you** stop playback and send `conversation.item.truncate` so the transcript and model state match what the user heard. Event names follow the GA Realtime API; check the current docs as the schema has evolved.',
    },
  ],
  gotchas: [
    { title: 'Measuring the wrong latency', body: 'Teams measure "LLM latency" and miss endpointing silence, network and playback buffering. Measure **end of user speech → first agent audio sample** at the client, at p95.' },
    { title: 'False barge-ins from echo and noise', body: 'Without echo cancellation the agent hears its own voice and interrupts itself; a TV or a cough can trigger barge-in too. Use WebRTC AEC, require ~200–300 ms of speech before interrupting, and ignore short back-channels ("haan", "okay").' },
    { title: 'History says things the user never heard', body: 'If you append the full generated reply after an interruption, the model later says "as I mentioned" about content that was never played. Truncate to the played offset.' },
    { title: 'Acting on partial transcripts', body: '"Cancel my... subscription renewal reminder" is not "cancel my subscription". Speculate with partials only for idempotent, reversible work (prefetch, warm caches), never for side effects.' },
    { title: 'Long, written-style answers', body: 'Markdown, bullet lists and 120-word paragraphs are painful to listen to and maximise barge-ins. Prompt for spoken style: short sentences, one question at a time, numbers spoken naturally.' },
    { title: 'Silent tool calls', body: 'A 3 s lookup is 3 s of dead air. Fillers, timeouts and fallbacks are part of the tool design, not an afterthought.' },
  ],
  productionReality:
    '**Typical failures:** the agent cuts off people who pause mid-sentence (endpointing too eager); it talks over people on speakerphone (echo, no AEC); 4 s of silence while a CRM lookup runs; a mobile network blip leaves the caller hearing nothing with no explanation; the model "remembers" saying something that was interrupted; background TV triggers constant barge-ins.\n\n**How to diagnose:** record per call (with consent) the **stereo audio** (user and agent on separate channels), the transcript with timestamps, every state transition (speech start/end, endpoint decisions, LLM first token, TTS first audio, barge-in with played_ms, tool start/end), model versions and network stats (jitter, packet loss). With that you can replay a call on a timeline and see exactly which stage caused a gap or an interruption. Track p50/p95 voice-to-voice latency, barge-in rate, false-barge-in rate and call completion rate on a dashboard.',
  tradeoffs: [
    { option: 'Cascaded STT → LLM → TTS', pros: 'Any LLM and voice, text at every hop, easy evals and guardrails, cheaper per minute', cons: 'Higher latency, loses tone and emotion, more moving parts', useWhen: 'Complex tool use, regulated domains needing transcripts, custom voices or languages' },
    { option: 'Speech-to-speech realtime API', pros: 'Lowest latency, natural prosody, built-in VAD and interruption', cons: 'Vendor lock-in, pricier audio tokens, harder to inspect and test', useWhen: 'Conversational experiences where naturalness and speed dominate' },
    { option: 'Hybrid (S2S front, text tools behind)', pros: 'Fast conversation with a text agent doing heavy lifting', cons: 'Two systems to keep consistent', useWhen: 'Voice front-end on top of an existing text agent' },
  ],
  interview: [
    { level: 'basic', q: 'Why is latency the primary design constraint for voice agents?', a: 'Human turn gaps are ~200–300 ms; beyond about a second of silence people assume the line is dead, repeat themselves or talk over the agent, which then triggers barge-ins and confusion. In text a 3 s wait is fine; in voice it breaks the interaction. So you start from a budget (e.g. < 1 s p50 voice-to-voice) and allocate it across stages.' },
    { level: 'basic', q: 'Explain cascaded vs speech-to-speech architectures.', a: 'Cascaded runs streaming STT, an LLM and streaming TTS as separate components: flexible, inspectable, cheaper, but slower and it drops tone. Speech-to-speech uses one realtime model that consumes audio and emits audio directly (OpenAI Realtime, Gemini Live): lower latency and natural prosody, but less control, higher cost and harder debugging. Pick on latency needs, tool complexity, compliance and voice requirements.' },
    { level: 'basic', q: 'What is endpointing and why is it hard?', a: 'Endpointing decides the user has finished their turn. Silence-only rules fail because people pause to think, read out numbers slowly, or say "um"; background chatter looks like speech. Too eager and you cut people off; too patient and you add dead air. Good systems combine VAD silence thresholds with a semantic end-of-turn model and tune per use case.' },
    { level: 'intermediate', q: 'Walk me through a latency budget for a cascaded agent.', a: 'Capture and framing ~30 ms, uplink ~50 ms, endpointing silence ~500 ms, STT finalisation ~100 ms (it was streaming), LLM time to first token ~400 ms, TTS first audio ~150 ms, downlink and jitter buffer ~100 ms: ~1.3 s. Biggest levers: endpointing threshold and semantic turn detection, a smaller/faster LLM with prompt caching close to the user, starting TTS on the first sentence, and colocating services in one region.' },
    { level: 'intermediate', q: 'How do you implement barge-in correctly?', a: 'Keep listening while speaking (full duplex with echo cancellation). When VAD sees sustained user speech for ~200–300 ms during playback, cancel the in-flight LLM and TTS, flush the audio queue, and stop playback within ~100 ms. Then **truncate** the assistant message in history to what was actually played (word timings or `conversation.item.truncate` with `audio_end_ms`) and treat the interruption as the new user turn. Ignore short back-channels to avoid false barge-ins.' },
    { level: 'intermediate', q: 'A tool call takes 3 seconds. What does the agent do?', a: 'Start the call immediately; if it has not returned within ~700 ms, speak a short, context-relevant holding phrase ("Let me pull up your booking"). If it is still slow, give a second update rather than silence; set a hard timeout. On failure or empty results, say so honestly and offer an alternative (call back, transfer, try a different date). Prefer making tools faster (caching, prefetching on partial transcripts for read-only lookups) over better fillers.' },
    { level: 'intermediate', q: 'When is it safe to act on partial transcripts?', a: 'Only for speculative, reversible and side-effect-free work: prefetching the customer record, warming a RAG query, even starting an LLM draft that you discard if the transcript changes. Never execute writes (cancel, pay, book) on partials, because the end of the sentence can invert the meaning. Commit only on the final transcript and, for risky actions, confirm verbally.' },
    { level: 'advanced', q: 'Callers on speakerphone say the agent keeps interrupting itself. Debug it.', a: 'Classic echo: the agent\'s own audio leaks into the mic and VAD treats it as user speech. Check whether acoustic echo cancellation is on (WebRTC AEC in the browser/app, or the telephony provider\'s), whether barge-in requires a minimum speech duration, and whether VAD thresholds were tuned on headset audio. Confirm from recordings: the user channel shows the agent\'s voice. Fixes: enable AEC, raise barge-in threshold or require STT to produce actual words before interrupting, and add the clips to a regression set.' },
    { level: 'advanced', q: 'How do you handle network loss and dead air?', a: 'Detect it: no inbound audio packets for N seconds or rising jitter/loss. Short gaps: hold state and keep the session alive. Longer gaps: say "I think I lost you, are you still there?" once, then reconnect with session resumption (keep conversation state server-side keyed by call id). If the user is silent for a long time, close gracefully with a summary and next steps rather than hanging up abruptly. Log everything so you can distinguish network drops from agent failures.' },
    { level: 'advanced', q: 'What do you record to reconstruct a bad call?', a: 'With consent: stereo audio with user and agent on separate channels, the transcript with word timestamps, every turn-taking event with timestamps (VAD start/end, endpoint decision, barge-in with played_ms), LLM inputs/outputs and tool calls with latencies, TTS text actually sent, model and prompt versions, and network quality stats. Tie it together with a call id and OpenTelemetry spans. That lets you replay on a timeline and attribute every gap to a stage. Apply retention limits and redaction since audio is personal data.' },
    { level: 'advanced', q: 'How would you evaluate a voice agent before launch?', a: 'Layered: component metrics (WER on your callers, TTS pronunciation list, TTFA), turn-level metrics (voice-to-voice latency p50/p95, false-endpoint and false-barge-in rates), and task metrics (task completion, escalation rate) using scripted simulated callers with different accents, noise and interruption patterns. Then a small human-listening panel and a staged rollout with dashboards. Text-only evals of the LLM miss most voice failures.' },
  ],
  quiz: [
    { q: 'Which stage is usually the single biggest tunable chunk of a cascaded voice agent\'s latency?', options: ['TTS vocoder', 'Endpointing silence wait', 'JSON parsing', 'DNS lookup'], answer: 1, explain: 'Waiting for 500–800 ms of silence before deciding the turn ended often dominates; semantic endpointing can shorten it safely.' },
    { q: 'After a barge-in, what must happen to the agent\'s last message in history?', options: ['Keep it in full', 'Delete the whole conversation', 'Truncate it to what the user actually heard', 'Replace it with the user\'s interruption'], answer: 2, explain: 'Otherwise the model believes it said things the user never heard.' },
    { q: 'Which work is safe to start on a partial transcript?', options: ['Cancelling an order', 'Charging a card', 'Prefetching the caller\'s account record', 'Sending a confirmation SMS'], answer: 2, explain: 'Only reversible, side-effect-free work like prefetching or warming caches.' },
    { q: 'The main advantage of speech-to-speech realtime models over cascaded pipelines is...', options: ['Lower latency and preserved tone', 'Easier text-based evals', 'Freedom to use any LLM', 'Lower cost per minute in all cases'], answer: 0, explain: 'One hop removes STT/TTS handoffs and keeps paralinguistic cues; control and debuggability are the trade-offs.' },
    { q: 'An agent on speakerphone keeps interrupting itself. Most likely cause?', options: ['LLM temperature too high', 'Missing acoustic echo cancellation', 'Wrong TTS voice', 'Too short system prompt'], answer: 1, explain: 'Its own playback leaks into the microphone and VAD treats it as user speech.' },
    { q: 'A CRM lookup takes ~3 s. Best behaviour?', options: ['Stay silent until it returns', 'Hang up and call back', 'Say a short holding phrase after ~700 ms, then answer or explain the failure', 'Answer from memory without the tool'], answer: 2, explain: 'Cover latency with a relevant filler, enforce a timeout, and fail honestly.' },
  ],
  cheatsheet: [
    { k: 'Target', v: 'voice-to-voice < 1 s p50, < 1.5 s p95, measured at the client' },
    { k: 'Budget', v: 'capture → network → endpoint wait → STT → LLM TTFT → TTS TTFA → playback' },
    { k: 'Overlap', v: 'streaming STT while talking, TTS on first sentence, play while generating' },
    { k: 'Endpointing', v: 'VAD silence 300–800 ms + semantic end-of-turn model' },
    { k: 'Silero VAD', v: 'VADIterator(model, sampling_rate=16000, min_silence_duration_ms=500); 512-sample frames' },
    { k: 'Barge-in', v: 'user speech > ~250 ms → cancel LLM/TTS, flush audio, truncate history' },
    { k: 'Realtime API', v: 'turn_detection server_vad | semantic_vad; conversation.item.truncate(audio_end_ms)' },
    { k: 'Partials', v: 'prefetch only; never side effects on unfinished sentences' },
    { k: 'Tool latency', v: 'filler after ~700 ms, hard timeout, honest failure message' },
    { k: 'Echo', v: 'WebRTC AEC on; otherwise agent interrupts itself' },
    { k: 'Reconstruct', v: 'stereo audio + timed transcript + state events + tool spans per call id' },
    { k: 'Frameworks', v: 'LiveKit Agents, Pipecat (VAD, turn detection, transports, interruptions)' },
  ],
  commonWrongAnswers: [
    { wrong: '"Just use a faster LLM to fix voice latency."', right: 'Endpointing, network and TTS first-audio often matter as much; measure the full budget first.' },
    { wrong: '"Speech-to-speech is always better."', right: 'It wins on latency and naturalness but loses on control, cost and debuggability; cascaded is often right for complex, regulated flows.' },
    { wrong: '"On interruption, just stop the audio."', right: 'You must also cancel generation and truncate history to the heard portion.' },
  ],
  topicNotes: {
    'Latency as the design constraint':
      'Natural conversation has gaps of a few hundred milliseconds; beyond ~1 s of silence callers think the line dropped or start repeating themselves. Design backwards from a target (e.g. < 1 s p50 voice-to-voice) and reject components that cannot fit the budget. Measure at the client, from end of user speech to first audio sample.',
    'Where the milliseconds go':
      'Capture/framing, uplink, endpointing silence, STT finalisation, LLM time to first token, TTS time to first audio, downlink and jitter buffer, playback. Endpointing and LLM TTFT are usually the largest. Instrument every boundary with timestamps per turn and look at p95, not averages.',
    'Cascaded vs speech-to-speech':
      'Cascaded = streaming STT → LLM → streaming TTS, three swappable components with text in the middle. Speech-to-speech = a single realtime model (OpenAI `gpt-realtime`, Gemini Live) that takes audio and returns audio over WebRTC/WebSocket, with built-in VAD and interruption handling.',
    'Comparing the two architectures':
      'S2S wins on latency and naturalness (keeps tone, laughter, hesitation). Cascaded wins on control (any LLM, custom voices), cost tuning, guardrails on text, and debuggability: you can read and evaluate every hop afterwards. Many teams prototype on S2S and move complex, regulated flows to cascaded, or vice versa.',
    'What can overlap':
      'STT runs during speech, LLM drafts can start speculatively on stable partials, TTS starts on the first sentence, playback overlaps generation, and holding phrases overlap tool calls. Only endpointing silence and the first-token wait are truly serial.',
    'Voice activity detection & endpointing':
      'A VAD (Silero, WebRTC VAD) scores each 10–32 ms frame as speech or not. Endpointing turns that into a turn boundary: "speech, then ≥ T ms of silence", ideally confirmed by a semantic model that the utterance is complete.\n\n```python\nvad = VADIterator(model, sampling_rate=16000, min_silence_duration_ms=500)\n```',
    'Why endpointing is hard':
      'Thinking pauses, slow speakers, reading out phone numbers, fillers like "umm", and background chatter all look like either end-of-turn or ongoing speech. A single silence threshold cannot satisfy both fast Q&A and hesitant callers, so tune per use case and add semantic turn detection (`semantic_vad`, LiveKit turn detector).',
    'Barge-in & interruption':
      'Keep listening while speaking. On sustained user speech during playback, cancel the LLM and TTS tasks, flush queued audio, stop the speaker within ~100 ms, and treat the interruption as a new user turn. Require a minimum speech duration and echo cancellation to avoid false barge-ins.',
    'Acting on partial transcripts':
      'Partials let you start early: prefetch records, warm retrieval, draft a reply. But partials change and the end of a sentence can flip its meaning, so only do reversible, side-effect-free work until the final transcript arrives, and confirm risky actions explicitly.',
    'State after a cut-short turn':
      'After an interruption, store only the part of the agent\'s answer the user actually heard (played milliseconds mapped to words), optionally marked `[interrupted]`. With the OpenAI Realtime API send `conversation.item.truncate` with `audio_end_ms`. This prevents "as I said earlier" about unheard content.',
    'Silence, dead air & dropped calls':
      'Detect inbound silence and packet loss. Use a single check-in ("Are you still there?"), keep session state server-side so reconnects resume mid-conversation, and end gracefully with a summary if the user is gone. Never leave unexplained silence on your side.',
    'Noise, crosstalk & bad mics':
      'Noise and crosstalk cause false speech starts, false barge-ins and garbage transcripts; cheap or far-field mics lower STT accuracy. Safeguards: echo cancellation and noise suppression at the edge, VAD thresholds tuned on real audio, minimum speech duration for barge-in, and ignoring low-confidence transcripts ("Sorry, I didn\'t catch that").',
    'Staying alive during tool calls':
      'Start tools immediately (or speculatively for read-only lookups), cover waits beyond ~700 ms with a holding phrase, and enforce timeouts. Make tools fast: cache, prefetch, return partial results. A voice agent\'s tool SLA is far tighter than a text agent\'s.',
    'What to say while waiting':
      'Short, specific and honest fillers ("Let me check Friday\'s slots") beat generic "please hold". Give a second update if the wait is long. If the tool fails or returns nothing, say so and offer a next step (another date, a callback, a human) instead of inventing an answer.',
    'Reconstructing a bad call':
      'Record (with consent) stereo audio, timestamped transcript, every turn-taking event, LLM and tool spans, TTS text, model/prompt versions and network stats, all under one call id. Replay it on a timeline to attribute gaps and interruptions to a specific stage. Apply retention and redaction policies.',
  },
  videos: [
    { id: 'nA9Ze8v4yt0', topic: 'Reconstructing a bad call', note: 'How to trace multimodal LLM calls so you can inspect inputs, outputs and timings afterwards.' },
  ],
  practice: {
    title: 'Build and measure a minimal voice loop',
    steps: [
      'Wire mic capture → Silero VAD → STT → LLM (streaming) → TTS (streaming) → speaker in Python, or use Pipecat/LiveKit Agents.',
      'Log timestamps for end of speech, transcript final, LLM first token, TTS first audio and playback start for every turn.',
      'Measure voice-to-voice latency for 20 turns; report p50 and p95 and the largest stage.',
      'Implement barge-in: cancel generation, flush audio and truncate history to the played portion; verify by asking "what did you just say?".',
      'Add a fake 3 s tool and a holding phrase; then make the tool fail and check the agent apologises honestly.',
      'Try the same task on a speech-to-speech realtime API and compare latency, cost per minute and how easy each was to debug.',
    ],
    stretch: ['Tune endpointing at 300, 500 and 800 ms and count how often you get cut off.', 'Play TV audio in the background and measure false barge-ins.'],
  },
};
