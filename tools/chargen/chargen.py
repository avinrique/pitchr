#!/usr/bin/env python3
"""Founder character generator for Founding Sharks. Runs locally on Apple Silicon (PyTorch MPS).

Reusable pipeline: one shared style (style.json) + one spec per character (characters/<id>.json).

  .venv/bin/python chargen.py candidates founder-dunzo        # N full-body candidates + a review sheet
  .venv/bin/python chargen.py build founder-dunzo --seed 1103 # cut-out, face states, head layer, rig.json
  .venv/bin/python chargen.py promote founder-dunzo           # copy an APPROVED build into public/assets

Everything is written under work/<id>/ (git-ignored) until `promote`. Nothing here reads, edits or overwrites the
game's existing founder images; the review sheet only places them beside the candidates for comparison.
"""
from __future__ import annotations

import argparse, datetime as dt, json, os, shutil, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
os.environ.setdefault('HF_HOME', str(HERE / '.cache' / 'hf'))
os.environ.setdefault('HF_HUB_OFFLINE', '1')          # models are pinned and already downloaded
os.environ.setdefault('PYTORCH_ENABLE_MPS_FALLBACK', '1')

import numpy as np
import torch
from PIL import Image, ImageDraw, ImageFilter, ImageFont

STYLE = json.loads((HERE / 'style.json').read_text())
MODELS = json.loads((HERE / 'models.json').read_text())
WORK = HERE / 'work'
EXISTING = ROOT / 'public' / 'assets' / 'founding' / 'founders'
PUBLIC_OUT = ROOT / 'public' / 'assets' / 'founding' / 'generated'
DEVICE = 'mps' if torch.backends.mps.is_available() else 'cpu'
DTYPE = torch.float16 if DEVICE == 'mps' else torch.float32


def spec(cid: str) -> dict:
    return json.loads((HERE / 'characters' / f'{cid}.json').read_text())


def fill(template: str, s: dict) -> str:
    return template.format(subject=s['subject'], outfit=s['outfit'], shoes=s['shoes'], hair=s['hair'], extra=s.get('extra', ''))

def negative(s: dict) -> str:
    return STYLE['negative'] + (', ' + s['negativeExtra'] if s.get('negativeExtra') else '')

def check_tokens(*texts: str):
    """SDXL's text encoders read only 77 tokens; anything after is silently dropped. Refuse instead."""
    tok = tokenizers()[0]
    for t in texts:
        n = len(tok(t).input_ids)
        if n > STYLE['tokenLimit']:
            sys.exit(f'Prompt is {n} tokens (limit {STYLE["tokenLimit"]}); shorten it: {t[:80]}...')


# ---------------------------------------------------------------- memory guard
def free_gb() -> float:
    """Free + inactive + purgeable + speculative pages: what macOS can hand out without swapping."""
    import re, subprocess
    out = subprocess.run(['vm_stat'], capture_output=True, text=True).stdout
    page = int(re.search(r'page size of (\d+)', out).group(1))
    pages = sum(int(re.search(rf'{k}:\s+(\d+)', out).group(1)) for k in ('Pages free', 'Pages inactive', 'Pages purgeable', 'Pages speculative'))
    return pages * page / 2**30

def release():
    import gc
    gc.collect()
    if DEVICE == 'mps': torch.mps.empty_cache()

def guard(step: str):
    release()
    gb = free_gb()
    used = torch.mps.driver_allocated_memory() / 2**30 if DEVICE == 'mps' else 0
    print(f'[mem] before {step}: {gb:.1f} GB free, {used:.1f} GB held by the GPU', flush=True)
    if gb < STYLE['memory']['minFreeGB']:
        sys.exit(f'Stopping safely before {step}: only {gb:.1f} GB free. Close other apps and re-run; finished files are kept.')


# ---------------------------------------------------------------- models (loaded lazily, pinned revisions)
_pipes: dict = {}

def tokenizers():
    if 'tok' not in _pipes:
        from transformers import CLIPTokenizer
        m = MODELS['sdxl']
        _pipes['tok'] = tuple(CLIPTokenizer.from_pretrained(m['repo'], subfolder=f, revision=m['revision'])
                              for f in ('tokenizer', 'tokenizer_2'))
    return _pipes['tok']

