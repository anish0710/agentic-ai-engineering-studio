export default {
  summary:
    'How to turn a messy pile of PDFs, web pages and Word files into clean, structured, de-duplicated records with stable ids and metadata, so that every later RAG stage (chunking, embedding, retrieval) has something trustworthy to work with.',
  difficulty: 'intermediate',
  estMinutes: 90,
  whyInterviewersAsk: [
    'Most real RAG failures are ingestion failures: garbled tables, missing pages, duplicated docs or stale versions, not "the model was bad".',
    'It shows whether you have shipped RAG on real enterprise documents or only on a tidy demo PDF.',
    'Incremental re-indexing (updates and deletes) is a classic system-design follow-up: "what happens when the policy doc changes?"',
    'Metadata decisions made here (source, page, section, ACL, date) decide what filters and citations are possible later.',
  ],
  keyTerms: [
    { term: 'Ingestion pipeline', definition: 'The code that loads raw files, extracts text, cleans it, attaches metadata and hands records to chunking and indexing.' },
    { term: 'Parser / loader', definition: 'A library that reads one format (PDF, HTML, DOCX) and returns text plus structure. Examples: pypdf, PyMuPDF, BeautifulSoup, python-docx, Docling, Unstructured.' },
    { term: 'OCR', definition: 'Optical Character Recognition: turning pixels of a scanned page into text. Needed when a PDF has no text layer.' },
    { term: 'Text layer', definition: 'The invisible, selectable text inside a "digital" PDF. If you cannot select text in a viewer, there is no text layer and you need OCR.' },
    { term: 'Boilerplate', definition: 'Repeated noise such as headers, footers, nav bars, cookie banners and page numbers that adds tokens but no meaning.' },
    { term: 'Content hash', definition: 'A fingerprint (e.g. SHA-256) of normalised text. Same hash = exact duplicate; changed hash = document was updated.' },
    { term: 'Near-duplicate', definition: 'Documents that differ only slightly (a date, a footer). Found with MinHash/SimHash rather than exact hashes.' },
    { term: 'Incremental re-indexing', definition: 'Only re-processing documents that were added, changed or deleted since the last run, instead of rebuilding the whole index.' },
  ],
  concept: {
    analogy:
      'Think of a library receiving donated boxes of books. Before anything goes on a shelf, a librarian unpacks each box, throws away the packing peanuts, photocopies damaged pages that cannot be read, notices that three copies of the same book arrived, writes a catalogue card (title, author, edition, date) and replaces last year\'s edition instead of shelving both. **Ingestion is that librarian.** If the catalogue is wrong, no amount of clever searching later will find the right book.',
    plain:
      'Ingestion means: read every file, pull out the real text (and tables), remove noise, keep the useful structure (headings, lists, page numbers), attach metadata (where it came from, when, who may see it), give it a stable id, and remember a fingerprint so you can tell next time whether it changed. The output is a list of clean **document records**, not a bag of strings.',
    precise:
      'An ingestion pipeline is an idempotent ETL job: **extract** (format-specific parsing, OCR fallback), **transform** (Unicode normalisation, boilerplate removal, structure preservation, metadata enrichment, de-duplication), and **load** (emit `{doc_id, version_hash, text|elements, metadata}` records to chunking/indexing). Correctness properties: deterministic ids, change detection via content hashes, and tombstoning of deleted sources so the index never serves stale content.',
    internals: [
      {
        heading: '1. Format by format: what is actually inside',
        body:
          '| Format | What it really is | Typical tool | Main trap |\n|---|---|---|---|\n| Digital PDF | Positioned glyphs on a canvas, no paragraphs | pypdf, PyMuPDF, pdfplumber, Docling | Reading order, columns, tables, hyphenation |\n| Scanned PDF / image | Pixels only | Tesseract, cloud OCR (Textract, Azure Document Intelligence), VLM parsing | Accuracy, cost, latency |\n| HTML | A DOM tree with nav, ads, scripts | BeautifulSoup, trafilatura | Boilerplate, JS-rendered content |\n| DOCX | Zipped XML with real paragraphs and styles | python-docx, Docling | Tables and text boxes are separate objects |\n| CSV / JSON / DB rows | Already structured | pandas, plain Python | Turning rows into readable text with field names |\n\nA PDF does not "contain paragraphs". The parser guesses them from coordinates, which is why two-column papers often come out interleaved.',
      },
      {
        heading: '2. When OCR is required (and how to detect it)',
        body:
          'Extract text page by page. If a page returns almost no characters but the page clearly has content (or contains a full-page image), it is scanned. Route **only those pages** to OCR. OCR is 10–100x slower and introduces errors (`rn` vs `m`, `0` vs `O`), so never OCR everything by default. For complex layouts (forms, invoices, tables), layout-aware tools (Docling, Unstructured hi_res, Azure Document Intelligence, AWS Textract) or a vision LLM usually beat raw Tesseract.',
      },
      {
        heading: '3. Clean, but keep structure',
        body:
          'Good cleaning **removes noise and keeps signal**:\n\n- Normalise Unicode (NFKC), fix ligatures (`ﬁ` → `fi`), join hyphenated line breaks, collapse whitespace.\n- Strip repeated headers/footers and page numbers (detect lines that repeat on most pages).\n- **Keep** headings, list markers and table structure. Converting to Markdown is a great intermediate format because chunkers can split on `#` headings later.\n- Do **not** lowercase, strip punctuation or remove stop-words. That was for old keyword search; it destroys meaning for embeddings and LLMs.',
      },
      {
        heading: '4. Records, ids and metadata',
        body:
          'Emit a record like:\n\n```json\n{\n  "doc_id": "hr-handbook.pdf",\n  "version_hash": "9f2c...",\n  "text": "# Leave policy\\n...",\n  "metadata": {"source": "sharepoint://hr/hr-handbook.pdf", "title": "HR Handbook", "page_count": 42,\n               "updated_at": "2026-11-02", "department": "HR", "acl": ["all-staff"]}\n}\n```\n\n`doc_id` must be **stable** (derived from the source path/URL, not a random UUID) so the next run can match it. Metadata you forget now (page, section, ACL, date) cannot be filtered or cited later.',
      },
      {
        heading: '5. Duplicates, updates and deletes',
        body:
          'Keep a **manifest**: `doc_id → version_hash`. On each run:\n\n1. New `doc_id` → ingest.\n2. Same `doc_id`, different hash → **delete old chunks for that doc_id, then insert new ones** (an upsert by doc).\n3. Same hash → skip (saves embedding cost).\n4. `doc_id` in manifest but missing from source → delete its chunks (tombstone).\n\nExact duplicates across different paths are caught by hashing normalised text; near-duplicates (same doc with a different footer) need MinHash/SimHash with a similarity threshold.',
      },
    ],
  },
  animations: [
    {
      title: 'From raw files to clean records',
      nodes: [
        { id: 'src', label: 'Sources', sub: 'PDF · HTML · DOCX', icon: 'doc' },
        { id: 'parse', label: 'Parser', sub: 'pypdf · bs4 · docx', icon: 'code' },
        { id: 'ocr', label: 'OCR fallback', sub: 'scanned pages only', icon: 'eye' },
        { id: 'clean', label: 'Clean + enrich', sub: 'normalise · metadata', icon: 'tool' },
        { id: 'manifest', label: 'Manifest', sub: 'doc_id → hash', icon: 'db' },
        { id: 'out', label: 'Records', sub: 'to chunking', icon: 'queue' },
      ],
      steps: [
        { from: 'src', to: 'parse', label: 'Route by file type', detail: 'Each file is sent to a format-specific parser: PDFs page by page, HTML as a DOM, DOCX as paragraphs with styles.' },
        { from: 'parse', to: 'parse', label: 'Detect empty pages', detail: 'A PDF page returning fewer than ~20 characters but containing an image is flagged as scanned.' },
        { from: 'parse', to: 'ocr', label: 'Send only scanned pages', detail: 'OCR is slow and error-prone, so only pages with no text layer go through Tesseract or a layout-aware OCR service.' },
        { from: 'ocr', to: 'clean', label: 'Merge OCR text back', detail: 'OCR output is stitched back into page order so the document reads correctly.' },
        { from: 'parse', to: 'clean', label: 'Raw text + structure', detail: 'Headings, list items and tables are preserved (ideally as Markdown), not flattened into one blob.' },
        { from: 'clean', to: 'clean', label: 'Normalise & strip boilerplate', detail: 'NFKC Unicode, fix hyphenation, remove repeated headers/footers. Attach source, title, page, date, ACL metadata.' },
        { from: 'clean', to: 'manifest', label: 'Hash & compare', detail: 'SHA-256 of normalised text is compared to the stored hash for this doc_id: new, changed, unchanged or deleted.' },
        { from: 'manifest', to: 'out', label: 'Emit only what changed', detail: 'New/changed docs go to chunking; unchanged are skipped; deleted docs produce a delete instruction for the index.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Extract text from PDF (with OCR detection), HTML and DOCX',
      language: 'python',
      code: `# uv add pypdf beautifulsoup4 python-docx
from pathlib import Path

import docx                      # python-docx
from bs4 import BeautifulSoup
from pypdf import PdfReader


def load_pdf(path: Path) -> list[dict]:
    """One element per page so we keep page numbers for citations."""
    pages = []
    for i, page in enumerate(PdfReader(path).pages, start=1):
        text = page.extract_text() or ""
        pages.append({
            "text": text,
            "page": i,
            "needs_ocr": len(text.strip()) < 20,   # no text layer -> scanned page
        })
    return pages


def load_html(path: Path) -> list[dict]:
    soup = BeautifulSoup(path.read_text(encoding="utf-8"), "html.parser")
    for tag in soup(["script", "style", "nav", "header", "footer", "aside", "form"]):
        tag.decompose()                         # remove boilerplate containers
    main = soup.find("main") or soup.find("article") or soup.body or soup
    lines = []
    for el in main.find_all(["h1", "h2", "h3", "p", "li", "td"]):
        text = el.get_text(" ", strip=True)
        if not text:
            continue
        if el.name in ("h1", "h2", "h3"):
            text = "#" * int(el.name[1]) + " " + text   # keep headings as Markdown
        elif el.name == "li":
            text = "- " + text
        lines.append(text)
    title = soup.title.get_text(strip=True) if soup.title else path.stem
    return [{"text": "\\n".join(lines), "title": title}]


def load_docx(path: Path) -> list[dict]:
    lines = []
    for p in docx.Document(path).paragraphs:
        if not p.text.strip():
            continue
        style = p.style.name if p.style is not None else ""
        if style.startswith("Heading"):
            level = int(style.split()[-1]) if style.split()[-1].isdigit() else 1
            lines.append("#" * level + " " + p.text.strip())
        else:
            lines.append(p.text.strip())
    return [{"text": "\\n".join(lines)}]


LOADERS = {".pdf": load_pdf, ".html": load_html, ".htm": load_html, ".docx": load_docx}

if __name__ == "__main__":
    for f in sorted(Path("corpus").rglob("*")):
        loader = LOADERS.get(f.suffix.lower())
        if loader is None:
            continue
        elements = loader(f)
        ocr = sum(e.get("needs_ocr", False) for e in elements)
        chars = sum(len(e["text"]) for e in elements)
        print(f"{f.name:30} elements={len(elements):3} chars={chars:6} ocr_pages={ocr}")`,
      explanation:
        'Three ideas to copy:\n\n1. **Keep pages separate** for PDFs so every chunk can later cite `page=7`.\n2. **Flag, do not guess**: an almost-empty page is a scanned page; route it to OCR instead of indexing an empty string.\n3. **Convert structure to Markdown** (`#` headings, `-` lists). Chunkers can split on it and LLMs read it well.\n\nFor complex layouts (multi-column papers, tables, forms) swap in a layout-aware parser such as **Docling**, **PyMuPDF4LLM** or **Unstructured**; the record shape stays the same.',
      output:
        'employee-handbook.pdf          elements= 42 chars= 98213 ocr_pages=0\nscanned-contract.pdf           elements=  6 chars=    12 ocr_pages=6\nrefund-policy.html             elements=  1 chars=  4120 ocr_pages=0\nonboarding.docx                elements=  1 chars=  7311 ocr_pages=0',
    },
    {
      title: 'OCR fallback for scanned pages',
      language: 'python',
      code: `# uv add pymupdf pytesseract pillow   (and install the tesseract binary:
#   Windows: winget install UB-Mannheim.TesseractOCR | macOS: brew install tesseract | Ubuntu: apt install tesseract-ocr)
import io

import fitz                     # PyMuPDF
import pytesseract
from PIL import Image


def ocr_pdf_page(path: str, page_number: int, dpi: int = 300) -> str:
    """page_number is 1-based, matching load_pdf()."""
    with fitz.open(path) as doc:
        page = doc[page_number - 1]
        pix = page.get_pixmap(dpi=dpi)               # render page to an image
        img = Image.open(io.BytesIO(pix.tobytes("png")))
    return pytesseract.image_to_string(img, lang="eng")


text = ocr_pdf_page("corpus/scanned-contract.pdf", 1)
print(text[:200])`,
      explanation:
        'Render at **300 DPI**; lower resolutions sharply increase OCR errors. Always store `"ocr": true` in the metadata of OCR-derived text so you can later explain (and filter) lower-confidence content. For forms and tables a managed service (AWS Textract, Azure Document Intelligence, Google Document AI) or a vision-capable LLM often returns better structured output.',
      output: 'SERVICE AGREEMENT\nThis Agreement is entered into on 3 March 2025 between ...',
    },
    {
      title: 'Clean text while keeping structure',
      language: 'python',
      code: `import re
import unicodedata
from collections import Counter


def strip_repeated_lines(pages: list[str], min_ratio: float = 0.6) -> list[str]:
    """Remove lines (headers/footers) that appear on most pages."""
    counts = Counter()
    for p in pages:
        counts.update({ln.strip() for ln in p.splitlines() if ln.strip()})
    threshold = max(2, int(len(pages) * min_ratio))
    repeated = {ln for ln, c in counts.items() if c >= threshold}
    return ["\\n".join(ln for ln in p.splitlines() if ln.strip() not in repeated) for p in pages]


def clean(text: str) -> str:
    text = unicodedata.normalize("NFKC", text)          # fixes ligatures, full-width chars
    text = text.replace("\\u00ad", "")                  # soft hyphens
    text = re.sub(r"(\\w)-\\n(\\w)", r"\\1\\2", text)     # join words hyphenated across lines
    text = re.sub(r"^\\s*Page \\d+( of \\d+)?\\s*$", "", text, flags=re.M | re.I)
    text = re.sub(r"[ \\t]+", " ", text)                 # collapse spaces, keep newlines
    text = re.sub(r"\\n{3,}", "\\n\\n", text)            # keep paragraph breaks
    return text.strip()


pages = ["ACME Corp - Confidential\\nPage 1\\nRefunds are pro-\\ncessed in 5 days.",
         "ACME Corp - Confidential\\nPage 2\\n# Exceptions\\nGift cards are \\ufb01nal."]
for p in strip_repeated_lines(pages):
    print(repr(clean(p)))`,
      explanation:
        'Notice what we **do not** do: no lowercasing, no punctuation stripping, no stop-word removal. Headings (`# Exceptions`) survive so the chunker can use them. Repeated-line detection is a cheap, surprisingly effective way to drop headers and footers across a whole PDF.',
      output: "'Refunds are processed in 5 days.'\n'# Exceptions\\nGift cards are final.'",
    },
    {
      title: 'Incremental re-indexing with a content-hash manifest',
      language: 'python',
      code: `import hashlib
import json
from pathlib import Path

MANIFEST = Path("manifest.json")


def content_hash(text: str) -> str:
    normalised = " ".join(text.split())                 # whitespace-insensitive
    return hashlib.sha256(normalised.encode("utf-8")).hexdigest()


def plan_sync(current: dict[str, str]) -> dict[str, list[str]]:
    """current: doc_id -> cleaned text from this run."""
    old = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    new = {doc_id: content_hash(t) for doc_id, t in current.items()}

    seen_hashes: dict[str, str] = {}
    duplicates = []
    for doc_id, h in new.items():
        if h in seen_hashes:                            # same content, different path
            duplicates.append(doc_id)
        else:
            seen_hashes[h] = doc_id

    plan = {
        "add":       [d for d in new if d not in old and d not in duplicates],
        "update":    [d for d in new if d in old and old[d] != new[d] and d not in duplicates],
        "unchanged": [d for d in new if old.get(d) == new[d]],
        "delete":    [d for d in old if d not in new],
        "duplicate": duplicates,
    }
    canonical = {d: h for d, h in new.items() if d not in duplicates}
    MANIFEST.write_text(json.dumps(canonical, indent=2))  # in real code: write only after the index sync succeeds
    return plan


print(plan_sync({"handbook.pdf": "Leave: 20 days", "faq.html": "Refunds in 5 days",
                 "faq-copy.html": "Refunds  in 5 days"}))
print(plan_sync({"handbook.pdf": "Leave: 25 days", "faq.html": "Refunds in 5 days"}))`,
      explanation:
        'For **update** you delete every chunk whose `doc_id` matches, then insert the new chunks. Updating chunk-by-chunk is fragile because chunk boundaries shift when text changes. In production, persist the manifest in the same database as your vectors (or in Postgres) and only commit it **after** the index write succeeds, so a crash cannot leave the two out of sync.',
      output:
        "{'add': ['handbook.pdf', 'faq.html'], 'update': [], 'unchanged': [], 'delete': [], 'duplicate': ['faq-copy.html']}\n{'add': [], 'update': ['handbook.pdf'], 'unchanged': ['faq.html'], 'delete': [], 'duplicate': []}",
    },
  ],
  gotchas: [
    { title: 'Indexing empty or garbage pages', body: 'A scanned PDF parsed without OCR yields empty strings; a broken font encoding yields `(cid:123)` soup. Both get embedded happily. Add a quality gate: minimum characters per page and a ratio of dictionary-like words, and log every rejected page.' },
    { title: 'Random ids', body: 'Generating a new UUID per run means you can never find the old chunks to delete, so the index fills with stale duplicates. Derive `doc_id` from the source URI and chunk ids from `doc_id + chunk_index` (or a hash).' },
    { title: 'Over-cleaning', body: 'Lowercasing, removing punctuation, numbers or stop-words hurts embeddings and makes citations unreadable. Clean noise, not language.' },
    { title: 'Flattening tables', body: 'A table extracted as space-separated cells loses which number belongs to which column. Keep tables as Markdown/HTML or serialise each row as "Column: value" sentences.' },
    { title: 'Forgetting permissions', body: 'If ACL/tenant metadata is not captured at ingestion, you cannot filter at query time, and RAG will happily leak HR documents to everyone.' },
    { title: 'Multi-column PDFs', body: 'Naive extraction reads straight across both columns, interleaving sentences. Inspect a sample of output for every new document type, and use a layout-aware parser when needed.' },
  ],
  productionReality:
    '**Typical failures:** answers citing an old version of a policy (no delete-on-update), "the bot cannot find X" because X lived in a scanned appendix, ballooning embedding bills because every nightly run re-embeds unchanged docs, and leaks of restricted content due to missing ACL metadata.\n\n**How to diagnose:** keep per-document ingestion logs (parser used, pages, chars, OCR pages, hash, status); sample and eyeball cleaned output for each document type; build a tiny dashboard of docs added/updated/deleted per run; and for any bad answer, trace back from the chunk to its `doc_id`, `version_hash` and raw source.',
  tradeoffs: [
    { option: 'Simple parsers (pypdf, bs4, python-docx)', pros: 'Fast, free, local, easy to debug', cons: 'Weak on tables, columns, scanned pages', useWhen: 'Mostly digital, text-heavy documents' },
    { option: 'Layout-aware parsers (Docling, Unstructured, PyMuPDF4LLM)', pros: 'Reading order, tables, headings to Markdown', cons: 'Slower, heavier dependencies, occasional model downloads', useWhen: 'Reports, papers, manuals with tables and columns' },
    { option: 'Managed document AI / vision LLM', pros: 'Best on forms, handwriting, complex scans', cons: 'Per-page cost, latency, data leaves your network', useWhen: 'Invoices, contracts, scanned archives at moderate volume' },
  ],
  interview: [
    { level: 'basic', q: 'How do you know whether a PDF needs OCR?', a: 'Try text extraction first. If a page returns no or very few characters while clearly containing content (often a single full-page image), it has no text layer and needs OCR. I detect this per page and OCR only those pages, marking the text as OCR-derived in metadata because it is less reliable.' },
    { level: 'basic', q: 'What metadata would you store for each document and why?', a: 'Stable `doc_id`, source URI, title, section/page (for citations), created/updated dates (for freshness filters), document type, language, tenant/ACL (for permission filtering), and a content hash (for change detection). Anything you want to filter, cite or audit later must be captured at ingestion.' },
    { level: 'basic', q: 'Should you lowercase and remove stop-words before embedding?', a: 'No. That was preprocessing for classic bag-of-words models. Modern embedding models and LLMs use casing, punctuation and function words for meaning ("not" is a stop-word!). Clean noise such as boilerplate and broken Unicode, but keep the language intact.' },
    { level: 'intermediate', q: 'A source document is updated. Walk me through how your index stays correct.', a: 'Each run computes a content hash per `doc_id` and compares it with the manifest. If it changed, I delete all chunks with that `doc_id` from the vector store and BM25 index, re-chunk, re-embed and insert the new chunks, then update the manifest only after the write succeeds. Unchanged docs are skipped, and doc_ids that disappeared from the source are deleted. That makes the job idempotent and cheap to run on a schedule.' },
    { level: 'intermediate', q: 'How do you handle duplicates?', a: 'Exact duplicates: hash the normalised text and keep one canonical doc (store the other paths as aliases). Near-duplicates such as the same page with a different footer or date: MinHash/SimHash with a Jaccard threshold around 0.8–0.9. Duplicates matter because they crowd out top-k results with the same passage and waste embedding cost.' },
    { level: 'intermediate', q: 'How would you extract tables from PDFs for RAG?', a: 'Use a layout-aware parser (Docling, pdfplumber table extraction, Unstructured hi_res or a document-AI service) and keep the table as Markdown or HTML with its caption. For retrieval, I often also create one text line per row like "Plan: Pro, Price: $20, Seats: 5", because row-level text embeds and matches questions much better than a flattened grid.' },
    { level: 'intermediate', q: 'Why keep structure such as headings instead of plain text?', a: 'Structure is free signal. Headings let the chunker split on natural boundaries, can be prepended to each chunk as context ("HR Handbook > Leave > Parental"), and improve citations. Flattening to plain text throws that away and produces chunks that start mid-thought.' },
    { level: 'advanced', q: 'Users report the chatbot quotes a refund policy that changed last month. How do you debug it?', a: 'Find the retrieved chunk, check its `doc_id`, `version_hash` and ingestion timestamp. Likely causes: the update was inserted without deleting old chunks (two versions coexist), the old version lives at a different URL and was never tombstoned, or the sync job failed silently. Fix with delete-by-doc_id on update, deletion of missing sources, canonical URL handling, alerts on job failure, and optionally a recency boost or `updated_at` filter.' },
    { level: 'advanced', q: 'Design ingestion for 2 million documents arriving continuously from SharePoint and S3.', a: 'Event-driven: source change notifications (or periodic listing with ETags) push doc ids onto a queue. Stateless workers fetch, parse (OCR as a separate, autoscaled queue because it is slow), clean, hash and compare with a manifest table in Postgres. Changed docs are chunked and embedded in batches, then upserted with delete-by-doc_id semantics. Track per-doc status and retries, use a dead-letter queue for parse failures, keep ACLs synced, and expose metrics for lag, failures and cost.' },
    { level: 'advanced', q: 'When would you use a vision LLM to parse documents instead of a parser plus OCR?', a: 'For visually complex pages (charts, forms, slides, mixed tables) where layout carries meaning and classic OCR loses it. The trade-offs are cost per page, latency, possible hallucinated text and data-privacy constraints. A common pattern is a cheap parser by default and routing only low-quality or table-heavy pages to the vision model, with spot checks against the source.' },
  ],
  quiz: [
    { q: 'A PDF page returns an empty string from extract_text(). Most likely cause?', options: ['The page is a scanned image with no text layer', 'The file is encrypted with AES', 'pypdf only reads the first page', 'The page is in Markdown'], answer: 0, explain: 'No text layer means the page is pixels only; route it to OCR.' },
    { q: 'Which cleaning step is usually harmful for embedding-based retrieval?', options: ['Unicode NFKC normalisation', 'Removing repeated page footers', 'Removing stop-words and lowercasing', 'Joining hyphenated line breaks'], answer: 2, explain: 'Stop-words and casing carry meaning for modern models; removing them hurts quality.' },
    { q: 'What is the safest way to apply an updated document to the index?', options: ['Insert the new chunks alongside the old ones', 'Delete all chunks for that doc_id, then insert the new chunks', 'Update only the first chunk', 'Rebuild the whole index every time'], answer: 1, explain: 'Chunk boundaries shift on edits, so replace a document\'s chunks as a unit.' },
    { q: 'Why should doc_id be derived from the source URI rather than a random UUID?', options: ['UUIDs are too long for vector DBs', 'Random ids break cosine similarity', 'URIs compress better', 'So the next run can match and replace or delete the same document'], answer: 3, explain: 'Stable ids make updates and deletes possible.' },
    { q: 'Two documents differ only in their footer date. Which technique detects this?', options: ['MinHash / SimHash near-duplicate detection', 'SHA-256 of raw bytes', 'Cosine similarity of file names', 'OCR'], answer: 0, explain: 'Exact hashes change with any byte; MinHash/SimHash estimates set similarity and catches near-duplicates.' },
    { q: 'Which metadata field enables permission-aware retrieval?', options: ['page_count', 'content hash', 'ACL / tenant', 'file extension'], answer: 2, explain: 'Store who may see a document at ingestion so you can filter at query time.' },
  ],
  cheatsheet: [
    { k: 'Pipeline', v: 'load → parse → OCR fallback → clean → enrich metadata → hash → emit records' },
    { k: 'PDF tools', v: 'pypdf (simple) · PyMuPDF/pdfplumber (layout, tables) · Docling/Unstructured (layout-aware → Markdown)' },
    { k: 'HTML', v: 'BeautifulSoup: drop script/style/nav/footer; keep main/article; trafilatura for article extraction' },
    { k: 'DOCX', v: 'python-docx: paragraphs + style names (Heading 1/2) → Markdown headings' },
    { k: 'Needs OCR?', v: 'page text < ~20 chars but has content/image → OCR at 300 DPI' },
    { k: 'Clean', v: 'NFKC, fix hyphenation, strip repeated headers/footers; never lowercase or drop stop-words' },
    { k: 'Record', v: '{doc_id, version_hash, text/elements, metadata{source,title,page,updated_at,acl}}' },
    { k: 'Exact dup', v: 'SHA-256 of whitespace-normalised text' },
    { k: 'Near dup', v: 'MinHash/SimHash, Jaccard ≈ 0.8–0.9 threshold' },
    { k: 'Sync rules', v: 'new → add · hash changed → delete doc chunks + re-add · missing → delete · same → skip' },
  ],
  commonWrongAnswers: [
    { wrong: '"Just OCR every PDF to be safe."', right: 'OCR is slow, costly and introduces errors; extract the text layer first and OCR only pages without one.' },
    { wrong: '"Updates are easy, just upsert the new chunks."', right: 'Old chunks with different boundaries remain; delete by doc_id first, then insert.' },
    { wrong: '"Ingestion is boring plumbing; retrieval quality comes from the embedding model."', right: 'Garbage in, garbage out: parsing and cleaning errors cap retrieval quality no matter which model you use.' },
  ],
  topicNotes: {
    'Extracting from PDFs, HTML & DOCX':
      'Use a format-specific parser: **pypdf/PyMuPDF** for digital PDFs (page by page to keep page numbers), **BeautifulSoup/trafilatura** for HTML (drop nav/script/footer), and **python-docx** for Word files (styles reveal headings). OCR is required only when a PDF page has no text layer, typically scanned documents; detect it per page by very low character counts. For tables, columns and forms, layout-aware tools such as Docling, Unstructured or a document-AI service produce far better output.\n\n```python\nfrom pypdf import PdfReader\nfor i, p in enumerate(PdfReader("a.pdf").pages, 1):\n    text = p.extract_text() or ""\n    print(i, "OCR" if len(text.strip()) < 20 else len(text))\n```',
    'Cleaning while keeping structure':
      'Normalise Unicode (NFKC), join hyphenated line breaks, collapse whitespace and strip boilerplate such as repeated headers, footers and page numbers. Keep headings, lists and tables, ideally as Markdown, because chunkers and LLMs use that structure. Never lowercase or remove stop-words for embedding-based RAG. Attach metadata (source, title, page, section, date, ACL) at this stage because it cannot be recovered later.',
    'Duplicates, updates & re-indexing':
      'Give each document a stable `doc_id` and store a content hash in a manifest. On each run: add new docs, delete-then-reinsert changed docs, skip unchanged ones, and delete docs that disappeared from the source. Exact duplicates are caught with SHA-256 of normalised text; near-duplicates need MinHash/SimHash. Commit the manifest only after the index write succeeds so the job stays idempotent.',
  },
  videos: [
    { id: 'bL92ALSZ2Cg', topic: 'Extracting from PDFs, HTML & DOCX', note: 'Document loaders in LangChain: PDF, web, CSV and directory loaders that return Documents with metadata.' },
    { id: 'X0btK9X0Xnk', note: 'Where ingestion sits in the overall RAG pipeline (indexing vs retrieval vs generation).' },
    { id: '_a2CZXa0j3M', note: 'End-to-end RAG project from scratch, including loading and preparing documents.' },
  ],
  practice: {
    title: 'Ingest a messy mini-corpus',
    steps: [
      'Collect ~20 files: a few digital PDFs, one scanned PDF, 5 saved HTML pages and 3 DOCX files.',
      'Write loaders that return page-level elements with metadata (source, title, page, type).',
      'Detect scanned pages and OCR only those; mark them with `ocr: true`.',
      'Implement cleaning (NFKC, hyphenation, repeated header/footer removal) and print before/after samples.',
      'Add the hash manifest and run the job twice: the second run should report everything as unchanged.',
      'Edit one file, delete one and copy one under a new name; confirm the plan shows update, delete and duplicate.',
    ],
    stretch: ['Swap in Docling for PDFs and compare table output.', 'Add MinHash near-duplicate detection with the datasketch library.'],
  },
};
