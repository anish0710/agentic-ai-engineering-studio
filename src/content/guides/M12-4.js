export default {
  summary:
    'Build document pipelines that survive real PDFs and scans: tell text-layer PDFs from scans, choose OCR vs native vision reading, preserve layout and tables, extract schema-validated fields grounded to pages, route low confidence to review, and do visual RAG that cites the page it answered from.',
  difficulty: 'advanced',
  estMinutes: 180,
  whyInterviewersAsk: [
    'Document AI (invoices, contracts, claims, KYC, research PDFs) is one of the most common paid uses of multimodal models.',
    'It tests system design end to end: ingestion, extraction, validation, human review, retrieval and citations.',
    'Interviewers want to hear you say "check for a text layer first" instead of sending every page as an image.',
    'Grounding, confidence routing and visual RAG trade-offs separate production experience from demo experience.',
  ],
  keyTerms: [
    { term: 'Text layer', definition: 'The embedded, selectable characters in a digital PDF. Extracting it is exact and nearly free; scans have none.' },
    { term: 'OCR', definition: 'Optical character recognition: a model that turns pixels into characters and (usually) word boxes, e.g. Tesseract, PaddleOCR, cloud document AI services.' },
    { term: 'Layout analysis', definition: 'Detecting blocks (titles, columns, tables, figures, headers, footers) and their reading order on a page.' },
    { term: 'Reading order', definition: 'The sequence a human would read blocks in. Wrong reading order interleaves columns and breaks sentences.' },
    { term: 'Schema-first extraction', definition: 'Defining typed, named fields (with required/optional flags) before prompting, then validating the output against them.' },
    { term: 'Grounding', definition: 'Returning, with each field, the page number and region (or quoted evidence) it came from so a human can verify it fast.' },
    { term: 'Visual RAG', definition: 'Retrieval where the unit is a page image or region, embedded directly from pixels (e.g. ColPali/ColQwen), then shown to a vision model to answer.' },
    { term: 'Late interaction (multi-vector)', definition: 'ColBERT-style retrieval: each query token is matched against many patch vectors per page and the max similarities are summed.' },
    { term: 'Reciprocal rank fusion (RRF)', definition: 'A simple way to merge ranked lists from different retrievers: score = sum of 1 / (k + rank).' },
  ],
  concept: {
    analogy:
      'Think of a records clerk. For a typed letter saved as a Word-to-PDF file, they can copy-paste the text instantly. For a faxed, coffee-stained form they must squint and retype every character, and decide which box each scribble belongs to. A good clerk first checks which kind of paper they are holding, uses the fast path when possible, writes values onto a standard form (the schema), notes the page each value came from, and puts doubtful ones in a "please check" tray.',
    plain:
      'A document pipeline has three jobs. **Read** the page: use the PDF\'s text layer when it exists, otherwise OCR or a vision model reading the page image, keeping layout and table structure. **Extract** fields: decide the fields and types first, ask the model to fill them with the page they came from, validate the result and send doubtful values to a human. **Retrieve**: for Q&A over many documents, index text chunks and/or page images, retrieve the best pages, answer from them and cite the page.',
    precise:
      'Document → pages → per page: (a) text layer with coordinates if present, (b) rasterized page image at a chosen DPI. Layout analysis segments blocks and assigns reading order; tables are reconstructed as cell grids. Extraction maps a page set to a typed schema `S` via a (vision) LLM with constrained decoding, followed by validation `V(S)` (types, ranges, arithmetic, cross-field rules) and confidence-based routing. Visual RAG embeds page images with a vision retriever (e.g. ColPali: PaliGemma + late-interaction multi-vector embeddings over patches) and optionally fuses with text retrieval; the generator receives top-k page images (and text) and must cite page ids.',
    internals: [
      {
        heading: '1. Triage: text layer or pixels?',
        body:
          '| PDF type | How to detect | Best read path |\n|---|---|---|\n| Born-digital (exported from Word, LaTeX, web) | `page.get_text()` returns sensible text | Text layer (exact, free), plus page image only for charts/figures |\n| Scanned / photographed | Little or no text; one big image per page | OCR or vision model on the rendered page |\n| Hybrid (scan with an OCR layer added) | Text exists but may be garbage | Check quality (dictionary ratio, garbled chars); re-OCR if poor |\n| Forms with fields | AcroForm widgets present | Read form field values directly |',
      },
      {
        heading: '2. OCR vs native vision reading',
        body:
          '| | Classic / cloud OCR | Native vision LLM reading |\n|---|---|---|\n| Accuracy on clean print | Very high | Very high |\n| Layout, tables, checkboxes | Needs layout models; varies | Often good, can misalign dense tables |\n| Handwriting | Specialized engines vary | Often better on neat handwriting |\n| Coordinates / boxes | Yes, per word | Weak or approximate (Gemini can return boxes) |\n| Cost / latency | Low, fast, deterministic | Higher tokens per page, slower |\n| Failure style | Garbled characters (visible) | Plausible invented text (invisible) |\n\nCommon production pattern: OCR or text layer for exact text + coordinates, vision LLM for structure and semantics, and cross-check the two.',
      },
      {
        heading: '3. Extraction loop: schema → extract → validate → route',
        body:
          '```text\nschema (Pydantic) --> prompt + page images/text --> model (structured output)\n      --> validate: types, required, ranges, dates, sum(lines) == total, currency\n      --> grounding: each field has page (+ bbox or quote)\n      --> confidence: rule failures, nulls, OCR/vision disagreement, low OCR confidence\n      --> auto-accept  |  human review queue (with the crop)  -->  database\n```',
      },
      {
        heading: '4. Visual RAG in one picture',
        body:
          '- **Index:** render each page to an image, embed with a vision retriever (ColPali / ColQwen produce ~1,000 patch vectors per page; single-vector models produce one). Also store extracted text per page.\n- **Retrieve:** embed the question, score pages (late interaction for ColPali), fuse with BM25/dense text retrieval via RRF.\n- **Generate:** send the top 1-3 page images (and their text) to a vision LLM, require `[doc, page]` citations.\n- **Cost:** multi-vector indexes are much larger than text indexes, and every retrieved page image adds hundreds to thousands of input tokens per query.',
      },
    ],
  },
  animations: [
    {
      title: 'Document extraction pipeline with review routing',
      nodes: [
        { id: 'pdf', label: 'PDF / scan', icon: 'doc' },
        { id: 'triage', label: 'Triage', sub: 'text layer?', icon: 'tool' },
        { id: 'vlm', label: 'Vision LLM', sub: 'schema output', icon: 'llm' },
        { id: 'val', label: 'Validate', sub: 'rules + grounding', icon: 'shield' },
        { id: 'review', label: 'Human review', icon: 'user' },
        { id: 'db', label: 'Database', icon: 'db' },
      ],
      steps: [
        { from: 'pdf', to: 'triage', label: 'Split into pages', detail: 'Each page is checked for a usable text layer and rendered to an image at ~150-200 DPI.' },
        { from: 'triage', to: 'triage', label: 'Choose read path', detail: 'Digital pages use exact text (plus image for figures). Scans go to OCR or vision reading.' },
        { from: 'triage', to: 'vlm', label: 'Text + page images + schema', detail: 'The model gets the field schema and is told to return null when unsure and the page/region for each value.' },
        { from: 'vlm', to: 'val', label: 'Typed JSON with sources', detail: 'Pydantic checks types and required fields; rules check sums, dates, currency and formats.' },
        { from: 'val', to: 'db', label: 'Pass: auto-accept', detail: 'Valid, grounded, consistent values are written with their page references.' },
        { from: 'val', to: 'review', label: 'Fail or low confidence', detail: 'Reviewer sees the field, the proposed value and the cropped page region side by side.' },
        { from: 'review', to: 'db', label: 'Corrected + logged', detail: 'Corrections are stored and the document joins the golden set for future evals.' },
      ],
    },
    {
      title: 'Visual RAG with page citations',
      nodes: [
        { id: 'user', label: 'User question', icon: 'user' },
        { id: 'ret', label: 'Hybrid retriever', sub: 'text + page images', icon: 'vector' },
        { id: 'idx', label: 'Index', sub: 'BM25 + ColPali', icon: 'db' },
        { id: 'vlm', label: 'Vision LLM', icon: 'llm' },
        { id: 'ans', label: 'Answer + [doc p.7]', icon: 'doc' },
      ],
      steps: [
        { from: 'user', to: 'ret', label: '"What was Q3 EBITDA margin?"', detail: 'The question is embedded for both text and visual retrieval.' },
        { from: 'ret', to: 'idx', label: 'Search both indexes', detail: 'BM25/dense search over page text; late-interaction search over page patch vectors.' },
        { from: 'idx', to: 'ret', label: 'Ranked page ids', detail: 'Text finds pages that mention "EBITDA"; visual search finds the chart page with no extractable text. RRF merges them.' },
        { from: 'ret', to: 'vlm', label: 'Top 2 page images + text', detail: 'Each page is labeled with its doc id and page number in the prompt.' },
        { from: 'vlm', to: 'vlm', label: 'Read chart & table', detail: 'The model reads the page images and must say which page each fact came from.' },
        { from: 'vlm', to: 'ans', label: 'Cited answer', detail: '"18.4% (annual_report.pdf, p.7)". The UI links straight to that page so the reader can check.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Triage pages: text layer or scan, and render page images',
      language: 'python',
      code: `# uv add pymupdf
import pymupdf  # PyMuPDF >= 1.24 (older code uses "import fitz")

def triage(path: str, min_chars: int = 200):
    doc = pymupdf.open(path)
    pages = []
    for page in doc:
        text = page.get_text("text")  # empty for pure scans
        has_text = len(text.strip()) >= min_chars
        png = page.get_pixmap(dpi=150).tobytes("png")  # page image for vision / visual RAG
        pages.append({"page": page.number + 1, "has_text_layer": has_text,
                      "chars": len(text.strip()), "image": png, "text": text})
    return pages

for p in triage("mixed.pdf"):
    route = "text layer" if p["has_text_layer"] else "OCR / vision"
    print(f"page {p['page']}: {p['chars']:5} chars -> {route}")

# Reading order help: blocks come with coordinates; sort=True orders top-left to bottom-right
doc = pymupdf.open("mixed.pdf")
for x0, y0, x1, y1, block_text, *_ in doc[0].get_text("blocks", sort=True)[:3]:
    print(round(x0), round(y0), block_text[:40].replace(chr(10), " "))`,
      explanation:
        'Always triage before you spend tokens: born-digital pages give you exact text for free. The `blocks` output gives text with coordinates, which is the raw material for reading order (multi-column pages need column-aware sorting) and for grounding fields to regions. Render at 150-200 DPI: lower loses small print, higher wastes tokens because providers downscale anyway.',
      output: 'page 1:  3124 chars -> text layer\npage 2:  2987 chars -> text layer\npage 3:     0 chars -> OCR / vision\n56 72 ACME Corp Annual Report 2025\n56 110 1. Overview Revenue grew 12% year over\n310 110 2. Outlook We expect margins to',
    },
    {
      title: 'Schema-first extraction with grounding, validation and review routing',
      language: 'python',
      code: `# uv add google-genai pydantic
import datetime as dt
from typing import Optional
from google import genai
from google.genai import types
from pydantic import BaseModel, Field, ValidationError

class Sourced(BaseModel):
    value: Optional[str] = Field(description="exact value as printed, or null if absent/unreadable")
    page: Optional[int] = Field(description="1-based page the value was read from")
    evidence: Optional[str] = Field(description="short quote of the text around the value")

class InvoiceLLM(BaseModel):
    invoice_number: Sourced
    invoice_date: Sourced       # ISO date expected
    currency: Sourced           # ISO 4217, e.g. EUR
    subtotal: Sourced
    tax: Sourced
    total: Sourced

client = genai.Client()  # reads GEMINI_API_KEY
pdf = open("invoice_scan.pdf", "rb").read()

resp = client.models.generate_content(
    model="gemini-2.5-flash",
    contents=[
        types.Part.from_bytes(data=pdf, mime_type="application/pdf"),
        "Extract the invoice fields. Copy values exactly as printed. "
        "Use null for anything missing or not clearly legible. Never compute or guess values.",
    ],
    config=types.GenerateContentConfig(
        response_mime_type="application/json", response_schema=InvoiceLLM, temperature=0),
)
inv: InvoiceLLM = resp.parsed

def num(s: Optional[str]) -> Optional[float]:
    return None if s is None else float(s.replace(",", "").replace(" ", ""))

issues = []
for name in InvoiceLLM.model_fields:
    f = getattr(inv, name)
    if f.value is None:
        issues.append(f"{name}: missing")
    elif f.page is None:
        issues.append(f"{name}: not grounded")
try:
    if inv.invoice_date.value:
        d = dt.date.fromisoformat(inv.invoice_date.value)
        if not dt.date(2015, 1, 1) <= d <= dt.date.today():
            issues.append("invoice_date out of range")
    sub, tax, tot = num(inv.subtotal.value), num(inv.tax.value), num(inv.total.value)
    if None not in (sub, tax, tot) and abs(sub + tax - tot) > 0.01:
        issues.append(f"subtotal + tax != total ({sub} + {tax} != {tot})")
except (ValueError, ValidationError) as e:
    issues.append(f"parse error: {e}")

status = "needs_review" if issues else "auto_accept"
print(status, issues)
print({k: (getattr(inv, k).value, getattr(inv, k).page) for k in InvoiceLLM.model_fields})`,
      explanation:
        'The schema comes **first** and encodes three safety habits: every field is nullable (so the model can abstain), every field carries a **page + evidence** (grounding), and the model is told to copy, not compute. Validation then runs in plain Python: required fields, date ranges and the arithmetic rule. Any issue routes the document to review instead of writing a possibly invented value. Gemini can also return bounding boxes (normalized 0-1000) if you ask, which makes the review UI even faster.',
      output: "needs_review ['subtotal + tax != total (1200.0 + 228.0 != 1482.0)']\n{'invoice_number': ('INV-2025-0412', 1), 'invoice_date': ('2025-11-03', 1), 'currency': ('EUR', 1), 'subtotal': ('1,200.00', 2), 'tax': ('228.00', 2), 'total': ('1,482.00', 2)}",
    },
    {
      title: 'Visual RAG: index page images with ColQwen2 and answer with a page citation',
      language: 'python',
      code: `# uv add byaldi pymupdf anthropic   (GPU strongly recommended for indexing)
import base64
import anthropic
import pymupdf
from byaldi import RAGMultiModalModel

# 1) Index: byaldi renders PDF pages and stores multi-vector page embeddings
rag = RAGMultiModalModel.from_pretrained("vidore/colqwen2-v1.0")
rag.index(input_path="reports/", index_name="reports", store_collection_with_index=False, overwrite=True)

question = "What was the EBITDA margin in Q3 2025?"
hits = rag.search(question, k=2)   # each hit has doc_id, page_num (1-based), score

# 2) Render the retrieved pages ourselves and label them for citation
id_to_file = rag.get_doc_ids_to_file_names()
content = []
for h in hits:
    path = id_to_file[h.doc_id]
    png = pymupdf.open(path)[h.page_num - 1].get_pixmap(dpi=150).tobytes("png")
    content.append({"type": "text", "text": f"[source: {path} p.{h.page_num}]"})
    content.append({"type": "image", "source": {"type": "base64", "media_type": "image/png",
                    "data": base64.b64encode(png).decode()}})
content.append({"type": "text", "text": question +
                " Answer only from the pages above and cite as (file, p.N). If not shown, say so."})

client = anthropic.Anthropic()
msg = client.messages.create(model="claude-sonnet-4-5", max_tokens=300,
                             messages=[{"role": "user", "content": content}])
print(msg.content[0].text)
print("input tokens:", msg.usage.input_tokens)`,
      explanation:
        'ColPali-family retrievers embed the **page image itself**, so charts, tables and scanned pages are searchable without OCR. The generator sees only the top pages, each preceded by a `[source: file p.N]` label it must cite. Note the token line: two page images cost far more than the equivalent text chunks, which is the main price of visual RAG.',
      output: 'The Q3 2025 EBITDA margin was 18.4% (reports/annual_report_2025.pdf, p.7), shown in the quarterly margin chart.\ninput tokens: 3214',
    },
    {
      title: 'Hybrid retrieval: fuse text and visual rankings with RRF',
      language: 'python',
      code: `from collections import defaultdict

def rrf(*rankings: list[str], k: int = 60) -> list[tuple[str, float]]:
    """Each ranking is a list of page ids, best first. Returns fused ranking."""
    scores = defaultdict(float)
    for ranking in rankings:
        for rank, page_id in enumerate(ranking, start=1):
            scores[page_id] += 1.0 / (k + rank)
    return sorted(scores.items(), key=lambda x: x[1], reverse=True)

text_hits   = ["report.pdf#12", "report.pdf#7", "report.pdf#3"]   # BM25 / dense over page text
visual_hits = ["report.pdf#7", "report.pdf#8", "report.pdf#12"]   # ColPali over page images

for page_id, score in rrf(text_hits, visual_hits)[:3]:
    print(page_id, round(score, 4))`,
      explanation:
        'Use **page id** as the shared key so both retrievers vote on the same unit. Text retrieval wins on exact terms, IDs and long prose; visual retrieval wins on charts, tables, scans and figures with little extractable text. RRF needs no score calibration between the two systems, which is why it is the default fusion method.',
      output: 'report.pdf#7 0.0325\nreport.pdf#12 0.0323\nreport.pdf#8 0.0161',
    },
  ],
  gotchas: [
    { title: 'Sending digital PDFs as images', body: 'If the PDF has a clean text layer, rasterizing it and asking a vision model to re-read it costs more and can introduce misread digits. Use the text, and add images only for figures and layout-dependent pages.' },
    { title: 'Flattening multi-column pages', body: 'Naive text extraction can interleave two columns line by line, or put footers in the middle of a paragraph. Use block coordinates, a layout model or a vision pass to recover reading order.' },
    { title: 'Invented values in blank cells', body: 'Empty table cells and blank form fields invite the model to fill in something plausible. Explicitly allow null, and validate against arithmetic or cross-field rules.' },
    { title: 'Multi-page tables', body: 'Tables split across page breaks lose their headers on page 2 and rows get merged or duplicated. Process consecutive pages together and repeat the header in the prompt.' },
    { title: 'Units and currencies', body: '"1.234,56" vs "1,234.56", thousands vs millions in report tables ("in $000s"), and mixed currencies cause silent 1000x errors. Extract the unit and currency as their own fields.' },
    { title: 'Uncited answers', body: 'A document Q&A answer without a page reference forces the user to reread the PDF to trust it. Make citations part of the output schema and verify that cited pages were actually retrieved.' },
  ],
  productionReality:
    '**Typical failures:** a vendor changes their invoice template and one field silently shifts; scans from one branch come in at 72 DPI; a hybrid PDF has a garbage OCR layer so the text path returns nonsense; visual RAG costs 5x the text pipeline because every query sends three full page images; reviewers drown because confidence thresholds were never tuned.\n\n**How to diagnose:** track per-field accuracy per document type and per source; log the read path (text layer, OCR, vision) per page; sample auto-accepted documents for audit; monitor review-queue rate and reasons; log input tokens per query by modality; keep a golden set with ugly real scans and rerun it on every model or prompt change.',
  tradeoffs: [
    { option: 'Text layer only', pros: 'Exact, nearly free, fast', cons: 'Nothing for scans, charts or layout-dependent meaning', useWhen: 'Born-digital PDFs with prose' },
    { option: 'OCR + text LLM', pros: 'Cheap, coordinates for grounding, deterministic', cons: 'Layout/tables need extra models; handwriting varies', useWhen: 'High-volume scans with simple layouts' },
    { option: 'Vision LLM on page images', pros: 'Understands layout, tables, checkboxes, charts', cons: 'More tokens, plausible fabrications, weak coordinates', useWhen: 'Complex or varied layouts, lower volume' },
    { option: 'Visual RAG (ColPali-style)', pros: 'Retrieves charts, scans, figures without OCR', cons: 'Large multi-vector index, GPU indexing, high per-query tokens', useWhen: 'Visually rich corpora: slides, reports, manuals' },
    { option: 'Hybrid text + visual', pros: 'Best recall across question types', cons: 'Two indexes and more engineering', useWhen: 'Mixed corpora where both exact terms and visuals matter' },
  ],
  interview: [
    { level: 'basic', q: 'What is the first thing you check when a PDF comes into a document pipeline?', a: 'Whether each page has a usable **text layer**. Born-digital pages give exact text for free, so I extract it directly. Scanned or photographed pages have no text layer (or a poor OCR one), so they go to OCR or a vision model. This triage alone often cuts cost dramatically and avoids misread digits.' },
    { level: 'basic', q: 'Why does reading order matter?', a: 'Retrieval chunks and LLM prompts are linear text. If a two-column page is flattened line by line, sentences from both columns interleave and headers or footers land mid-paragraph, so a correct page becomes nonsense. Use block coordinates, column-aware sorting, a layout model or a vision pass to recover the order.' },
    { level: 'intermediate', q: 'Compare OCR and native vision reading for documents.', a: 'OCR is cheap, fast, deterministic and gives word coordinates; its errors are usually visible garbled characters, and it needs extra models for tables and layout. Vision LLMs handle layout, tables, checkboxes and neat handwriting better, but cost more tokens per page, are slower, and fail with plausible invented text. In production I often combine them: OCR/text layer for exact text and coordinates, vision for structure, and flag disagreements.' },
    { level: 'intermediate', q: 'Why define the schema before the prompt?', a: 'A schema makes the task precise: named fields, types, required vs optional, units, formats. It enables constrained decoding (structured outputs), automatic validation and stable downstream code. A free-form "summarize this invoice" gives inconsistent keys and hides missing values. I also make fields nullable and add page/evidence to each.' },
    { level: 'intermediate', q: 'How do you ground extracted fields?', a: 'Each field returns its page number and either a bounding box or a short quoted evidence snippet. With OCR word boxes I can match the value back to coordinates myself. The review UI then shows the cropped region next to the value, so a reviewer verifies in seconds without rereading the document, and I can reject values whose evidence does not appear on that page.' },
    { level: 'intermediate', q: 'What document-specific failure modes do you guard against?', a: 'Invented values in blank cells, rows merged or duplicated across page breaks, header loss on continued tables, confused units ("in thousands") and currencies, decimal/thousand separator confusion, misread handwriting and checkboxes, and wrong reading order on multi-column pages. Guards: nullable fields, arithmetic and cross-field rules, unit and currency as explicit fields, multi-page context for tables and golden-set evaluation per template.' },
    { level: 'intermediate', q: 'How do you decide what goes to human review?', a: 'Route on signals, not vibes: required field null, validation rule failure (totals, dates, formats), missing or inconsistent grounding, disagreement between OCR and vision reads or between two passes, low OCR confidence, and high-value thresholds (e.g. totals above a limit). Tune thresholds on a labeled set to balance review rate against error rate, and audit a sample of auto-accepted items.' },
    { level: 'advanced', q: 'What changes when the retrieval unit is a page image instead of a text chunk?', a: 'Embeddings come from pixels: ColPali-style models produce many patch vectors per page and score with late interaction, so charts, tables and scans become searchable without OCR. But the index is far larger (hundreds to ~1,000 vectors per page), indexing usually needs a GPU, chunk boundaries become page boundaries, and the generator needs page images, which cost many more tokens than text. Citations become natural: the unit is already "doc, page".' },
    { level: 'advanced', q: 'When does plain text RAG beat visual RAG?', a: 'When the corpus is born-digital prose: contracts, policies, documentation, articles. Text extraction is exact, chunks are cheap to embed and store, retrieval is fast and generation uses a few hundred tokens instead of thousands per page. Visual RAG pays off when meaning lives in charts, tables, slides, scans or layout. I would measure both on a question set split by question type before committing.' },
    { level: 'advanced', q: 'Design a pipeline for 50,000 mixed insurance claim PDFs per day.', a: 'Ingest to object storage, queue per document. Triage each page (text layer, scan, form fields). Text pages use the text layer; scans go to OCR for text + boxes, then a vision LLM extracts a Pydantic schema with nullable, grounded fields. Validate with rules (policy number regex and lookup, dates, amounts sum). Route failures and high-value claims to a review UI showing crops. Store values with page and bbox. Monitor per-field accuracy, review rate, cost per document by modality, and run a golden set on every change. Use batch APIs for non-urgent volume to halve cost.' },
    { level: 'advanced', q: 'Your visual RAG answers are right but cost 6x the text pipeline. How do you cut cost?', a: 'Route by question type: text retrieval first, and only send page images when the top pages are visual (charts/tables/scans) or text retrieval confidence is low. Send fewer pages (top-1 or 2), crop to the relevant region using text-layer coordinates, lower render DPI to what accuracy needs, cache page-image prefixes where providers support prompt caching, and use a cheaper vision model for the read with escalation on low confidence.' },
    { level: 'basic', q: 'Can a model give you exact values from a bar chart?', a: 'Usually not exact. It reads axes, labels and legends and estimates bar heights, so values are approximations unless data labels are printed. For precision, extract the underlying data (from the source spreadsheet or the PDF\'s vector data), or present the model\'s value as an estimate.' },
  ],
  quiz: [
    { q: 'A page returns 3,000 characters from page.get_text(). Best read path?', options: ['Render and OCR it', 'Use the text layer', 'Send it to a vision model only', 'Skip it'], answer: 1, explain: 'A rich text layer means a born-digital page: exact text for free.' },
    { q: 'Which is the main reason to return page and evidence with each extracted field?', options: ['It reduces token cost', 'It lets humans verify values quickly and catches ungrounded ones', 'It improves OCR accuracy', 'Providers require it'], answer: 1, explain: 'Grounding makes review fast and exposes fabricated values.' },
    { q: 'What does ColPali-style visual retrieval embed?', options: ['OCR text only', 'One vector per document', 'Many patch vectors per page image', 'Only the page title'], answer: 2, explain: 'It produces multi-vector embeddings from page image patches and scores with late interaction.' },
    { q: 'An extracted invoice has subtotal + tax != total. What should happen?', options: ['Recompute the total and save it', 'Save as is', 'Route to human review', 'Retry until it matches'], answer: 2, explain: 'A failed rule is a strong signal of misread or invented values; send to review.' },
    { q: 'For a corpus of born-digital contracts, which retrieval is usually best on cost and accuracy?', options: ['Visual RAG over page images', 'Plain text RAG', 'OCR then visual RAG', 'Video embeddings'], answer: 1, explain: 'Clean digital text rarely needs page images.' },
    { q: 'Which fusion method merges text and visual rankings without calibrating scores?', options: ['Max pooling', 'Reciprocal rank fusion', 'Softmax over scores', 'Cosine averaging'], answer: 1, explain: 'RRF only uses ranks: score = sum of 1/(k + rank).' },
  ],
  cheatsheet: [
    { k: 'Mental model', v: 'document → pages → text layer + page images → layout → fields or retrievable units' },
    { k: 'Triage', v: 'page.get_text() has text? use it : OCR / vision on rendered page' },
    { k: 'Render', v: '150–200 DPI page images; higher wastes tokens after provider downscale' },
    { k: 'OCR vs vision', v: 'OCR: cheap, boxes, visible errors · vision: layout-aware, pricier, invisible errors' },
    { k: 'Schema first', v: 'typed, nullable fields + page + evidence; validate with Pydantic + rules' },
    { k: 'Rules', v: 'sums, date ranges, regex IDs, lookup tables, units & currency as fields' },
    { k: 'Route to review', v: 'null required, rule fail, OCR/vision disagree, ungrounded, high value' },
    { k: 'Visual RAG', v: 'ColPali/ColQwen page embeddings → top pages → vision LLM → cite (doc, p.N)' },
    { k: 'Hybrid', v: 'BM25/dense over text + visual over pages, fused with RRF by page id' },
    { k: 'Cost', v: 'page images cost far more tokens than text; send few pages or crops' },
    { k: 'Charts', v: 'models estimate values from axes; exact numbers need data labels or source data' },
  ],
  commonWrongAnswers: [
    { wrong: '"Just send every PDF page to a vision model."', right: 'Triage first; born-digital text is exact and nearly free, and images only help where layout or visuals matter.' },
    { wrong: '"Structured output guarantees correct values."', right: 'It guarantees the shape; values still need validation, grounding and review routing.' },
    { wrong: '"Visual RAG is always better because it sees more."', right: 'It is more expensive and slower; plain text wins on clean digital prose.' },
  ],
  topicNotes: {
    'Text-layer PDFs vs scans':
      'A born-digital PDF stores the actual characters, so extraction is exact and nearly free; a scan or photo stores only pixels, so every character must be recovered by OCR or a vision model. Detect it per page:\n\n```python\nimport pymupdf\nscan_pages = [p.number + 1 for p in pymupdf.open("x.pdf") if len(p.get_text().strip()) < 200]\n```',
    'OCR vs native vision reading':
      'OCR is cheap, fast and returns word coordinates, but struggles with complex layouts and needs separate table models. Native vision reading handles layout, tables and checkboxes better, at higher token cost and latency, and fails by inventing plausible text rather than garbling it. Many systems use both and flag disagreements.',
    'Layout & reading order':
      'Multi-column pages, headers, footers, footnotes and sidebars must be read in the order a human would. Naive extraction interleaves columns and drops footers mid-sentence. Use block coordinates (`get_text("blocks", sort=True)` plus column detection), a layout model, or a vision pass that outputs Markdown in reading order.',
    'Tables, forms & merged cells':
      'Reconstruct tables as cell grids, repeat headers for tables that continue across pages, and expand merged cells explicitly. For forms, read checkboxes as booleans and pair labels with values even when they sit far apart; AcroForm PDFs expose field values directly without any OCR.',
    'How models read charts':
      'A model reads the title, axes, tick labels and legend, then estimates where bars or lines fall. Trends and rankings are usually right; exact values are estimates unless data labels are printed. Prefer the source data or label the output as approximate.',
    'Schema before prompt':
      'Name the fields, their types, units and which are required before you write a prompt, and pass the schema as structured output. Free-form summaries give inconsistent keys and hide missing values; a schema gives validation and stable downstream code.\n\n```python\nclass Invoice(BaseModel):\n    invoice_number: str\n    total: Optional[Decimal]\n    currency: str  # ISO 4217\n```',
    'Extract & validate fields':
      'Extract with a vision model using structured output, then validate in code: Pydantic for types and required fields, plus business rules such as `subtotal + tax == total`, date ranges, ID regexes and lookups against known vendors. Never "fix" a failed rule silently; flag it.',
    'Grounding fields to page regions':
      'Return the page number and a bounding box or short evidence quote with every field. A reviewer can then verify a value by looking at a small crop, and you can automatically reject values whose evidence does not appear on the cited page. Gemini can return normalized boxes; OCR word boxes let you compute them yourself.',
    'Document failure modes':
      'Watch for invented values in blank cells, rows merged or duplicated across page breaks, lost headers on continued tables, unit and currency confusion ("in $000s", "1.234,56"), and misread handwriting or checkboxes. Each has a specific guard: nullable fields, multi-page context, explicit unit fields and per-template golden sets.',
    'Routing low confidence to review':
      'Send an extraction to a human when a required field is null, a rule fails, grounding is missing, two reads disagree, OCR confidence is low or the value is high-stakes. Show the proposed value with the cropped region, store corrections, and tune thresholds so review volume is affordable while errors stay rare.',
    'Pages & regions as retrieval units':
      'In visual RAG the unit is a page image (or a region), embedded directly from pixels by models like ColPali or ColQwen that output many patch vectors per page and score with late interaction. Charts, tables and scans become searchable without OCR, at the cost of much larger indexes and GPU-heavy indexing.',
    'Hybrid text + visual retrieval':
      'Run text retrieval (BM25 or dense) over extracted page text and visual retrieval over page images, then fuse rankings with reciprocal rank fusion keyed on page id. Text wins on exact terms, names and IDs; visual wins on charts, tables, slides and scans.',
    'Citing the page you answered from':
      'Label every page in the prompt (`[source: report.pdf p.7]`), require citations in the output schema, and check that each cited page was actually among the retrieved ones. The UI should link to the document opened at that page so the reader can verify in one click.',
    'When plain text beats visual':
      'For clean, born-digital prose such as contracts, policies and docs, text RAG is cheaper, faster and at least as accurate, because extraction is exact and chunks cost a few hundred tokens. Reserve visual retrieval and page images for content whose meaning lives in visuals or layout.',
    'The token cost of page images':
      'A page image typically costs roughly 1,000-1,600+ input tokens on OpenAI- or Claude-style pricing (Gemini bills PDF pages at about 258 tokens each), often more than the page\'s text. Multiply by top-k pages per query and visual RAG can cost several times a text pipeline, so send fewer pages, crop, or route only visual questions to the image path.',
  },
  videos: [
    { id: 'bL92ALSZ2Cg', topic: 'Text-layer PDFs vs scans', note: 'Loading PDFs and other documents in LangChain, i.e. the text-layer path.' },
    { id: 'y5EmRr1O1h4', topic: 'Schema before prompt', note: 'Structured output with Pydantic schemas, the basis for schema-first extraction.' },
    { id: 'Op6PbJZ5b2Q', topic: 'Extract & validate fields', note: 'Parsing and validating LLM output into typed objects.' },
    { id: 'X0btK9X0Xnk', topic: 'Pages & regions as retrieval units', note: 'RAG fundamentals that visual RAG extends from text chunks to page images.' },
    { id: '0FjtD6AQNgM', topic: 'Hybrid text + visual retrieval', note: 'Troubleshooting and tracing multimodal search applications.' },
  ],
  practice: {
    title: 'Invoice reader with citations',
    steps: [
      'Collect 10 invoices: 5 born-digital PDFs and 5 scans or phone photos (include one multi-page table).',
      'Write the triage script and log the read path per page.',
      'Define a Pydantic schema with nullable, grounded fields and extract with a vision model.',
      'Add validation rules (sum check, dates, currency) and a needs_review flag; measure per-field exact match on your labels.',
      'Index all pages for Q&A (text + page images), answer 5 questions and check every citation opens the right page.',
      'Compare cost and latency of the text path vs the vision path on the digital invoices.',
    ],
    stretch: ['Build a tiny review UI (Streamlit) that shows the field, the value and the cropped page region side by side.'],
  },
};
