// Multimodal and Vision playground: "The seeing desk", one station per Learn section on one plinth.
// 1 four senses (text, image, audio, video) pass their encoders into one token sequence read by an LLM, or a prompt
// runs the other way through an image decoder; 2 a 672 px image tiled into a thumbnail and four 336 crops, cut into
// 14 px patches, through a ViT and a projector into the LLM; 3 an invoice on a board with Claude's 28 px patches, a
// crop, or OpenAI's tiles, then a validator that re-asks with a zoomed crop; 4 static carved into an image step by step,
// with classifier-free guidance as a push tower and the VAE latent next to the pixel block.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_VLM: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_IMG: Pose = { az: -0.14, el: 0.58, zoom: 0.86, fx: 0, fy: 0 };
const P_DIF: Pose = { az: -0.1, el: 0.56, zoom: 0.86, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE SEEING DESK · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const grow = (o: Prism, H: number, animate = true) => {
    o.H = H;
    if (animate) clock.to(o, { h: H, duration: 0.7, ease: 'power3.inOut' });
    else if (o.alpha > 0.5) o.h = H;
  };

  /* ================= 1 · one model, many senses ================= */
  const SENSE: [string, string, string, Color, string][] = [
    ['TEXT', 'TOKENIZER', '~1 TOKEN / 4 CHARS', 'blue', 'TEXT: tokenizer + embedding table, ~1 token per 4 characters.'],
    ['IMAGE', 'VISION ENCODER', 'VIT OVER PATCHES', 'cyan', 'IMAGE: a vision transformer over patches, hundreds to thousands of visual tokens.'],
    ['AUDIO', 'AUDIO ENCODER', 'SPECTROGRAM', 'amber', 'AUDIO: a spectrogram encoder (e.g. Whisper-style), ~tens of tokens per second.'],
    ['VIDEO', 'FRAME SAMPLER', 'FRAMES → IMAGE ENC', 'green', 'VIDEO: sampled frames → image encoder, frames × tokens per frame.'],
  ];
  const SX = (i: number) => -430 + i * 190;
  const inputs = SENSE.map(([n, , , c, spec], i) =>
    m.box({ x: SX(i), y: -210, w: 60, d: 50, h: 28, tone: c, look: (['doc', 'camera', 'none', 'pc'] as const)[i], label: n, labelAt: 'front', spec }),
  );
  const encs = SENSE.map(([, e, s, c, spec], i) => m.prism({ x: SX(i), y: -70, base: hex(34), h: 22, tone: c, look: 'none', label: e, sub: s, labelAt: 'front', spec }));
  const seqX = (i: number) => -330 + i * 30;
  const SEQ: Color[] = ['blue', 'blue', 'cyan', 'cyan', 'cyan', 'cyan', 'cyan', 'cyan', 'amber', 'amber', 'green', 'green', 'green', 'blue', 'blue'];
  const seq = SEQ.map((c, i) => m.box({ x: seqX(i), y: 90, w: 22, d: 40, h: 14, tone: c, look: 'none', shadow: false, spec: 'ONE TOKEN SEQUENCE: every modality becomes vectors in one shared transformer context.' }));
  const seqLbl = m.plane({ x: -330, y: 140, kind: 'floor' });
  txt(k, seqLbl.g, -10, 0, 'ONE TOKEN SEQUENCE', 'pg-lbl-s').style.fontSize = '15px';
  const llm = m.box({ x: 400, y: 90, w: 120, d: 90, h: 42, tone: 'mag', look: 'robot', label: 'LLM', sub: 'UNDERSTANDING → TEXT', spec: 'UNDERSTANDING MODELS (Claude, GPT-5, Gemini) take mixed input and emit text.' });
  const ocr = m.box({ x: SX(1) + 95, y: -140, w: 60, d: 40, h: 20, tone: 'grey', look: 'none', label: 'OCR', labelAt: 'top', spec: 'THE OLD PIPELINE: OCR → text → LLM. On a photo of a dented door, OCR finds nothing useful.' });
  const decoder = m.box({ x: 400, y: -150, w: 120, d: 80, h: 34, tone: 'rose', look: 'none', label: 'IMAGE DECODER', sub: 'DIFFUSION / AUTOREGRESSIVE', labelAt: 'front', spec: 'GENERATION MODELS (Stable Diffusion, Imagen, gpt-image) take a prompt through a text encoder and emit pixels.' });
  const pixels = m.plane({ x: 480, y: -100, kind: 'floor', spec: 'PIXELS out of a generation model.' });
  for (let i = 0; i < 36; i++) k.mk('rect', { x: (i % 6) * 12, y: Math.floor(i / 6) * 12, width: 11, height: 11, fill: `var(--${(['rose', 'amber', 'cyan', 'mag'] as const)[(i * 7) % 4]})`, opacity: 0.5 }, pixels.g);
  const mT = m.trace([[SX(0), 30], [SX(3), 30]]);
  st.add('senses', [...inputs, ...encs, ...seq, llm], [seqLbl], [mT]);
  st.add('senses-try', [ocr, decoder], [pixels]); // shown by the try-it, put away by the other stations
  let family: 'und' | 'gen' = 'und';
  let ocrFirst = false;
  function senses(animate = true) {
    m.clear();
    const gen = family === 'gen';
    const tg = (on: boolean, ...ps: Prism[]) => (animate ? m.toggle(on, ...ps) : m.set(on, ...ps));
    tg(!gen, ...inputs.slice(1), ...encs.slice(1), llm);
    tg(gen, decoder);
    tg(ocrFirst && !gen, ocr);
    m.fade(clock.timeline(), 0, gen, pixels);
    if (gen) {
      route([inputs[0], encs[0], seq[0], seq[14], decoder], 'blue', 600, () => land(decoder, 'rose', 16));
      k.readout('GENERATION MODELS', 'TEXT → PIXELS', 'IN PRODUCTION YOU USUALLY COMPOSE SPECIALISTS', 'rose');
      return;
    }
    if (ocrFirst) {
      route([inputs[1], ocr], 'cyan', 560, () => {
        land(ocr, 'rose', 12);
        route([ocr, seq[0], llm], 'blue', 600, () => m.tag(llm.x, llm.y, 110, '“INSUFFICIENT INFORMATION”', 'rose'));
      });
      route([inputs[0], encs[0], seq[0], llm], 'blue', 560);
      k.readout('OLD PIPELINE · OCR → TEXT LLM', 'NOTHING USEFUL', 'LAYOUT, COLOUR AND SPATIAL CUES ARE THROWN AWAY', 'rose');
      return;
    }
    inputs.forEach((o, i) => clock.call(i * 0.25, () => route([o, encs[i], seq[[0, 4, 8, 11][i]]], SENSE[i][3], 560)));
    clock.call(1.8, () =>
      route([seq[14], llm], 'mag', 560, () => {
        land(llm, 'green', 14);
        m.tag(llm.x, llm.y, 110, '{ part: front-left door, severity: moderate }', 'green');
      }),
    );
    k.readout('CLAIM PHOTO + 20 TEXT TOKENS', '~1,520 TOKENS ≈ $0.0046', '40,000 CLAIMS / MONTH ≈ $184 · LOG usage.input_tokens', 'green');
  }

  /* ================= 2 · vision-language models ================= */
  const img = m.plane({ x: -500, y: -120, kind: 'floor', spec: 'THE IMAGE, 672 × 672: any-res tiling gives a global thumbnail plus 4 crops of 336 × 336.' });
  const crops: SVGRectElement[] = [];
  for (let c = 0; c < 4; c++) {
    const ox = (c % 2) * 110;
    const oy = Math.floor(c / 2) * 110;
    crops.push(k.mk('rect', { x: ox, y: oy, width: 104, height: 104, fill: 'var(--cyan)', 'fill-opacity': 0.12, stroke: 'var(--cyan)', 'stroke-width': 1.5 }, img.g));
    // 24 × 24 patches of 14 px per 336 crop
    let d = '';
    for (let j = 1; j < 24; j++) d += `M${ox + (j * 104) / 24},${oy}V${oy + 104}M${ox},${oy + (j * 104) / 24}H${ox + 104}`;
    k.mk('path', { d, stroke: 'var(--cyan)', 'stroke-width': 0.4, opacity: 0.6 }, img.g);
  }
  const thumb = k.mk('rect', { x: 0, y: 236, width: 64, height: 64, fill: 'var(--amber)', 'fill-opacity': 0.2, stroke: 'var(--amber)', 'stroke-width': 1.5 }, img.g);
  txt(k, img.g, 0, -12, '672 × 672 · 4 CROPS OF 336', 'pg-lbl-s').style.fontSize = '14px';
  txt(k, img.g, 74, 276, 'THUMBNAIL', 'pg-lbl-s').style.fontSize = '14px';
  const vit = m.box({ x: -120, y: -60, w: 110, d: 80, h: 40, tone: 'cyan', look: 'none', label: 'VIT / SIGLIP', sub: '14-PX PATCHES → 1024-D', spec: 'VISION ENCODER: a ViT pre-trained contrastively (CLIP, SigLIP). Each 14 px patch becomes one 1024-d vector; (336/14)² = 576 per view.' });
  const proj = m.prism({ x: 100, y: -60, base: hex(42), h: 30, tone: 'amber', look: 'none', label: 'PROJECTOR', sub: '1024-D → 4096-D', spec: 'PROJECTOR: maps vision dims (1024) to LLM dims (4096). LLaVA uses a 2-layer MLP; BLIP-2 a Q-Former with 32 queries; others pool 2×2 patches to cut tokens 4×.' });
  const vllm = m.box({ x: 330, y: -60, w: 130, d: 90, h: 44, tone: 'mag', look: 'robot', label: 'LLM', sub: '7B · 4096-D', spec: 'THE LLM: visual tokens are spliced into the text sequence; normal self-attention lets text tokens attend to image regions.' });
  const vtok = m.box({ x: 100, y: 150, w: 70, d: 70, h: 20, tone: 'cyan', look: 'none', label: 'VISUAL TOKENS', spec: 'VISUAL TOKENS sent to the LLM for this image.' });
  const q = card(k, m, { x: 380, y: 170, w: 250, h: 60, spec: 'THE TEXT PROMPT goes through the tokenizer and is placed after the image tokens: [img..img txt..txt].' });
  txt(k, q.g, -110, 26, '“What is the total?”', 'pg-note');
  txt(k, q.g, -110, 48, '[img..img txt..txt]', 'pg-lbl-s');
  const vT = m.trace([[-120, -60], [330, -60]]);
  st.add('vlm', [vit, proj, vllm, vtok], [img, q], [vT]);
  let views: '1' | '5' = '5';
  let pool = true;
  function drawVlm(animate: boolean) {
    const n = (views === '5' ? 5 : 1) * 576;
    const t = pool ? n / 4 : n;
    crops.forEach((c, i) => (c.style.opacity = views === '5' || i === 0 ? '1' : '0.15'));
    thumb.style.opacity = views === '5' ? '1' : '0.15';
    grow(vtok, 10 + t / 30, animate);
    m.setLabel(vtok, `${t.toLocaleString('en-US')} TOKENS`);
    k.readout(
      views === '5' ? '5 VIEWS × 576 PATCHES' : '1 VIEW · (336 / 14)² = 576',
      `${t.toLocaleString('en-US')} VISUAL TOKENS`,
      pool ? `2×2 POOLING: ${n.toLocaleString('en-US')} / 4 · LESS DETAIL, ~4× FASTER PREFILL` : 'NO POOLING: FULL DETAIL, SMALL FONTS SURVIVE',
      pool ? 'amber' : 'cyan',
    );
  }
  function vlmFlow() {
    const from = (i: number): [number, number, number, 1] => [-500 + 52 + (i % 2) * 110, -120 + 52 + Math.floor(i / 2) * 110, 6, 1];
    const n = views === '5' ? 4 : 1;
    for (let i = 0; i < n; i++) clock.call(i * 0.2, () => m.send([from(i), R(vit), R(proj)], 'cyan', { speed: 560 }));
    clock.call(1.4, () => route([proj, vtok], 'amber', 520));
    clock.call(1.6, () => route([proj, vllm], 'amber', 560, () => land(vllm, 'mag', 12)));
  }

  /* ================= 3 · image understanding ================= */
  const BW = 160;
  const BH = 226;
  const inv = m.plane({ x: -470, y: -40, z: 250, kind: 'board', w: BW, h: BH, spec: 'A SCANNED A4 INVOICE rendered at 1240 × 1754 px.' });
  k.mk('rect', { class: 'pg-ink', x: 0, y: 0, width: BW, height: BH, rx: 3 }, inv.g);
  txt(k, inv.g, 12, 24, 'ACME LTD', 'pg-note-k');
  for (let i = 0; i < 4; i++) k.mk('path', { d: `M12,${46 + i * 12}H${90 + (i % 2) * 40}`, class: 'pg-ink-thin' }, inv.g);
  const TAB = { x: 10, y: 110, w: 140, h: 89 };
  k.mk('rect', { x: TAB.x, y: TAB.y, width: TAB.w, height: TAB.h, fill: 'none', stroke: 'var(--pen-2)' }, inv.g);
  for (let i = 1; i < 6; i++) k.mk('path', { d: `M${TAB.x},${TAB.y + i * 15}H${TAB.x + TAB.w}`, class: 'pg-ink-thin' }, inv.g);
  txt(k, inv.g, 12, 218, 'TOTAL 1284.50', 'pg-note-k');
  const over = k.mk('g', {}, inv.g);
  const grid = (x: number, y: number, w: number, h: number, nx: number, ny: number, c: Color, sw: number) => {
    let d = '';
    for (let j = 0; j <= nx; j++) d += `M${x + (j * w) / nx},${y}V${y + h}`;
    for (let j = 0; j <= ny; j++) d += `M${x},${y + (j * h) / ny}H${x + w}`;
    k.mk('path', { d, stroke: `var(--${c})`, 'stroke-width': sw, fill: 'none', opacity: 0.7 }, over);
  };
  const vlm3 = m.box({ x: -40, y: -60, w: 120, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'VLM', sub: 'IMAGE FIRST, THEN SCHEMA', spec: 'PUT THE IMAGE FIRST, then a precise question and a JSON schema; ask it to transcribe before it reasons.' });
  const check = m.prism({ x: 200, y: -60, base: hex(40), h: 28, tone: 'green', look: 'none', label: 'VALIDATE', sub: 'SUM(LINES) = TOTAL', spec: 'VALIDATE with deterministic checks: totals must sum, dates must parse. On failure re-ask with a zoomed crop (max 2×).' });
  const store = m.prism({ x: 430, y: -60, base: cyl(42), h: 36, tone: 'cyan', look: 'db', label: 'STORE', spec: 'STORE the validated JSON: {"vendor":"Acme Ltd","total":1284.50,"lines":[…]}.' });
  const tok3 = m.box({ x: -40, y: 160, w: 70, d: 70, h: 20, tone: 'amber', look: 'none', label: 'TOKENS', spec: 'IMAGE TOKENS paid for this request.' });
  const iT = m.trace([[-40, -60], [430, -60]]);
  const reT = m.trace([[200, -60], [200, 60], [-40, 60], [-40, -60]], { dashed: true });
  st.add('img', [vlm3, check, store, tok3], [inv], [iT, reT]);
  type Mode = 'claude' | 'crop' | 'high' | 'low';
  const MODE: Record<Mode, [number, string, string]> = {
    claude: [1568, 'CLAUDE STANDARD · 28 PX PATCHES', '1754 > 1568 → 1109 × 1568 → 40 × 56 → CAPPED ≈ 1,568'],
    crop: [1000, 'CLAUDE · CROPPED TO THE LINE-ITEM TABLE', '1100 × 700 → 40 × 25 = 1,000 · TEXT IS LARGER IN THE FRAME'],
    high: [1105, 'OPENAI HIGH DETAIL', '768 × 1086 → 2 × 3 TILES → 85 + 6 × 170 = 1,105'],
    low: [85, 'OPENAI LOW DETAIL', 'A FLAT 85 TOKENS'],
  };
  let mode: Mode = 'claude';
  let misread = false;
  function drawImg(animate: boolean) {
    over.replaceChildren();
    if (mode === 'claude') grid(0, 0, BW, BH, 40, 56, 'amber', 0.3);
    if (mode === 'crop') grid(TAB.x, TAB.y, TAB.w, TAB.h, 40, 25, 'amber', 0.3);
    if (mode === 'high') grid(0, 0, BW, BH, 2, 3, 'amber', 1.6);
    if (mode === 'low') grid(0, 0, BW, BH, 1, 1, 'amber', 2);
    const [n, a, b] = MODE[mode];
    grow(tok3, 8 + n / 16, animate);
    m.setLabel(tok3, `${n.toLocaleString('en-US')} TOKENS`);
    k.readout(a, `≈ ${n.toLocaleString('en-US')} TOKENS`, b, 'amber');
  }
  function extract() {
    m.clear();
    m.send([[-390, -40, 140, 1], R(vlm3)], 'amber', { speed: 560 });
    clock.call(1, () =>
      route([vlm3, check], 'mag', 560, () => {
        if (!misread) {
          land(check, 'green', 12);
          route([check, store], 'green', 560, () => land(store, 'cyan', 12));
          k.readout('SUM(LINES) = 1284.50', 'VALID → STORE', 'THIS CHECK CAUGHT 3% OF EXTRACTIONS THAT MISREAD A DIGIT', 'green');
          return;
        }
        land(check, 'rose', 14);
        m.tag(check.x, check.y, 80, 'SUM ≠ TOTAL', 'rose');
        m.send([R(check), [200, 60, 7, 0], [-40, 60, 7, 0], R(vlm3)], 'rose', { speed: 520, onDone: () => land(vlm3, 'amber', 10) });
        k.readout('A MISREAD DIGIT', 'RE-ASK WITH A ZOOMED CROP', 'MAX 2× · TRANSCRIBE FIRST, THEN REASON', 'rose');
      }),
    );
  }

  /* ================= 4 · image generation ================= */
  const STEPS = 5;
  const NX = (i: number) => -420 + i * 150;
  const frames = Array.from({ length: STEPS }, (_, i) => {
    const pl = m.plane({ x: NX(i) - 50, y: 40, z: 110, kind: 'board', w: 100, h: 100, spec: i === 0 ? 'x_T ~ N(0, I): sampling starts from pure noise.' : i === STEPS - 1 ? 'THE IMAGE after the last step: “a red bicycle”.' : 'A SAMPLER STEP: predict ε, mix with CFG, step towards a cleaner image.' });
    k.mk('rect', { class: 'pg-ink', x: 0, y: 0, width: 100, height: 100 }, pl.g);
    const noise = 1 - i / (STEPS - 1);
    // the image under the static
    const bike = k.mk('g', { opacity: 1 - noise * 0.9, fill: 'none', stroke: 'var(--rose)', 'stroke-width': 3 }, pl.g);
    k.mk('circle', { cx: 28, cy: 64, r: 16 }, bike);
    k.mk('circle', { cx: 72, cy: 64, r: 16 }, bike);
    k.mk('path', { d: 'M28,64L44,40H66L72,64M44,40L54,64H28M62,32H70' }, bike);
    for (let j = 0; j < 100; j++) {
      const s = ((j * 37 + i * 11) % 97) / 97;
      if (s < noise) k.mk('rect', { x: (j % 10) * 10, y: Math.floor(j / 10) * 10, width: 10, height: 10, fill: 'var(--pen-2)', opacity: 0.15 + 0.5 * s * noise }, pl.g);
    }
    return pl;
  });
  const prompt = m.box({ x: -420, y: -170, w: 120, d: 70, h: 28, tone: 'blue', look: 'none', label: 'TEXT ENCODER', sub: '“A RED BICYCLE”', spec: 'THE PROMPT is encoded once and read by the denoiser through cross-attention.' });
  const unet = m.box({ x: -90, y: -170, w: 140, d: 80, h: 40, tone: 'mag', look: 'none', label: 'U-NET / DIT', sub: 'PREDICTS THE NOISE ε', spec: 'THE DENOISER (U-Net or Diffusion Transformer) predicts the noise ε given the noisy latent, timestep t and text embedding; 20–50 steps.' });
  const push = m.box({ x: 210, y: -170, w: 60, d: 60, h: 20, tone: 'green', look: 'none', label: 'ε', sub: 'CFG PUSH', spec: 'CFG: ε = ε_uncond + w·(ε_cond − ε_uncond), here ε_uncond = 0.20, ε_cond = 0.50.' });
  const pixBlock = m.box({ x: 420, y: -170, w: 120, d: 120, h: 40, tone: 'grey', glass: 0.3, look: 'none', label: '1024 × 1024 × 3', sub: '3.1M VALUES', spec: 'PIXEL SPACE: 1024 × 1024 RGB = 3.1M values.' });
  const latent = m.box({ x: 420, y: -170, w: 26, d: 26, h: 12, tone: 'cyan', look: 'none', label: '128 × 128 × 4', sub: '65,536 VALUES', labelAt: 'below', spec: 'THE SDXL LATENT: 128 × 128 × 4 = 65,536 values, 48× fewer. Diffusion runs here; the VAE decoder renders pixels at the end.' });
  const dT = m.trace([[-420, -170], [210, -170]]);
  st.add('dif', [prompt, unet, push, latent], frames, [dT]);
  st.add('dif-try', [pixBlock]);
  let w: '1' | '7' | '15' = '7';
  let useLatent = true;
  function drawDif(animate: boolean) {
    const W: Record<typeof w, [string, string, Color]> = {
      '1': ['0.50', 'PROMPT FOLLOWED LOOSELY', 'blue'],
      '7': ['2.30', 'STRONG PUSH TOWARDS “A RED BICYCLE”', 'green'],
      '15': ['4.70', 'OVER-SHOOT → BURNT COLOURS, DUPLICATED OBJECTS', 'rose'],
    };
    const [v, why, c] = W[w];
    grow(push, 10 + Number(v) * 22, animate);
    m.tone(push, c);
    m.setLabel(push, `ε = ${v}`);
    frames.forEach((f, i) => f.g.style.setProperty('filter', w === '15' && i > 1 ? 'saturate(3) contrast(1.6)' : 'none'));
    k.readout(`w = ${w} · 0.20 + ${w} × 0.30`, `ε = ${v}`, why, c);
    if (animate) m.toggle(!useLatent, pixBlock);
    else m.set(!useLatent, pixBlock);
    m.setLabel(latent, useLatent ? '128 × 128 × 4' : '', useLatent ? '65,536 VALUES · 48× FEWER' : '');
  }
  function denoise() {
    frames.forEach((_, i) => clock.call(i * 0.5, () => m.send([R(unet), [NX(i), 40, 115, 1]], 'mag', { speed: 600 })));
    route([prompt, unet], 'blue', 560);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'One model, many senses: every modality becomes tokens in one context',
      body: '<p>A multimodal model is a colleague who reads the email <i>and</i> looks at the attached screenshot. Text, image, audio and video each pass an encoder and become vectors in <b>one context window</b>. <b>Understanding</b> models (Claude, GPT-5, Gemini) emit text; <b>generation</b> models (Stable Diffusion, Imagen, gpt-image) emit pixels.</p><p>Insurance triage: a 1600×1200 photo of a dented door plus one sentence. OCR finds nothing; the multimodal call sees ~1,500 visual + 20 text tokens and returns the part and severity, ≈ $0.0046 per claim, 40,000 claims ≈ $184. Use it when <b>layout carries meaning</b>; stay text-only when a clean text layer exists.</p>',
      try: () => seg('fam', 'Model family', [['und', 'Understanding'], ['gen', 'Generation']], family) + toggle('ocr', 'Old pipeline: OCR first', ocrFirst),
      onTry() {
        k.ui.seg('fam', (v) => {
          k.finishBuild();
          family = v as typeof family;
          senses();
        });
        k.ui.toggle('ocr', (on) => {
          k.finishBuild();
          ocrFirst = on;
          senses();
        });
      },
      enter() {
        family = 'und';
        ocrFirst = false;
      },
      build(t) {
        st.show(t, 'senses', HOME, true);
        m.drawTrace(t, 1.4, true, mT);
        t.add(() => senses(false), 2);
      },
    },
    {
      title: 'Vision-language models: encoder, projector, LLM',
      body: '<p>A VLM is a translator bolted onto an LLM. A <b>ViT</b> (CLIP, SigLIP) turns each 14 px patch into a 1024-d vector; a small <b>projector</b> maps it to the LLM’s 4096-d space; the visual tokens are spliced into the text sequence. Training: first only the projector (alignment), then visual instruction tuning of the LLM.</p><p>A 672×672 image tiles into a thumbnail and four 336 crops: (336/14)² = 576 patches per view, 5 views = <b>2,880</b> visual tokens. A 2×2 pooling projector cuts that to <b>720</b>, trading small fonts for 4× less context.</p>',
      try: () => seg('views', 'Any-res tiling', [['1', 'One 336 view'], ['5', 'Thumbnail + 4 crops']], views) + toggle('pool', '2×2 pooling projector', pool),
      onTry() {
        k.ui.seg('views', (v) => {
          k.finishBuild();
          views = v as typeof views;
          drawVlm(true);
          vlmFlow();
        });
        k.ui.toggle('pool', (on) => {
          k.finishBuild();
          pool = on;
          drawVlm(true);
          vlmFlow();
        });
      },
      enter() {
        views = '5';
        pool = true;
      },
      build(t) {
        st.show(t, 'vlm', P_VLM);
        m.drawTrace(t, 1.2, true, vT);
        t.add(() => {
          pool = false;
          drawVlm(true);
          vlmFlow();
        }, 1.6);
        t.add(() => {
          pool = true;
          drawVlm(true);
        }, 4.2);
      },
    },
    {
      title: 'Image understanding: every pixel is paid for in tokens',
      body: '<p>An image is just another content block (base64, URL or file id), but resolution is a budget. Claude: tokens ≈ ceil(w/28) × ceil(h/28), up to a per-model cap (1568 px / 1568 tokens on the standard tier). OpenAI: “low” is a flat 85; “high” is 85 + 170 per 512-px tile.</p><p>A scanned A4 invoice at 1240×1754: ≈ 1,568 tokens whole, <b>1,000</b> cropped to the line-item table (and the text is larger in the frame), 1,105 on OpenAI high. Recipe: image first, then a question and schema; <b>transcribe before reasoning</b>; validate. A sum(lines) check caught 3% of extractions.</p>',
      try: () =>
        seg('mode', 'How the image is sent', [['claude', 'Claude, whole page'], ['crop', 'Cropped table'], ['high', 'OpenAI high'], ['low', 'OpenAI low']], mode) +
        toggle('mis', 'The model misreads a digit', misread) +
        `<div class="pg-row">${button('ext', 'Extract and validate', 'primary')}</div>`,
      onTry() {
        k.ui.seg('mode', (v) => {
          k.finishBuild();
          mode = v as Mode;
          drawImg(true);
        });
        k.ui.toggle('mis', (on) => {
          k.finishBuild();
          misread = on;
          extract();
        });
        k.ui.click('ext', () => {
          k.finishBuild();
          extract();
        });
      },
      enter() {
        mode = 'claude';
        misread = false;
      },
      build(t) {
        st.show(t, 'img', P_IMG);
        t.add(() => drawImg(true), 1.2);
        m.drawTrace(t, 1.4, true, iT, reT);
        t.add(() => {
          mode = 'crop';
          drawImg(true);
        }, 3);
        t.add(extract, 4.4);
      },
    },
    {
      title: 'Image generation: carving an image out of static',
      body: '<p>A diffusion model is a sculptor working backwards from static. Training adds Gaussian noise and teaches a U-Net or DiT to predict it; sampling starts from pure noise and removes a little at each of 20–50 steps. <b>Latent diffusion</b> runs in a VAE latent: 1024×1024×3 = 3.1M values become 128×128×4 = 65,536, <b>48× fewer</b>.</p><p><b>Classifier-free guidance</b>: ε = ε_uncond + w·(ε_cond − ε_uncond). With 0.20 and 0.50: w = 1 gives 0.50, w = 7 gives <b>2.30</b>, w = 15 gives 4.70 and burnt colours. 30 steps × 2 passes = 60 network evaluations per image. Add provenance (C2PA) and safety checks.</p>',
      try: () => seg('w', 'Guidance scale w', [['1', 'w = 1'], ['7', 'w = 7'], ['15', 'w = 15']], w) + toggle('lat', 'Run in latent space', useLatent) + `<div class="pg-row">${button('den', 'Denoise again', 'primary')}</div>`,
      onTry() {
        k.ui.seg('w', (v) => {
          k.finishBuild();
          w = v as typeof w;
          drawDif(true);
          denoise();
        });
        k.ui.toggle('lat', (on) => {
          k.finishBuild();
          useLatent = on;
          drawDif(true);
        });
        k.ui.click('den', () => {
          k.finishBuild();
          denoise();
        });
      },
      enter() {
        w = '7';
        useLatent = true;
      },
      build(t) {
        st.show(t, 'dif', P_DIF);
        t.add(() => drawDif(false), 0.9);
        m.drawTrace(t, 1.2, true, dT);
        t.add(denoise, 1.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      family = 'und';
      ocrFirst = false;
      views = '5';
      pool = true;
      mode = 'claude';
      misread = false;
      w = '7';
      useLatent = true;
      frames.forEach((f) => f.g.style.setProperty('filter', 'none'));
    },
  };
}

const script: TopicScript = {
  marks: ['Many senses', 'VLM anatomy', 'Image tokens', 'Diffusion'],
  label:
    'A 3D model of multimodal AI on a plinth: text, image, audio and video inputs passing encoders into one token sequence read by an LLM; a 672-pixel image tiled into crops and patches flowing through a vision encoder and projector into an LLM; an invoice board with patch grids, a token tower and a validator; and five noise-to-image frames with a guidance tower and a latent block',
  titleBlock: { title: 'VISION · THE SEEING DESK', drawing: 'DRAWING V.01 · GENAI.LEARN', scale: '1 PACKET = 1 INPUT · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