def scheduler():
    from diffusers import DPMSolverMultistepScheduler
    m = MODELS['sdxl']
    return DPMSolverMultistepScheduler.from_pretrained(m['repo'], subfolder='scheduler', use_karras_sigmas=True, revision=m['revision'])

def text_pipe():
    """The two text encoders, on the CPU in float32. They run once per prompt and are released before the image
    models load: on a 16 GB Mac, SDXL + ControlNet only fit on the GPU if the encoders are not resident too."""
    if 'text' not in _pipes:
        from diffusers import StableDiffusionXLPipeline
        from transformers import CLIPTextModel, CLIPTextModelWithProjection
        m = MODELS['sdxl']; kw = dict(revision=m['revision'], variant='fp16', torch_dtype=torch.float32)
        te1 = CLIPTextModel.from_pretrained(m['repo'], subfolder='text_encoder', **kw)
        te2 = CLIPTextModelWithProjection.from_pretrained(m['repo'], subfolder='text_encoder_2', **kw)
        tok1, tok2 = tokenizers()
        _pipes['text'] = StableDiffusionXLPipeline(vae=None, text_encoder=te1, text_encoder_2=te2, tokenizer=tok1,
                                                   tokenizer_2=tok2, unet=None, scheduler=scheduler())
    return _pipes['text']

def free_text():
    _pipes.pop('text', None); release()

def base_pipe():
    if 'base' not in _pipes:
        from diffusers import AutoencoderKL, StableDiffusionXLPipeline, UNet2DConditionModel
        m = MODELS['sdxl']; v = MODELS['vae']
        # Components are loaded one by one: only the fp16 files we pinned are on disk (the stock VAE is replaced).
        vae = AutoencoderKL.from_pretrained(v['repo'], revision=v['revision'], torch_dtype=DTYPE)
        unet = UNet2DConditionModel.from_pretrained(m['repo'], subfolder='unet', variant='fp16', torch_dtype=DTYPE, revision=m['revision'])
        tok1, tok2 = tokenizers(); sched = scheduler()
        pipe = StableDiffusionXLPipeline(vae=vae, text_encoder=None, text_encoder_2=None, tokenizer=tok1, tokenizer_2=tok2,
                                         unet=unet, scheduler=sched)
        pipe.to(DEVICE)
        pipe.enable_attention_slicing()
        pipe.vae.enable_tiling()          # decode in tiles: lower peak memory
        pipe.set_progress_bar_config(disable=True)
        _pipes['base'] = pipe
    return _pipes['base']

_emb_cache: dict = {}

def embeds(prompt: str, negative_prompt: str) -> dict:
    """Encode on the CPU, hand the GPU pipeline only the resulting tensors (cached per prompt pair)."""
    key = (prompt, negative_prompt)
    if key not in _emb_cache:
        tp = text_pipe()
        with torch.no_grad():
            pe, ne, pp, npool = tp.encode_prompt(prompt=prompt, device='cpu', num_images_per_prompt=1,
                                                 do_classifier_free_guidance=True, negative_prompt=negative_prompt)
        to = lambda t: t.to(DEVICE, DTYPE)
        _emb_cache[key] = dict(prompt_embeds=to(pe), negative_prompt_embeds=to(ne), pooled_prompt_embeds=to(pp),
                               negative_pooled_prompt_embeds=to(npool))
    return _emb_cache[key]

def pose_pipe():
    """Base SDXL + OpenPose ControlNet. from_pipe reuses the loaded UNet/VAE/text encoders: only the ControlNet is new."""
    if 'pose' not in _pipes:
        from diffusers import ControlNetModel, StableDiffusionXLControlNetPipeline
        c = MODELS['controlnetPose']
        cn = ControlNetModel.from_pretrained(c['repo'], revision=c['revision'], torch_dtype=DTYPE).to(DEVICE)
        b = base_pipe()
        # Built from the loaded parts directly: from_pipe re-casts every shared model, which briefly copies them.
        _pipes['pose'] = StableDiffusionXLControlNetPipeline(vae=b.vae, text_encoder=None, text_encoder_2=None,
            tokenizer=b.tokenizer, tokenizer_2=b.tokenizer_2, unet=b.unet, controlnet=cn, scheduler=b.scheduler)
        _pipes['pose'].enable_attention_slicing()
        _pipes['pose'].set_progress_bar_config(disable=True)
    return _pipes['pose']

