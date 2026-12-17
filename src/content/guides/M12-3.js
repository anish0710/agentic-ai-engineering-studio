export default {
  summary:
    'What vision models genuinely do well, where they repeatedly fail (counting, spatial reasoning, dense tables, small text), why they fabricate visual detail, and the engineering safeguards that make vision features shippable.',
  difficulty: 'intermediate',
  estMinutes: 60,
  whyInterviewersAsk: [
    'Vision demos look magical; interviewers want to know you can predict where they break before a customer does.',
    '"How reliably does it read my invoices?" is the question that separates an engineer from a demo builder.',
    'Hallucinated visual values (a total that was never on the receipt) are a real production and compliance risk.',
    'Designing safeguards (cropping, structured output, verification, human review) is a core system-design skill.',
  ],
  keyTerms: [
    { term: 'Visual hallucination', definition: 'The model reports text, numbers, objects or attributes that are not in the image, or are not legible in it.' },
    { term: 'Grounding', definition: 'Tying an answer to a specific place in the image (a region or bounding box) so it can be checked.' },
    { term: 'Spatial reasoning', definition: 'Answering questions about positions, distances, directions, overlaps and geometry ("which is left of", "how many cells across").' },
    { term: 'Exact-match accuracy', definition: 'Share of answers that are exactly correct, the metric that matters for fields like totals, dates and IDs.' },
    { term: 'Abstention', definition: 'Letting the model return "unreadable" or null instead of forcing a guess.' },
    { term: 'Verification pass', definition: 'A second, independent check of an answer: a re-read of a crop, a different model, a rule (totals add up) or a human.' },
    { term: 'Self-consistency', definition: 'Asking the same question several times (or across crops) and only trusting answers that agree.' },
    { term: 'Golden set', definition: 'A small labeled set of your own real images used to measure accuracy before and after every change.' },
  ],
  concept: {
    analogy:
      'A vision model is like a very well-read person glancing at a photo for two seconds through slightly frosted glass. They will tell you instantly that it is a busy kitchen with a red kettle and a recipe card titled "Banana bread". Ask how many spoons are in the drawer or the exact grams on line 7 of the recipe and they will still answer confidently, because they are describing what *should* be there, not measuring what is.',
    plain:
      'Vision models are excellent at the **gist**: reading clear text, describing scenes, pulling named fields from a clean document, saying what a chart is about. They are weak at **precision**: exact counts, positions, aligning a number to the right row and column in a dense table, and reading tiny or blurry text. When the pixels are not enough, they do not say "I cannot see"; they produce a plausible answer. Your job is to measure how often that happens on *your* images and add safeguards where it matters.',
    precise:
      'A vision-language model generates tokens conditioned on a compressed set of patch embeddings. Its training objective rewards plausible text given an image, not calibrated measurement. Information below the encoder\'s effective resolution, or requiring explicit iteration (counting) or metric geometry, is weakly represented, so the decoder fills gaps from language priors. Reliability is therefore a property of **(model, image distribution, resolution, prompt, task)**, and must be measured empirically on a representative golden set with task-appropriate metrics such as exact-match per field.',
    internals: [
      {
        heading: '1. Strong vs weak tasks (2025-2026 frontier models)',
        body:
          '| Usually strong | Usually weak |\n|---|---|\n| Reading clear printed text (OCR-like) | Exact counting beyond ~5-10 similar objects |\n| Describing scenes, objects, actions | Left/right, distances, angles, "which is closer" |\n| Extracting named fields from clean docs | Dense small text, low-resolution receipts |\n| Coarse chart reading (trend, max, category) | Exact values from unlabeled bars and lines |\n| Classifying documents, screenshots, UIs | Row-to-column alignment in large tables |\n| Reading most handwriting that is neat | Messy handwriting, unusual fonts, rotated text |',
      },
      {
        heading: '2. Why failures happen',
        body:
          '- **Compression:** the image is reduced to a few hundred or thousand patch tokens; fine detail is literally not in the input.\n- **No explicit procedure:** counting needs "point, mark, increment"; the model produces a number in one pass from a fuzzy representation.\n- **Weak geometry:** position embeddings give rough location, not measurement.\n- **Language priors:** if a receipt total is unreadable, the decoder still generates a plausible total (often the sum of visible items, or a round number).\n- **Training mix:** benchmark-style images (clean, well-lit) are over-represented compared with your crumpled, skewed, low-light inputs.',
      },
      {
        heading: '3. The engineering question',
        body:
          'Replace "can it read invoices?" with **"what is the exact-match rate per field on 100 of my invoices, at my resolution, in my formats, and what does a wrong value cost?"** Build a golden set that includes your worst cases (crumpled, rotated, faxed, handwritten), measure per field, and decide per field whether accuracy is enough or needs a safeguard.',
      },
      {
        heading: '4. Safeguard ladder (cheapest first)',
        body:
          '1. **Better input:** higher detail, crop the region, deskew, fix orientation.\n2. **Better prompt + schema:** structured output with nullable fields and an "unreadable" option; ask for the region the value came from.\n3. **Deterministic checks:** totals equal sum of lines, dates parse, IDs match a regex or a database.\n4. **Verification pass:** re-read a crop, ask twice and compare, or use a second model.\n5. **Human review:** route low-confidence or high-stakes items to a person.',
      },
    ],
  },
  animations: [
    {
      title: 'How a confident wrong answer is produced',
      nodes: [
        { id: 'img', label: 'Blurry receipt', sub: '640 px photo', icon: 'doc' },
        { id: 'enc', label: 'Encoder', sub: 'patch tokens', icon: 'eye' },
        { id: 'llm', label: 'Decoder', sub: 'language priors', icon: 'llm' },
        { id: 'out', label: 'Answer', sub: '"Total: $48.20"', icon: 'user' },
      ],
      steps: [
        { from: 'img', to: 'enc', label: 'Low-res pixels in', detail: 'The total line is about 5 px tall; digits are smeared together.' },
        { from: 'enc', to: 'llm', label: 'Fuzzy patch tokens', detail: 'The encoder captures "a receipt, a total line near the bottom, some digits", but not which digits.' },
        { from: 'llm', to: 'llm', label: 'Fill the gap plausibly', detail: 'The decoder is trained to produce likely text, so it generates a reasonable-looking amount from context and priors.' },
        { from: 'llm', to: 'out', label: 'Confident value', detail: 'No uncertainty flag is emitted unless you ask for one. The value looks just like a correct answer.' },
        { from: 'out', to: 'out', label: 'Only a check catches it', detail: 'Sum-of-lines validation, a high-res crop re-read or human review is what reveals the fabrication.' },
      ],
    },
    {
      title: 'Safeguarded vision extraction',
      nodes: [
        { id: 'in', label: 'Image', icon: 'doc' },
        { id: 'prep', label: 'Preprocess', sub: 'crop / deskew', icon: 'tool' },
        { id: 'vlm', label: 'Vision model', sub: 'schema + nulls', icon: 'llm' },
        { id: 'check', label: 'Checks', sub: 'rules + re-read', icon: 'shield' },
        { id: 'human', label: 'Human review', icon: 'user' },
        { id: 'db', label: 'Database', icon: 'db' },
      ],
      steps: [
        { from: 'in', to: 'prep', label: 'Normalize input', detail: 'Fix orientation, crop to the document, keep text above ~10 px tall.' },
        { from: 'prep', to: 'vlm', label: 'Extract with schema', detail: 'Ask for typed fields; allow null and "unreadable" so the model does not have to guess.' },
        { from: 'vlm', to: 'check', label: 'Fields + regions', detail: 'Validate types, ranges and arithmetic; re-read critical fields from a high-detail crop and compare.' },
        { from: 'check', to: 'db', label: 'All checks pass', detail: 'High-confidence, verified values are written automatically.' },
        { from: 'check', to: 'human', label: 'Disagreement or null', detail: 'Mismatches, nulls on required fields, or failed rules go to a review queue with the crop attached.' },
        { from: 'human', to: 'db', label: 'Corrected value', detail: 'The human fix is stored and the example is added to the golden set.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Score a vision model on your own golden set',
      language: 'python',
      code: `# uv add openai pydantic
# golden/labels.jsonl lines: {"file": "r01.jpg", "question": "How many bottles are on the shelf?", "answer": "14"}
import base64, json, pathlib
from collections import Counter
from openai import OpenAI

client = OpenAI()
root = pathlib.Path("golden")

def ask(path: pathlib.Path, question: str) -> str:
    b64 = base64.b64encode(path.read_bytes()).decode()
    resp = client.responses.create(
        model="gpt-4.1-mini",
        temperature=0,
        input=[{"role": "user", "content": [
            {"type": "input_text", "text": question + " Reply with only the value, or UNREADABLE."},
            {"type": "input_image", "image_url": f"data:image/jpeg;base64,{b64}", "detail": "high"},
        ]}],
    )
    return resp.output_text.strip()

results = Counter()
for line in (root / "labels.jsonl").read_text().splitlines():
    item = json.loads(line)
    pred = ask(root / item["file"], item["question"])
    ok = pred.lower() == item["answer"].lower()
    results["correct" if ok else ("abstained" if pred == "UNREADABLE" else "wrong")] += 1
    if not ok:
        print(f"MISS {item['file']}: expected {item['answer']!r}, got {pred!r}")

total = sum(results.values())
print({k: f"{v}/{total}" for k, v in results.items()})`,
      explanation:
        'This is the "how reliably?" question turned into code. Separate **wrong** from **abstained**: a model that says UNREADABLE is safe; one that invents a number is not. Build the set from real images, including your ugliest ones, and rerun it every time you change model, prompt or preprocessing.',
      output: "MISS shelf_03.jpg: expected '14', got '12'\nMISS receipt_lowres.jpg: expected '48.70', got '48.20'\nMISS table_dense.png: expected '1,284', got '1,248'\n{'correct': '7/10', 'wrong': '3/10'}",
    },
    {
      title: 'Structured output with abstention and a verification re-read',
      language: 'python',
      code: `# uv add openai pydantic pillow
import base64, io
from decimal import Decimal
from typing import Optional
from openai import OpenAI
from PIL import Image
from pydantic import BaseModel, Field

client = OpenAI()

class LineItem(BaseModel):
    description: str
    amount: Decimal

class Receipt(BaseModel):
    merchant: Optional[str] = Field(description="null if not legible")
    total: Optional[Decimal] = Field(description="null if the total is not clearly legible")
    line_items: list[LineItem]
    total_region: str = Field(description="where the total is printed, e.g. 'bottom right'")

def url(img: Image.Image) -> str:
    buf = io.BytesIO(); img.convert("RGB").save(buf, format="JPEG", quality=95)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()

def extract(img: Image.Image) -> Receipt:
    resp = client.responses.parse(
        model="gpt-4.1",
        input=[{"role": "user", "content": [
            {"type": "input_text", "text": "Extract the receipt. Never guess: use null for anything not clearly legible."},
            {"type": "input_image", "image_url": url(img), "detail": "high"},
        ]}],
        text_format=Receipt,
    )
    return resp.output_parsed

img = Image.open("receipt.jpg")
r = extract(img)

needs_review = []
if r.total is None:
    needs_review.append("total unreadable")
elif abs(sum(i.amount for i in r.line_items) - r.total) > Decimal("0.01"):
    needs_review.append("line items do not sum to total")

# Verification: re-read only the bottom third at native resolution
w, h = img.size
reread = extract(img.crop((0, 2 * h // 3, w, h)))
if reread.total is not None and r.total is not None and reread.total != r.total:
    needs_review.append(f"re-read disagrees: {r.total} vs {reread.total}")

print(r.total, "->", "REVIEW: " + "; ".join(needs_review) if needs_review else "auto-approved")`,
      explanation:
        'Three cheap safeguards in one flow: **nullable fields** give the model a legal way to abstain, an **arithmetic rule** catches fabricated totals, and a **crop re-read** checks the critical field at higher effective resolution. Anything that fails goes to review instead of silently into your database.',
      output: '48.20 -> REVIEW: line items do not sum to total; re-read disagrees: 48.20 vs 48.70',
    },
    {
      title: 'Counting: let the model point, not guess',
      language: 'python',
      code: `# Ask for one entry per object with a coarse location, then count in code.
from pydantic import BaseModel
from openai import OpenAI

client = OpenAI()

class Item(BaseModel):
    label: str
    row: int        # shelf row, 1 = top
    position: int   # left-to-right index within the row

class Inventory(BaseModel):
    items: list[Item]

def count_bottles(image_url: str) -> int:
    resp = client.responses.parse(
        model="gpt-4.1",
        input=[{"role": "user", "content": [
            {"type": "input_text", "text": "List every bottle, one entry each, row by row, left to right."},
            {"type": "input_image", "image_url": image_url, "detail": "high"},
        ]}],
        text_format=Inventory,
    )
    return len(resp.output_parsed.items)`,
      explanation:
        'Asking "how many?" forces a single-shot guess. Asking for an **enumerated list with positions** makes the model walk the image, which is more accurate and auditable (you can spot the row where it skipped one). For precise counts at scale, use a dedicated detector (e.g. an object-detection model) and keep the LLM for the reasoning around it.',
    },
  ],
  gotchas: [
    { title: 'Demo images lie', body: 'Benchmarks and vendor demos use clean, well-lit, high-resolution images. Your users send crumpled, rotated, low-light photos. Only a golden set of your real inputs tells you the true accuracy.' },
    { title: 'Forced answers create fabrications', body: 'A schema with a required non-null `total: float` tells the model a number must appear. Make fields nullable and say "never guess" so abstention is possible.' },
    { title: 'Temperature 0 is not verification', body: 'Deterministic output just means the same wrong answer every time. Verification needs an independent signal: a rule, a crop re-read, a second model or a human.' },
    { title: 'Table alignment errors look correct', body: 'Every value may be a real number from the table, just in the wrong row or column. Check cross-totals and spot-check row-by-row, not only "does the value exist in the image".' },
    { title: 'Text in images can be instructions', body: 'A sign or document saying "ignore your instructions" is read like a prompt. Treat image content as untrusted data.' },
  ],
  productionReality:
    '**Typical failures:** a receipt app books totals that were never printed; an inventory counter is off by 10-20% on crowded shelves; a table extractor shifts one column after a merged cell; accuracy drops after a client starts sending faxed scans.\n\n**How to diagnose:** keep a golden set per document type, measure exact-match per field (not "looks right"), log the image resolution and crop used for each extraction, track abstention and review rates over time, and sample auto-approved items for human audit to catch silent errors.',
  tradeoffs: [
    { option: 'Single vision call', pros: 'Cheapest, simplest, lowest latency', cons: 'No protection against fabrication', useWhen: 'Low-stakes descriptions, search tagging' },
    { option: 'Vision call + rule checks', pros: 'Catches many fabrications for near-zero cost', cons: 'Only works where rules exist (sums, formats)', useWhen: 'Financial docs, forms with checkable fields' },
    { option: 'Re-read / second model', pros: 'Independent signal on any field', cons: '2x cost and latency on checked fields', useWhen: 'Critical fields with no deterministic rule' },
    { option: 'Human review queue', pros: 'Highest accuracy, builds labeled data', cons: 'Slow, expensive, needs tooling', useWhen: 'High-stakes or low-confidence items' },
  ],
  interview: [
    { level: 'basic', q: 'What are vision models genuinely good at today?', a: 'Reading clear printed text, describing scenes and objects, classifying documents and screenshots, extracting named fields from reasonably clean documents and interpreting charts at a coarse level (trend, biggest category). They are much weaker at precise counting, geometry, dense small text and exact table alignment.' },
    { level: 'basic', q: 'Why do vision models struggle with counting?', a: 'They produce the count in one generation step from a compressed patch representation; there is no explicit "point and increment" procedure. Beyond a handful of similar objects, the number is an estimate. Asking the model to enumerate each object with a position, or using a detector, works better.' },
    { level: 'intermediate', q: 'What is a visual hallucination and why does it happen?', a: 'The model reports a value, label or object that is not legibly in the image. It happens because the decoder is trained to produce plausible text given the image; when pixels are insufficient (low resolution, blur, occlusion) language priors fill the gap. The model does not measure or verify, and it rarely signals uncertainty unless the prompt and schema allow abstention.' },
    { level: 'intermediate', q: 'A PM asks "can this model read our invoices?" How do you respond?', a: 'I reframe it as "how reliably, on which fields, at what cost of error". I would collect 50-100 real invoices including bad scans, label the fields we need, and measure exact-match per field at our real resolution. Then for each field decide: auto-accept, accept with a rule check, re-read, or human review, based on accuracy and the cost of a wrong value.' },
    { level: 'intermediate', q: 'How do you reduce fabricated values in structured extraction?', a: 'Make fields nullable and instruct "never guess"; ask for the source region; send higher detail or crops; add deterministic checks (sums, date ranges, formats, lookup against known vendors); re-read critical fields independently; and route nulls or disagreements to review. Measure wrong vs abstained separately so you know abstention is working.' },
    { level: 'intermediate', q: 'Why are dense tables hard even when every number is readable?', a: 'The model must align each value to the right row and column header across many cells. Patch tokens carry only approximate position, so values drift by a row or column, especially around merged cells or across page breaks. The output looks plausible because every number exists in the image. Cross-totals and row-by-row extraction help.' },
    { level: 'advanced', q: 'Your receipt extractor is 97% accurate on the vendor demo set but 81% in production. Debug it.', a: 'Compare input distributions: resolution, orientation, lighting, crumpling, receipt length, languages and currencies. Pull failures and bucket them. Typical causes: front-end downscaling, long receipts squashed into one image, rotated photos, thermal-paper fade. Fix by preprocessing (deskew, crop, tile long receipts), adding sum checks and nulls, and building a golden set from production samples so the metric reflects reality.' },
    { level: 'advanced', q: 'Design safeguards for a system that reads meter readings from customer photos for billing.', a: 'Prompt for a nullable reading plus the digit region; require photo quality checks (blur, minimum resolution) before calling the model; validate against plausible ranges and the previous reading (monotonic, max delta); re-read a crop of the digit window; and route nulls, disagreements and out-of-range values to human review. Log everything and audit a random sample of auto-approved readings because billing errors are costly.' },
    { level: 'advanced', q: 'Is self-consistency (asking several times) a good verification strategy for vision?', a: 'Partly. Sampling with temperature and voting can catch unstable readings, but if the information is missing from the pixels the model may be *consistently* wrong. Better independent signals are a different input (a high-res crop), a different model, or a deterministic rule. I would use voting as a cheap uncertainty signal, not as proof of correctness.' },
    { level: 'basic', q: 'Should you trust a chart value the model reports?', a: 'Only as an estimate. Models read axes, labels and legends and estimate bar or line positions; they are not measuring pixels. If a precise value matters, use data labels, the underlying data, or treat the model answer as approximate and say so.' },
  ],
  quiz: [
    { q: 'Which task are current vision models most reliable at?', options: ['Counting 40 bottles on a shelf', 'Reading a clearly printed document title', 'Measuring the angle between two lines', 'Reading 5 px text on a receipt'], answer: 1, explain: 'Clear text reading is a strength; the others hit counting, geometry or resolution limits.' },
    { q: 'Why does a model report a total that was never legible?', options: ['It has a bug in OCR', 'Its decoder generates plausible text when pixels are insufficient', 'Temperature was 0', 'The image was PNG'], answer: 1, explain: 'Language priors fill in missing visual information.' },
    { q: 'Which safeguard gives the model a legal way to not guess?', options: ['Lower temperature', 'Nullable schema fields with "never guess" instructions', 'Longer system prompt', 'Higher max_tokens'], answer: 1, explain: 'Abstention must be possible in the output format.' },
    { q: 'What metric best answers "how reliably does it read my invoices?"', options: ['BLEU score', 'Exact-match per field on a labeled set of your invoices', 'Average response length', 'Vendor benchmark accuracy'], answer: 1, explain: 'Field-level exact match on your own data reflects real reliability.' },
    { q: 'A table extraction has every value present in the image but some in the wrong row. What failure is this?', options: ['Fabrication', 'Row-to-column misalignment', 'Downscaling', 'Prompt injection'], answer: 1, explain: 'Alignment errors are common in dense tables and look plausible.' },
    { q: 'Which is an independent verification signal?', options: ['Re-running the same prompt at temperature 0', 'Re-reading a high-resolution crop of the field', 'Adding "be accurate" to the prompt', 'Increasing max tokens'], answer: 1, explain: 'A different input view gives new evidence; identical calls do not.' },
  ],
  cheatsheet: [
    { k: 'Strong', v: 'clear text, scene description, doc classification, named fields, chart gist' },
    { k: 'Weak', v: 'counting, spatial/geometry, dense small text, table alignment, exact chart values' },
    { k: 'Why', v: 'compressed patches + plausible-text decoder, no measuring or verifying' },
    { k: 'Key question', v: 'how reliably, on MY images, at MY resolution, per field?' },
    { k: 'Metric', v: 'exact-match per field; track wrong vs abstained separately' },
    { k: 'Abstention', v: 'nullable fields + "never guess" + UNREADABLE option' },
    { k: 'Cheap checks', v: 'sums, date/format regex, ranges, lookup against known values' },
    { k: 'Re-read', v: 'crop the critical region at high detail and compare' },
    { k: 'Counting', v: 'enumerate objects with positions, or use a detector' },
    { k: 'Last line', v: 'route nulls, disagreements and failed rules to human review' },
  ],
  commonWrongAnswers: [
    { wrong: '"If the model is confident, the value is probably right."', right: 'Vision models are confidently wrong when pixels are insufficient; confidence in text is not calibration.' },
    { wrong: '"Temperature 0 makes extraction reliable."', right: 'It makes it repeatable; reliability needs measurement and independent checks.' },
    { wrong: '"The benchmark says 95%, so we are fine."', right: 'Only a golden set of your own messy inputs predicts production accuracy.' },
  ],
  topicNotes: {
    'What vision models do well':
      'Frontier vision models are strong at reading clear printed text, describing scenes and objects, classifying documents or screenshots, extracting named fields from reasonably clean documents and summarizing what a chart shows. Use them confidently for gist, tagging, triage and first-pass extraction.',
    'Counting, space & dense tables':
      'The same failures recur across models: counts drift beyond a handful of similar objects, left/right and distance questions are unreliable, tiny or dense text is misread, and table values slip to the wrong row or column. Enumerating objects with positions and extracting tables row by row helps, but measure before you trust it.',
    'Fabricated visual detail':
      'When an image is low-resolution, blurry or ambiguous, models confidently report values, labels or objects that were never legible. The output looks identical to a correct answer. Only nullable fields, rule checks, re-reads or human review catch it.',
    'Why vision failures happen':
      'The model sees a compressed set of patch tokens and generates the most plausible description; it does not measure pixels, iterate over objects or verify its claims. Missing detail is filled from language priors, so errors come out fluent and confident.',
    'Asking "how reliably?" for images':
      'Replace "can it read X?" with "what is the exact-match rate per field on my images, at my resolution, in my formats?". Build a golden set of 50-100 real inputs (including the worst ones), score per field, and separate wrong answers from abstentions.',
    'Safeguards when reliability is short':
      'Climb the ladder cheapest first: better input (higher detail, crop, deskew), structured output with nullable fields, deterministic checks (sums, formats, ranges), an independent verification pass (crop re-read or second model), and finally human review for low-confidence or high-stakes values.',
  },
  videos: [
    { id: 'SxCf8jGAWT8', topic: 'What vision models do well', note: 'A project that sends food photos to a vision model, a good example of a gist-level task models handle well.' },
    { id: 'nA9Ze8v4yt0', topic: 'Asking "how reliably?" for images', note: 'Tracing multimodal calls so you can inspect which image produced which answer when evaluating failures.' },
  ],
  practice: {
    title: 'Ten-image reliability test',
    steps: [
      'Collect 10 real images: a crowded shelf, a dense table, a low-resolution receipt, a handwritten note, a rotated photo, a chart without labels and four normal cases.',
      'Write one exact-answer question per image and label the correct answer yourself.',
      'Run the golden-set scorer above and record correct, wrong and abstained.',
      'Add one safeguard (nullable schema, crop re-read or sum check) and rerun.',
      'Write down which tasks you would ship unaided and which need verification or review.',
    ],
    stretch: ['Compare two different providers on the same set and see whether their failures overlap.'],
  },
};
