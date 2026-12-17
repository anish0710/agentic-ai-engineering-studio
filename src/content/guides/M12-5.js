export default {
  summary:
    'How image and video generators work (denoising noise into pixels, not predicting the next token), what prompts, seeds, resolution and steps really control, how to edit with img2img, inpainting, outpainting and structural control, why cost per accepted image is what matters, and the provenance and rights questions that come with generated media.',
  difficulty: 'intermediate',
  estMinutes: 120,
  whyInterviewersAsk: [
    'Marketing, e-commerce and design tools ship image generation; engineers must explain why outputs vary and how to make them controllable.',
    'Candidates who confuse diffusion with LLM next-token prediction give wrong answers about prompts, seeds and editing.',
    'Cost per accepted image (not per generated image) is the number product owners actually care about.',
    'Watermarking, content credentials and commercial-use licenses are now legal and compliance requirements, not trivia.',
  ],
  keyTerms: [
    { term: 'Diffusion model', definition: 'A generator trained to remove noise. At inference it starts from pure random noise and denoises it step by step into an image.' },
    { term: 'Latent diffusion', definition: 'Running the denoising in a compressed latent space (e.g. 1024x1024x3 pixels → 128x128x4 latents via a VAE) for speed, then decoding to pixels.' },
    { term: 'Steps (sampling steps)', definition: 'How many denoising iterations the sampler runs. More steps = slower; distilled "turbo" models need only 1-4.' },
    { term: 'Guidance scale (CFG)', definition: 'Classifier-free guidance strength: how strongly each step is pushed toward the prompt vs an unconditioned prediction.' },
    { term: 'Seed', definition: 'The number that initializes the random noise. Same model + prompt + settings + seed reproduces the same image.' },
    { term: 'Inpainting / outpainting', definition: 'Regenerating only a masked region inside the image / extending the canvas beyond its borders.' },
    { term: 'ControlNet', definition: 'An add-on network that conditions generation on a structure map (edges, depth, pose) so layout stays fixed.' },
    { term: 'C2PA content credentials', definition: 'An open standard for signed metadata that records how a media file was created or edited, including by AI.' },
    { term: 'SynthID', definition: 'Google DeepMind\'s invisible watermark embedded in generated images, audio and video, detectable by a tool even after mild edits.' },
  ],
  concept: {
    analogy:
      'An LLM writes like an author, one word after another. A diffusion model works like a sculptor in fog: it starts with a random block of static, and at each step chips away a little noise while glancing at your description, until a picture emerges. A different block of static (a new seed) yields a different statue of the same description. The words steer the sculptor, but they are a brief, not a blueprint.',
    plain:
      'Image generators do not "follow instructions" token by token. They begin with random noise and run a fixed number of clean-up steps, each nudged toward images that match your prompt. The prompt sets subject, style and mood well, but literal details (exact counts, positions, text, "the third person from the left wears red") are hit and miss. Because the starting noise is random, the seed decides which interpretation you get, and most candidates get thrown away. For precise edits you mask and regenerate a region, or add structural guidance, rather than re-rolling the whole image.',
    precise:
      'A diffusion model learns `ε_θ(x_t, t, c)`, the noise in a noisy sample `x_t` at noise level `t` given conditioning `c` (text embeddings from CLIP/T5-style encoders, injected via cross-attention or joint attention). Sampling integrates from `x_T ~ N(0, I)` to `x_0` over `N` steps with a solver (DDIM, DPM-Solver, Euler) or, in flow-matching models (SD3, FLUX), along a learned velocity field. Classifier-free guidance combines conditional and unconditional predictions: `ε = ε_uncond + w(ε_cond - ε_uncond)`. Latent models operate on VAE latents (8x spatial downsampling). Video models extend this to spatio-temporal latents with attention across frames. Some API image models (e.g. GPT-4o-based image generation) are described as autoregressive or hybrid, but the controls you get (prompt, size, quality, edits with masks) map onto the same mental model.',
    internals: [
      {
        heading: '1. The denoising loop',
        body:
          '```text\nprompt --text encoder--> embeddings c\nseed --> random latent x_T (e.g. 4 x 128 x 128 for a 1024 px SDXL image)\nfor t in T..1:                       # 1-50 steps depending on model\n    noise_pred = unet_or_dit(x_t, t, c)        # also unconditional pass for CFG\n    x_{t-1}    = scheduler.step(noise_pred, x_t)\nimage = vae.decode(x_0)              # latents -> pixels\n```\nNo token is "predicted" for the image; the whole canvas is refined in parallel at each step.',
      },
      {
        heading: '2. What each knob controls',
        body:
          '| Knob | Effect | Typical values |\n|---|---|---|\n| Prompt | Subject, style, mood, rough composition | Describe the scene, medium, lighting, lens |\n| Negative prompt | What to steer away from (where supported) | "blurry, extra fingers, text" |\n| Seed | Which random starting noise, i.e. which interpretation | Fix it to reproduce or to A/B prompts |\n| Steps | Refinement iterations; cost and time scale linearly | 20-50 (base), 1-4 (turbo/schnell) |\n| Guidance (CFG) | Prompt adherence vs naturalness | 3-8 for most; 0 for turbo models |\n| Resolution / aspect | Pixels to generate; models have native sizes | ~1 MP buckets: 1024², 1216x832, 832x1216 |\n| Strength (img2img) | How much of the input image to destroy and redo | 0.3 subtle → 0.9 nearly new |',
      },
      {
        heading: '3. Editing operations',
        body:
          '| Need | Operation |\n|---|---|\n| New image from words | text-to-image |\n| Same composition, new style or variation | image-to-image (img2img) with a strength value |\n| Change one region (remove object, replace sky, fix hand) | inpainting with a mask |\n| Make the canvas wider or taller | outpainting (extend canvas, mask new area) |\n| Keep pose, layout or depth fixed | ControlNet / T2I-Adapter on pose, depth, canny edges |\n| Keep a character or brand style | reference / style conditioning (IP-Adapter), LoRA fine-tune |',
      },
      {
        heading: '4. What video adds',
        body:
          'Video generators (e.g. Sora 2, Veo 3, Runway, Kling, open models like Wan and HunyuanVideo) denoise a **spatio-temporal** latent: every frame must look good *and* stay consistent with its neighbours. Cost grows with resolution x duration x steps, typically priced per second. New failure modes: identity drift (a face changes), object permanence errors, physics violations, flicker, garbled text and limbs, and audio-video desync where audio is generated too. Clips are short (seconds), so longer videos are stitched from shots, which adds continuity work.',
      },
      {
        heading: '5. Provenance and rights',
        body:
          '- **Watermarks:** invisible (SynthID) and visible marks; robust to mild edits, not to all.\n- **Content credentials:** C2PA signed metadata (OpenAI, Adobe, Google and others attach it), but metadata is easily stripped by re-encoding or screenshots.\n- **Regulation:** the EU AI Act requires machine-readable marking of AI-generated content (transparency duties applying from August 2026).\n- **Licenses:** check model and API terms for commercial use (e.g. FLUX.1 [schnell] is Apache 2.0, FLUX.1 [dev] is non-commercial; Stability models have revenue-based community licenses).\n- **Copyright:** in the US, purely AI-generated material without sufficient human authorship is not copyrightable; training-data disputes are still being litigated. Get legal sign-off for brand use.',
      },
    ],
  },
  animations: [
    {
      title: 'Text-to-image: from noise to picture',
      nodes: [
        { id: 'user', label: 'Prompt + seed', icon: 'user' },
        { id: 'te', label: 'Text encoder', sub: 'CLIP / T5', icon: 'doc' },
        { id: 'noise', label: 'Random latent', sub: 'from seed', icon: 'cache' },
        { id: 'den', label: 'Denoiser', sub: 'U-Net / DiT', icon: 'brain' },
        { id: 'vae', label: 'VAE decoder', icon: 'code' },
        { id: 'img', label: 'Image', icon: 'eye' },
      ],
      steps: [
        { from: 'user', to: 'te', label: 'Encode the prompt', detail: '"A red bicycle against a teal wall, golden hour, 35mm photo" becomes a sequence of embedding vectors.' },
        { from: 'user', to: 'noise', label: 'Seed → noise', detail: 'The seed deterministically creates a block of Gaussian noise in latent space (e.g. 4x128x128).' },
        { from: 'noise', to: 'den', label: 'Step 1 of N', detail: 'The denoiser predicts the noise in the latent, conditioned on the prompt embeddings via attention.' },
        { from: 'te', to: 'den', label: 'Guidance each step', detail: 'Classifier-free guidance pushes the prediction toward the prompt; higher scale = more literal, less natural.' },
        { from: 'den', to: 'den', label: 'Repeat N steps', detail: 'Each step removes a bit of noise; coarse layout appears early, fine detail late. N is 1-4 for turbo models, 20-50 for base models.' },
        { from: 'den', to: 'vae', label: 'Clean latent', detail: 'After the last step the latent is a compressed image.' },
        { from: 'vae', to: 'img', label: 'Decode to pixels', detail: 'The VAE upsamples 8x to the final 1024x1024 image. Same seed + settings = same image.' },
      ],
    },
    {
      title: 'Fix a region instead of re-rolling',
      nodes: [
        { id: 'img', label: 'Best candidate', icon: 'eye' },
        { id: 'mask', label: 'Mask', sub: 'region to redo', icon: 'tool' },
        { id: 'inp', label: 'Inpainting model', icon: 'brain' },
        { id: 'rev', label: 'Review', icon: 'user' },
      ],
      steps: [
        { from: 'img', to: 'img', label: 'Pick the 90% image', detail: 'From a seed sweep, keep the candidate with the right composition even if one detail is wrong.' },
        { from: 'img', to: 'mask', label: 'Paint a mask', detail: 'Mark only the area to change (the logo on the shirt, a malformed hand). Everything else is preserved.' },
        { from: 'mask', to: 'inp', label: 'Prompt for the region', detail: 'Describe what should appear inside the mask; strength controls how much is regenerated.' },
        { from: 'inp', to: 'rev', label: 'A few variations', detail: 'Generate 3-4 inpaint variants with different seeds; each is cheap because the rest is locked.' },
        { from: 'rev', to: 'img', label: 'Accept or iterate', detail: 'Accepting a fixed image is far cheaper than re-rolling whole images until everything happens to be right.' },
      ],
    },
  ],
  codeExamples: [
    {
      title: 'Seed sweep with an open model (diffusers + SDXL-Turbo)',
      language: 'python',
      code: `# uv add diffusers transformers accelerate torch pillow   (NVIDIA GPU recommended)
import time
import torch
from diffusers import AutoPipelineForText2Image

pipe = AutoPipelineForText2Image.from_pretrained(
    "stabilityai/sdxl-turbo", torch_dtype=torch.float16, variant="fp16"
).to("cuda")

prompt = "a red bicycle leaning on a teal wall, golden hour, 35mm photo"

for seed in [1, 2, 3]:
    for w, h in [(512, 512), (768, 512), (512, 768)]:
        g = torch.Generator("cuda").manual_seed(seed)
        t0 = time.perf_counter()
        img = pipe(prompt=prompt, width=w, height=h,
                   num_inference_steps=1, guidance_scale=0.0, generator=g).images[0]
        img.save(f"bike_s{seed}_{w}x{h}.png")
        print(f"seed={seed} {w}x{h} {time.perf_counter() - t0:.2f}s")

# Reproducibility check: same seed, same settings -> identical pixels
a = pipe(prompt=prompt, num_inference_steps=1, guidance_scale=0.0,
         generator=torch.Generator("cuda").manual_seed(42)).images[0]
b = pipe(prompt=prompt, num_inference_steps=1, guidance_scale=0.0,
         generator=torch.Generator("cuda").manual_seed(42)).images[0]
print("identical:", a.tobytes() == b.tobytes())`,
      explanation:
        'SDXL-Turbo is distilled to work in **1 step with guidance 0**, so it is perfect for fast seed and aspect-ratio sweeps. Each seed gives a different interpretation of the same words; each aspect ratio changes composition, not just cropping. Reproducibility holds for the same model, settings, hardware and library versions; it is not guaranteed across different GPUs or diffusers releases. For final quality, switch to a base model with 20-40 steps.',
      output: 'seed=1 512x512 0.21s\nseed=1 768x512 0.27s\n...\nseed=3 512x768 0.27s\nidentical: True',
    },
    {
      title: 'Inpaint one region instead of re-prompting',
      language: 'python',
      code: `# uv add diffusers transformers accelerate torch pillow
import torch
from diffusers import AutoPipelineForInpainting
from PIL import Image, ImageDraw

pipe = AutoPipelineForInpainting.from_pretrained(
    "diffusers/stable-diffusion-xl-1.0-inpainting-0.1", torch_dtype=torch.float16, variant="fp16"
).to("cuda")

init = Image.open("bike_s2_768x512.png").convert("RGB").resize((1152, 768))  # keep 3:2

# Mask: WHITE = repaint, BLACK = keep (diffusers convention)
mask = Image.new("L", init.size, 0)
ImageDraw.Draw(mask).rectangle((600, 250, 900, 600), fill=255)   # region with the unwanted sign

out = pipe(
    prompt="plain teal painted wall, soft golden hour light",
    image=init, mask_image=mask,
    strength=0.85, guidance_scale=7.0, num_inference_steps=25,
    generator=torch.Generator("cuda").manual_seed(7),
).images[0]
out.save("bike_fixed.png")`,
      explanation:
        'Only the white region is regenerated, so the bicycle, lighting and composition you already liked are preserved. `strength` near 1 replaces the region completely; lower values keep more of the original structure. This is the single biggest lever on **cost per accepted image**: fix the 10% that is wrong rather than gambling on a fresh image being right everywhere.',
    },
    {
      title: 'Generate and edit through an API (OpenAI gpt-image-1)',
      language: 'python',
      code: `# uv add openai
import base64
from openai import OpenAI

client = OpenAI()

gen = client.images.generate(
    model="gpt-image-1",
    prompt="Product photo of a matte black water bottle on a light oak desk, soft daylight, minimal",
    size="1536x1024",      # landscape; also 1024x1024, 1024x1536
    quality="medium",      # low | medium | high: price and latency scale with this
    n=2,
)
for i, d in enumerate(gen.data):
    open(f"bottle_{i}.png", "wb").write(base64.b64decode(d.b64_json))

# Edit: for OpenAI, TRANSPARENT pixels in the mask (alpha = 0) mark the area to change
edit = client.images.edit(
    model="gpt-image-1",
    image=open("bottle_0.png", "rb"),
    mask=open("mask_desk_corner.png", "rb"),
    prompt="Add a small green succulent in a white pot in the masked corner",
)
open("bottle_edit.png", "wb").write(base64.b64decode(edit.data[0].b64_json))
print(gen.usage)  # token-based usage for gpt-image models`,
      explanation:
        'Hosted APIs follow prompts (and render text) better than most open models and handle editing with a mask, but give you fewer knobs: typically no seed and no step count, and output varies call to call. Watch the **mask convention**: OpenAI edits transparent pixels, while diffusers repaints white pixels. Generated images from major providers carry C2PA metadata.',
    },
    {
      title: 'Cost per accepted image',
      language: 'python',
      code: `def cost_per_accepted(price_per_image: float, acceptance_rate: float,
                      review_seconds: float, reviewer_hourly: float,
                      edits_per_accepted: float = 0.0, price_per_edit: float = 0.0) -> dict:
    candidates = 1 / acceptance_rate
    gen = candidates * price_per_image + edits_per_accepted * price_per_edit
    review = candidates * review_seconds * reviewer_hourly / 3600
    return {"candidates": round(candidates, 1), "generation": round(gen, 2),
            "review": round(review, 2), "total": round(gen + review, 2)}

# Re-rolling until something is perfect
print("re-roll:", cost_per_accepted(0.04, 0.15, review_seconds=20, reviewer_hourly=60))
# Generate 4, pick the best, fix it with 2 inpaint edits
print("edit:   ", cost_per_accepted(0.04, 0.50, review_seconds=20, reviewer_hourly=60,
                                    edits_per_accepted=2, price_per_edit=0.04))`,
      explanation:
        'Generation looks cheap per image, but if only 15% of candidates are usable you pay for ~7 images and, more importantly, ~7 human reviews. **Review time usually dominates.** Editing workflows raise the acceptance rate and cut total cost even though each accepted image involves more API calls.',
      output: "re-roll: {'candidates': 6.7, 'generation': 0.27, 'review': 2.22, 'total': 2.49}\nedit:    {'candidates': 2.0, 'generation': 0.16, 'review': 0.67, 'total': 0.83}",
    },
  ],
  gotchas: [
    { title: 'Prompts are not instructions', body: 'Exact counts, left/right placement, specific text and multi-object relationships are unreliable. Use inpainting, ControlNet or compositing for layout-critical images instead of longer prompts.' },
    { title: 'Seeds are not portable', body: 'The same seed gives a different image on a different model, scheduler, resolution or library version, and sometimes on different GPUs. Store all settings (model version, sampler, steps, CFG, size, seed) to reproduce.' },
    { title: 'Off-native resolutions', body: 'Generating far from the model\'s training resolution (e.g. 2048x2048 on an SDXL model) causes duplicated subjects and broken anatomy. Generate at native size, then upscale with an upscaler.' },
    { title: 'Mask conventions differ', body: 'diffusers repaints white mask pixels; OpenAI edits transparent pixels. A flipped mask regenerates everything you wanted to keep.' },
    { title: 'Metadata is not protection', body: 'C2PA credentials disappear on screenshot or re-encode. Do not rely on them alone to prove origin; combine with watermarking and your own logs.' },
    { title: 'License and likeness risk', body: 'Check the model license for commercial use, and avoid real people, trademarks and copyrighted characters in prompts for commercial assets.' },
  ],
  productionReality:
    '**Typical failures:** product images with subtly wrong logos or text; a seed-based "regenerate exactly" feature breaking after a model upgrade; costs exploding because users click regenerate 20 times; video clips with a character whose face changes mid-shot; legal blocks because a model\'s license forbids commercial use.\n\n**How to diagnose:** log every generation with full settings, model version, user and accept/reject outcome; track acceptance rate and regenerations per accepted asset; run automated checks (NSFW, OCR for unwanted text, brand logo detection) before human review; keep a license register per model.',
  tradeoffs: [
    { option: 'Hosted API (gpt-image-1, Imagen, etc.)', pros: 'Best prompt following and text rendering, no GPUs, safety filters built in', cons: 'Fewer knobs (often no seed), per-image price, content policy limits', useWhen: 'Product teams that need quality fast with low ops' },
    { option: 'Open-weight model (SDXL, FLUX, SD3.5)', pros: 'Seeds, ControlNet, LoRA, full control, can be cheap at scale', cons: 'GPU ops, licenses vary, safety is your job', useWhen: 'High volume, custom styles, strict control or on-prem needs' },
    { option: 'Text-to-image only', pros: 'Simple', cons: 'Low acceptance rate for specific layouts', useWhen: 'Exploration and mood boards' },
    { option: 'Edit-centric workflow (img2img, inpaint, ControlNet)', pros: 'Higher acceptance, preserves good parts', cons: 'More tooling and UI', useWhen: 'Production assets with brand or layout constraints' },
  ],
  interview: [
    { level: 'basic', q: 'How does a diffusion image model differ from an LLM?', a: 'An LLM generates text one token at a time, each conditioned on previous tokens. A diffusion model starts from random noise covering the whole canvas and runs a fixed number of denoising steps, each refining all pixels (or latents) in parallel, guided by text embeddings. There is no next-token prediction for the image.' },
    { level: 'basic', q: 'What does a seed do?', a: 'It initializes the random starting noise. With the same model, prompt, settings and seed you get the same image (on the same software stack); a new seed gives a different interpretation of the same prompt. Fixing the seed is how you A/B test prompt or setting changes fairly.' },
    { level: 'basic', q: 'What is the difference between img2img, inpainting and outpainting?', a: '**img2img** uses a whole input image as the starting point and redoes it to a degree set by `strength` (variations, style changes). **Inpainting** regenerates only a masked region and preserves the rest (remove an object, fix a hand). **Outpainting** extends the canvas and fills the new area consistently with the original.' },
    { level: 'intermediate', q: 'What does the guidance scale control and what goes wrong at extremes?', a: 'Classifier-free guidance mixes conditional and unconditional noise predictions; higher scale follows the prompt more strongly. Too low gives off-prompt, washed-out images; too high gives over-saturated, artefact-heavy, "fried" images. Distilled turbo models are trained for guidance 0 or near it.' },
    { level: 'intermediate', q: 'How do resolution, aspect ratio and steps affect quality and cost?', a: 'Compute scales roughly with pixels x steps. Models have native resolutions (SDXL ~1 MP buckets); far off-native sizes cause duplicated subjects and anatomy errors, so generate at native size and upscale. Aspect ratio changes composition. More steps improve detail up to a plateau (20-40 for base models), while distilled models hit good quality in 1-4 steps.' },
    { level: 'intermediate', q: 'A designer needs the same character in the same pose across 20 images. How?', a: 'Prompting alone will drift. Use **structural control** (ControlNet with an OpenPose skeleton or depth map) to lock pose and layout, **reference/style conditioning** (IP-Adapter) or a small **LoRA** trained on the character for identity, fixed seeds for repeatability, and inpainting for local fixes. Then review for consistency.' },
    { level: 'intermediate', q: 'Why is "cost per accepted image" the right metric?', a: 'Because most candidates are discarded. If an image costs $0.04 but only 15% are usable and a reviewer spends 20 seconds on each, the true cost is ~$2.50 per accepted image, dominated by review. Raising acceptance rate (better prompts, control, inpainting instead of re-rolls, automated pre-filters) cuts cost far more than a cheaper model.' },
    { level: 'advanced', q: 'What new problems does video generation add over images?', a: 'Time: every frame must be good and consistent with its neighbours. Failure modes include identity drift, object permanence errors, physics violations, flicker, garbled text and hands, and audio-video sync when audio is generated. Cost scales with resolution x duration x steps, typically billed per second, and clips are short, so longer content requires shot planning and stitching. Iteration is slower and more expensive, so acceptance rate matters even more.' },
    { level: 'advanced', q: 'How would you handle provenance and rights for a product that generates marketing images?', a: 'Use providers or models whose licenses allow commercial use and keep a register. Preserve C2PA content credentials and add watermarking where available; disclose AI generation to meet regulations such as the EU AI Act transparency rules. Block prompts with real people, trademarks and copyrighted characters; run logo/face checks. Log prompts, settings and approvals. Recognize that purely AI-generated assets may not be copyrightable, and get legal sign-off for brand use.' },
    { level: 'advanced', q: 'A "regenerate with the same seed" feature started producing different images after an upgrade. Why?', a: 'Seeds only reproduce with the identical stack: same model weights and version, scheduler, steps, guidance, resolution, precision, library version and sometimes GPU type and deterministic kernels. An upgrade changed one of these. Fix by pinning versions, storing full generation settings with each asset, and for hosted APIs (often no seed), storing the image itself rather than relying on regeneration.' },
  ],
  quiz: [
    { q: 'What does a diffusion model start from at inference time?', options: ['A blank white canvas', 'Random noise', 'The previous image token', 'A caption'], answer: 1, explain: 'Sampling starts from Gaussian noise and denoises it step by step.' },
    { q: 'Same model, prompt and settings, different seed. What happens?', options: ['Identical image', 'Error', 'A different interpretation of the same prompt', 'A lower-resolution image'], answer: 2, explain: 'The seed determines the starting noise and thus which image emerges.' },
    { q: 'You like an image except for a malformed hand. Best tool?', options: ['Re-roll with a new seed', 'Inpainting with a mask over the hand', 'Outpainting', 'Increase guidance scale'], answer: 1, explain: 'Inpainting regenerates just the masked region and keeps the rest.' },
    { q: 'Which control keeps a subject\'s pose fixed across generations?', options: ['Negative prompt', 'ControlNet with a pose map', 'Higher step count', 'Larger resolution'], answer: 1, explain: 'Structural conditioning (pose, depth, edges) locks layout.' },
    { q: 'Usable rate is 20%, $0.05 per image, 30 s review at $60/h. Which dominates cost per accepted image?', options: ['Generation price', 'Human review time', 'Storage', 'Network transfer'], answer: 1, explain: '5 candidates x $0.50 review = $2.50 vs 5 x $0.05 = $0.25 generation.' },
    { q: 'Which statement about C2PA content credentials is true?', options: ['They cannot be removed', 'They are signed metadata that can be stripped by re-encoding', 'They are a visible watermark', 'They prove copyright ownership'], answer: 1, explain: 'C2PA is signed provenance metadata; re-encoding or screenshots can remove it.' },
  ],
  cheatsheet: [
    { k: 'Mental model', v: 'noise → repeated denoising guided by the prompt → image' },
    { k: 'Latent diffusion', v: 'denoise VAE latents (8x smaller), decode to pixels at the end' },
    { k: 'Prompt controls', v: 'subject, style, mood, rough composition; weak on counts, positions, text' },
    { k: 'Seed', v: 'same stack + settings + seed = same image; store all settings' },
    { k: 'Steps', v: 'base 20–50 · turbo/schnell 1–4; compute ≈ pixels x steps' },
    { k: 'CFG', v: '3–8 typical; 0 for turbo; too high = oversaturated artefacts' },
    { k: 'Editing', v: 'img2img (strength) · inpaint (mask region) · outpaint (extend canvas)' },
    { k: 'Structure', v: 'ControlNet: pose / depth / canny · IP-Adapter or LoRA: style & identity' },
    { k: 'Masks', v: 'diffusers: white = repaint · OpenAI: transparent = edit' },
    { k: 'Metric', v: 'cost per accepted image = (gen + review) / acceptance rate' },
    { k: 'Video', v: 'adds time: consistency, per-second cost, identity drift, physics errors' },
    { k: 'Provenance', v: 'C2PA credentials + SynthID-style watermarks + license register' },
  ],
  commonWrongAnswers: [
    { wrong: '"Image models generate pixels left to right like tokens."', right: 'Diffusion models refine the whole canvas in parallel over denoising steps.' },
    { wrong: '"A longer, more detailed prompt will fix the layout."', right: 'Layout needs structural control or inpainting; prompts steer, they do not specify.' },
    { wrong: '"Generation is cheap, so iteration is cheap."', right: 'Cost per accepted image, driven by acceptance rate and review time, is what matters.' },
  ],
  topicNotes: {
    'Denoising, not next-token prediction':
      'A diffusion (or flow-matching) image model starts from random noise and runs a fixed number of steps, each predicting and removing some noise across the whole canvas, guided by text embeddings. Nothing is generated token by token, which is why the controls and failure modes differ from an LLM\'s.',
    'What a prompt controls':
      'Prompts reliably steer subject, style, medium, lighting, mood and rough composition. They are weak at literal instructions: exact counts, left/right placement, multi-object relations and long text. Describe the scene like a photographer\'s brief and move precise layout into structural control or inpainting.',
    'Seeds & reproducibility':
      'The seed sets the starting noise: same model, prompt, settings and seed reproduce the image on the same software stack, while a new seed gives a new interpretation. Fix seeds to compare prompt changes fairly, and store full settings because seeds are not portable across models or versions.\n\n```python\ng = torch.Generator("cuda").manual_seed(42)\nimg = pipe(prompt, generator=g).images[0]\n```',
    'Resolution, steps & cost':
      'Compute and time scale roughly with pixels x steps; APIs price by size and quality tier. Generate near the model\'s native resolution (about 1 MP for SDXL/FLUX) and upscale afterwards, because off-native sizes duplicate subjects. Base models need 20-50 steps; distilled turbo models need 1-4.',
    'img2img, inpainting & outpainting':
      'Text-to-image creates from scratch. **img2img** reworks a whole input image by a `strength` amount; **inpainting** regenerates only a masked region; **outpainting** extends the canvas. Pick the smallest operation that fixes the problem so the good parts are preserved.',
    'Style & structural control':
      'When a prompt cannot hold a layout steady, condition on structure: ControlNet or T2I-Adapter with pose skeletons, depth maps or edge maps. For style or identity, use reference conditioning (IP-Adapter) or a small LoRA trained on the subject or brand style.',
    'Cost per accepted image':
      'Each generation is cheap, but most candidates are discarded and each needs human review. Cost per accepted image = (generation + review) / acceptance rate, and review usually dominates. Raising acceptance with control and inpainting beats switching to a cheaper model.',
    'What video adds: time & motion':
      'Video models denoise spatio-temporal latents, so every frame must be good and consistent with its neighbours. Cost grows with resolution x duration and is often billed per second; failure modes include identity drift, flicker, physics errors and audio-video desync. Clips are short, so long videos need shot planning and stitching.',
    'Provenance, watermarks & rights':
      'Use C2PA content credentials and invisible watermarks such as SynthID to mark generated media, knowing metadata can be stripped. Check each model\'s license for commercial use, avoid real likenesses and trademarks, and note that the EU AI Act requires machine-readable marking of AI content and that purely AI-generated works may not be copyrightable in the US.',
  },
  videos: [],
  practice: {
    title: 'Seed sweep to accepted asset',
    steps: [
      'Write one product-style prompt and generate it at 3 seeds x 3 aspect ratios (9 images) with a fixed model and settings.',
      'Pick the best candidate and log why the others were rejected.',
      'Fix one flaw with inpainting instead of re-prompting; try 3 inpaint seeds.',
      'Record time and cost for every call and compute your cost per accepted image, including review time.',
      'Check the model license for commercial use and inspect whether your output carries C2PA metadata.',
    ],
    stretch: ['Add a ControlNet (canny or depth) pass to keep composition fixed while changing style.', 'Generate a 5-second clip from your accepted image with an image-to-video model and list the consistency failures you see.'],
  },
};