def img2img_pipe():
    if 'i2i' not in _pipes:
        from diffusers import StableDiffusionXLImg2ImgPipeline
        b = base_pipe()
        _pipes['i2i'] = StableDiffusionXLImg2ImgPipeline(vae=b.vae, text_encoder=None, text_encoder_2=None, tokenizer=b.tokenizer,
            tokenizer_2=b.tokenizer_2, unet=b.unet, scheduler=b.scheduler)
        _pipes['i2i'].set_progress_bar_config(disable=True)
    return _pipes['i2i']

def inpaint_pipe():
    if 'inpaint' not in _pipes:
        from diffusers import StableDiffusionXLInpaintPipeline
        b = base_pipe()
        _pipes['inpaint'] = StableDiffusionXLInpaintPipeline(vae=b.vae, text_encoder=None, text_encoder_2=None, tokenizer=b.tokenizer,
            tokenizer_2=b.tokenizer_2, unet=b.unet, scheduler=b.scheduler)
        _pipes['inpaint'].set_progress_bar_config(disable=True)
    return _pipes['inpaint']

def gen(seed: int) -> torch.Generator:
    return torch.Generator('cpu').manual_seed(seed)


# ---------------------------------------------------------------- landmarks (MediaPipe)
def face_landmarks(img: Image.Image):
    """468+ face points in pixel coordinates, or None."""
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    opts = vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(HERE / '.cache/mediapipe/face_landmarker.task')),
                                        num_faces=1)
    with vision.FaceLandmarker.create_from_options(opts) as det:
        res = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(np.array(img.convert('RGB')))))
    if not res.face_landmarks:
        return None
    w, h = img.size
    return np.array([[p.x * w, p.y * h] for p in res.face_landmarks[0]])

def pose_landmarks(img: Image.Image):
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions, vision
    opts = vision.PoseLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(HERE / '.cache/mediapipe/pose_landmarker_heavy.task')))
    with vision.PoseLandmarker.create_from_options(opts) as det:
        res = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(np.array(img.convert('RGB')))))
    if not res.pose_landmarks:
        return None
    w, h = img.size
    return np.array([[p.x * w, p.y * h, p.visibility] for p in res.pose_landmarks[0]])

# ---------------------------------------------------------------- pose guide (drawn from numbers in style.json)
OP_LIMBS = [(1, 2), (1, 5), (2, 3), (3, 4), (5, 6), (6, 7), (1, 8), (8, 9), (9, 10), (1, 11), (11, 12), (12, 13),
            (1, 0), (0, 14), (14, 16), (0, 15), (15, 17)]
OP_COLORS = [(255, 0, 0), (255, 85, 0), (255, 170, 0), (255, 255, 0), (170, 255, 0), (85, 255, 0), (0, 255, 0),
             (0, 255, 85), (0, 255, 170), (0, 255, 255), (0, 170, 255), (0, 85, 255), (0, 0, 255), (85, 0, 255),
             (170, 0, 255), (255, 0, 255), (255, 0, 170), (255, 0, 85)]

def pose_points(W: int, H: int, pose: dict) -> list:
    """18 OpenPose (COCO) keypoints for a front-facing standing founder. Proportions come from style.json['pose'],
    which was set from measurements of the existing founders (heads tall, shoulder width), not from their pixels."""
    top, bottom = pose['top'] * H, pose['feet'] * H
    hh = (bottom - top) / pose['headsTall']              # one head height in px
    cx = W / 2; sw = pose['shoulderWidth'] * (bottom - top) / 2
    y = lambda heads: top + heads * hh
    sh_y, hip_y, knee_y, ank_y = y(1.35), y(3.35), y(4.95), bottom - hh * 0.28
    hip_w = sw * 0.5; out = pose['handOut'] * (bottom - top)
    return [
        (cx, y(0.62)), (cx, sh_y),                                                # nose, neck
        (cx - sw, sh_y), (cx - sw - out * 0.45, y(2.45)), (cx - sw - out, y(3.45)),   # R shoulder, elbow, wrist (image left)
        (cx + sw, sh_y), (cx + sw + out * 0.45, y(2.45)), (cx + sw + out, y(3.45)),
        (cx - hip_w, hip_y), (cx - hip_w * 1.02, knee_y), (cx - hip_w * 1.05, ank_y),
        (cx + hip_w, hip_y), (cx + hip_w * 1.02, knee_y), (cx + hip_w * 1.05, ank_y),
        (cx - hh * 0.16, y(0.47)), (cx + hh * 0.16, y(0.47)), (cx - hh * 0.32, y(0.52)), (cx + hh * 0.32, y(0.52)),
    ]

