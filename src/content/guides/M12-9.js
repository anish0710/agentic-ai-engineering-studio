export default {
  summary:
    'Search images with text and text with images by putting both into one shared embedding space (CLIP/SigLIP-style), know when captioning-then-searching beats it, where it fails (fine detail, text in images, counting, niche domains), and how to evaluate it on your own collection.',
  difficulty: 'intermediate',
  estMinutes: 90,
  whyInterviewersAsk: [
    'Visual search (e-commerce, media libraries, insurance photos, design assets) is a common multimodal feature request.',
    'It reuses vector search from RAG, so interviewers check whether you understand what an embedding space really is.',
    'Choosing between joint embeddings and caption-then-search is a practical design trade-off with cost and quality consequences.',
    'Knowing the failure modes of CLIP-style models shows you will not overpromise to stakeholders.',
  ],
  keyTerms: [
    { term: 'Embedding', definition: 'A fixed-length vector that represents an input so that similar inputs have nearby vectors.' },
    { term: 'Shared (joint) embedding space', definition: 'One vector space where both images and text land, so an image and its caption are close.' },
    { term: 'CLIP', definition: 'Contrastive Language-Image Pre-training (OpenAI, 2021): an image encoder and a text encoder trained together on ~400M image-caption pairs.' },
    { term: 'SigLIP', definition: 'A Google variant trained with a sigmoid loss instead of softmax; strong open models for image-text retrieval.' },
    { term: 'Contrastive loss', definition: 'A training objective that pulls matching pairs together and pushes non-matching pairs apart within a batch.' },
    { term: 'Cosine similarity', definition: 'The cosine of the angle between two vectors; with normalised vectors it equals the dot product.' },
    { term: 'Caption-then-search', definition: 'Describe each image with a vision-language model, then index and search the text captions.' },
    { term: 'Recall@k', definition: 'Fraction of queries where at least one relevant item appears in the top k results.' },
    { term: 'Modality gap', definition: 'Image and text embeddings occupy slightly different regions of the shared space, so raw scores across modalities are not directly comparable.' },
  ],
  concept: {
    analogy:
      'Imagine a library where every book and every photo is shelved by **meaning**, not by type. A photo of a golden retriever on a beach sits right next to the sentence "a dog playing by the sea". If you walk in holding either the photo or the sentence, you go to the same shelf. A shared embedding space is that library, and the "shelf position" is a vector.',
    plain:
      'Two encoders, one for images and one for text, both output vectors of the same length. They are trained so that a picture and a correct description produce vectors that point in nearly the same direction. Once everything is a vector, search is the same as in text RAG: embed the query, find the nearest stored vectors. The query can be text ("red sneakers with white soles") or an image ("find products like this photo").',
    precise:
      'CLIP-style models consist of an image encoder f (ViT or ResNet) and a text encoder g (Transformer), each followed by a linear projection into a d-dimensional space (e.g. 512 or 768) and L2-normalised. Training uses a symmetric InfoNCE loss over a batch of N pairs: the N×N cosine similarity matrix (scaled by a learned temperature) is treated as logits, and cross-entropy pushes the diagonal (true pairs) up and off-diagonals down. At inference, retrieval is maximum inner product search over normalised vectors, typically with an ANN index (HNSW) in pgvector, Qdrant, FAISS or similar.',
    internals: [
      {
        heading: '1. How contrastive training shapes the space',
        body:
          '```text\nbatch of N (image, caption) pairs\nimage_i  --f--> u_i (normalised)\ncaption_j --g--> v_j (normalised)\nlogits[i][j] = (u_i · v_j) * exp(t)\nloss = (CE(rows, diag) + CE(cols, diag)) / 2\n```\n\nEvery other caption in the batch acts as a negative. Huge batches (32k) give many negatives, which is why CLIP generalises to "zero-shot" queries it never saw verbatim. It also explains weaknesses: captions on the web rarely describe exact counts, small text or fine-grained part numbers, so the space does not encode them well.',
      },
      {
        heading: '2. Indexing and querying',
        body:
          '```text\nINDEX:  image → resize/crop to 224 or 384 px → image encoder → vector → store {id, vector, metadata}\nQUERY:  text  → tokenizer → text encoder → vector → ANN top-k (cosine) → filter by metadata → results\n        image → image encoder → vector → ANN top-k → results (image-to-image works too)\n```\n\nUse the **same model and preprocessing** for index and query. Changing models means re-embedding the whole collection.',
      },
      {
        heading: '3. Cross-modal vs caption-then-search',
        body:
          '| | Joint embeddings (CLIP/SigLIP) | Caption-then-search (VLM captions + text search) |\n|---|---|---|\n| Index cost | Cheap: one small encoder pass per image | Expensive: one VLM call per image |\n| Captures | Overall look, style, colour, scene | Whatever the caption mentions: text in image, counts, specifics |\n| Misses | Small text, counts, fine detail | Anything the caption omitted |\n| Query by image | Yes, natively | Needs captioning the query too |\n| Keyword/BM25 hybrid | No | Yes |\n| Explainability | Score only | Readable caption explains the hit |\n\nThe strongest systems often do **both** and fuse results (e.g. reciprocal rank fusion).',
      },
      {
        heading: '4. Model choices in 2025–26',
        body:
          'Open: OpenCLIP (ViT-B/32, ViT-L/14, trained on LAION/DataComp), **SigLIP / SigLIP 2** (Google), Jina CLIP, Nomic Embed Vision. Hosted multimodal embedding APIs: Google Vertex AI multimodal embeddings, Amazon Titan Multimodal Embeddings, Cohere Embed v4, Voyage multimodal. Domain-specific: BiomedCLIP, fashion and remote-sensing CLIPs. For documents with lots of text, page-image retrievers such as ColPali are a better fit than general CLIP.',
      },
    ],
  },
  animations: [
    {
      title: 'Text query → image results through a shared space',
      nodes: [
        { id: 'imgs', label: 'Image collection', sub: 'product photos', icon: 'doc' },
        { id: 'ienc', label: 'Image encoder', sub: 'ViT', icon: 'eye' },
        { id: 'vdb', label: 'Vector index', sub: 'pgvector / Qdrant', icon: 'vector' },
        { id: 'tenc', label: 'Text encoder', sub: 'Transformer', icon: 'brain' },
        { id: 'user', label: 'User', sub: '"red running shoes"', icon: 'user' },
      ],
      steps: [
        { from: 'imgs', to: 'ienc', label: 'Offline: embed images', detail: 'Each image is resized/cropped and passed through the image encoder once, producing a normalised 512-d vector.' },
        { from: 'ienc', to: 'vdb', label: 'Upsert vectors + metadata', detail: 'Vectors are stored with id, path, category and price so results can be filtered. An HNSW index makes nearest-neighbour search fast.' },
        { from: 'user', to: 'tenc', label: 'Online: text query', detail: 'The user types a plain-language description. The text encoder (trained jointly with the image encoder) maps it into the same space.' },
        { from: 'tenc', to: 'vdb', label: 'Nearest neighbours (cosine)', detail: 'The query vector is compared with image vectors; the closest ones are images whose content best matches the description.' },
        { from: 'vdb', to: 'vdb', label: 'Filter & re-rank', detail: 'Apply metadata filters (in stock, size) and optionally re-rank the top 50 with a VLM or cross-encoder for fine detail.' },
        { from: 'vdb', to: 'user', label: 'Top-k images', detail: 'Results come back ranked by similarity. The same index also answers image queries ("more like this photo").' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Build a tiny cross-modal index with CLIP (sentence-transformers)',
      language: 'python',
      code: `# uv add sentence-transformers pillow
from pathlib import Path
from PIL import Image
from sentence_transformers import SentenceTransformer, util

model = SentenceTransformer("clip-ViT-B-32")       # image + text encoder in one wrapper

paths = sorted(Path("photos").glob("*.jpg"))
images = [Image.open(p).convert("RGB") for p in paths]
img_emb = model.encode(images, batch_size=32, convert_to_tensor=True, normalize_embeddings=True)

def search_text(query: str, k: int = 3):
    q = model.encode([query], convert_to_tensor=True, normalize_embeddings=True)
    hits = util.semantic_search(q, img_emb, top_k=k)[0]
    return [(paths[h["corpus_id"]].name, round(h["score"], 3)) for h in hits]

def search_image(path: str, k: int = 3):
    q = model.encode([Image.open(path).convert("RGB")], convert_to_tensor=True, normalize_embeddings=True)
    hits = util.semantic_search(q, img_emb, top_k=k + 1)[0]
    return [(paths[h["corpus_id"]].name, round(h["score"], 3)) for h in hits][1:]   # drop itself

print(search_text("a dog on a beach at sunset"))
print(search_text("whiteboard with an architecture diagram"))
print(search_image("photos/dog_beach_01.jpg"))`,
      explanation:
        'One model encodes both images and text into the same 512-d space. Note the scores: **text-to-image cosine scores for CLIP are low in absolute terms (~0.25–0.35 for a good match)** because of the modality gap, while image-to-image scores are much higher. Rank by score, but never compare a text→image score with an image→image score or use one fixed threshold across both.',
      output: "[('dog_beach_01.jpg', 0.318), ('dog_beach_02.jpg', 0.301), ('beach_empty.jpg', 0.244)]\n[('meeting_whiteboard.jpg', 0.287), ...]\n[('dog_beach_02.jpg', 0.912), ('dog_park.jpg', 0.803), ('beach_empty.jpg', 0.701)]",
    },
    {
      title: 'Store and query image vectors in Postgres with pgvector',
      language: 'sql',
      code: `CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE images (
  id        bigserial PRIMARY KEY,
  path      text NOT NULL,
  category  text,
  in_stock  boolean DEFAULT true,
  embedding vector(512) NOT NULL          -- clip-ViT-B-32 dimension
);

-- HNSW index for cosine distance
CREATE INDEX ON images USING hnsw (embedding vector_cosine_ops);

-- $1 = query vector produced by the text encoder, sent as '[0.012, -0.03, ...]'
SELECT id, path, 1 - (embedding <=> $1::vector) AS cosine_sim
FROM images
WHERE category = 'shoes' AND in_stock
ORDER BY embedding <=> $1::vector
LIMIT 10;`,
      explanation:
        '`<=>` is cosine **distance** in pgvector, so similarity is `1 - distance`. Exactly the same table and index work for a text query or an image query, because both produce vectors in the same space. Metadata filters (`category`, `in_stock`) run alongside the vector search; for very selective filters, check `hnsw.ef_search` or iterative scans so you still get k rows back.',
    },
    {
      title: 'Caption-then-search baseline with a vision model',
      language: 'python',
      code: `# uv add openai sentence-transformers
import base64
from pathlib import Path
from openai import OpenAI
from sentence_transformers import SentenceTransformer, util

client = OpenAI()
text_model = SentenceTransformer("all-MiniLM-L6-v2")

def caption(path: Path) -> str:
    b64 = base64.b64encode(path.read_bytes()).decode()
    resp = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": [
            {"type": "text", "text": "Describe this image for search in 2 sentences. "
                                     "Include visible text, counts of key objects, colours and setting."},
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}", "detail": "low"}},
        ]}],
    )
    return resp.choices[0].message.content

paths = sorted(Path("photos").glob("*.jpg"))
captions = [caption(p) for p in paths]                       # one VLM call per image: cache these!
cap_emb = text_model.encode(captions, convert_to_tensor=True, normalize_embeddings=True)

q = text_model.encode(["receipt showing a total of 1,250 rupees"], convert_to_tensor=True, normalize_embeddings=True)
for h in util.semantic_search(q, cap_emb, top_k=3)[0]:
    print(paths[h["corpus_id"]].name, round(h["score"], 3), "|", captions[h["corpus_id"]][:70])`,
      explanation:
        'Captions capture what CLIP is bad at: **visible text, counts and specifics**, and they are human-readable (great for debugging and for BM25 hybrid search). The price is one VLM call per image at index time, and anything the caption leaves out is unsearchable. Run this baseline next to CLIP on the same queries; it is the fairest way to decide which approach (or a fusion of both) your collection needs.',
      output: 'receipt_0412.jpg 0.684 | A printed shop receipt on a wooden table. The total reads Rs 1,250...\nreceipt_0398.jpg 0.511 | ...',
    },
    {
      title: 'Evaluate on your own collection: Recall@k and MRR',
      language: 'python',
      code: `# queries.jsonl lines: {"query": "red running shoes", "relevant": ["shoe_014.jpg", "shoe_022.jpg"]}
import json

def evaluate(search_fn, path="queries.jsonl", k=5):
    recall_hits, rr_total, n = 0, 0.0, 0
    for line in open(path, encoding="utf-8"):
        item = json.loads(line)
        results = [name for name, _ in search_fn(item["query"], k=k)]
        relevant = set(item["relevant"])
        n += 1
        if relevant & set(results):
            recall_hits += 1
        rank = next((i + 1 for i, r in enumerate(results) if r in relevant), None)
        rr_total += 1 / rank if rank else 0
    return {"recall@k": round(recall_hits / n, 3), "mrr": round(rr_total / n, 3), "queries": n}

print("CLIP        ", evaluate(search_text))
print("caption+text", evaluate(search_captions))   # same signature, caption-based search`,
      explanation:
        'Write 50–100 **real queries** your users would type, label the relevant images (a spreadsheet is fine), and compute Recall@k and MRR for each approach. Slice results by query type (colour/style, text-in-image, counting, domain jargon): the slices tell you where each method fails far better than a single average or a public benchmark.',
      output: "CLIP         {'recall@k': 0.74, 'mrr': 0.58, 'queries': 80}\ncaption+text {'recall@k': 0.81, 'mrr': 0.66, 'queries': 80}",
    },
  ],
  gotchas: [
    { title: 'Comparing scores across modalities', body: 'Because of the modality gap, text→image cosine scores sit in a much lower range than image→image or text→text. A single "relevance threshold" across query types will be wrong. Calibrate per query type, or rely on rank.' },
    { title: 'Different preprocessing at index and query time', body: 'Mixing models, image sizes or crop strategies between indexing and querying silently degrades results. Pin the model id and preprocessing; re-embed everything when you change them.' },
    { title: 'Centre crop cuts the important part', body: 'Many CLIP pipelines centre-crop to a square. Wide product shots or documents lose their edges. Pad instead of crop, or embed multiple crops.' },
    { title: 'Expecting CLIP to read text', body: 'CLIP sees text in images only weakly (big, common words). For receipts, screenshots and documents use OCR or captions, or a document retriever like ColPali.' },
    { title: 'Short, keyword-ish queries', body: 'CLIP was trained on caption-like sentences. "IMG red 42" works worse than "a pair of red sneakers". Prompt templates ("a photo of {query}") often help.' },
  ],
  productionReality:
    '**Typical failures:** users search for a SKU or brand printed on packaging and get look-alikes; "three people" returns groups of any size; domain images (X-rays, circuit boards, crop disease leaves) cluster meaninglessly because the encoder never saw them; near-duplicates flood the top results; re-indexing after a model upgrade is forgotten and half the vectors come from the old model.\n\n**How to diagnose:** keep a labelled query set sliced by query type and re-run it on every model or preprocessing change; log the model version with every stored vector; inspect top-k grids visually (a contact sheet of results is the fastest debugging tool); add a caption or OCR path for text-heavy slices; consider a domain-specific or fine-tuned encoder when general models fail on your imagery.',
  tradeoffs: [
    { option: 'Joint embeddings (CLIP/SigLIP)', pros: 'Cheap to index, query by text or image, captures visual style', cons: 'Weak on text-in-image, counting, fine detail, niche domains', useWhen: 'Large photo collections, visual similarity, "more like this"' },
    { option: 'Caption-then-search', pros: 'Readable, captures text and specifics, works with BM25 and existing text RAG', cons: 'VLM cost per image, omissions are unsearchable', useWhen: 'Smaller or text-heavy collections, explainability matters' },
    { option: 'Hybrid + re-rank', pros: 'Best quality: fuse both, re-rank top-k with a VLM', cons: 'More latency, cost and complexity', useWhen: 'High-value search where precision matters' },
  ],
  interview: [
    { level: 'basic', q: 'What is a shared embedding space?', a: 'A single vector space where different modalities are embedded so that semantically matching items are close. An image of a dog on a beach and the sentence "a dog on a beach" map to nearby vectors, so distance means similarity regardless of modality. That lets the same nearest-neighbour search serve text→image, image→text and image→image queries.' },
    { level: 'basic', q: 'How is CLIP trained?', a: 'Two encoders, image and text, are trained jointly on hundreds of millions of image-caption pairs with a contrastive loss. In each batch, the similarity of every image with every caption is computed; the loss increases similarity for true pairs (the diagonal) and decreases it for all mismatched pairs. The result is a space aligned across modalities, which enables zero-shot classification and retrieval.' },
    { level: 'basic', q: 'How do you search images with a text query?', a: 'Offline, embed every image with the image encoder and store vectors plus metadata in a vector index (pgvector, Qdrant). Online, embed the query with the matching text encoder, run cosine nearest-neighbour search, apply metadata filters, and return top-k. Same machinery as text RAG; only the encoders differ.' },
    { level: 'intermediate', q: 'When would you caption images and search the captions instead?', a: 'When the information users search for is something CLIP encodes poorly: text in the image (receipts, signs, slides), counts, specific attributes, or domain jargon. Captions are also explainable and plug into BM25/hybrid search. The cost is one VLM call per image and missed details if the caption omits them. For large photo libraries where style and scene matter, joint embeddings are cheaper and better; often you fuse both.' },
    { level: 'intermediate', q: 'Where does cross-modal retrieval fail?', a: 'Fine-grained distinctions (two similar product models), reading text inside images, counting and spatial relations ("left of"), negation ("no people"), and domains the encoder never saw (medical scans, industrial parts). Also short keyword queries unlike training captions. Mitigations: re-rank with a VLM, add OCR/caption paths, domain-specific or fine-tuned encoders, metadata filters.' },
    { level: 'intermediate', q: 'Why can\'t you use one similarity threshold for both text→image and image→image queries?', a: 'Because of the modality gap: image and text embeddings occupy different regions, so text→image cosine scores cluster much lower (around 0.2–0.35 for CLIP) than image→image scores (often 0.7–0.95). A threshold tuned for one is meaningless for the other. Use rank-based cut-offs or calibrate thresholds per query type on labelled data.' },
    { level: 'intermediate', q: 'How would you evaluate visual search for an e-commerce catalogue?', a: 'Collect 100+ real queries from search logs, label relevant products, and measure Recall@k, MRR or nDCG for each candidate approach. Slice by query type (colour/style, brand text, category, attribute). Inspect result grids visually. Then validate online with click-through and add-to-cart A/B tests. Public benchmark scores (e.g. on COCO) are only a weak prior for your catalogue.' },
    { level: 'advanced', q: 'Search results are poor for your medical imaging archive. What do you do?', a: 'General CLIP models barely saw radiology images, so the space does not separate relevant findings. Options: try a domain model (BiomedCLIP, other medical vision-language models), fine-tune a CLIP-style model contrastively on your own image-report pairs (reports are natural captions), or use structured metadata and report text search instead. Evaluate on a labelled set with clinicians and mind privacy constraints: the images and reports are sensitive data that may not leave your environment.' },
    { level: 'advanced', q: 'You upgrade from CLIP ViT-B/32 to SigLIP. What has to happen?', a: 'Different model, different space and dimension: every vector must be re-embedded, and query-time encoding must switch at the same moment. Do it as a blue/green index: build the new index in parallel, evaluate on your query set, switch reads atomically, then drop the old index. Store model id with each vector so mixed indexes are detectable.' },
  ],
  quiz: [
    { q: 'What does CLIP\'s contrastive loss optimise?', options: ['Pixel reconstruction of images', 'Matching image-caption pairs close, mismatched pairs apart', 'Next-token prediction on captions', 'Bounding-box accuracy'], answer: 1, explain: 'It uses every other pair in the batch as negatives and pulls the true pairs together.' },
    { q: 'A user searches receipts for "total 1,250 rupees". Which approach is most likely to work?', options: ['Plain CLIP embeddings', 'Caption or OCR text, then text search', 'Image-to-image search', 'Lowering the cosine threshold'], answer: 1, explain: 'CLIP reads small text poorly; OCR/captions make the number searchable.' },
    { q: 'In pgvector, what does `embedding <=> $1` compute with vector_cosine_ops?', options: ['Cosine similarity', 'Cosine distance', 'Euclidean distance', 'Dot product'], answer: 1, explain: '`<=>` is cosine distance; similarity is 1 minus it.' },
    { q: 'Why are CLIP text→image scores typically around 0.3 even for good matches?', options: ['A bug in normalisation', 'The modality gap between image and text embeddings', 'Images are lower resolution', 'Text encoders are smaller'], answer: 1, explain: 'Image and text embeddings occupy different regions; rank matters more than the absolute value.' },
    { q: 'Which metric best answers "does a relevant image appear in the top 5?"', options: ['BLEU', 'WER', 'Recall@5', 'Perplexity'], answer: 2, explain: 'Recall@k is the share of queries with at least one relevant item in the top k.' },
    { q: 'What must happen when you switch the embedding model?', options: ['Nothing, vectors are portable', 'Only re-embed new images', 'Re-embed the whole collection and switch the query encoder together', 'Normalise the old vectors again'], answer: 2, explain: 'Each model defines its own space; mixing them breaks similarity.' },
  ],
  cheatsheet: [
    { k: 'Core idea', v: 'image encoder + text encoder → same d-dim space → cosine = similarity' },
    { k: 'Training', v: 'contrastive (InfoNCE / sigmoid): pull true pairs, push in-batch negatives' },
    { k: 'Models', v: 'OpenCLIP, SigLIP 2, Jina CLIP; hosted: Vertex, Titan, Cohere Embed v4' },
    { k: 'Quick start', v: 'SentenceTransformer("clip-ViT-B-32").encode(images | texts)' },
    { k: 'pgvector', v: 'vector(512) + hnsw (vector_cosine_ops); ORDER BY embedding <=> q' },
    { k: 'Modality gap', v: 'text→image scores low (~0.3); calibrate thresholds per query type' },
    { k: 'Fails on', v: 'text in images, counting, fine detail, negation, unseen domains' },
    { k: 'Caption-then-search', v: 'VLM caption per image → text embed/BM25; explainable, costly' },
    { k: 'Best quality', v: 'hybrid fuse (RRF) + VLM re-rank of top-k' },
    { k: 'Evaluate', v: '50–100 real queries, Recall@k + MRR, sliced by query type' },
    { k: 'Model change', v: 're-embed everything, blue/green index switch' },
  ],
  commonWrongAnswers: [
    { wrong: '"A cosine score of 0.3 means the match is bad."', right: 'For CLIP text→image, 0.3 can be an excellent match; interpret scores relative to the query type.' },
    { wrong: '"CLIP can find any detail in an image."', right: 'It captures global semantics and style, not small text, counts or fine-grained parts.' },
    { wrong: '"A high benchmark score means it will work on our photos."', right: 'Only an evaluation on your own images and queries tells you that.' },
  ],
  topicNotes: {
    'A shared embedding space':
      'Images and text are mapped into one vector space where meaning, not modality, determines position: a caption and the image it describes land close together. Distance (usually cosine) becomes a universal similarity measure, so one index can answer queries in either modality.',
    'CLIP-style joint embeddings':
      'An image encoder and a text encoder are trained together with a contrastive loss on image-caption pairs, pulling true pairs together and pushing mismatched pairs apart. Variants include OpenCLIP, SigLIP/SigLIP 2 (sigmoid loss) and many domain CLIPs.\n\n```python\nmodel = SentenceTransformer("clip-ViT-B-32")\nimg = model.encode(Image.open("a.jpg")); txt = model.encode("a dog on a beach")\n```',
    'Searching across modalities':
      'Embed the collection once, store vectors plus metadata in pgvector/Qdrant with an HNSW index, then embed queries with the matching encoder and run nearest-neighbour search. Text→image, image→image and image→text all use the same index. Normalise vectors and keep model and preprocessing identical at index and query time.',
    'Cross-modal vs caption-then-search':
      'Joint embeddings are cheap and capture overall look and style; caption-then-search costs a VLM call per image but captures visible text, counts and specifics and is explainable and BM25-friendly. Run both on the same queries; fusing them with reciprocal rank fusion often beats either alone.',
    'Where cross-modal retrieval fails':
      'General encoders struggle with fine-grained differences, text inside images, counting, spatial relations, negation and imagery outside web photos (medical, industrial, satellite). Mitigate with OCR or captions, VLM re-ranking of the top-k, metadata filters, or a domain-specific/fine-tuned encoder.',
    'Evaluating on your own collection':
      'Write real queries, label relevant items, and compute Recall@k, MRR or nDCG for each approach, sliced by query type. Look at result grids, not just numbers. Public benchmark scores on general photos are a weak predictor of performance on your catalogue.',
  },
  videos: [
    { id: 'k13WK0bxQP0', topic: 'Searching across modalities', note: 'Vector stores in LangChain: the same store-and-search machinery used for image vectors.' },
  ],
  practice: {
    title: 'Image search over your own photos',
    steps: [
      'Pick 300–1,000 of your own images (phone photos, product shots or screenshots).',
      'Index them with CLIP via sentence-transformers and store vectors in pgvector or Qdrant.',
      'Write 40 realistic queries and label the relevant images for each.',
      'Build the caption-then-search baseline with a VLM and a text embedding model.',
      'Compute Recall@5 and MRR for both, sliced into style/scene, text-in-image and counting queries.',
      'Fuse both rankings with reciprocal rank fusion and see whether it beats either alone.',
    ],
    stretch: ['Swap CLIP for a SigLIP model and re-run the evaluation.', 'Add "more like this" image-to-image search to a small FastAPI endpoint.'],
  },
};
