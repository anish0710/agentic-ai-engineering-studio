export default {
  summary:
    'Why documents are split before embedding, the four families of chunking (fixed, recursive, structural, semantic), and how chunk size, overlap, boundaries and metadata decide whether retrieval finds the one passage that answers the question.',
  difficulty: 'intermediate',
  estMinutes: 80,
  whyInterviewersAsk: [
    'Chunking is the single cheapest lever on RAG quality and the first thing a senior engineer tunes.',
    '"What chunk size did you use and why?" separates people who measured from people who copied 1000/200 from a tutorial.',
    'It tests whether you understand embeddings: one vector per chunk means one "meaning" per chunk.',
    'Follow-ups on parent-child retrieval, tables and code show real production experience.',
  ],
  keyTerms: [
    { term: 'Chunk', definition: 'A piece of a document that gets its own embedding and is retrieved as a unit.' },
    { term: 'Chunk size', definition: 'How long each chunk is, ideally measured in tokens (not characters) because models and costs are token-based.' },
    { term: 'Overlap', definition: 'Tokens repeated at the end of one chunk and the start of the next so a sentence on a boundary is not cut in half.' },
    { term: 'Recursive splitting', definition: 'Try to split on the biggest natural separator (paragraphs), and only fall back to smaller ones (lines, sentences, words) when a piece is still too big.' },
    { term: 'Structural chunking', definition: 'Splitting along the document\'s own structure: Markdown/HTML headings, sections, slides, functions in code.' },
    { term: 'Semantic chunking', definition: 'Splitting where the topic changes, detected by a drop in embedding similarity between neighbouring sentences.' },
    { term: 'Contextual header', definition: 'A short prefix such as "HR Handbook > Leave > Parental leave" added to each chunk so it makes sense on its own.' },
    { term: 'Parent-child (small-to-big)', definition: 'Retrieve small precise chunks, but send their larger parent section to the LLM for context.' },
  ],
  concept: {
    analogy:
      'Imagine making index cards from a textbook to revise for an exam. One card per whole chapter is useless: the card is vague and you cannot find the one fact you need. One card per word is also useless: "twenty" tells you nothing. Good cards hold **one idea each**, carry the **chapter title** in the corner, and when an idea spans a page break you copy the last line onto the next card too. That is chunking: size, metadata and overlap.',
    plain:
      'An embedding squeezes a piece of text into one vector. If the piece is long and covers five topics, the vector is a blurry average and matches nothing strongly. If it is tiny, it loses the context needed to understand it. So we split documents into chunks that are big enough to stand alone and small enough to be about one thing, ideally along the document\'s natural boundaries.',
    precise:
      'Chunking maps a document **D** to an ordered set of spans **c₁…cₙ** (with optional overlap) that become the retrieval units of the index. Each chunk is embedded independently, so retrieval quality depends on (a) **semantic coherence** within a chunk, (b) **self-sufficiency** (enough context to interpret it), (c) **boundary alignment** with how answers are distributed in the text, and (d) **metadata** (doc id, section path, page, position) enabling filtering, citation and neighbour expansion. Size is constrained by the embedding model\'s max input length and by the LLM context budget (top-k × chunk size).',
    internals: [
      {
        heading: '1. Why we cannot just embed whole documents',
        body:
          '- **Embedding input limits:** many models truncate at 512 tokens (BGE, E5, MiniLM); OpenAI `text-embedding-3-*` accept 8,191 tokens. Text beyond the limit is silently ignored.\n- **Dilution:** one vector for a 30-page handbook averages every topic; a question about parental leave matches it weakly.\n- **Context budget and cost:** you want to put the 5 best *passages* in the prompt, not 5 whole documents.\n- **Citations:** a chunk with `page=12, section="Parental leave"` is a precise citation; a whole PDF is not.',
      },
      {
        heading: '2. The four families',
        body:
          '| Strategy | How it splits | Good for | Weakness |\n|---|---|---|---|\n| Fixed-size | Every N tokens with overlap | Uniform text, quick baseline | Cuts sentences and tables mid-way |\n| Recursive | Paragraph → line → sentence → word until under N | **Default for prose** | Ignores headings unless told |\n| Structural | Headings, HTML sections, slides, code functions | Docs, manuals, wikis, code | Sections can be huge or tiny, so combine with recursive |\n| Semantic | Where embedding similarity between sentences drops | Long unstructured text (transcripts) | Extra embedding cost, unstable boundaries, not always better |\n\nIn practice: **structural first, then recursive inside each section**, is the strongest simple default.',
      },
      {
        heading: '3. Size, overlap, boundaries and metadata',
        body:
          '- **Size:** a common starting range is **200–500 tokens** for Q&A over prose; 500–1000 for narrative or legal text where answers span paragraphs. Tune with an eval set, not intuition.\n- **Overlap:** 10–20% of chunk size. More overlap increases index size and returns near-duplicate neighbours; zero overlap loses boundary sentences.\n- **Boundaries:** never split inside a table row, code block, or list item if you can avoid it. Keep a table with its caption.\n- **Metadata:** `doc_id`, `chunk_index`, `section_path`, `page`, `source`, `updated_at`, `acl`. `chunk_index` lets you fetch neighbours (±1) at query time.',
      },
      {
        heading: '4. Precise vs context-rich chunks',
        body:
          'Small chunks give **high precision**: the vector is about one thing, so the right chunk ranks first. But the LLM may receive "It is capped at 20 days" without knowing what "it" is. Large chunks give **context** but retrieval gets fuzzier and prompts get expensive.\n\nPatterns that get both:\n\n1. **Contextual headers**: prepend `Title > Section` to the text you embed.\n2. **Parent-child / small-to-big**: index 128–256-token children, return their 1–2k-token parent section.\n3. **Neighbour expansion**: return chunk *i* plus *i−1* and *i+1*.\n4. **Contextual retrieval**: have an LLM write a one-sentence context for each chunk (Anthropic\'s published technique) before embedding.',
      },
    ],
  },
  animations: [
    {
      title: 'Structural + recursive chunking pipeline',
      nodes: [
        { id: 'doc', label: 'Clean document', sub: 'Markdown with headings', icon: 'doc' },
        { id: 'struct', label: 'Header splitter', sub: '#, ##, ###', icon: 'tool' },
        { id: 'rec', label: 'Recursive splitter', sub: '≤ 400 tokens, 15% overlap', icon: 'code' },
        { id: 'meta', label: 'Enrich', sub: 'section path · ids', icon: 'brain' },
        { id: 'emb', label: 'Embed + index', sub: 'one vector per chunk', icon: 'vector' },
      ],
      steps: [
        { from: 'doc', to: 'struct', label: 'Split on headings', detail: 'The handbook is split into sections such as "Leave > Parental leave". Each section remembers its heading path as metadata.' },
        { from: 'struct', to: 'struct', label: 'Check section size', detail: 'Short sections are already good chunks. A 3,000-token "Benefits" section is too big for one vector.' },
        { from: 'struct', to: 'rec', label: 'Oversized sections only', detail: 'Large sections go to a recursive splitter that tries paragraph breaks first, then lines, then sentences.' },
        { from: 'rec', to: 'rec', label: 'Add overlap', detail: 'The last ~60 tokens of each chunk are repeated at the start of the next, so boundary sentences survive.' },
        { from: 'rec', to: 'meta', label: 'Attach metadata', detail: 'Each chunk gets doc_id, chunk_index, section_path, page and a stable chunk_id = doc_id#index.' },
        { from: 'meta', to: 'meta', label: 'Prepend context', detail: 'The text that gets embedded becomes "HR Handbook > Leave > Parental leave\\n\\n<chunk text>".' },
        { from: 'meta', to: 'emb', label: 'Embed and store', detail: 'Each chunk becomes one vector plus payload. Retrieval later returns these units.' },
      ],
    },
    {
      title: 'Small-to-big retrieval',
      nodes: [
        { id: 'q', label: 'Query', sub: '"parental leave cap?"', icon: 'user' },
        { id: 'child', label: 'Child index', sub: '200-token chunks', icon: 'vector' },
        { id: 'parent', label: 'Parent store', sub: 'full sections', icon: 'db' },
        { id: 'llm', label: 'LLM', icon: 'llm' },
      ],
      steps: [
        { from: 'q', to: 'child', label: 'Search small chunks', detail: 'Small chunks have sharp embeddings, so the exact sentence about the leave cap ranks first.' },
        { from: 'child', to: 'parent', label: 'Look up parent_id', detail: 'Each child stores the id of the section it came from.' },
        { from: 'parent', to: 'parent', label: 'De-duplicate parents', detail: 'Three children from the same section map to one parent, saving context tokens.' },
        { from: 'parent', to: 'llm', label: 'Send full sections', detail: 'The LLM sees the whole "Parental leave" section, so pronouns and exceptions are understood.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Fixed-size token chunking from scratch',
      language: 'python',
      code: `# uv add tiktoken
import tiktoken

enc = tiktoken.get_encoding("cl100k_base")


def chunk_tokens(text: str, size: int = 200, overlap: int = 30) -> list[str]:
    assert 0 <= overlap < size
    ids = enc.encode(text)
    chunks, step = [], size - overlap
    for start in range(0, len(ids), step):
        window = ids[start:start + size]
        chunks.append(enc.decode(window))
        if start + size >= len(ids):
            break
    return chunks


text = open("handbook.md", encoding="utf-8").read()
chunks = chunk_tokens(text)
print(len(enc.encode(text)), "tokens ->", len(chunks), "chunks")
print(repr(chunks[1][:80]))`,
      explanation:
        'Measure in **tokens**, not characters: models, limits and costs are all token-based. This is the baseline every other strategy should beat on your eval set. Notice the weakness in the output: the chunk starts mid-sentence because fixed windows ignore structure.',
      output: "2412 tokens -> 15 chunks\n'ays per calendar year. Unused days can be carried over up to a maximum of 5 days'",
    },
    {
      title: 'Structural + recursive chunking with LangChain splitters',
      language: 'python',
      code: `# uv add langchain-text-splitters tiktoken
from langchain_text_splitters import MarkdownHeaderTextSplitter, RecursiveCharacterTextSplitter

markdown = open("handbook.md", encoding="utf-8").read()

# 1) Structural: split on headings, keep the heading path as metadata
header_splitter = MarkdownHeaderTextSplitter(
    headers_to_split_on=[("#", "h1"), ("##", "h2"), ("###", "h3")],
    strip_headers=False,
)
sections = header_splitter.split_text(markdown)          # list[Document]

# 2) Recursive: only oversized sections get split further, measured in tokens
recursive = RecursiveCharacterTextSplitter.from_tiktoken_encoder(
    encoding_name="cl100k_base",
    chunk_size=400,
    chunk_overlap=60,
    separators=["\\n\\n", "\\n", ". ", " ", ""],
)
chunks = recursive.split_documents(sections)

# 3) Enrich: stable ids + contextual header for embedding
for i, c in enumerate(chunks):
    path = " > ".join(c.metadata[k] for k in ("h1", "h2", "h3") if k in c.metadata)
    c.metadata.update({"doc_id": "handbook.md", "chunk_index": i,
                       "chunk_id": f"handbook.md#{i}", "section_path": path})
    c.metadata["embed_text"] = f"{path}\\n\\n{c.page_content}"

print(len(sections), "sections ->", len(chunks), "chunks")
print(chunks[3].metadata["section_path"])
print(chunks[3].page_content[:90])`,
      explanation:
        '`MarkdownHeaderTextSplitter` gives every section its heading path (`{"h1": "HR Handbook", "h2": "Leave"}`), and the recursive splitter only cuts sections that are still too long, preferring paragraph breaks. Store `embed_text` (with the contextual header) for the vector, but show the plain `page_content` in citations.',
      output: '11 sections -> 17 chunks\nHR Handbook > Leave > Parental leave\n### Parental leave\nPrimary caregivers receive 16 weeks of paid leave. Secondary caregivers rece',
    },
    {
      title: 'Semantic chunking from scratch',
      language: 'python',
      code: `# uv add sentence-transformers numpy
import re

import numpy as np
from sentence_transformers import SentenceTransformer

model = SentenceTransformer("BAAI/bge-small-en-v1.5")


def semantic_chunks(text: str, percentile: float = 90, max_sentences: int = 12) -> list[str]:
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\\s+", text) if s.strip()]
    if len(sentences) < 3:
        return [text]
    emb = model.encode(sentences, normalize_embeddings=True)
    sims = np.sum(emb[:-1] * emb[1:], axis=1)            # cosine of neighbours
    distances = 1 - sims
    cut = np.percentile(distances, percentile)           # biggest topic shifts

    chunks, current = [], [sentences[0]]
    for sent, dist in zip(sentences[1:], distances):
        if dist > cut or len(current) >= max_sentences:
            chunks.append(" ".join(current))
            current = []
        current.append(sent)
    chunks.append(" ".join(current))
    return chunks


transcript = open("podcast.txt", encoding="utf-8").read()
for c in semantic_chunks(transcript)[:3]:
    print("-", c[:70], "...")`,
      explanation:
        'Breakpoints are placed where neighbouring sentences are least similar (top 10% of distances). A `max_sentences` cap prevents giant chunks. LangChain ships the same idea as `SemanticChunker` in `langchain_experimental.text_splitter`. Benchmarks show semantic chunking is **not reliably better** than recursive splitting on structured docs, so use it where structure is absent (transcripts, chats) and measure.',
      output: '- Welcome back to the show. Today we are talking about vector databases ...\n- Let us start with HNSW. The idea is a layered graph where each node ...\n- Switching gears to pricing, most managed services charge per GB ...',
    },
    {
      title: 'Parent-child chunks (small-to-big)',
      language: 'python',
      code: `from langchain_text_splitters import RecursiveCharacterTextSplitter

parent_splitter = RecursiveCharacterTextSplitter.from_tiktoken_encoder(chunk_size=1200, chunk_overlap=0)
child_splitter = RecursiveCharacterTextSplitter.from_tiktoken_encoder(chunk_size=200, chunk_overlap=30)

text = open("handbook.md", encoding="utf-8").read()
parents: dict[str, str] = {}
children: list[dict] = []

for p_idx, parent in enumerate(parent_splitter.split_text(text)):
    parent_id = f"handbook.md#p{p_idx}"
    parents[parent_id] = parent
    for c_idx, child in enumerate(child_splitter.split_text(parent)):
        children.append({"id": f"{parent_id}c{c_idx}", "text": child, "parent_id": parent_id})

# index children in the vector DB; at query time:
def expand(hit_ids: list[str]) -> list[str]:
    seen, out = set(), []
    for cid in hit_ids:
        pid = next(c["parent_id"] for c in children if c["id"] == cid)
        if pid not in seen:
            seen.add(pid)
            out.append(parents[pid])
    return out

print(len(parents), "parents,", len(children), "children")`,
      explanation:
        'Children are embedded for **precise matching**; parents are what the LLM reads for **context**. LangChain\'s `ParentDocumentRetriever` and LlamaIndex\'s auto-merging retriever implement the same idea. Use a dict (or a key-value table) for the parent store, not the vector index.',
      output: '3 parents, 15 children',
    },
  ],
  gotchas: [
    { title: 'Measuring size in characters', body: 'A 1,000-character chunk is ~250 English tokens but far more for code, URLs or non-Latin scripts. Use token-based length functions so you never exceed the embedding model\'s limit (and get silently truncated).' },
    { title: 'Copying 1000/200 from a tutorial', body: 'There is no universal best size. FAQ-style docs want small chunks, contracts want larger ones. Build 30–50 question/answer pairs and compare hit rate for 2–3 sizes.' },
    { title: 'Splitting tables and code', body: 'A table split across chunks loses its header row; a function split in half is meaningless. Treat tables and code blocks as atomic units (or repeat the header row in each piece).' },
    { title: 'Orphan chunks', body: '"This applies only to contractors." What does? Without a contextual header or neighbour expansion, the chunk is unanswerable on its own.' },
    { title: 'Huge overlap', body: '50% overlap doubles the index, doubles embedding cost and fills top-k with near-identical neighbours. 10–20% is usually enough.' },
    { title: 'Changing chunking without re-indexing', body: 'Chunk ids are derived from positions; changing the strategy means a full re-chunk and re-embed of every document, so version your chunking config.' },
  ],
  productionReality:
    '**Typical failures:** the right document is retrieved but the answer sits in the neighbouring chunk; tables answered wrongly because the header row was in another chunk; top-5 is five overlapping slices of the same paragraph; answers that ignore an exception stated in the next paragraph.\n\n**How to diagnose:** print the retrieved chunks for failing questions and read them as the LLM would. Track **hit rate@k** and **MRR** on a labelled set while varying chunk size/overlap. Log `chunk_id` and `chunk_index` with every answer so you can check whether expanding neighbours would have helped.',
  tradeoffs: [
    { option: 'Small chunks (100–250 tokens)', pros: 'Precise matches, cheap prompts, sharp citations', cons: 'Missing context, pronouns without referents', useWhen: 'FAQs, short factual lookups; pair with parent expansion' },
    { option: 'Medium chunks (300–600 tokens)', pros: 'Balanced; good default for prose', cons: 'Still may split long arguments', useWhen: 'Most document Q&A as a starting point' },
    { option: 'Large chunks (800–1500 tokens)', pros: 'Rich context, fewer boundary issues', cons: 'Diluted embeddings, expensive prompts, fewer distinct sources in top-k', useWhen: 'Legal/narrative text, or as the parent level' },
    { option: 'Semantic chunking', pros: 'Topic-aligned boundaries without structure', cons: 'Extra embedding cost, unpredictable sizes', useWhen: 'Transcripts, chat logs, unstructured long text' },
  ],
  interview: [
    { level: 'basic', q: 'Why do we chunk documents before embedding them?', a: 'Three reasons: embedding models have input limits (often 512 tokens) and silently truncate; one vector for a long multi-topic document is a blurry average that matches specific questions weakly; and we want to place a few precise passages in the prompt with exact citations rather than whole documents.' },
    { level: 'basic', q: 'What is chunk overlap and how much would you use?', a: 'Overlap repeats the tail of one chunk at the start of the next, so a sentence spanning a boundary appears complete in at least one chunk. I start at 10–20% of chunk size. More overlap inflates the index and returns near-duplicate neighbours.' },
    { level: 'basic', q: 'How does a recursive character splitter work?', a: 'It has an ordered list of separators such as paragraph break, newline, sentence end, space. It splits on the first; any piece still larger than the limit is split again on the next separator, and so on, then merges small pieces back up to the target size with overlap. The result respects natural boundaries whenever possible.' },
    { level: 'intermediate', q: 'How would you choose a chunk size for a new corpus?', a: 'Start from the document structure and query type: short factual questions favour 200–400 tokens, reasoning across paragraphs favours larger chunks. Then measure: build a small labelled set of questions with the passage that answers them, index with two or three sizes, and compare hit rate@k and MRR, plus end-to-end answer faithfulness. Pick the cheapest config that wins.' },
    { level: 'intermediate', q: 'When is semantic chunking worth it?', a: 'When the text has no structure to split on, such as transcripts, chat logs or OCR\'d pages, and topics drift. It costs an embedding call per sentence and boundaries can be unstable. For Markdown or HTML documents, header-based plus recursive splitting is usually as good or better and far cheaper, so I would only adopt semantic chunking if it wins on my eval.' },
    { level: 'intermediate', q: 'How do you chunk tables?', a: 'Keep each table atomic with its caption if it fits; otherwise split by rows and repeat the header row in every piece. I often add a row-level text form ("Plan: Pro, Price: $20/month") for retrieval and keep the Markdown table for the LLM. Never let a generic splitter cut a table in the middle of a row.' },
    { level: 'intermediate', q: 'Explain the trade-off between small precise chunks and larger context-rich chunks, and how to get both.', a: 'Small chunks produce sharp vectors and precise top-1 hits but can lack context; large chunks carry context but dilute the vector and cost more tokens. To get both I index small children and return their parent section (small-to-big), add a contextual header with the document and section path to each chunk, or expand to neighbouring chunks at query time.' },
    { level: 'advanced', q: 'Retrieval finds the right document but the answer is often incomplete. What do you look at?', a: 'Read the retrieved chunks for failing queries. Usually the answer spans a boundary or the exception is in the next paragraph. Fixes: increase overlap slightly, align boundaries with headings, add neighbour expansion or parent retrieval, or raise chunk size for that document type. I would confirm with hit rate on a labelled set that includes multi-paragraph answers.' },
    { level: 'advanced', q: 'You need to change the chunking strategy for a 5M-chunk production index. How do you roll it out?', a: 'Treat chunking config as a versioned artifact. Build a new index (new collection) in the background with the new config, evaluate it offline against the old one, then shadow or A/B a share of traffic, and finally switch an alias to the new collection. Keep the old one for rollback. Mixing chunking versions in one collection makes ids and eval results meaningless.' },
    { level: 'advanced', q: 'What is contextual retrieval and why does it help?', a: 'Before embedding, an LLM writes a short, chunk-specific context ("This chunk is from ACME\'s 2025 10-K, section on revenue by region") which is prepended to the chunk for both the embedding and the BM25 index. It fixes orphan chunks that are ambiguous in isolation. Anthropic reported large drops in retrieval failures with it, at the cost of one cheap LLM call per chunk (made cheaper with prompt caching).' },
  ],
  quiz: [
    { q: 'Why should chunk size be measured in tokens rather than characters?', options: ['Characters are not supported by vector DBs', 'Tokens are always shorter', 'It makes overlap unnecessary', 'Model limits and costs are token-based, and characters-per-token varies by content'], answer: 3, explain: 'Code, URLs and non-English text have very different characters-per-token ratios.' },
    { q: 'Which strategy is the strongest simple default for Markdown documentation?', options: ['Header-based splitting, then recursive splitting of large sections', 'Fixed 1000-character windows', 'One chunk per document', 'One chunk per sentence'], answer: 0, explain: 'Structure first, then size control, keeps chunks coherent and well-labelled.' },
    { q: 'What does semantic chunking use to decide where to split?', options: ['Heading levels', 'Fixed token counts', 'Drops in embedding similarity between neighbouring sentences', 'BM25 scores'], answer: 2, explain: 'It splits where consecutive sentences are least similar, i.e. likely topic shifts.' },
    { q: 'Top-5 results are five slices of the same paragraph. Most likely cause?', options: ['Overlap is far too large', 'The embedding model is multilingual', 'Chunk size is in tokens', 'Metadata filters are on'], answer: 0, explain: 'Heavy overlap creates near-duplicate chunks that crowd top-k.' },
    { q: 'In small-to-big retrieval, what is embedded and what is sent to the LLM?', options: ['Parents embedded, children sent', 'Children embedded, parents sent', 'Both embedded, nothing sent', 'Only titles embedded'], answer: 1, explain: 'Small children give precise matches; parents give the LLM context.' },
  ],
  cheatsheet: [
    { k: 'Why chunk', v: 'embedding limits (often 512 tokens) · avoid blurry averages · precise citations · prompt budget' },
    { k: 'Default', v: 'structural (headings) → recursive (≤ 300–500 tokens) · overlap 10–20%' },
    { k: 'Fixed', v: 'every N tokens with overlap; baseline only' },
    { k: 'Recursive', v: 'separators ["\\n\\n", "\\n", ". ", " ", ""] tried in order' },
    { k: 'Semantic', v: 'split where neighbour-sentence cosine distance > percentile; for transcripts' },
    { k: 'LangChain', v: 'RecursiveCharacterTextSplitter.from_tiktoken_encoder · MarkdownHeaderTextSplitter' },
    { k: 'Metadata', v: 'doc_id, chunk_index, chunk_id, section_path, page, source, updated_at, acl' },
    { k: 'Context fixes', v: 'contextual header · neighbour expansion · parent-child · contextual retrieval' },
    { k: 'Atomic units', v: 'tables (with header row), code blocks, list items' },
    { k: 'Tune with', v: 'labelled Q→passage set: hit rate@k, MRR, then answer faithfulness' },
  ],
  commonWrongAnswers: [
    { wrong: '"Bigger chunks are always better because the LLM gets more context."', right: 'Bigger chunks dilute the embedding and lower retrieval precision; use small-to-big to get context without losing precision.' },
    { wrong: '"Semantic chunking is the best strategy."', right: 'It helps for unstructured text but often does not beat structure-aware recursive splitting; measure before adopting.' },
    { wrong: '"1000 characters with 200 overlap is the standard."', right: 'It is a tutorial default; the right size depends on documents and queries and must be tuned with an eval set.' },
  ],
  topicNotes: {
    'Why documents must be split':
      'Embedding models have input limits (often 512 tokens) and silently truncate anything longer. A single vector for a long, multi-topic document is a blurry average that matches specific questions weakly. Chunks also keep prompts small and make citations precise (page, section). So each chunk should be about one idea and still make sense on its own.',
    'Fixed, recursive, structural & semantic':
      '**Fixed** cuts every N tokens (baseline). **Recursive** tries paragraph → line → sentence → word separators until pieces fit (default for prose). **Structural** follows headings, HTML sections, slides or code functions. **Semantic** splits where embedding similarity between neighbouring sentences drops (useful for transcripts). Combining structural then recursive is the strongest simple default.\n\n```python\nfrom langchain_text_splitters import RecursiveCharacterTextSplitter\nsplitter = RecursiveCharacterTextSplitter.from_tiktoken_encoder(chunk_size=400, chunk_overlap=60)\nchunks = splitter.split_text(text)\n```',
    'Size, overlap, boundaries & metadata':
      'Start around 200–500 tokens with 10–20% overlap, measured in tokens. Keep tables, code blocks and list items intact, and align boundaries with headings. Attach `doc_id`, `chunk_index`, `section_path`, `page` and `source` to every chunk so you can filter, cite and fetch neighbours. Validate choices with hit rate@k on a labelled question set.',
    'Precise chunks vs context-rich chunks':
      'Small chunks give sharp embeddings and precise matches but may lack context; large chunks carry context but retrieve less precisely and cost more tokens. Get both with contextual headers (`Doc > Section` prepended), parent-child (small-to-big) retrieval, neighbour expansion, or LLM-generated contextual retrieval.',
  },
  videos: [
    { id: 'SEWS9P4ODmc', topic: 'Fixed, recursive, structural & semantic', note: 'Length-based, recursive, document-structure and semantic text splitters in LangChain with code.' },
    { id: 'J5_-l7WIO_w', note: 'See chunking choices in context inside a complete RAG build (YouTube transcript chatbot).' },
  ],
  practice: {
    title: 'Chunking bake-off',
    steps: [
      'Take one long Markdown or PDF document from your M4.1 ingestion output.',
      'Write 20 questions and, for each, note the exact passage that answers it.',
      'Create three chunkings: fixed 256 tokens, recursive 400/60, header + recursive 400/60.',
      'Embed each with the same model and measure hit rate@5 (does any top-5 chunk contain the answer passage?).',
      'Print the failures for the worst config and categorise them (boundary cut, missing context, table split).',
    ],
    stretch: ['Add small-to-big retrieval and measure whether answer completeness improves.', 'Try semantic chunking on a transcript and compare.'],
  },
};