def pose_image(W: int, H: int, pose: dict) -> Image.Image:
    pts = pose_points(W, H, pose)
    img = Image.new('RGB', (W, H), 0); d = ImageDraw.Draw(img); sw = 6
    for i, (a, b) in enumerate(OP_LIMBS):
        (x1, y1), (x2, y2) = pts[a], pts[b]
        L = ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5; ang = np.arctan2(y2 - y1, x2 - x1)
        c = tuple(int(v * 0.6) for v in OP_COLORS[i]); mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        poly = [(mx + np.cos(ang) * L / 2 * np.cos(t) - np.sin(ang) * sw * np.sin(t),
                 my + np.sin(ang) * L / 2 * np.cos(t) + np.cos(ang) * sw * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 36)]
        d.polygon(poly, fill=c)
    for i, (x, y_) in enumerate(pts):
        d.ellipse([x - 5, y_ - 5, x + 5, y_ + 5], fill=OP_COLORS[i])
    return img


def find_face(img: Image.Image):
    """Face points for a full-length figure. The face is too small for MediaPipe at full size, so the top of the
    figure is cropped, enlarged and searched, and the points mapped back."""
    rgb = img.convert('RGB')
    if img.mode == 'RGBA':
        a = np.array(img)[:, :, 3]; ys = np.where(a.max(1) > 8)[0]; top, bot = ys.min(), ys.max()
        bg = Image.new('RGBA', img.size, (200, 200, 200, 255)); bg.alpha_composite(img); rgb = bg.convert('RGB')
    else:
        top, bot = 0, img.height
    band = (0, int(top), img.width, int(top + (bot - top) * 0.3))
    k = 1280 / img.width
    crop = rgb.crop(band).resize((1280, int((band[3] - band[1]) * k)), Image.LANCZOS)
    lm = face_landmarks(crop)
    return None if lm is None else lm / k + np.array([0, band[1]])


# MediaPipe face-mesh indices
LEFT_EYE = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]
RIGHT_EYE = [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398]
LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185]
CHIN = 152
FOREHEAD = 10


# ---------------------------------------------------------------- steps
def face_box(lm: np.ndarray, scale: float, size: tuple[int, int]):
    x0, y0 = lm.min(0); x1, y1 = lm.max(0)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    half = max(x1 - x0, y1 - y0) * scale / 2
    box = [int(cx - half), int(cy - half), int(cx + half), int(cy + half)]
    W, H = size
    dx = max(0, -box[0]) - max(0, box[2] - W); dy = max(0, -box[1]) - max(0, box[3] - H)
    return [box[0] + dx, box[1] + dy, box[2] + dx, box[3] + dy]

def detail_face(img: Image.Image, s: dict, seed: int):
    """Faces in full-body SDXL shots are small; re-render the face crop at 1024 px and paste it back softly."""
    lm = find_face(img)
    if lm is None:
        print('  face detail skipped: no face found', flush=True)
        return img, None
    cfg = STYLE['faceDetail']
    box = face_box(lm, cfg['cropScale'], img.size)
    crop = img.crop(box).resize((cfg['size'], cfg['size']), Image.LANCZOS)
    out = img2img_pipe()(**embeds(fill(cfg['prompt'], s), negative(s)), image=crop,
                         strength=cfg['strength'], num_inference_steps=cfg['steps'], guidance_scale=STYLE['generate']['guidance'],
                         generator=gen(seed + 7)).images[0]
    back = out.resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS)
    mask = Image.new('L', back.size, 0)
    m = int(back.size[0] * 0.12)
    ImageDraw.Draw(mask).ellipse([m, m, back.size[0] - m, back.size[1] - m], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(m * 0.6))
    res = img.copy(); res.paste(back, box[:2], mask)
    return res, box

