// Generative Media playground: "The render farm", one station per Learn section on one plinth.
// 1 the cost of one image: pure noise, a grid of denoiser passes (one cube per pass) and one VAE decode, with the
// pixel block shrinking to its latent; 2 guidance: a frozen text encoder read by cross-attention, a conditional and an
// unconditional pass mixed by w, and a stored record that replays the same mug; 3 control and editing: a product kept
// under a mask while the background regenerates, img2img strength, a depth ControlNet and a brand LoRA; 4 video: a
// spacetime latent cube, full vs factorised attention towers, flicker, and an async render job; 5 audio: residual
// codebooks stacked into tokens per second and the streams one GPU can carry; 6 shipping: gates, cache, provenance.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_CFG: Pose = { az: -0.12, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_EDIT: Pose = { az: -0.16, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_VID: Pose = { az: -0.14, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_AUD: Pose = { az: -0.1, el: 0.6, zoom: 0.86, fx: 0, fy: 0 };
const P_SHIP: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE RENDER FARM · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const grow = (o: Prism, H: number, animate = true) => {
    o.H = H;
    if (animate) clock.to(o, { h: H, duration: 0.7, ease: 'power3.inOut' });
    else if (o.alpha > 0.5) o.h = H;
  };
  const resize = (o: Prism, w: number, d: number) => {
    o.base = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ];
  };

  /* ================= 1 · how diffusion works ================= */
  const noise = m.box({ x: -440, y: 20, w: 90, d: 90, h: 40, tone: 'grey', look: 'none', label: 'x_T ~ N(0, I)', sub: 'PURE NOISE', labelAt: 'front', spec: 'SAMPLING STARTS FROM PURE NOISE. With the DDPM linear schedule ᾱ at t = 1000 ≈ 4×10⁻⁵, so √ᾱ_T ≈ 0.006: x_T is essentially noise.' });
  const PXs = (i: number) => -250 + (i % 10) * 34;
  const PYs = (i: number) => -70 + Math.floor(i / 10) * 34;
  const passes = Array.from({ length: 60 }, (_, i) => m.box({ x: PXs(i), y: PYs(i), w: 24, d: 24, h: 14, tone: i % 2 ? 'amber' : 'mag', look: 'none', shadow: false, spec: 'ONE DENOISER PASS (U-Net or DiT): predicts the noise ε. GPU time ≈ steps × passes per step × cost of one pass.' }));
  const passLbl = m.plane({ x: -250, y: 150, kind: 'floor' });
  txt(k, passLbl.g, -12, 0, 'ONE CUBE = ONE DENOISER PASS', 'pg-lbl-s').style.fontSize = '15px';
  const vae = m.prism({ x: 230, y: 20, base: hex(44), h: 30, tone: 'cyan', look: 'none', label: 'VAE DECODE', sub: 'ONCE', labelAt: 'front', spec: 'THE VAE DECODER renders pixels once at the end. Every step runs on the latent.' });
  const values = m.box({ x: 440, y: 20, w: 120, d: 120, h: 50, tone: 'blue', look: 'none', label: '64 × 64 × 4', sub: '16,384 VALUES', labelAt: 'front', spec: 'LATENT DIFFUSION (Rombach et al. 2022): 512 × 512 × 3 = 786,432 values compress to a 64 × 64 × 4 = 16,384-value latent, 48× fewer.' });
  const x0 = m.box({ x: -440, y: -200, w: 60, d: 50, h: 24, tone: 'green', look: 'none', label: 'x_0', sub: 'A REAL IMAGE', labelAt: 'front', spec: 'TRAINING: x_t = √ᾱ_t·x_0 + √(1 − ᾱ_t)·ε, a closed-form jump to any of T = 1000 steps.' });
  const xt = m.box({ x: -150, y: -200, w: 60, d: 50, h: 24, tone: 'grey', look: 'none', label: 'x_t', sub: '+ε, JUMP TO t', labelAt: 'front', spec: 'THE NETWORK gets x_t and t and predicts ε; the loss is the MSE between true and predicted noise. No discriminator.' });
  const dT = m.trace([[-440, 20], [-290, 20]]);
  const dT2 = m.trace([[80, 20], [440, 20]]);
  st.add('dif', [noise, vae, values, x0, xt], [passLbl], [dT, dT2]);
  st.add('dif-try', passes); // raised by the sampler choice, put away by the other stations
  type Setup = '30' | '20' | '4';
  const SET: Record<Setup, [number, string, string]> = {
    '30': [60, 'SDXL-CLASS · 30 STEPS WITH CFG', '30 × 2 = 60 PASSES + 1 VAE DECODE'],
    '20': [40, 'FASTER SOLVER · 20 STEPS WITH CFG', 'ONE THIRD LESS GPU TIME · NO RETRAINING'],
    '4': [4, 'DISTILLED · 4 STEPS · NO CFG', '15× FEWER · SOME LOSS IN DETAIL AND ADHERENCE'],
  };
  let setupD: Setup = '30';
  let latentOn = true;
  function drawDif(animate: boolean) {
    const [n, a, b] = SET[setupD];
    passes.forEach((o, i) => {
      if (animate) m.toggle(i < n, o);
      else m.set(i < n, o);
    });
    resize(values, latentOn ? 40 : 120, latentOn ? 40 : 120);
    grow(values, latentOn ? 18 : 50, animate);
    m.setLabel(values, latentOn ? '64 × 64 × 4' : '512 × 512 × 3', latentOn ? '16,384 VALUES · 48× FEWER' : '786,432 VALUES PER STEP');
    m.tone(values, latentOn ? 'cyan' : 'rose');
    k.readout(a, `${n} DENOISER PASSES`, b, setupD === '4' ? 'green' : setupD === '20' ? 'amber' : undefined);
  }
  function sample() {
    const [n] = SET[setupD];
    m.send([R(noise), R(passes[0]), R(passes[Math.max(0, n - 1)]), R(vae), R(values)], 'mag', { speed: 520 + (60 - n) * 10, onDone: () => land(values, 'green', 12) });
    m.send([R(x0), R(xt)], 'green', { speed: 500 });
  }

  /* ================= 2 · conditioning and guidance ================= */
  const enc = m.box({ x: -420, y: -150, w: 110, d: 70, h: 48, tone: 'blue', look: 'none', label: 'TEXT ENCODER', sub: 'FROZEN · CLIP 77 TOKENS', spec: 'THE PROMPT is encoded once by a frozen text encoder (SD 1.x: CLIP ViT-L/14; SDXL two CLIPs; SD3 adds T5-XXL). CLIP has a 77-token context: the end of a long prompt is silently dropped. Put the subject first.' });
  const toks = Array.from({ length: 12 }, (_, i) => m.box({ x: -480 + i * 22, y: 20, w: 16, d: 30, h: 12, tone: i < 9 ? 'blue' : 'grey', look: 'none', shadow: false, spec: i < 9 ? 'A PROMPT TOKEN inside the 77-token context.' : 'A PROMPT TOKEN past the 77-token limit: silently dropped in CLIP-only pipelines.' }));
  const limit = m.box({ x: -480 + 8.5 * 22, y: 20, w: 3, d: 60, h: 34, tone: 'rose', glass: 0.4, shadow: false, look: 'none', label: '77-TOKEN LIMIT', labelAt: 'front', spec: 'THE 77-TOKEN LIMIT of CLIP’s text encoder.' });
  const blocks = [0, 1, 2].map((i) => m.box({ x: -120, y: -150, z0: i * 26, w: 120, d: 80, h: 22, tone: 'mag', glass: 0.8, look: 'none', label: i === 2 ? 'DENOISER BLOCKS' : undefined, sub: i === 2 ? 'CROSS-ATTENTION' : undefined, spec: 'A DENOISER BLOCK reads the text embedding through cross-attention, at every step.' }));
  const beams = blocks.map((b) => m.beam(() => [enc.x + 55, enc.y, 30], () => [b.x - 60, b.y, b.z0 + 11], 'blue'));
  const condB = m.box({ x: 110, y: -210, w: 70, d: 50, h: 22, tone: 'green', look: 'none', label: 'ε_cond', labelAt: 'front', spec: 'THE CONDITIONAL PREDICTION, with the prompt.' });
  const uncB = m.box({ x: 110, y: -70, w: 70, d: 50, h: 22, tone: 'grey', look: 'none', label: 'ε_uncond', sub: 'NEGATIVE PROMPT', labelAt: 'front', spec: 'THE UNCONDITIONAL PREDICTION. A negative prompt (“text, watermark, blurry”) replaces the empty prompt here, so guidance pushes away from it.' });
  const mix = m.prism({ x: 300, y: -140, base: hex(40), h: 30, tone: 'amber', look: 'none', label: 'MIX BY w', sub: 'ε_u + w·(ε_c − ε_u)', labelAt: 'front', spec: 'CFG (Ho and Salimans 2022): one network learns both predictions (prompt dropped for 10–20% of training examples). Higher w: better prompt fidelity, less diversity.' });
  const img = m.plane({ x: 380, y: 20, z: 130, kind: 'board', w: 150, h: 110, spec: 'THE OUTPUT: “studio photo of a ceramic mug on oak table, softbox lighting”.' });
  k.mk('rect', { class: 'pg-ink', x: 0, y: 0, width: 150, height: 110 }, img.g);
  const table = k.mk('rect', { x: 0, y: 74, width: 150, height: 36, fill: 'var(--amber)', opacity: 0.55 }, img.g);
  const mug = k.mk('g', {}, img.g);
  k.mk('rect', { x: 0, y: 0, width: 34, height: 40, rx: 5, fill: 'var(--cyan)', opacity: 0.8 }, mug);
  k.mk('path', { d: 'M34,10 q14,10 0,22', fill: 'none', stroke: 'var(--cyan)', 'stroke-width': 4 }, mug);
  const rec = card(k, m, { x: -230, y: 210, w: 520, h: 80, spec: 'STORE EVERY PARAMETER AND THE SEED with each output: cache key, audit trail, and how you regenerate a variant the customer liked.' });
  txt(k, rec.g, -246, 24, 'sdxl-base-1.0 · DPM-Solver multistep · 25 steps · 1024×1024', 'pg-lbl-s');
  const recL = txt(k, rec.g, -246, 50, '', 'pg-note-k');
  txt(k, rec.g, -246, 70, 'neg: “text, watermark, blurry” · 2 passes × 25 = 50 per image', 'pg-lbl-s');
  st.add('cfg', [enc, ...toks, limit, ...blocks, condB, uncB, mix], [img, rec], beams);
  type W = '3' | '5' | '7.5' | '10';
  let w: W = '7.5';
  let seed = 1234;
  function drawCfg() {
    const lo = w === '3';
    const hi = w === '10';
    table.style.opacity = lo ? '0.08' : '0.55';
    img.g.style.setProperty('filter', hi ? 'saturate(3) contrast(1.7)' : 'none');
    const sx = seed === 1234 ? 58 : 20 + ((seed * 37) % 80);
    mug.setAttribute('transform', `translate(${sx} 36)`);
    recL.textContent = `seed ${seed} · w = ${w}`;
    k.readout(`w = ${w} · SEED ${seed}`, lo ? 'THE OAK TABLE DROPS OUT' : hi ? 'COLOURS START TO BURN' : 'FIDELITY VS DIVERSITY', seed === 1234 ? 'SAME RECORD → SAME IMAGE ON THE SAME STACK' : 'ONLY THE SEED CHANGED: A VARIANT OF THE COMPOSITION', lo || hi ? 'rose' : 'green');
  }
  function step() {
    route([blocks[2], condB, mix], 'green', 560);
    route([blocks[2], uncB, mix], 'amber', 560, () => {
      land(mix, 'amber', 10);
      m.send([R(mix), [455, 20, 70, 1]], 'amber', { speed: 520 });
    });
  }

  /* ================= 3 · control and editing ================= */
  // a 6 × 4 floor of background tiles; the product stands in the back row's middle two cells
  const cells = Array.from({ length: 24 }, (_, i) => i).filter((i) => i !== 2 && i !== 3);
  const bg = cells.map((i) =>
    m.box({ x: -320 + (i % 6) * 56, y: -60 + Math.floor(i / 6) * 56, w: 48, d: 48, h: 6, tone: 'amber', look: 'none', shadow: false, spec: 'BACKGROUND: under the inverted mask (white = regenerate), dilated 8–16 px to hide seams.' }),
  );
  const product = m.box({ x: -320 + 2.5 * 56, y: -60, w: 90, d: 48, h: 60, tone: 'blue', look: 'none', label: 'PRODUCT', sub: 'PIXELS UNCHANGED', labelAt: 'top', spec: 'THE PRODUCT, outside the mask: its pixels must be unchanged (the diff of the unmasked region is zero after compositing back).' });
  const den = m.box({ x: 260, y: 40, w: 130, d: 90, h: 44, tone: 'mag', look: 'none', label: 'INPAINTING U-NET', sub: '9 CHANNELS: 4 + 4 + 1 MASK', labelAt: 'front', spec: 'A DEDICATED INPAINTING CHECKPOINT: 9 input channels (4 noisy latent, 4 masked-image latent, 1 mask), so it sees the context and blends better.' });
  const cnet = m.box({ x: 260, y: -170, w: 110, d: 70, h: 40, tone: 'cyan', glass: 0.6, look: 'none', label: 'CONTROLNET · DEPTH', sub: 'ZERO-INIT 1×1 CONVS', spec: 'CONTROLNET: a trainable copy of the encoder fed a depth map, added through zero-initialised 1×1 convolutions; starts at exactly zero, cannot damage the model. Raises cost per pass.' });
  const lora = m.box({ x: 470, y: 40, w: 50, d: 40, h: 10, tone: 'green', look: 'none', label: 'BRAND LORA', sub: 'W + B·A · MEGABYTES', labelAt: 'front', spec: 'LORA: freeze W, learn W + B·A with a small rank r; a style adapter is megabytes. Only works on the base family it was trained on; load per request for multi-tenant serving.' });
  const src = m.plane({ x: -500, y: -200, z: 90, kind: 'board', w: 120, h: 80, spec: 'IMG2IMG (SDEdit): encode the source, add noise up to strength × T, run the sampler from there.' });
  k.mk('rect', { class: 'pg-ink', x: 0, y: 0, width: 120, height: 80 }, src.g);
  k.mk('path', { d: 'M14,64 L44,24 L70,52 L86,36 L108,64 Z', fill: 'none', stroke: 'var(--pen)', 'stroke-width': 2 }, src.g);
  const srcNoise = k.mk('g', {}, src.g);
  for (let j = 0; j < 48; j++) k.mk('rect', { x: (j % 8) * 15, y: Math.floor(j / 8) * 13.3, width: 15, height: 13.3, fill: 'var(--pen-2)', opacity: ((j * 37) % 11) / 14 }, srcNoise);
  txt(k, src.g, 8, 15, 'IMG2IMG SOURCE', 'pg-lbl-s');
  const cB = m.beam(() => [cnet.x, cnet.y + 35, 20], () => [den.x, den.y - 45, 22], 'cyan');
  const lB = m.beam(() => [lora.x - 25, lora.y, 5], () => [den.x + 65, den.y, 22], 'green');
  st.add('edit', [...bg, product, den], [src], [cB, lB]);
  st.add('edit-try', [cnet, lora]);
  let mask = true;
  let ctrl = true;
  let useLora = true;
  let strength = 6;
  function drawEdit(animate: boolean) {
    bg.forEach((o, i) => clock.call(animate ? i * 0.03 : 0, () => m.tone(o, mask ? (useLora ? 'grey' : 'cyan') : 'amber')));
    if (animate) m.toggle(ctrl, cnet);
    else m.set(ctrl, cnet);
    if (animate) m.toggle(useLora, lora);
    else m.set(useLora, lora);
    m.beamOn(clock.timeline(), 0, ctrl, cB);
    m.beamOn(clock.timeline(), 0, useLora, lB);
    srcNoise.style.opacity = String(strength / 10);
    const s = (strength / 10).toFixed(1);
    k.readout(
      mask ? 'INPAINT THE BACKGROUND · w ≈ 6 · 25 STEPS' : 'NO MASK',
      mask ? '“PRODUCT ON WHITE MARBLE”' : 'NOTHING IS PROTECTED',
      `${ctrl ? 'DEPTH CONTROLNET 0.5' : 'NO CONTROLNET'} · ${useLora ? 'BRAND LORA 0.8 (~30 SHOTS)' : 'NO LORA'} · IMG2IMG ${s}: RUNS STEPS × ${s}`,
      mask ? 'green' : 'rose',
    );
  }
  function regen() {
    bg.forEach((o, i) => clock.call(i * 0.04, () => mask && land(o, useLora ? 'green' : 'cyan', 3)));
    route([den, product], 'mag', 520);
  }

  /* ================= 4 · video generation ================= */
  const film = Array.from({ length: 6 }, (_, i) => {
    const pl = m.plane({ x: -470 + i * 62, y: -190, z: 70, kind: 'board', w: 54, h: 54, spec: 'A GENERATED FRAME. Per-frame image generation gives every frame independent noise: flicker.' });
    k.mk('rect', { class: 'pg-ink', x: 0, y: 0, width: 54, height: 54 }, pl.g);
    k.mk('circle', { cx: 27, cy: 30, r: 12, fill: 'var(--amber)', opacity: 0.7 }, pl.g);
    return pl;
  });
  const cube = m.box({ x: -300, y: 80, w: 160, d: 90, h: 60, tone: 'cyan', glass: 0.5, look: 'none', label: 'LATENT', sub: '30 × 80 × 45 PATCHES', labelAt: 'front', spec: 'THE SPACETIME LATENT: 5 s at 24 fps, 1280 × 720; a video VAE compresses 8× in space and 4× in time; 2×2 patches → 30 time steps × 3,600 positions = 108,000 tokens.' });
  const full = m.box({ x: -40, y: 80, w: 70, d: 70, h: 20, tone: 'rose', look: 'none', label: 'FULL 3-D', sub: 'ATTENTION ∝ N²', labelAt: 'front', spec: 'FULL 3-D ATTENTION over N tokens costs on the order of N² (√ scale here).' });
  const fact = m.box({ x: 100, y: 80, w: 70, d: 70, h: 20, tone: 'green', look: 'none', label: 'FACTORISED', sub: 'S·T² + T·S²', labelAt: 'front', spec: 'FACTORISED ATTENTION: within each frame, then across frames at each position.' });
  const vApi = m.box({ x: 300, y: -170, w: 90, d: 60, h: 26, tone: 'blue', look: 'server', label: 'API', sub: '202 + JOB ID', spec: 'ACCEPT WITH 202 and a job id; an idempotency key stops client retries from starting duplicate renders.' });
  const vQ = m.box({ x: 470, y: -170, w: 90, d: 60, h: 22, tone: 'amber', look: 'queue', label: 'QUEUE', spec: 'QUEUE the render on GPU workers: tens of seconds to many minutes of GPU time per clip.' });
  const vGpu = m.box({ x: 470, y: 0, w: 100, d: 70, h: 34, tone: 'mag', look: 'server', label: 'GPU WORKER', labelAt: 'front', spec: 'A GPU WORKER renders the clip; check frames before release: consistency, safety, provenance.' });
  const vStore = m.prism({ x: 470, y: 170, base: cyl(40), h: 30, tone: 'cyan', look: 'db', label: 'STORE', sub: 'WEBHOOK / POLL', labelAt: 'front', spec: 'STORE THE RESULT, then notify by webhook or polling.' });
  const vClient = m.box({ x: 300, y: 170, w: 56, d: 56, h: 30, look: 'laptop', label: 'CLIENT', labelAt: 'front', spec: 'THE CLIENT submits a render and gets a job id back.' });
  st.add('vid', [cube, full, fact, vApi, vQ, vGpu, vStore, vClient], film);
  let secs: '5' | '10' = '5';
  let factor = true;
  let perFrame = false;
  function drawVid(animate: boolean) {
    const ten = secs === '10';
    grow(cube, ten ? 120 : 60, animate);
    m.setLabel(cube, 'LATENT', ten ? '60 × 80 × 45 PATCHES' : '30 × 80 × 45 PATCHES');
    // √ of 1.2×10¹⁰ and 3.9×10⁸, then ×4 and ≈×2 for 10 s
    grow(full, ten ? 220 : 110, animate);
    grow(fact, ten ? 28 : 20, animate);
    m.setLabel(full, ten ? 'FULL 3-D ×4' : 'FULL ≈ 1.2×10¹⁰');
    m.setLabel(fact, ten ? 'SPATIAL ≈ ×2' : '≈ 3.9×10⁸');
    m.tone(full, factor ? 'grey' : 'rose');
    m.tone(fact, factor ? 'green' : 'grey');
    k.readout(
      ten ? '10 S CLIP · T DOUBLES' : '5 S · 24 FPS · 1280 × 720',
      ten ? 'FULL ATTENTION ×4' : 'N = 108,000 TOKENS',
      factor ? (secs === '10' ? 'FACTORISED: SPATIAL ≈ ×2 WHILE FULL GROWS ×4' : 'FACTORISED: ABOUT 30× FEWER PAIRS PER LAYER') : 'FULL 3-D ATTENTION: N² PAIRS PER LAYER',
      factor ? 'green' : 'rose',
    );
  }
  function flicker() {
    film.forEach((f, i) => {
      const c = f.g.querySelector('circle')!;
      c.setAttribute('cx', String(perFrame ? 14 + ((i * 17) % 28) : 27));
      c.setAttribute('r', String(perFrame ? 8 + ((i * 5) % 8) : 12));
      c.style.fill = perFrame ? `var(--${(['amber', 'rose', 'cyan', 'mag'] as const)[(i * 3) % 4]})` : '';
    });
    if (perFrame) k.readout('AN IMAGE MODEL ON EACH FRAME', 'FLICKER', 'VIDEO MODELS DENOISE FRAMES JOINTLY (TEMPORAL ATTENTION)', 'rose');
  }
  function renderJob() {
    route([vClient, vApi], 'blue', 560, () => {
      m.tag(vClient.x, vClient.y, 80, '202 · JOB ID', 'blue');
      route([vApi, vQ, vGpu, vStore], 'mag', 480, () => {
        land(vStore, 'cyan', 12);
        route([vStore, vClient], 'green', 560);
      });
    });
  }

  /* ================= 5 · audio generation ================= */
  const CB = 8;
  const stack = Array.from({ length: CB }, (_, i) => m.box({ x: -380, y: 20, z0: i * 13, w: 120 - i * 8, d: 90 - i * 6, h: 11, tone: i === 0 ? 'amber' : 'blue', glass: 0.85, look: 'none', shadow: i === 0, spec: i === 0 ? 'CODEBOOK 1 captures the coarse signal.' : `CODEBOOK ${i + 1}: the remaining error after codebooks 1–${i} (residual vector quantisation).` }));
  const codec = m.prism({ x: -380, y: -180, base: hex(44), h: 26, tone: 'cyan', look: 'none', label: 'NEURAL CODEC', sub: 'ENCODEC 24 KHZ · 75 FRAMES/S', spec: 'NEURAL AUDIO CODECS (SoundStream, EnCodec) encode audio into a lower-rate sequence of frames, each quantised with RVQ.' });
  const rate = m.box({ x: -150, y: 20, w: 70, d: 70, h: 20, tone: 'amber', look: 'none', label: 'TOKENS/S', labelAt: 'front', spec: 'TOKENS PER SECOND OF AUDIO = frame rate × codebooks.' });
  const gpuA = m.box({ x: 90, y: 20, w: 120, d: 90, h: 44, tone: 'mag', look: 'server', label: 'ONE GPU', sub: '3,000 TOKENS/S ACROSS ITS BATCH', labelAt: 'front', spec: 'A GPU that generates 3,000 tokens/s across its batch. Real time needs ≥ frame rate × codebooks tokens/s per user.' });
  const streams = Array.from({ length: 10 }, (_, i) => m.box({ x: 290 + (i % 5) * 52, y: -40 + Math.floor(i / 5) * 90, w: 30, d: 30, h: 24, tone: 'green', look: 'none', shadow: false, spec: 'ONE REAL-TIME VOICE STREAM.' }));
  const consent = card(k, m, { x: 300, y: -200, w: 340, h: 84, spec: 'A CONSENT RECORD stored with each custom voice. VALL-E can imitate a voice from a 3-second enrolment, which is why consent controls matter.' });
  txt(k, consent.g, -156, 26, 'CONSENT RECORD', 'pg-lbl');
  const consentL = txt(k, consent.g, -156, 50, '', 'pg-lbl-s');
  const consentL2 = txt(k, consent.g, -156, 70, '', 'pg-lbl-s');
  const aT = m.trace([[-380, 20], [90, 20]]);
  st.add('aud', [codec, rate, gpuA], [consent], [aT]);
  st.add('aud-try', [...stack, ...streams]);
  let books: '8' | '4' = '8';
  let noConsent = false;
  function drawAud(animate: boolean) {
    const n = Number(books);
    stack.forEach((o, i) => (animate ? m.toggle(i < n, o) : m.set(i < n, o)));
    const tps = n * 75;
    grow(rate, tps / 6, animate);
    m.setLabel(rate, `${tps} TOKENS/S`);
    const s = 3000 / tps;
    streams.forEach((o, i) => (animate ? m.toggle(i < s, o) : m.set(i < s, o)));
    k.readout(
      `${n} CODEBOOKS × 75 HZ`,
      `${tps} TOKENS/S · ${s} STREAMS`,
      n === 8 ? 'A 30 S VOICEOVER = 18,000 TOKENS · OFFLINE IN ABOUT 6 S' : 'LOWER BITRATE · AUDIBLE QUALITY LOSS ON MUSIC',
      n === 8 ? 'green' : 'amber',
    );
  }
  function voice() {
    m.clear();
    consentL.textContent = noConsent ? 'MISSING' : 'speaker id · signed consent · allowed uses';
    consentL2.textContent = noConsent ? '' : 'expiry · sample hash';
    consentL.style.fill = noConsent ? 'var(--rose)' : '';
    if (noConsent) {
      route([codec, gpuA], 'rose', 520, () => {
        land(gpuA, 'rose', 16);
        m.tag(gpuA.x, gpuA.y, 90, 'CLONE BLOCKED: NO VERIFIED CONSENT', 'rose');
      });
      k.readout('VOICE CLONE REQUEST', 'BLOCKED', 'CLONE ONLY WITH RECORDED, VERIFIABLE CONSENT · DISCLOSE · WATERMARK', 'rose');
      return;
    }
    route([codec, stack[0], rate, gpuA], 'amber', 560, () => {
      const n = 3000 / (Number(books) * 75);
      for (let i = 0; i < n; i++) clock.call(i * 0.1, () => route([gpuA, streams[i]], 'green', 600));
    });
  }

  /* ================= 6 · shipping safely ================= */
  const sUser = m.box({ x: -480, y: 20, w: 56, d: 56, h: 30, look: 'person', label: 'SELLER', labelAt: 'front', spec: 'A SELLER using the “AI product photo” feature; terms confirm they own the uploaded photos.' });
  const inGate = m.box({ x: -330, y: 20, w: 10, d: 150, h: 50, tone: 'amber', glass: 0.3, shadow: false, look: 'none', label: 'INPUT GATE', sub: 'PROMPT · NAMED PERSON', spec: 'CHECK PROMPTS AND UPLOADS before generation (cheap rejection): a prompt classifier and a named-person filter. Likeness is its own gate.' });
  const cache = m.prism({ x: -170, y: 20, base: cyl(44), h: 30, tone: 'cyan', look: 'db', label: 'CACHE', sub: 'HASH OF PARAMS + SEED', labelAt: 'front', spec: 'REUSE WORK: cache by a hash of every parameter including the seed; content-address stored files.' });
  const gpuS = m.box({ x: 20, y: 20, w: 110, d: 80, h: 40, tone: 'mag', look: 'server', label: 'GPU', sub: '25 STEPS + CFG', labelAt: 'front', spec: 'GENERATE: the team measures 4.2 GPU-seconds per 1024 × 1024 image at 25 steps with CFG.' });
  const outGate = m.box({ x: 180, y: 20, w: 10, d: 150, h: 50, tone: 'rose', glass: 0.3, shadow: false, look: 'none', label: 'OUTPUT SAFETY', sub: 'CLASSIFY EVERY IMAGE', spec: 'CLASSIFY OUTPUTS too: benign-looking prompts can produce unsafe images. Reject rate tracked daily.' });
  const sign = m.prism({ x: 330, y: 20, base: hex(40), h: 28, tone: 'green', look: 'none', label: 'C2PA + WATERMARK', sub: 'SIGNED · EMBEDDED', labelAt: 'front', spec: 'C2PA MANIFEST signed with the company certificate (“created with AI, model X, edited: background replaced”) plus an invisible watermark.' });
  const log = m.prism({ x: 480, y: 20, base: cyl(40), h: 36, tone: 'blue', look: 'db', label: 'LOG', sub: 'KEPT 1 YEAR', labelAt: 'front', spec: 'EVERY RECORD (params, seed, user, manifest id) kept for 1 year, so you can answer “did we make this?”.' });
  const asset = card(k, m, { x: 280, y: -190, w: 380, h: 62, spec: 'THE DELIVERED ASSET and what travels with it.' });
  const assetL = txt(k, asset.g, -176, 26, '', 'pg-note-k');
  const assetS = txt(k, asset.g, -176, 48, '', 'pg-lbl-s');
  const shT = m.trace([[-480, 20], [480, 20]]);
  st.add('ship', [sUser, inGate, cache, gpuS, outGate, sign, log], [asset], [shT]);
  let req: 'photo' | 'person' = 'photo';
  let cacheOn = true;
  function ship() {
    m.clear();
    assetL.textContent = 'C2PA MANIFEST ✔ · WATERMARK ✔';
    assetL.style.fill = 'var(--green)';
    assetS.textContent = 'MODEL LICENCE REVIEWED FOR COMMERCIAL USE';
    if (req === 'person') {
      route([sUser, inGate], 'rose', 560, () => {
        land(inGate, 'rose', 16);
        m.tag(inGate.x, inGate.y, 80, 'NAMED PERSON: NO DOCUMENTED CONSENT', 'rose');
      });
      k.readout('INPUT GATE', 'REJECTED BEFORE ANY GPU TIME', 'NO IDENTIFIABLE REAL PEOPLE WITHOUT DOCUMENTED CONSENT', 'rose');
      return;
    }
    for (let i = 0; i < 10; i++) {
      const hit = cacheOn && i % 10 < 3; // 30% cache hit rate
      clock.call(i * 0.25, () =>
        hit
          ? route([sUser, cache, sign, log], 'cyan', 640)
          : route([sUser, cache, gpuS, outGate, sign, log], 'mag', 640, () => land(log, 'blue', 4)),
      );
    }
    k.readout(cacheOn ? '30% CACHE HIT RATE' : 'NO CACHE', cacheOn ? '≈ 2.9 GPU-S PER IMAGE' : '4.2 GPU-S PER IMAGE', 'UNIT COST = GPU-SECONDS PER ASSET × PRICE', cacheOn ? 'green' : 'amber');
  }
  function screenshot() {
    m.clear();
    assetL.textContent = 'C2PA MANIFEST STRIPPED · WATERMARK ✔';
    assetL.style.fill = 'var(--amber)';
    assetS.textContent = 'MISSING MANIFEST = UNKNOWN, NOT HUMAN-MADE';
    m.send([[asset.origin[0], asset.origin[1], 60, 1], R(sign)], 'amber', { speed: 520, onDone: () => land(sign, 'amber', 12) });
    k.readout('SCREENSHOT · RE-ENCODE · UPLOAD', 'METADATA STRIPPED', 'THE WATERMARK SURVIVES MANY EDITS; ONLY THE VENDOR’S DETECTOR READS IT', 'amber');
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'How diffusion works: what one image costs',
      body: '<p><b>Training</b> noises an image in one closed-form jump (DDPM: T = 1000 steps, β from 1e-4 to 0.02) and regresses the noise; no discriminator. <b>Sampling</b> starts from pure noise and runs the denoiser N times: DDIM made 20–50 steps work; distilled models reach 1–4 steps but must be trained for it. <b>Latent diffusion</b> shrinks 512×512×3 = 786,432 values to a 64×64×4 = 16,384-value latent (48× fewer); the VAE decodes once.</p><p><b>Cost ≈ steps × passes per step × cost of a pass</b>, and CFG makes it 2 passes. SDXL-class at 30 steps: 60 passes. A faster solver at 20: 40, one third less, no retraining. Distilled 4 steps without CFG: 4 passes, 15× fewer.</p>',
      try: () => seg('set', 'Sampler', [['30', '30 steps + CFG'], ['20', '20 steps + CFG'], ['4', 'Distilled 4, no CFG']], setupD) + toggle('lat', 'Latent diffusion', latentOn),
      onTry() {
        k.ui.seg('set', (v) => {
          k.finishBuild();
          setupD = v as Setup;
          drawDif(true);
          sample();
        });
        k.ui.toggle('lat', (on) => {
          k.finishBuild();
          latentOn = on;
          drawDif(true);
        });
      },
      enter() {
        setupD = '30';
        latentOn = true;
      },
      build(t) {
        st.show(t, 'dif', HOME, true);
        m.drawTrace(t, 1.4, true, dT, dT2);
        t.add(() => {
          drawDif(true);
          sample();
        }, 2);
      },
    },
    {
      title: 'Conditioning and guidance: the prompt, w and the seed',
      body: '<p>The prompt is encoded <b>once</b> by a frozen text encoder and read through <b>cross-attention</b> in every block at every step. CLIP’s encoder has a 77-token context, so the end of a long prompt is silently dropped: put the subject first. <b>CFG</b>: ε = ε_uncond + w·(ε_cond − ε_uncond), two passes per step; higher w means better prompt fidelity and less diversity. A negative prompt replaces the empty one.</p><p>A mug on an oak table: sdxl-base-1.0, seed 1234, DPM-Solver, 25 steps, w = 7.5 (the diffusers default), 50 passes. Sweeping w ∈ {3, 5, 7.5, 10}: at 3 the table may drop out, at 10 colours burn. Replaying the stored record reproduces the image; changing only the seed gives variants.</p>',
      try: () =>
        seg('w', 'Guidance scale w', [['3', '3'], ['5', '5'], ['7.5', '7.5'], ['10', '10']], w) +
        `<div class="pg-row">${button('seed', 'New seed')}${button('replay', 'Replay the record', 'primary')}</div>`,
      onTry() {
        k.ui.seg('w', (v) => {
          k.finishBuild();
          w = v as W;
          drawCfg();
          step();
        });
        k.ui.click('seed', () => {
          k.finishBuild();
          seed = seed === 1234 ? 5678 : seed + 1111;
          drawCfg();
          step();
        });
        k.ui.click('replay', () => {
          k.finishBuild();
          seed = 1234;
          drawCfg();
          step();
        });
      },
      enter() {
        w = '7.5';
        seed = 1234;
      },
      build(t) {
        st.show(t, 'cfg', P_CFG);
        m.beamOn(t, 1, true, ...beams);
        t.add(() => {
          drawCfg();
          step();
        }, 1.8);
      },
      ambient: () => clock.loop(step, 2.4),
    },
    {
      title: 'Control and editing: strength, mask, ControlNet and LoRA',
      body: '<p>Most features are <b>edits</b>. <b>img2img</b>: noise the source up to strength × T and sample from there; only steps × strength steps run. <b>Inpainting</b>: a mask says where to regenerate; a 9-channel checkpoint sees the context. <b>ControlNet</b>: a trainable copy fed edges, depth or pose, joined by zero-initialised convolutions, for exact layout. <b>LoRA</b>: a megabyte adapter for a style or subject, only on its own base model.</p><p>Background swap: invert the product mask, dilate 8–16 px, inpaint “product on white marble” at w ≈ 6 and 25 steps, a depth ControlNet at 0.5, the brand LoRA (~30 approved shots) at 0.8. Check: product pixels unchanged, seam invisible at 100%.</p>',
      try: () =>
        toggle('mask', 'Mask: regenerate the background only', mask) +
        toggle('cn', 'Depth ControlNet at 0.5', ctrl) +
        toggle('lora', 'Brand LoRA at 0.8', useLora) +
        slider('str', 'img2img strength', 1, 10, strength, '') +
        hint('Low strength keeps structure and colours; 1.0 ignores the input.'),
      onTry() {
        k.ui.toggle('mask', (on) => {
          k.finishBuild();
          mask = on;
          drawEdit(true);
          regen();
        });
        k.ui.toggle('cn', (on) => {
          k.finishBuild();
          ctrl = on;
          drawEdit(true);
        });
        k.ui.toggle('lora', (on) => {
          k.finishBuild();
          useLora = on;
          drawEdit(true);
          regen();
        });
        k.ui.bind(
          'str',
          '',
          (v) => {
            k.finishBuild();
            strength = v;
            drawEdit(false);
          },
          (v) => (v / 10).toFixed(1),
        );
      },
      enter() {
        mask = true;
        ctrl = true;
        useLora = true;
        strength = 6;
      },
      build(t) {
        st.show(t, 'edit', P_EDIT);
        t.add(() => {
          mask = false;
          drawEdit(true);
        }, 1.6);
        t.add(() => {
          mask = true;
          drawEdit(true);
          regen();
        }, 2.6);
      },
    },
    {
      title: 'Video generation: one more axis, and the cost of time',
      body: '<p>Generate each frame with an image model and every frame gets independent noise: <b>flicker</b>. Video models denoise frames <b>jointly</b>: space-time U-Nets, latent video models with temporal layers, or spacetime-patch transformers (Sora’s report). Long clips drift: generate short segments anchored on keyframes.</p><p>5 s at 24 fps, 1280×720, a VAE compressing 8× in space and 4× in time, 2×2 patches: 30 × 3,600 = <b>108,000 tokens</b>. Full attention ≈ 1.2×10¹⁰ pairs per layer; factorised ≈ 3.9×10⁸, about <b>30× fewer</b>. At 10 s full attention grows 4×. Serve clips as an async job: 202 + job id, an idempotency key, a GPU queue, webhook.</p>',
      try: () =>
        seg('sec', 'Clip length', [['5', '5 s'], ['10', '10 s']], secs) +
        toggle('fac', 'Factorised space / time attention', factor) +
        toggle('pf', 'An image model per frame', perFrame) +
        `<div class="pg-row">${button('job', 'Submit a render job', 'primary')}</div>`,
      onTry() {
        k.ui.seg('sec', (v) => {
          k.finishBuild();
          secs = v as typeof secs;
          drawVid(true);
        });
        k.ui.toggle('fac', (on) => {
          k.finishBuild();
          factor = on;
          drawVid(true);
        });
        k.ui.toggle('pf', (on) => {
          k.finishBuild();
          perFrame = on;
          flicker();
          if (!on) drawVid(true);
        });
        k.ui.click('job', () => {
          k.finishBuild();
          renderJob();
        });
      },
      enter() {
        secs = '5';
        factor = true;
        perFrame = false;
      },
      build(t) {
        st.show(t, 'vid', P_VID);
        t.add(() => {
          flicker();
          drawVid(true);
        }, 1.2);
        t.add(renderJob, 2.4);
      },
    },
    {
      title: 'Audio generation: codec tokens, stacked residual codebooks',
      body: '<p>A waveform has tens of thousands of samples per second. <b>Neural codecs</b> (SoundStream, EnCodec) encode it into frames quantised with <b>residual vector quantisation</b>: codebook 1 the coarse signal, each next one the remaining error. EnCodec 24 kHz: 75 frames/s; 8 codebooks = 600 tokens/s. Token generators (AudioLM, VALL-E, MusicGen) treat them like text; Stable Audio denoises a latent instead. Real time needs ≥ frame rate × codebooks tokens/s per user.</p><p>A voiceover service: a 30 s voiceover = <b>18,000 tokens</b>. A GPU at 3,000 tokens/s carries <b>5</b> real-time streams; with 4 codebooks, 300 tokens/s and 10 streams, at lower quality. VALL-E imitates a voice from 3 seconds: store a consent record.</p>',
      try: () => seg('cb', 'Codebooks', [['8', '8 codebooks'], ['4', '4 codebooks']], books) + toggle('nc', 'Clone a voice with no consent record', noConsent) + `<div class="pg-row">${button('gen', 'Generate speech', 'primary')}</div>`,
      onTry() {
        k.ui.seg('cb', (v) => {
          k.finishBuild();
          books = v as typeof books;
          drawAud(true);
          voice();
        });
        k.ui.toggle('nc', (on) => {
          k.finishBuild();
          noConsent = on;
          voice();
        });
        k.ui.click('gen', () => {
          k.finishBuild();
          voice();
        });
      },
      enter() {
        books = '8';
        noConsent = false;
      },
      build(t) {
        st.show(t, 'aud', P_AUD);
        m.drawTrace(t, 1.2, true, aT);
        t.add(() => {
          drawAud(true);
          voice();
        }, 1.6);
      },
    },
    {
      title: 'Shipping safely: unit cost, gates, provenance and rights',
      body: '<p>Unit cost = GPU-seconds per asset × price. Do less work (fewer steps, CFG only when needed), <b>reuse</b> it (cache by a hash of every parameter and the seed), batch, and go async above a few seconds. Moderate prompts <i>and</i> outputs; likeness is its own gate. Provenance: a signed <b>C2PA</b> manifest (strippable metadata) plus an invisible <b>watermark</b>, and your own log.</p><p>An “AI product photo” launch: 4.2 GPU-seconds per 1024×1024 image at 25 steps with CFG; a 30% cache hit rate makes it ≈ <b>2.9</b>. Prompt classifier and named-person filter before, safety classifier after, C2PA + watermark, records kept 1 year, model licence reviewed. The EU AI Act (Article 50) requires machine-readable marking.</p>',
      try: () =>
        seg('req', 'Request', [['photo', 'Product photo'], ['person', 'A named real person']], req) +
        toggle('cache', 'Cache by parameter hash', cacheOn) +
        `<div class="pg-row">${button('run', 'Generate 10 images', 'primary')}${button('shot', 'Screenshot and re-upload')}</div>`,
      onTry() {
        k.ui.seg('req', (v) => {
          k.finishBuild();
          req = v as typeof req;
          ship();
        });
        k.ui.toggle('cache', (on) => {
          k.finishBuild();
          cacheOn = on;
          ship();
        });
        k.ui.click('run', () => {
          k.finishBuild();
          ship();
        });
        k.ui.click('shot', () => {
          k.finishBuild();
          screenshot();
        });
      },
      enter() {
        req = 'photo';
        cacheOn = true;
      },
      build(t) {
        st.show(t, 'ship', P_SHIP);
        m.drawTrace(t, 1.2, true, shT);
        t.add(ship, 1.8);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      setupD = '30';
      latentOn = true;
      w = '7.5';
      seed = 1234;
      mask = true;
      ctrl = true;
      useLora = true;
      strength = 6;
      secs = '5';
      factor = true;
      perFrame = false;
      books = '8';
      noConsent = false;
      req = 'photo';
      cacheOn = true;
      img.g.style.setProperty('filter', 'none');
    },
  };
}

const script: TopicScript = {
  marks: ['Diffusion', 'Guidance', 'Control & edit', 'Video', 'Audio', 'Shipping'],
  label:
    'A 3D model of generative media on a plinth: pure noise, a grid of denoiser-pass cubes, a VAE decoder and a pixel or latent block; a text encoder with a 77-token limit feeding denoiser blocks, conditional and unconditional passes mixed by w, an output image and a record card; a masked product with background tiles, an inpainting U-Net, a ControlNet and a LoRA; a spacetime latent cube, attention towers, frames and an async render job; stacked codec codebooks, a tokens-per-second tower, a GPU and voice streams; and a shipping line with gates, a cache, a GPU, C2PA signing and a log',
  titleBlock: { title: 'MEDIA · THE RENDER FARM', drawing: 'DRAWING G.01 · GENAI.LEARN', scale: '1 PACKET = 1 JOB · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
