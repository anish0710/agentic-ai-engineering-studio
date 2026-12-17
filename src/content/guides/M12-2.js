export default {
  summary:
    'How a vision encoder turns an image into a grid of patch tokens, why one picture can cost hundreds or thousands of tokens, how tiling and detail settings work, and how to choose between a full image, crops or a cheap overview.',
  difficulty: 'intermediate',
  estMinutes: 60,
  whyInterviewersAsk: [
    'Image tokens are often the largest line item in a multimodal bill, and candidates who can estimate them design cheaper systems.',
    'Many "the model cannot read this" bugs are really "we downscaled the image until the text disappeared".',
    'It checks that you understand images share the context window with instructions and history.',
    'Crop-vs-full-image is a practical design question for document, screenshot and UI-agent products.',
  ],
  keyTerms: [
    { term: 'Patch', definition: 'A small square of pixels (commonly 14x14 or 16x16, some APIs use 32x32) that the vision encoder treats as one unit.' },
    { term: 'Vision Transformer (ViT)', definition: 'A transformer that reads an image as a sequence of patch embeddings, the image equivalent of a sentence of word tokens.' },
    { term: 'Patch embedding', definition: 'A linear projection that flattens a patch\'s pixel values into one vector, plus a position embedding saying where the patch was.' },
    { term: 'Token merging / pooling', definition: 'Combining neighbouring patch vectors (e.g. 2x2) into one token to cut cost before the LLM sees them.' },
    { term: 'Tile', definition: 'A fixed-size crop (e.g. 512x512 or 768x768 px) that some APIs cut a large image into; each tile is encoded and billed separately.' },
    { term: 'Detail / resolution setting', definition: 'An API parameter (`detail: low|high|auto` on OpenAI, `media_resolution` on Gemini) that trades tokens for visual fidelity.' },
    { term: 'Downscaling', definition: 'Resizing an image to fewer pixels. Saves tokens but destroys small text and thin lines below a few pixels tall.' },
    { term: 'Aspect ratio', definition: 'Width divided by height. Distorting it squashes characters and shapes and hurts recognition.' },
  ],
  concept: {
    analogy:
      'Think of a mosaic artist copying a photo with square tiles. Big tiles (low resolution) give the overall scene cheaply; tiny tiles (high resolution) capture the small print on a sign but you need many more of them, and you pay per tile. A vision encoder is that artist: it rebuilds your image out of patches, and every patch it uses is a token on your bill.',
    plain:
      'The model never sees your JPEG. The API first resizes the image to a size it supports, cuts it into a grid of small squares, and turns each square into a vector. That list of vectors is the image\'s "sentence". More pixels means more squares means more tokens, so cost follows **resolution**, not file size: a heavily compressed 50 KB photo and a 5 MB PNG of the same dimensions cost the same.',
    precise:
      'A ViT reshapes an `H x W x 3` image into `N = (H/p)(W/p)` patches of size `p x p`, linearly projects each flattened patch to dimension `d`, adds positional embeddings and runs transformer layers. A vision-language model then projects (and often merges) these into LLM embeddings. Providers wrap this with a preprocessing policy: maximum dimensions, resizing rules, optional tiling into fixed crops plus a low-resolution overview, and a per-tile or per-patch token price. Example (OpenAI GPT-4o family, high detail): fit inside 2048x2048, scale shortest side to 768, count 512x512 tiles, cost = 85 + 170 x tiles.',
    internals: [
      {
        heading: '1. From pixels to patch tokens',
        body:
          '```text\n224 x 224 image, 16 x 16 patches  -> 14 x 14 = 196 patches\n336 x 336 image, 14 x 14 patches  -> 24 x 24 = 576 patches (LLaVA-1.5 with CLIP ViT-L/14)\n1024 x 1024, 14 px patches, 2x2 merge -> ~1,340 tokens (Qwen2-VL style dynamic resolution)\n```\n\nPatch count grows with the **square** of resolution: double width and height and you get four times the patches.',
      },
      {
        heading: '2. How major APIs price images (check current docs, formulas change per model)',
        body:
          '| Provider | Rule of thumb |\n|---|---|\n| OpenAI GPT-4o / 4.1 (tile models) | `low` = 85 tokens flat. `high`: fit in 2048 px square, shortest side to 768 px, 170 tokens per 512 px tile + 85 base |\n| OpenAI newer patch models (e.g. 4.1-mini, o4-mini, GPT-5 family) | count 32x32 px patches, capped (about 1,536) then multiplied by a model-specific factor |\n| Anthropic Claude | about `width x height / 750` tokens; long edge resized to at most ~1568 px (≈1.15 MP cap, ≈1,600 tokens max) |\n| Google Gemini 2.x | 258 tokens if both sides ≤ 384 px; otherwise tiled into 768x768 crops at 258 tokens each; Gemini 3 adds `media_resolution` levels |',
      },
      {
        heading: '3. Tiling: high detail = many small images',
        body:
          'A single 512 px or 768 px encoder input cannot hold a full A4 page of small print. So high-detail modes **slice** the image into tiles, encode each tile at native resolution, and usually add one **downscaled overview** so the model knows how the tiles fit together. Each tile is billed as its own set of tokens. That is why a 1920x1080 screenshot costs ~1,105 tokens on a GPT-4o-style model while a 1024x1024 square costs 765.',
      },
      {
        heading: '4. What downscaling destroys',
        body:
          'Recognition needs a minimum number of pixels per character, roughly **8-10 px of x-height** for reliable reading. When the API shrinks a 4000 px wide phone photo to 768 px, a 30 px caption becomes 6 px and turns to mush. Also lost: 1 px table rules, thin chart gridlines, decimal points, superscripts and the difference between 0/O and 1/l. Distorting the aspect ratio makes it worse by squashing glyph shapes.',
      },
    ],
  },
  animations: [
    {
      title: 'From uploaded photo to image tokens',
      nodes: [
        { id: 'user', label: 'Upload', sub: '4032x3024 photo', icon: 'user' },
        { id: 'pre', label: 'Preprocess', sub: 'resize & tile', icon: 'tool' },
        { id: 'vit', label: 'Vision encoder', sub: 'patches → vectors', icon: 'eye' },
        { id: 'llm', label: 'LLM context', sub: 'shared window', icon: 'llm' },
        { id: 'bill', label: 'Usage', sub: 'input tokens', icon: 'chart' },
      ],
      steps: [
        { from: 'user', to: 'pre', label: 'Send 12 MP image', detail: 'File size does not matter; pixel dimensions do.' },
        { from: 'pre', to: 'pre', label: 'Fit & downscale', detail: 'The API scales the image to its maximum supported size (e.g. 1024x768 for a GPT-4o-style high-detail pass, ~1.15 MP for Claude).' },
        { from: 'pre', to: 'pre', label: 'Cut into tiles', detail: 'High detail slices the resized image into fixed tiles (e.g. four 512x512) plus a low-res overview.' },
        { from: 'pre', to: 'vit', label: 'Tiles → encoder', detail: 'Each tile is split into patches; each patch becomes a vector with a position embedding.' },
        { from: 'vit', to: 'llm', label: 'Projected image tokens', detail: 'Patch vectors are merged and projected into LLM token space and inserted where the image appeared in the message.' },
        { from: 'llm', to: 'bill', label: '~765 tokens billed', detail: 'Image tokens are counted as input tokens and occupy the same context window as your prompt and history.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Estimate image tokens before you send',
      language: 'python',
      code: `from math import ceil, sqrt

def openai_tile_tokens(w: int, h: int, detail: str = "high") -> int:
    """GPT-4o / 4.1 style tile pricing (high detail)."""
    if detail == "low":
        return 85
    s = min(1, 2048 / max(w, h)); w, h = w * s, h * s   # fit in 2048 square
    s = min(1, 768 / min(w, h)); w, h = w * s, h * s    # shortest side -> 768
    return 85 + 170 * ceil(w / 512) * ceil(h / 512)

def claude_tokens(w: int, h: int) -> int:
    """Anthropic rule of thumb: pixels / 750 after resize (~1.15 MP cap)."""
    s = min(1, 1568 / max(w, h), sqrt(1_150_000 / (w * h)))
    return round((w * s) * (h * s) / 750)

for name, (w, h) in {
    "phone photo": (4032, 3024),
    "1080p screenshot": (1920, 1080),
    "square 1024": (1024, 1024),
    "receipt crop": (600, 900),
    "thumbnail": (320, 240),
}.items():
    print(f"{name:17} {w}x{h:<5} low={openai_tile_tokens(w, h, 'low'):>3} "
          f"high={openai_tile_tokens(w, h):>5} claude~{claude_tokens(w, h):>5}")`,
      explanation:
        'Two takeaways: (1) a 12 MP phone photo and a 1 MP square cost about the same on tile-based APIs because both are **downscaled first**; (2) a wide screenshot costs more than a square because it needs more tiles. Use this as a budgeting tool, then confirm with real `usage` numbers, since providers revise formulas per model.',
      output: 'phone photo       4032x3024  low= 85 high=  765 claude~ 1533\n1080p screenshot  1920x1080  low= 85 high= 1105 claude~ 1533\nsquare 1024       1024x1024  low= 85 high=  765 claude~ 1398\nreceipt crop      600x900   low= 85 high=  765 claude~  720\nthumbnail         320x240   low= 85 high=  255 claude~  102',
    },
    {
      title: 'Measure real token counts: full, half and cropped',
      language: 'python',
      code: `# uv add anthropic pillow
import base64, io
import anthropic
from PIL import Image

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
MODEL = "claude-sonnet-4-5"

def to_block(img: Image.Image) -> dict:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return {"type": "image", "source": {"type": "base64", "media_type": "image/png",
            "data": base64.b64encode(buf.getvalue()).decode()}}

full = Image.open("dashboard.png").convert("RGB")           # e.g. 1920x1080
half = full.resize((full.width // 2, full.height // 2), Image.LANCZOS)
crop = full.crop((1200, 100, 1900, 500))                     # the KPI panel only

question = "What is the conversion rate shown in the KPI panel?"
for label, img in [("full", full), ("half", half), ("crop", crop)]:
    msgs = [{"role": "user", "content": [to_block(img), {"type": "text", "text": question}]}]
    n = client.messages.count_tokens(model=MODEL, messages=msgs).input_tokens
    ans = client.messages.create(model=MODEL, max_tokens=100, messages=msgs)
    print(f"{label:5} {img.size}  tokens={n:5}  -> {ans.content[0].text[:60]}")`,
      explanation:
        '`count_tokens` is free and tells you the exact input cost before you pay for a generation. The typical pattern you will see: **half** resolution is cheapest but the small KPI digits become unreliable; the **crop** is cheap *and* accurate because the digits keep their native pixel size.',
      output: 'full  (1920, 1080)  tokens= 1560  -> The conversion rate is 3.84%.\nhalf  (960, 540)  tokens=  715  -> The conversion rate appears to be about 3.6%.\ncrop  (700, 400)  tokens=  395  -> The conversion rate is 3.84%.',
    },
    {
      title: 'Overview + crops strategy with OpenAI detail settings',
      language: 'python',
      code: `# uv add openai pillow
import base64, io
from openai import OpenAI
from PIL import Image

client = OpenAI()

def data_url(img: Image.Image) -> str:
    buf = io.BytesIO(); img.save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()

page = Image.open("invoice_scan.png")
w, h = page.size
header = page.crop((0, 0, w, h // 4))           # vendor, invoice no., date
totals = page.crop((w // 2, 3 * h // 4, w, h))  # totals box

resp = client.responses.create(
    model="gpt-4.1",
    input=[{"role": "user", "content": [
        {"type": "input_text", "text": "Image 1 is a low-res overview of an invoice. Images 2-3 are high-res crops. Return vendor, invoice_number, date and total."},
        {"type": "input_image", "image_url": data_url(page), "detail": "low"},
        {"type": "input_image", "image_url": data_url(header), "detail": "high"},
        {"type": "input_image", "image_url": data_url(totals), "detail": "high"},
    ]}],
)
print(resp.output_text)
print("input tokens:", resp.usage.input_tokens)`,
      explanation:
        'A cheap **low-detail overview** gives global context; **high-detail crops** of only the regions that matter keep small text sharp. This often beats one huge high-detail image on both accuracy and tokens. Name each image in the prompt so the model knows which is which.',
    },
  ],
  gotchas: [
    { title: 'Cost follows pixels, not megabytes', body: 'Re-compressing a JPEG does not cut tokens. Resizing or cropping does. Conversely, upscaling a tiny image adds tokens but no information.' },
    { title: 'The API downscales silently', body: 'If you upload a 4000 px scan, the provider shrinks it to its maximum size before encoding. Small print can be destroyed without any error. Crop or tile yourself if fine detail matters.' },
    { title: '"low" detail is a thumbnail', body: 'OpenAI `detail: low` sends roughly a 512x512 view for a flat 85 tokens. Great for "is this a cat?", useless for reading a receipt.' },
    { title: 'Screenshots pile up in chat history', body: 'Each screenshot in a multi-turn chat or computer-use agent is re-sent every turn. Ten 1,500-token screenshots is 15k tokens of history per call. Drop or summarize old images.' },
    { title: 'Aspect-ratio distortion', body: 'Forcing a tall receipt into a square stretches characters. Resize preserving aspect ratio, and pad if you must hit exact dimensions.' },
  ],
  productionReality:
    '**Typical failures:** bills spike after a mobile app starts sending full-resolution camera photos to a high-detail endpoint; a document feature degrades because a front-end change shrank uploads to 800 px; a computer-use agent hits the context limit after 30 steps of screenshots.\n\n**How to diagnose:** log image width, height, detail setting and the `usage.input_tokens` per call; chart tokens per request by modality; keep a regression set of "small text" images and rerun it whenever preprocessing changes.',
  tradeoffs: [
    { option: 'One full-resolution image', pros: 'Simple, model sees everything in context', cons: 'Most tokens; API may still downscale small text away', useWhen: 'Image already near the provider max and detail is evenly spread' },
    { option: 'Targeted crops (high detail)', pros: 'Small text stays sharp, fewer tokens', cons: 'You must know or detect where to crop; loses global context', useWhen: 'Fixed layouts: invoices, forms, known UI panels' },
    { option: 'Low-res overview', pros: 'Cheapest, fastest', cons: 'Cannot read fine text or thin lines', useWhen: 'Classification, scene description, routing decisions' },
    { option: 'Overview + crops', pros: 'Global context and sharp detail', cons: 'More calls/images to manage', useWhen: 'Dense documents and dashboards where accuracy matters' },
  ],
  interview: [
    { level: 'basic', q: 'How does a vision encoder turn an image into something a transformer can read?', a: 'It splits the image into a grid of fixed-size patches (say 14x14 or 16x16 pixels), flattens each patch and projects it to a vector, adds a positional embedding, and runs transformer layers. A projector maps those vectors into the LLM embedding space, so each patch (or merged group) becomes an image token.' },
    { level: 'basic', q: 'Why does an image cost hundreds or thousands of tokens?', a: 'Because each patch or tile becomes one or more tokens, and a detailed image has many patches. A 1024x1024 image on a GPT-4o-style API at high detail is 4 tiles x 170 + 85 = 765 tokens; on Claude it is roughly pixels / 750, about 1,400 tokens.' },
    { level: 'basic', q: 'Does compressing a JPEG from 5 MB to 500 KB reduce token cost?', a: 'No. Tokens depend on pixel dimensions after the provider\'s resizing, not on file size. To cut tokens, reduce dimensions or crop; to keep accuracy, avoid compressing so hard that artefacts blur text.' },
    { level: 'intermediate', q: 'Explain tiling and detail settings.', a: 'Encoders have a fixed native input size, so high-detail modes cut a large image into tiles (e.g. 512x512), encode each at full resolution, and usually add a low-res overview. Each tile is billed separately, so cost grows with image size and aspect ratio. Low-detail mode sends only a small overview for a flat price, good for classification but not reading.' },
    { level: 'intermediate', q: 'Users report the model cannot read small numbers in screenshots that look fine on screen. What do you check?', a: 'First, what the model actually received: the dimensions after our own resizing and after the provider\'s max-size downscale, plus the detail setting. Compute the effective pixel height of the text; under ~8-10 px it becomes unreliable. Fixes: send `detail: high`, crop the relevant region, tile the image ourselves, or avoid front-end resizing. Then rerun a regression set of small-text images.' },
    { level: 'intermediate', q: 'How do images affect the context window in a multi-turn chat or agent?', a: 'Image tokens are input tokens in the same window. In a chat, earlier images are resent each turn, so history grows fast and can crowd out the system prompt or trigger truncation. For agents, keep only the latest screenshot or two, replace older ones with short text summaries, and cache stable prefixes where the provider supports prompt caching.' },
    { level: 'intermediate', q: 'When would you send crops instead of a full image?', a: 'When the information lives in known regions and contains small text: invoice header and totals, a specific dashboard panel, a form field. Crops keep native pixel density so text stays sharp, and they cost fewer tokens. I usually pair them with a low-detail overview so the model keeps global context.' },
    { level: 'advanced', q: 'Estimate the token cost of a 4032x3024 phone photo on a GPT-4o-style API at high detail and explain the steps.', a: 'Fit inside 2048x2048: 2048x1536. Scale shortest side to 768: 1024x768. Tiles of 512: 2 x 2 = 4. Cost: 4 x 170 + 85 = **765 tokens**. The interesting part is that a 12 MP photo costs the same as a 1 MP square, because the API downscales it; the information lost in downscaling is the hidden cost.' },
    { level: 'advanced', q: 'Design an image preprocessing policy for a receipt-scanning app that keeps cost low but accuracy high.', a: 'On device: correct orientation from EXIF, deskew, crop to the receipt boundary, preserve aspect ratio, cap the long edge to the provider\'s effective maximum (no point sending more), and keep text x-height above ~10 px. Send one high-detail image of the cropped receipt; for long receipts, split into overlapping vertical tiles. Log dimensions and token usage, and A/B test resolution levels against a labeled set to find the cheapest setting that keeps field accuracy.' },
    { level: 'advanced', q: 'Why do patch counts grow quadratically, and what do open models do about it?', a: 'Patches = (H/p) x (W/p), so doubling both sides gives 4x patches and roughly 4x attention cost in the encoder. Models mitigate this with **token merging** (e.g. 2x2 patch merge in Qwen2-VL), pooling or perceiver-style resamplers that compress to a fixed number of tokens, and dynamic-resolution schemes that only tile when needed.' },
  ],
  quiz: [
    { q: 'What primarily determines how many tokens an image costs?', options: ['File size in MB', 'Pixel dimensions after provider resizing', 'Image format (PNG vs JPEG)', 'Number of colors'], answer: 1, explain: 'Patch and tile counts depend on dimensions, not bytes or format.' },
    { q: 'With 16x16 patches, how many patches does a 224x224 image produce?', options: ['14', '196', '256', '50,176'], answer: 1, explain: '224 / 16 = 14 per side; 14 x 14 = 196.' },
    { q: 'On a GPT-4o-style API, what does `detail: "low"` cost?', options: ['0 tokens', 'A flat 85 tokens', '170 tokens per tile', 'Same as high'], answer: 1, explain: 'Low detail sends a small overview for a fixed 85 tokens.' },
    { q: 'A 30 px caption on a 4000 px wide photo is unreadable after upload. Most likely cause?', options: ['JPEG compression', 'The provider downscaled the image so text fell below a few pixels', 'Temperature too high', 'The model does not support captions'], answer: 1, explain: 'Shrinking 4000 px to ~768 px turns 30 px text into ~6 px.' },
    { q: 'Which strategy usually reads small text best at the lowest token cost?', options: ['Low-detail full image', 'Upscaled full image', 'High-detail crop of the relevant region', 'Grayscale full image'], answer: 2, explain: 'Crops preserve native pixel density while sending fewer pixels overall.' },
    { q: 'Why do screenshot-heavy agents hit context limits quickly?', options: ['Screenshots are stored in a separate window', 'Each turn resends prior images, which are input tokens in the same window', 'Images are output tokens', 'Providers block more than 3 images'], answer: 1, explain: 'Images share the context window and accumulate in history unless you prune them.' },
  ],
  cheatsheet: [
    { k: 'Patches', v: '(H/p) x (W/p); 224² with p=16 → 196 patches' },
    { k: 'Scaling', v: '2x width and height → ~4x patches/tokens' },
    { k: 'OpenAI tile models', v: 'low = 85 · high = 85 + 170 x 512px tiles after fit-2048 & short-side-768' },
    { k: 'Claude', v: '≈ width x height / 750 tokens, ~1.15 MP / ~1,600 tokens max' },
    { k: 'Gemini 2.x', v: '≤384 px both sides = 258; else 768 px tiles at 258 each' },
    { k: 'Cost driver', v: 'pixels after resize, not MB or format' },
    { k: 'Readable text', v: 'keep x-height ≳ 8–10 px after all resizing' },
    { k: 'Crop rule', v: 'crop regions with small text; add a low-detail overview for context' },
    { k: 'Agents', v: 'keep last 1–2 screenshots; summarize older ones' },
    { k: 'Verify', v: 'log width, height, detail and usage.input_tokens per call' },
  ],
  commonWrongAnswers: [
    { wrong: '"Smaller files are cheaper to send to a vision model."', right: 'Only fewer pixels are cheaper; bytes do not matter after decoding.' },
    { wrong: '"Uploading the highest resolution always gives the best accuracy."', right: 'The provider downscales beyond its max anyway; cropping preserves detail far better.' },
    { wrong: '"Images do not use up the context window."', right: 'Image tokens are input tokens and share the window with text.' },
  ],
  topicNotes: {
    'Patches & the vision encoder':
      'A vision encoder (usually a ViT such as CLIP or SigLIP) cuts the image into a grid of `p x p` patches, flattens each into a vector, adds a position embedding and runs transformer layers. A projector maps the outputs into the LLM\'s embedding space. Each patch, or a merged group of patches, becomes one image token.',
    'Why one image costs many tokens':
      'Token count follows the number of patches or tiles, which follows **pixel dimensions after resizing**. A 1024x1024 image is 765 tokens at high detail on GPT-4o-style tiling and roughly 1,400 on Claude (pixels / 750). File size and format do not change this.',
    'Tiling & detail settings':
      'High-detail modes slice a large image into fixed tiles (e.g. 512x512) plus a low-res overview, billing each tile separately; low-detail modes send only the overview for a flat price.\n\n```python\n{"type": "input_image", "image_url": url, "detail": "low"}   # ~85 tokens, thumbnail view\n{"type": "input_image", "image_url": url, "detail": "high"}  # tiles, reads small text\n```',
    'What downscaling destroys':
      'Shrinking an image removes the pixels that small text, thin table rules, decimal points and fine chart labels depend on. Below roughly 8-10 px of character height, recognition becomes unreliable and models start guessing. Changing the aspect ratio squashes glyphs and makes it worse.',
    'Images share the context window':
      'Image tokens are ordinary input tokens: they count toward the context limit, cost money and compete for attention with your instructions. A few screenshots in a long chat or agent loop can crowd out the system prompt or force truncation, so prune or summarize old images.',
    'Full image, crops, or overview':
      'Send a **full image** when detail is spread evenly and already near the provider\'s max size; send **crops** when the answer lives in a known region with small text; send a **low-res overview** for classification or routing. The overview + high-detail crops combination often gives the best accuracy per token.',
  },
  videos: [
    { id: 'hDVFXf74P-U', topic: 'Patches & the vision encoder', note: 'Background intuition on how networks process images as local regions before transformers took over.' },
    { id: 'WJysB1RK2vM', topic: 'Patches & the vision encoder', note: 'Visualizes what vision networks pick up from patches and feature maps.' },
    { id: 'mpifjVPXPdE', topic: 'Why one image costs many tokens', note: 'How LLM token counting works, which is what image tokens add to.' },
  ],
  practice: {
    title: 'Image token budget lab',
    steps: [
      'Pick one dense screenshot (a dashboard or spreadsheet) and one phone photo of a receipt.',
      'Estimate tokens for each with the estimator above, then confirm with real `usage` or `count_tokens` numbers.',
      'Send each at full, half and quarter resolution and as a crop of the key region; ask the same factual question.',
      'Record tokens, latency and correctness in a table and find the cheapest setting that stays correct.',
      'Write a one-paragraph preprocessing policy (max long edge, crop rules, detail setting) for your app.',
    ],
    stretch: ['Build a helper that tiles a tall document into overlapping crops and compare it with a single high-detail upload.'],
  },
};