def cutout(img: Image.Image) -> Image.Image:
    """Foreground mask with BiRefNet, thresholded to the hard edge the existing founders use."""
    from transformers import AutoModelForImageSegmentation
    from torchvision import transforms
    m = MODELS['birefnet']
    if 'birefnet' not in _pipes:
        _pipes['birefnet'] = AutoModelForImageSegmentation.from_pretrained(m['repo'], revision=m['revision'],
                                                                           trust_remote_code=True).to(DEVICE).eval()
    net = _pipes['birefnet']
    tf = transforms.Compose([transforms.Resize((1024, 1024)), transforms.ToTensor(),
                             transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])])
    with torch.no_grad():
        dtype = next(net.parameters()).dtype
        pred = net(tf(img.convert('RGB')).unsqueeze(0).to(DEVICE, dtype))[-1].sigmoid().float().cpu()[0, 0]
    mask = Image.fromarray((pred.numpy() * 255).astype(np.uint8)).resize(img.size, Image.LANCZOS)
    t = int(STYLE['output']['alphaThreshold'] * 255)
    mask = mask.point(lambda v: 255 if v >= t else 0)
    rgba = img.convert('RGBA'); rgba.putalpha(mask)
    return rgba

def crop_to_figure(rgba: Image.Image, pad: int = 2):
    a = np.array(rgba)[:, :, 3]
    ys, xs = np.where(a > 0)
    box = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(rgba.width, xs.max() + 1 + pad), min(rgba.height, ys.max() + 1 + pad))
    return rgba.crop(box), box

def region_mask(size, pts: np.ndarray, grow: float, blur: float = 0) -> Image.Image:
    c = pts.mean(0)
    poly = [tuple(c + (p - c) * grow) for p in pts]
    m = Image.new('L', size, 0); ImageDraw.Draw(m).polygon(poly, fill=255)
    return m.filter(ImageFilter.GaussianBlur(blur)) if blur else m

def face_state(base: Image.Image, lm: np.ndarray, s: dict, kind: str, prompt: str, seed: int) -> Image.Image:
    """Repaints only the eyes or the mouth, at 1024 px on the face crop, keeping everything else identical."""
    cfg = STYLE['faceStates']
    box = face_box(lm, 1.6, base.size)
    scale = 1024 / (box[2] - box[0])
    crop = base.crop(box).convert('RGB').resize((1024, 1024), Image.LANCZOS)
    local = (lm - np.array(box[:2])) * scale
    if kind == 'eyes':
        mask = Image.new('L', (1024, 1024), 0)
        for idx in (LEFT_EYE, RIGHT_EYE):
            mask = Image.fromarray(np.maximum(np.array(mask), np.array(region_mask((1024, 1024), local[idx], 1.9))))
    else:
        mask = region_mask((1024, 1024), local[LIPS], 1.55)
    full = f"close-up photo-realistic face of {s['subject']}, {prompt}, soft studio lighting, same person, same skin tone"
    out = inpaint_pipe()(**embeds(full, 'deformed, extra teeth, blurry, different person, makeup change'),
                         image=crop, mask_image=mask.filter(ImageFilter.GaussianBlur(6)), strength=cfg['strength'],
                         num_inference_steps=cfg['steps'], guidance_scale=STYLE['generate']['guidance'], generator=gen(seed)).images[0]
    # Paste back only the masked area so the rest of the face stays pixel-identical.
    soft = mask.filter(ImageFilter.GaussianBlur(10))
    merged = Image.composite(out, crop, soft).resize((box[2] - box[0], box[3] - box[1]), Image.LANCZOS)
    res = base.copy()
    patch = res.crop(box); patch.paste(merged.convert('RGBA'), (0, 0)); patch.putalpha(base.crop(box).split()[3])
    res.paste(patch, box[:2])
    return res


# ---------------------------------------------------------------- commands
def cmd_candidates(cid: str, n: int | None):
    s = spec(cid); out = WORK / cid; out.mkdir(parents=True, exist_ok=True)
    g = STYLE['generate']; seeds = s['seeds'][: n or len(s['seeds'])]
    prompt = fill(STYLE['prompt'], s)
    check_tokens(prompt, negative(s), fill(STYLE['faceDetail']['prompt'], s))
    guide = pose_image(g['width'], g['height'], STYLE['pose']); guide.save(out / 'pose_guide.png')
    emb = embeds(prompt, negative(s)); embeds(fill(STYLE['faceDetail']['prompt'], s), negative(s))
    free_text()
    guard('loading SDXL and the pose ControlNet')
    pipe = pose_pipe()
    for seed in seeds:
        t = time.time()
        guard(f'base image (seed {seed})')
        img = pipe(**emb, image=guide, width=g['width'], height=g['height'],
                   controlnet_conditioning_scale=STYLE['pose']['strength'], control_guidance_end=STYLE['pose']['until'],
                   num_inference_steps=g['steps'], guidance_scale=g['guidance'], generator=gen(seed)).images[0]
        img.save(out / f'raw_{seed}.png')
        guard(f'face detail (seed {seed})')
        img, box = detail_face(img, s, seed)
        img.save(out / f'cand_{seed}.png')
        if box: print(f'  face detail applied at {box}', flush=True)
        print(f'{cid} seed {seed}: {time.time() - t:.0f}s', flush=True)
    (out / 'candidates.json').write_text(json.dumps({'prompt': prompt, 'negative': negative(s), 'seeds': seeds,
        'settings': g, 'pose': STYLE['pose'], 'faceDetail': STYLE['faceDetail'], 'models': MODELS, 'device': DEVICE, 'date': dt.date.today().isoformat()}, indent=2))
    sheet(cid, seeds)

def sheet(cid: str, seeds: list[int]):
    """Review sheet: each candidate cut out at game height, beside existing founders for style comparison only."""
    out = WORK / cid; H = STYLE['output']['displayHeight'] // 2
    tiles = []
    for k in ('pose', 'i2i', 'inpaint', 'base'): _pipes.pop(k, None)   # diffusion models are done: free the GPU
    guard('background removal')
    for seed in seeds:
        fig, _ = crop_to_figure(cutout(Image.open(out / f'cand_{seed}.png')))
        fig.save(out / f'cut_{seed}.png')
        tiles.append((f'seed {seed}', fig))
    refs = [(f'existing: {n}', Image.open(EXISTING / f'{n}.webp').convert('RGBA')) for n in ('ola', 'biteclub', 'tagz-foods', 'dazo', 'get-a-whey')]
    items = tiles + refs
    scaled = [(lbl, im.resize((max(1, int(im.width * H / im.height)), H), Image.LANCZOS)) for lbl, im in items]
    W = sum(im.width for _, im in scaled) + 24 * (len(scaled) + 1)
    canvas = Image.new('RGBA', (W, H + 60), (34, 36, 44, 255)); d = ImageDraw.Draw(canvas)
    x = 24
    for i, (lbl, im) in enumerate(scaled):
        if i == len(tiles):
            d.line([(x - 12, 8), (x - 12, H + 50)], fill=(200, 160, 60, 255), width=2)
        canvas.alpha_composite(im, (x, 14)); d.text((x, H + 24), lbl, fill=(235, 235, 235, 255))
        x += im.width + 24
    canvas.save(out / 'sheet.png')
    print('sheet:', out / 'sheet.png')

def cmd_build(cid: str, seed: int, source: str | None = None, subject: str | None = None):
    s = spec(cid)
    if subject: s['subject'] = subject          # the description the chosen image was generated with
    out = WORK / cid / 'build'; out.mkdir(parents=True, exist_ok=True)
    src = Image.open(source or (WORK / cid / f'cand_{seed}.png')).convert('RGB')
    rgba = cutout(src); _pipes.pop('birefnet', None)
    lm = find_face(src); pose = pose_landmarks(src)
    # Encode every face-state prompt first, then release the text encoders before SDXL loads.
    neg = 'deformed, extra teeth, blurry, different person, makeup change'
    for p in [*STYLE['faceStates']['eyes'].values(), *[v for v in STYLE['faceStates']['mouth'].values() if v]]:
        embeds(f"close-up photo-realistic face of {s['subject']}, {p}, soft studio lighting, same person, same skin tone", neg)
    free_text(); guard('face states')
    if lm is None:
        sys.exit('No face found; pick another candidate.')
    states: dict[str, Image.Image] = {'base': rgba}
    for name, prompt in STYLE['faceStates']['eyes'].items():
        states[f'eyes-{name}'] = face_state(rgba, lm, s, 'eyes', prompt, seed + 31)
    for name, prompt in STYLE['faceStates']['mouth'].items():
        if prompt: states[f'mouth-{name}'] = face_state(rgba, lm, s, 'mouth', prompt, seed + 53)
    fig, box = crop_to_figure(rgba)
    off = np.array(box[:2])
    face = face_box(lm, 1.6, src.size)
    fbox = [face[0] - box[0], face[1] - box[1], face[2] - box[0], face[3] - box[1]]
    # Face-state layers: only the face square, so the game swaps small images over the body.
    for name, im in states.items():
        if name == 'base': continue
        im.crop(face).save(out / f'{name}.webp', lossless=True)
    fig.save(out / 'body.webp', lossless=True)
    # Head layer: everything above a line just under the chin, for nods and tilts.
    chin_y = int(lm[CHIN][1] - box[1] + (lm[CHIN][1] - lm[FOREHEAD][1]) * 0.12)
    head = fig.crop((0, 0, fig.width, chin_y)); head.save(out / 'head.webp', lossless=True)
    neck = (float(lm[CHIN][0] - box[0]), float(chin_y))
    k = lambda i: [float(pose[i][0] - box[0]), float(pose[i][1] - box[1])] if pose is not None else None
    rig = {
        'id': cid, 'startupId': s['startupId'], 'name': s['name'], 'size': [fig.width, fig.height],
        'displayHeight': STYLE['output']['displayHeight'],
        'layers': {'body': 'body.webp', 'head': 'head.webp', 'faceBox': fbox,
                   'eyes': {n: f'eyes-{n}.webp' for n in STYLE['faceStates']['eyes']},
                   'mouth': {n: f'mouth-{n}.webp' for n, p in STYLE['faceStates']['mouth'].items() if p}},
        'pivots': {'neck': neck, 'leftShoulder': k(11), 'rightShoulder': k(12), 'leftElbow': k(13), 'rightElbow': k(14),
                   'leftWrist': k(15), 'rightWrist': k(16)},
        'landmarks': {'leftEye': (lm[LEFT_EYE].mean(0) - off).tolist(), 'rightEye': (lm[RIGHT_EYE].mean(0) - off).tolist(),
                      'mouth': (lm[LIPS].mean(0) - off).tolist()},
        'provenance': {'generator': 'tools/chargen/chargen.py', 'seed': seed, 'source': str(source or f'cand_{seed}.png'), 'spec': s, 'style': STYLE, 'models': MODELS,
                       'device': DEVICE, 'date': dt.date.today().isoformat(),
                       'note': 'Original image generated locally. No existing game artwork was used as input.'},
    }
    (out / 'rig.json').write_text(json.dumps(rig, indent=2, default=lambda o: o.item() if hasattr(o, 'item') else str(o)))
    preview(cid, states, face)
    print('build:', out)

def preview(cid: str, states: dict, face):
    """Contact sheet of the face states, for review."""
    crops = [(n, im.crop(face).resize((220, 220), Image.LANCZOS)) for n, im in states.items()]
    W = 24 + len(crops) * 244
    c = Image.new('RGBA', (W, 290), (34, 36, 44, 255)); d = ImageDraw.Draw(c)
    for i, (n, im) in enumerate(crops):
        c.alpha_composite(im.convert('RGBA'), (24 + i * 244, 20)); d.text((24 + i * 244, 254), n, fill=(235, 235, 235, 255))
    c.save(WORK / cid / 'build' / 'face-states.png')

def cmd_promote(cid: str):
    src = WORK / cid / 'build'
    if not (src / 'rig.json').exists():
        sys.exit('Build first.')
    dst = PUBLIC_OUT / cid
    if dst.exists():
        sys.exit(f'{dst} exists; refusing to overwrite.')
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns('*.png'))
    print('promoted to', dst)


def run(args):
    if args.cmd == 'candidates': cmd_candidates(args.id, args.n)
    elif args.cmd == 'build': cmd_build(args.id, args.seed, args.source, args.subject)
    elif args.cmd == 'promote': cmd_promote(args.id)
    elif args.cmd == 'sheet': sheet(args.id, args.seeds)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    a = sub.add_parser('candidates'); a.add_argument('id'); a.add_argument('--n', type=int)
    b = sub.add_parser('build'); b.add_argument('id'); b.add_argument('--seed', type=int, required=True); b.add_argument('--source'); b.add_argument('--subject')
    p = sub.add_parser('promote'); p.add_argument('id')
    r = sub.add_parser('sheet'); r.add_argument('id'); r.add_argument('seeds', type=int, nargs='+')
    args = ap.parse_args()
    try:
        run(args)
    except torch.OutOfMemoryError as e:
        release()
        sys.exit(f'Stopped: the GPU ran out of memory ({str(e).splitlines()[0][:120]}). Files written so far are kept.')
