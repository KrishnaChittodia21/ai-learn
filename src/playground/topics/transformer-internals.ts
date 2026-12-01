// Transformer Internals playground: "The token's journey", one station per Learn section on one plinth.
// 1 the token "Paris" rides the residual stream through pre-norm, attention (RoPE on Q and K) and a SwiGLU MLP, with
// parameter towers to scale; 2 a 3×3 attention score grid under a causal mask, MHA / GQA / MQA / MLA key-value heads and
// FlashAttention's SRAM tile; 3 scaling laws as "brain" towers and "reading" strips, plus a training-vs-serving payback;
// 4 a mixture-of-experts router sending tokens to top-k experts (Mixtral ring, DeepSeek-V3 grid) with or without
// load balancing; 5 the KV cache as a stack of 32 layer slabs under full, sliding-window, hybrid and SSM designs.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, rect, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_ATT: Pose = { az: -0.12, el: 0.64, zoom: 0.84, fx: 0, fy: 0 };
const P_SCALE: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_MOE: Pose = { az: -0.1, el: 0.66, zoom: 0.84, fx: 0, fy: 0 };
const P_KV: Pose = { az: -0.22, el: 0.5, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE TOKEN’S JOURNEY · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) =>
    m.send(
      stops.map((s) => (Array.isArray(s) ? s : R(s))),
      c,
      { speed, onDone },
    );
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  /** grow or shrink a part's full height now */
  const grow = (o: Prism, H: number, animate = true) => {
    if (!animate) return void Object.assign(o, { H, h: o.alpha > 0.01 ? H : o.h });
    o.H = H;
    clock.to(o, { h: H, duration: 0.5, ease: 'power3.out' });
  };

  /* ================= 1 · the residual stream ================= */
  const SY = 40; // the stream runs along y = SY
  const emb = m.box({ x: -420, y: -150, w: 110, d: 90, h: 46, tone: 'blue', look: 'none', label: 'EMBEDDING', sub: '128,256 × 4096', spec: 'EMBEDDING: token id → one row of a vocab × d matrix (Llama 3: 128,256 × 4096). “Paris” becomes a 4,096-d vector with RMS ~0.01.' });
  const n1 = m.prism({ x: -250, y: -130, base: hex(34), h: 18, tone: 'cyan', look: 'none', label: 'RMSNORM', spec: 'PRE-NORM: RMSNorm(x) = x / rms(x) · g, cheaper than LayerNorm (no mean subtraction). Layer 1 rescales “Paris” to RMS ~1.' });
  const qo = m.box({ x: -110, y: -150, w: 80, d: 80, h: 33.6 * 0.6, tone: 'amber', look: 'none', label: 'Q + O', sub: '33.6M', spec: 'ATTENTION Q + O: 2 · d · d = 33.6M parameters. RoPE rotates Q and K (never V) by position; causal attention; the output is ADDED to x.' });
  const kv = m.box({ x: 10, y: -150, w: 80, d: 80, h: 8.4 * 0.6, tone: 'amber', look: 'none', label: 'K + V', sub: '8.4M (GQA)', spec: 'ATTENTION K + V with GQA: 2 · d · 1024 = 8.4M parameters (8 KV heads × 128).' });
  const n2 = m.prism({ x: 150, y: -130, base: hex(34), h: 18, tone: 'cyan', look: 'none', label: 'RMSNORM', spec: 'PRE-NORM again before the MLP: x = x + f(Norm(x)), twice per layer.' });
  const mlp = m.box({ x: 290, y: -150, w: 110, d: 90, h: 176.2 * 0.6, tone: 'mag', look: 'none', label: 'MLP · SWIGLU', sub: '176.2M', spec: 'MLP (SwiGLU): W_down( SiLU(W_gate x) ⊙ W_up x ), d_ff = 14,336 ≈ 3.5 × d: 3 · d · d_ff = 176.2M. MLPs hold ~2/3 of the parameters.' });
  const head = m.box({ x: 440, y: 170, w: 110, d: 80, h: 40, tone: 'green', look: 'none', label: 'LM HEAD', sub: '4,096 × 128,256', labelAt: 'front', spec: 'AFTER 32 LAYERS: final RMSNorm → LM head (d × vocab) → logits → softmax → next-token distribution.' });
  const stream = m.trace([[-470, SY], [440, SY], [440, 120]]);
  const ropeC = card(k, m, { x: -200, y: 215, w: 380, h: 130, spec: 'RoPE: rotate each (even, odd) pair of Q and K dimensions by an angle proportional to position, so q · k depends only on the relative distance.' });
  txt(k, ropeC.g, -176, 24, 'RoPE · “PARIS” AT POSITION 5', 'pg-lbl');
  k.mk('circle', { cx: -120, cy: 80, r: 40, class: 'pg-ink-thin', fill: 'none' }, ropeC.g);
  k.mk('path', { class: 'pg-ink-thin', d: 'M-120,80 H-80', 'stroke-dasharray': '4 3' }, ropeC.g);
  const needle = k.mk('path', { d: 'M-120,80 H-80', stroke: 'var(--amber)', 'stroke-width': 3, 'stroke-linecap': 'round' }, ropeC.g);
  const ropeL = rows(k, ropeC.g, -60, 64, 3, 20);
  ropeL[0].classList.add('pg-note-k');
  st.add('stream', [emb, n1, qo, kv, n2, mlp, head], [ropeC], [stream]);
  let pair: '0' | '63' = '0';
  const turn = { a: 0 };
  const showAngle = () => needle.setAttribute('transform', `rotate(${(-turn.a * 180) / Math.PI} -120 80)`);
  function drawRope(animate: boolean) {
    const a = pair === '0' ? 5 : 0; // pair 63 turns ≈ 2.4e-6 rad per position: no visible rotation
    ropeL[0].textContent = pair === '0' ? 'PAIR 0 · θ₀ = 1 RAD / POSITION' : 'PAIR 63 · θ₆₃ ≈ 2.4e-6 RAD / POS';
    ropeL[1].textContent = pair === '0' ? 'position 5 → angle 5 rad' : 'almost no rotation';
    ropeL[2].textContent = pair === '0' ? 'encodes short range' : 'encodes long range';
    ropeL[0].style.fill = `var(--${pair === '0' ? 'amber' : 'cyan'})`;
    needle.style.stroke = `var(--${pair === '0' ? 'amber' : 'cyan'})`;
    if (animate) clock.to(turn, { a, duration: 1.2, ease: 'power2.inOut', onUpdate: showAngle });
    else {
      turn.a = a;
      showAngle();
    }
  }
  function journey(t: gsap.core.Timeline, at: number) {
    const S = (x: number): Way => [x, SY, 7, 0];
    t.add(() => {
      k.readout('“PARIS” · POSITION 5', '4,096-D', 'EMBEDDING LOOKUP → THE RESIDUAL STREAM', 'blue');
      route([emb, S(-420), S(-250), n1, qo, kv, S(10)], 'amber', 520, () => {
        m.burst(10, SY, 7, 'amber', 10);
        k.readout('x = x + Attn(RMSNorm(x))', 'ADD, NEVER OVERWRITE', 'ATTENTION ADDS “CAPITAL OF FRANCE”', 'amber');
      });
    }, at);
    t.add(() => {
      route([S(10), S(150), n2, mlp, S(290)], 'mag', 520, () => {
        m.burst(290, SY, 7, 'mag', 10);
        k.readout('x = x + MLP(RMSNorm(x))', '218.1M / LAYER', 'THE MLP ADDS “CITY”, “FRENCH” · × 32 LAYERS = 6.98B', 'mag');
      });
    }, at + 2.4);
    t.add(() => {
      route([S(290), S(440), [440, 120, 7, 0], head], 'green', 520, () => {
        land(head, 'green', 14);
        m.tag(head.x, head.y, 90, '“ is” 0.62 · “,” 0.11', 'green');
        k.readout('TOTAL ≈ 8.03B', 'NEXT TOKEN “ is” 0.62', 'EMBEDDING + LM HEAD 1.05B · ~16 GFLOPS / TOKEN', 'green');
      });
    }, at + 4.6);
  }

  /* ================= 2 · attention ================= */
  const KEYS = ['[1,0]', '[0,1]', '[1,1]'];
  const VALS = ['[1,0]', '[0,2]', '[3,1]'];
  const GX = (c: number) => -400 + c * 95;
  const GY = (r: number) => -120 + r * 95;
  const keyB = KEYS.map((kk, c) => m.box({ x: GX(c), y: -235, w: 70, d: 50, h: 22, tone: 'blue', look: 'none', label: `K${c + 1} ${kk}`, sub: `V ${VALS[c]}`, spec: `TOKEN ${c + 1}: key ${kk} (what it contains), value ${VALS[c]} (what it hands over). d_k = 2.` }));
  const qB = [0, 1, 2].map((r) => m.box({ x: -505, y: GY(r), w: 50, d: 60, h: 22, tone: 'amber', look: 'none', label: `T${r + 1}`, labelAt: 'side', spec: r === 2 ? 'TOKEN 3 asks with query [1,0] and sees all three tokens.' : r === 1 ? 'TOKEN 2 asks with query [0,1]; the causal mask hides token 3.' : 'TOKEN 1: attends only to itself under the causal mask.' }));
  const tiles = [0, 1, 2].map((r) => [0, 1, 2].map((c) => m.box({ x: GX(c), y: GY(r), w: 76, d: 76, h: 6, tone: c > r ? 'rose' : 'grey', glass: c > r ? 0.3 : 1, look: 'none', spec: c > r ? `MASK M = −∞ (row ${r + 1}, column ${c + 1}): added before the softmax, so token ${r + 1} never attends to the future.` : `SCORE of query ${r + 1} against key ${c + 1}, softmaxed into a weight.` })));
  const outB = m.box({ x: GX(1), y: 190, w: 200, d: 60, h: 18, tone: 'green', look: 'none', label: 'OUTPUT', labelAt: 'front', spec: 'OUTPUT = the weighted mix of the values.' });
  // heads: 32 query heads, and 32 / 8 / 1 key-value heads or a latent below them
  const QH = Array.from({ length: 32 }, (_, i) => m.box({ x: 150 + (i % 8) * 40, y: -230 + Math.floor(i / 8) * 34, w: 20, d: 20, h: 22, tone: 'amber', look: 'none', spec: `QUERY HEAD ${i + 1} of 32: heads specialise (syntax, coreference, copying).` }));
  const KVH = Array.from({ length: 32 }, (_, i) => m.prism({ x: 150 + (i % 8) * 40, y: -60 + Math.floor(i / 8) * 34, base: cyl(11, 10), h: 18, tone: 'cyan', look: 'none', spec: 'A KEY-VALUE HEAD: what the KV cache stores per token.' }));
  const latent = m.box({ x: 290, y: -10, w: 300, d: 40, h: 6, tone: 'cyan', look: 'none', label: 'LOW-RANK LATENT', labelAt: 'front', spec: 'MLA (DeepSeek): K and V compressed into a low-rank latent, ~1/10–1/30 of the cache at ≈ MHA quality.' });
  const hbm = m.box({ x: 300, y: 185, w: 230, d: 110, h: 8, tone: 'rose', glass: 0.5, look: 'none', label: 'N × N SCORES IN HBM', labelAt: 'front', spec: 'NAIVE ATTENTION writes the full N×N score matrix to GPU HBM and reads it back.' });
  const sram = m.box({ x: 300, y: 185, w: 56, d: 56, h: 26, tone: 'green', look: 'none', label: 'SRAM TILE', sub: 'ONLINE SOFTMAX', spec: 'FLASHATTENTION: Q, K, V tiled into blocks that fit in on-chip SRAM; an online softmax (running max + running sum, rescaling) means the N×N matrix never exists in HBM.' });
  st.add('att', [...keyB, ...qB, outB]);
  // raised by the chapter itself (all at once, at the heights the try-its last set); listed so other stations put them away
  st.add('att-own', [...tiles.flat(), ...QH, ...KVH, latent, hbm, sram]);
  type Case = 't3' | 't3raw' | 't2';
  const CASES: Record<Case, { row: number; w: number[]; out: string; line: string }> = {
    t3: { row: 2, w: [0.401, 0.198, 0.401], out: '[1.604, 0.797]', line: 'SCORES [1, 0, 1] / √2 → SOFTMAX' },
    t3raw: { row: 2, w: [0.42, 0.16, 0.42], out: '', line: 'NO √d_k · AT d_k = 128 LOGITS ~11× LARGER → NEAR ONE-HOT' },
    t2: { row: 1, w: [0.33, 0.67, 0], out: '[0.330, 1.340]', line: 'SCORES [0, 0.707, −∞] · MASK BEFORE THE SOFTMAX' },
  };
  let att: Case = 't3';
  let heads: 'mha' | 'gqa' | 'mqa' | 'mla' = 'gqa';
  let flash = true;
  function drawAtt(animate: boolean) {
    const c = CASES[att];
    tiles.forEach((row, r) =>
      row.forEach((o, col) => {
        const masked = col > r;
        const on = r === c.row && !masked;
        grow(o, on ? 6 + c.w[col] * 100 : masked ? 4 : 6, animate);
        m.tone(o, masked ? 'rose' : on ? (att === 't3raw' ? 'amber' : 'cyan') : 'grey');
      }),
    );
    qB.forEach((o, r) => clock.to(o, { lift: r === c.row ? 10 : 0, duration: 0.3 }));
    m.setLabel(outB, c.out ? `OUTPUT ${c.out}` : 'OUTPUT');
    k.readout(`TOKEN ${c.row + 1} · WEIGHTS`, `[${c.w.map((w) => w.toFixed(att === 't3raw' ? 2 : 3)).join(', ')}]`, c.line, att === 't3raw' ? 'amber' : 'cyan');
  }
  // GQA: one KV head per column of 4 query heads; MQA: a single one
  const kvShown = (n: number, i: number) => (n === 32 ? true : n === 8 ? i < 8 : n === 1 ? i === 3 : false);
  const HEADS = { mha: [32, '1×', 'BASELINE'], gqa: [8, '1/4', '≈ MHA'], mqa: [1, '1/32', 'SMALL DROP'], mla: [0, '~1/10–1/30', '≈ MHA'] } as const;
  function drawHeads(animate: boolean) {
    const [n, cache, q] = HEADS[heads];
    const shown = KVH.map((_, i) => kvShown(n, i));
    if (animate) {
      m.toggle(true, ...KVH.filter((_, i) => shown[i]));
      m.toggle(false, ...KVH.filter((_, i) => !shown[i]));
      m.toggle(heads === 'mla', latent);
    } else {
      KVH.forEach((o, i) => m.set(shown[i], o));
      m.set(heads === 'mla', latent);
    }
    k.readout(`${heads.toUpperCase()} · ${n || 'LATENT'} KV HEAD${n === 1 ? '' : 'S'}`, `KV CACHE ${cache}`, `QUALITY ${q} · 32 QUERY HEADS`, heads === 'mqa' ? 'amber' : 'cyan');
  }
  function shareKV() {
    const n = HEADS[heads][0];
    const src = n === 0 ? [latent] : KVH.filter((_, i) => (n === 32 ? i % 9 === 0 : n === 8 ? i < 8 : i === 3));
    src.forEach((o, j) => {
      const targets = n === 32 ? [QH[KVH.indexOf(o)]] : n === 8 ? [0, 1, 2, 3].map((r) => QH[r * 8 + j]) : [0, 9, 18, 27, 4, 13, 22, 31].map((i) => QH[i]);
      targets.forEach((q, i) => clock.call(i * 0.08, () => route([o, q], 'cyan', 640)));
    });
  }
  function drawFlash(animate: boolean) {
    if (animate) {
      m.toggle(!flash, hbm);
      m.toggle(flash, sram);
    } else {
      m.set(!flash, hbm);
      m.set(flash, sram);
    }
  }
  function attend(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      const c = CASES[att];
      [0, 1, 2].forEach((col) => col <= c.row && route([keyB[col], tiles[c.row][col]], 'blue', 620));
      route([qB[c.row], tiles[c.row][0], tiles[c.row][c.row]], 'amber', 620);
    }, at);
    t.add(() => {
      const c = CASES[att];
      [0, 1, 2].forEach((col) => col <= c.row && route([tiles[c.row][col], outB], 'green', 600, () => land(outB, 'green', 6)));
    }, at + 1.4);
  }

  /* ================= 3 · scaling laws ================= */
  const MODELS: [string, string, number, number, string, string][] = [
    ['GPT-3', '175B', 175, 0.3, '~300B TOKENS', 'GPT-3: 175B parameters, ~300B tokens: Kaplan’s recipe, most extra compute into a bigger model.'],
    ['CHINCHILLA', '70B', 70, 1.4, '1.4T TOKENS · 20 / PARAM', 'CHINCHILLA: 70B parameters, 1.4T tokens (~20 tokens per parameter). C = 6 × 70e9 × 1.4e12 ≈ 5.9e23 FLOPs. Beat the 280B Gopher on the same compute.'],
    ['LLAMA 3 8B', '8B', 8, 15, '~15T TOKENS · ~1,900 / PARAM', 'LLAMA 3 8B: over-trained on purpose, ~15T tokens (~1,900 per parameter). C = 6 × 8e9 × 15e12 = 7.2e23 FLOPs, about 1.2× Chinchilla’s budget on a model ~9× smaller.'],
  ];
  const MX = [-450, -260, -70];
  const brains = MODELS.map(([n, p, N, , , spec], i) => m.box({ x: MX[i], y: -200, w: 80, d: 70, h: Math.max(8, N * 0.6), tone: 'mag', look: 'none', label: n, sub: p, spec }));
  const reading = MODELS.map(([, , , D, lbl, spec], i) => m.box({ x: MX[i], y: -150 + (D * 25) / 2, w: 56, d: Math.max(6, D * 25), h: 4, tone: 'blue', look: 'none', label: lbl, labelAt: 'front', spec: `TOKENS READ (D). ${spec}` }));
  const payC = m.box({ x: 210, y: -60, w: 80, d: 80, h: 59, tone: 'amber', look: 'none', label: 'CHINCHILLA 70B', sub: '140 GFLOPS / TOKEN', spec: 'CHINCHILLA: 5.9e23 training FLOPs, then 2 × 70e9 = 140 GFLOPs per served token.' });
  const payL = m.box({ x: 380, y: -60, w: 80, d: 80, h: 72, tone: 'green', look: 'none', label: 'LLAMA 3 8B', sub: '16 GFLOPS / TOKEN', spec: 'LLAMA 3 8B: 7.2e23 training FLOPs, then 2 × 8e9 = 16 GFLOPs per served token (~8.75× cheaper, fits on one consumer GPU).' });
  const scaleC = card(k, m, { x: 290, y: 210, w: 440, h: 120, spec: 'THE CHINCHILLA FIT L(N, D) = E + A/N^α + B/D^β with E 1.69, A 406.4, B 410.7, α 0.34, β 0.28.' });
  txt(k, scaleC.g, -204, 26, 'TRAINING C ≈ 6·N·D · INFERENCE ≈ 2·N / TOKEN', 'pg-lbl');
  const scaleL = rows(k, scaleC.g, -204, 54, 3, 22);
  scaleL[0].textContent = 'predicted loss 1.937 (70B) vs 1.949 (8B)';
  scaleL[1].textContent = 'extra 1.3e23 FLOPs paid back after ~1.1T';
  scaleL[2].textContent = 'served tokens: 1.3e23 / (140e9 − 16e9)';
  st.add('scale', [...brains, ...reading, payC, payL], [scaleC]);
  let model = 1;
  let served = 0; // tenths of a trillion tokens
  const TH = 10; // sheet height per 1e23 FLOPs
  function drawPay(animate: boolean) {
    const T = served / 10;
    const c = 5.9 + 1.4 * T; // 140e9 FLOPs × 1e12 tokens = 1.4e23 per trillion served
    const l = 7.2 + 0.16 * T;
    grow(payC, c * TH, animate);
    grow(payL, l * TH, animate);
    const llamaWins = l < c;
    m.tone(payC, llamaWins ? 'grey' : 'amber');
    m.tone(payL, llamaWins ? 'green' : 'grey');
    k.readout(`TRAINING + ${T.toFixed(1)}T SERVED TOKENS`, llamaWins ? 'LLAMA 3 8B CHEAPER IN TOTAL' : 'CHINCHILLA CHEAPER SO FAR', 'PAYBACK AFTER ~1.1T SERVED TOKENS', llamaWins ? 'green' : 'amber');
  }
  function pickModel(animate: boolean) {
    brains.forEach((o, i) => (animate ? clock.to(o, { lift: i === model ? 12 : 0, duration: 0.35 }) : (o.lift = i === model ? 12 : 0)));
    const [n, p, , D, lbl] = MODELS[model];
    k.readout(n, `${p} PARAMETERS`, `${lbl}${D === 1.4 ? ' · C ≈ 5.9e23 FLOPS' : D === 15 ? ' · C = 7.2e23 FLOPS' : ''}`, 'mag');
  }
  function readAll(t: gsap.core.Timeline, at: number) {
    reading.forEach((o, i) => t.add(() => route([[MX[i], -150 + o.base[2][1] * 2, 8, 0], [MX[i], -150, 8, 0], brains[i]], 'blue', 520, () => land(brains[i], 'mag', 8)), at + i * 0.3));
  }

  /* ================= 4 · mixture of experts ================= */
  const RC = { x: -250, y: 20 };
  const routerB = m.prism({ x: RC.x, y: RC.y, base: hex(46), h: 30, tone: 'amber', look: 'none', label: 'ROUTER', sub: 'TOP-k OF E', spec: 'THE ROUTER: one linear layer (d_model → E). Logits → softmax → top-k experts; gates renormalised over the chosen k. Per token AND per layer.' });
  const experts = Array.from({ length: 8 }, (_, i) => {
    const a = ((i + 0.5) / 8) * Math.PI * 2 - Math.PI / 2; // half a step round, so no expert sits behind the router's label
    return m.box({ x: RC.x + Math.cos(a) * 210, y: RC.y + Math.sin(a) * 160, w: 50, d: 50, h: 24, tone: 'mag', look: 'none', spec: `MIXTRAL EXPERT ${i + 1} of 8: one SwiGLU MLP, 3 × 4096 × 14,336 = 176.2M parameters (× 32 layers).` });
  });
  const attnB = m.box({ x: -500, y: -210, w: 80, d: 60, h: 26, tone: 'blue', look: 'none', label: 'ATTENTION', sub: 'DENSE · SHARED', spec: 'ATTENTION, NORMS AND EMBEDDINGS stay dense and shared: that is why “8x7B” is not 56B.' });
  const GRID = { x: 300, y: -10, s: 15 };
  const dsGrid = m.plane({ x: GRID.x, y: GRID.y, kind: 'floor', spec: 'DEEPSEEK-V3: 256 routed experts per layer plus 1 shared; each token uses the shared expert + top-8. 671B total, 37B active.' });
  const cells = Array.from({ length: 256 }, (_, i) => k.mk('rect', { x: (i % 16) * GRID.s - 120, y: Math.floor(i / 16) * GRID.s - 120, width: GRID.s - 4, height: GRID.s - 4, rx: 2, fill: 'var(--mag)', opacity: 0.25 }, dsGrid.g));
  txt(k, dsGrid.g, -120, 140, '256 ROUTED EXPERTS', 'pg-lbl-s').style.fontSize = '15px';
  const shared = m.box({ x: GRID.x, y: GRID.y - 175, w: 90, d: 40, h: 22, tone: 'cyan', look: 'none', label: 'SHARED EXPERT', spec: 'DEEPSEEK-V3: 1 shared expert every token uses, plus top-8 of 256 routed.' });
  const tokB = m.box({ x: -510, y: 190, w: 70, d: 44, h: 18, tone: 'amber', look: 'none', label: 'TOKENS', labelAt: 'front', spec: 'TOKENS of one batch: each is routed on its own.' });
  st.add('moe', [routerB, ...experts, attnB, shared, tokB], [dsGrid]);
  let moeModel: 'mix' | 'ds' = 'mix';
  let balance = true;
  let load = Array(8).fill(0) as number[];
  let rr = 0;
  function moeReadout() {
    if (moeModel === 'mix') k.readout('MIXTRAL 8x7B · TOP-2 OF 8', '46.7B TOTAL · ~12.9B ACTIVE', 'SPEED ~13B DENSE · MEMORY ~93 GB BF16 (~23 GB 4-BIT)', 'mag');
    else k.readout('DEEPSEEK-V3 · SHARED + TOP-8 OF 256', '671B TOTAL · 37B ACTIVE', 'COMPUTE FOLLOWS ACTIVE · MEMORY FOLLOWS TOTAL', 'mag');
  }
  function routeOne(i: number) {
    if (moeModel === 'ds') {
      const picks = Array.from({ length: 8 }, (_, j) => (i * 37 + j * 29) % 256);
      route([tokB, routerB, shared], 'cyan', 640);
      picks.forEach((p) => {
        const wx = GRID.x + (p % 16) * GRID.s - 120 + 5;
        const wy = GRID.y + Math.floor(p / 16) * GRID.s - 120 + 5;
        route([tokB, routerB, [wx, wy, 4, 1]], 'mag', 640, () => {
          cells[p].setAttribute('opacity', '0.9');
          clock.call(1.2, () => cells[p].setAttribute('opacity', '0.25'));
        });
      });
      return;
    }
    // without balancing the router collapses onto the same two experts; with it the load spreads
    const pick = balance ? [rr % 8, (rr + 3) % 8] : [1, 2];
    rr++;
    route([tokB, routerB], 'amber', 620, () =>
      pick.forEach((p) =>
        route([routerB, experts[p]], 'mag', 620, () => {
          load[p]++;
          grow(experts[p], 24 + load[p] * 9);
          land(experts[p], balance ? 'mag' : 'rose', 6);
        }),
      ),
    );
  }
  function batch() {
    moeReadout();
    for (let i = 0; i < 8; i++) clock.call(i * 0.35, () => routeOne(i));
    clock.call(4.2, () => {
      if (moeModel === 'mix' && !balance) k.readout('ROUTER COLLAPSE', 'A FEW EXPERTS GET MOST TOKENS', 'THE REST STAY UNTRAINED: ADD AN AUX LOSS, CAPACITY LIMIT OR BIAS', 'rose');
    });
  }
  function resetLoad(animate: boolean) {
    load = Array(8).fill(0);
    rr = 0;
    experts.forEach((o) => grow(o, 24, animate));
  }

  /* ================= 5 · beyond full attention ================= */
  const KX = 200; // the newest token's end of every slab
  const LEN = 600; // 32,768 tokens
  const tok = (n: number) => (n / 32768) * LEN;
  const slabs = Array.from({ length: 32 }, (_, i) => m.box({ x: KX - LEN / 2, y: 0, z0: i * 4.6, w: LEN, d: 130, h: 3.4, tone: 'cyan', look: 'none', shadow: i === 0, spec: `LAYER ${i + 1} of 32: its KV cache, 4 KiB per token in bf16 (2 × 8 × 128 × 2 B).` }));
  const weights = m.box({ x: 400, y: -190, w: 100, d: 80, h: 40, tone: 'blue', look: 'none', label: 'WEIGHTS', sub: '~16 GB', spec: 'THE WEIGHTS of a Llama-3-8B-shaped model in bf16: ~16 GB, less than the 64 GiB batch KV cache at 32k × 16.' });
  const asker = m.box({ x: 420, y: 110, w: 56, d: 56, h: 30, look: 'person', label: 'NEW TOKEN', labelAt: 'front', spec: 'THE NEW TOKEN wants to quote a line from 30k tokens back.' });
  const kvC = card(k, m, { x: -90, y: 220, w: 520, h: 76, spec: 'KV BYTES = 2 × layers × n_kv_heads × head_dim × bytes × tokens × batch (the 2 is K and V).' });
  const kvL = rows(k, kvC.g, -244, 30, 2, 24);
  kvL[0].classList.add('pg-note-k');
  st.add('kv', [...slabs, weights, asker], [kvC]);
  type Arch = 'full' | 'swa' | 'hybrid' | 'ssm';
  let arch: Arch = 'full';
  const ARCH: Record<Arch, { len: (i: number) => number; key: string; val: string; sub: string; lines: [string, string]; recall: Color; c: Color }> = {
    full: { len: () => LEN, key: 'FULL ATTENTION · 32 LAYERS · 32K', val: '4 GIB / SEQUENCE', sub: '64 GIB FOR 16 SEQUENCES: MORE THAN THE WEIGHTS', lines: ['FULL (MHA/GQA): O(N²) · KV grows with N', 'long-range exact recall: strong'], recall: 'green', c: 'cyan' },
    swa: { len: () => tok(4096), key: 'SLIDING WINDOW · W = 4,096 (MISTRAL 7B)', val: 'CAPPED AT W / LAYER', sub: 'A ROLLING BUFFER · O(N·W) COMPUTE', lines: ['SLIDING WINDOW: O(N·W) · KV capped at W per layer', 'long-range exact recall: weak alone'], recall: 'rose', c: 'amber' },
    hybrid: { len: (i) => (i % 4 === 3 ? LEN : tok(1024)), key: '24 LOCAL (W = 1,024) + 8 GLOBAL', val: '≈ 1.09 GIB / SEQUENCE', sub: '17.5 GIB FOR 16: 3.7× SMALLER', lines: ['HYBRID LOCAL/GLOBAL: KV grows only in global layers', 'long-range exact recall: strong'], recall: 'green', c: 'green' },
    ssm: { len: () => 6, key: 'LINEAR / SSM (MAMBA)', val: 'FIXED STATE · A FEW MB', sub: 'O(N) TIME · CONSTANT DECODE MEMORY', lines: ['LINEAR / SSM: O(N) · constant state per sequence', 'long-range exact recall: weaker'], recall: 'amber', c: 'mag' },
  };
  function drawKV(animate: boolean) {
    const a = ARCH[arch];
    slabs.forEach((o, i) => {
      const L = a.len(i);
      const global = arch === 'hybrid' && L === LEN;
      m.tone(o, arch === 'hybrid' ? (global ? 'green' : 'amber') : a.c);
      const s = { L: o.base[1][0] * 2 };
      const put = () => {
        o.base = rect(s.L, 130);
        o.x = KX - s.L / 2;
      };
      if (animate) clock.to(s, { L, duration: 0.7, delay: i * 0.015, ease: 'power3.inOut', onUpdate: put });
      else {
        s.L = L;
        put();
      }
    });
    kvL[0].textContent = a.lines[0];
    kvL[1].textContent = a.lines[1];
    kvL[1].style.fill = `var(--${a.recall})`;
    k.readout(a.key, a.val, a.sub, a.c);
  }
  function recall() {
    const x = KX - tok(30000);
    const reach = ARCH[arch].recall;
    route([asker, [x, 0, 150, 1], [x, 0, 70, 0]], reach, 520, () => {
      m.burst(x, 0, 70, reach, 16);
      k.readout('QUOTE A LINE FROM 30K TOKENS BACK', reach === 'green' ? 'FOUND IN THE CACHE' : reach === 'rose' ? 'OUT OF THE WINDOW' : 'ONLY A FIXED SUMMARY', reach === 'rose' ? 'IT FADES THROUGH DEPTH; PURE SWA IS WEAK AT EXACT RECALL' : reach === 'amber' ? 'A FIXED STATE CANNOT STORE EVERYTHING' : 'THE FULL-CONTEXT LAYERS KEEP EVERY TOKEN', reach);
    });
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'The residual stream: every layer reads, then adds',
      body: '<p>Think of the residual stream as a shared whiteboard per token: every layer reads it and <b>adds</b> a small correction. Llama-style layer: embedding (128,256 × 4096) → <b>RMSNorm</b> → attention with <b>RoPE</b> on Q and K → add → RMSNorm → <b>SwiGLU MLP</b> → add; after 32 layers, final RMSNorm → LM head → softmax.</p><p>Per layer: Q + O 33.6M, K + V (GQA) 8.4M, MLP 176.2M = 218.1M; ×32 = 6.98B, plus 1.05B embedding + LM head ≈ <b>8.03B</b>. “Paris” at position 5 leaves with 0.62 on “ is”.</p>',
      try: () =>
        seg('pair', 'RoPE dimension pair', [['0', 'Pair 0 · fast'], ['63', 'Pair 63 · slow']], pair) +
        `<div class="pg-row">${button('run', 'Send “Paris” through the layer', 'primary')}</div>` +
        hint('The towers are drawn to scale: the MLP holds ~2/3 of the parameters.'),
      onTry() {
        k.ui.seg('pair', (v) => {
          k.finishBuild();
          pair = v as typeof pair;
          drawRope(true);
        });
        k.ui.click('run', () => {
          k.finishBuild();
          m.clear();
          k.rerun('stream', (t) => journey(t, 0));
        });
      },
      enter() {
        pair = '0';
        turn.a = 0;
        showAngle();
      },
      build(t) {
        st.show(t, 'stream', HOME, true);
        m.drawTrace(t, 1.4, true, stream);
        m.tube(t, 1.8, true, stream);
        t.add(() => drawRope(true), 2);
        journey(t, 2.4);
      },
    },
    {
      title: 'Attention: softmax(QKᵀ / √d_k + M) V, heads and FlashAttention',
      body: '<p>Each token asks with a <b>query</b>; every token advertises a <b>key</b> and hands over a <b>value</b>. Scores are divided by <b>√d_k</b> so softmax does not saturate, and the causal mask (−∞ above the diagonal) is added <b>before</b> the softmax.</p><p>Token 3 (query [1,0]) gets weights [0.401, 0.198, 0.401] → output [1.604, 0.797]. <b>GQA</b> shares each K/V head across a group of query heads: 8 KV heads, a 1/4 cache at ≈ MHA quality. <b>FlashAttention</b> is exact: tiles in SRAM, online softmax, no N×N matrix in HBM.</p>',
      try: () =>
        seg('case', 'Query', [['t3', 'Token 3'], ['t3raw', 'Token 3, no √d_k'], ['t2', 'Token 2 (masked)']], att) +
        seg('heads', 'KV heads', [['mha', 'MHA 32'], ['gqa', 'GQA 8'], ['mqa', 'MQA 1'], ['mla', 'MLA']], heads) +
        toggle('flash', 'FlashAttention', flash),
      onTry() {
        k.ui.seg('case', (v) => {
          k.finishBuild();
          att = v as Case;
          m.clear();
          drawAtt(true);
          k.rerun('att', (t) => attend(t, 0.4));
        });
        k.ui.seg('heads', (v) => {
          k.finishBuild();
          heads = v as typeof heads;
          m.clear();
          drawHeads(true);
          clock.call(0.9, shareKV);
        });
        k.ui.toggle('flash', (on) => {
          k.finishBuild();
          flash = on;
          drawFlash(true);
          k.readout(on ? 'FLASHATTENTION' : 'NAIVE ATTENTION', on ? 'EXACT · O(N) EXTRA MEMORY' : 'N × N IN HBM', on ? 'FA2 ~2× FA1 · FA3 ~75% OF H100 PEAK (FP16)' : 'WRITTEN TO HBM AND READ BACK', on ? 'green' : 'rose');
        });
      },
      enter() {
        att = 't3';
        heads = 'gqa';
        flash = true;
        drawAtt(false);
      },
      build(t) {
        st.show(t, 'att', P_ATT);
        [...tiles.flat(), ...QH, ...KVH.filter((_, i) => kvShown(8, i)), sram].forEach((o) => m.raise(t, 0.5, o));
        t.add(() => {
          drawAtt(false);
          drawHeads(false);
          drawFlash(false);
        }, 1.5);
        attend(t, 2.2);
        t.add(shareKV, 4.4);
      },
    },
    {
      title: 'Scaling laws: a bigger brain or more reading',
      body: '<p>A training budget buys parameters <b>N</b> and tokens <b>D</b>: C ≈ <b>6·N·D</b> FLOPs; inference ≈ 2·N per token. Kaplan 2020 favoured bigger models (GPT-3: 175B, ~300B tokens). <b>Chinchilla</b> 2022: grow N and D together, ~20 tokens per parameter (70B, 1.4T).</p><p>Popular models are <b>over-trained</b> on purpose: Llama 3 8B read ~15T tokens (~1,900 per parameter) for 7.2e23 FLOPs, ~1.2× Chinchilla’s budget, nearly the same loss, and ~8.75× cheaper to serve. Test-time compute moves the bill again: per query, and to latency.</p>',
      try: () =>
        seg('model', 'Model', [['0', 'GPT-3'], ['1', 'Chinchilla'], ['2', 'Llama 3 8B']], String(model)) +
        slider('served', 'Tokens served after training', 0, 30, served, '') +
        hint('The right towers are total compute: training plus 2·N per served token.'),
      onTry() {
        k.ui.seg('model', (v) => {
          k.finishBuild();
          model = +v;
          pickModel(true);
          m.clear();
          route([reading[model], brains[model]], 'blue', 520, () => land(brains[model], 'mag'));
        });
        k.ui.bind(
          'served',
          '',
          (v) => {
            k.finishBuild();
            served = v;
            drawPay(true);
          },
          (v) => `${(v / 10).toFixed(1)}T`,
        );
      },
      enter() {
        model = 1;
        served = 0;
        drawPay(false);
      },
      build(t) {
        st.show(t, 'scale', P_SCALE);
        t.add(() => pickModel(false), 1.4);
        readAll(t, 1.6);
        t.add(() => drawPay(false), 3.2);
        [6, 11, 20].forEach((v, i) =>
          t.add(() => {
            served = v;
            k.ui.set('served', v);
            drawPay(true);
          }, 3.8 + i * 1.1),
        );
      },
    },
    {
      title: 'Mixture of experts: a router sends each token to top-k experts',
      body: '<p>A triage nurse (the <b>router</b>, one linear layer d_model → E) sends each token to the top-k <b>experts</b>; the output is the gate-weighted sum, added to the residual stream. Attention, norms and embeddings stay dense and shared, and routing happens per token <i>and</i> per layer.</p><p>Mixtral 8x7B: top-2 of 8, <b>46.7B total, ~12.9B active</b>. DeepSeek-V3: 1 shared + top-8 of 256, 671B / 37B. Compute follows active parameters; memory follows total. Routers collapse onto a few experts unless you balance them: an aux loss, a capacity limit, or a bias.</p>',
      try: () =>
        seg('moe', 'Model', [['mix', 'Mixtral 8x7B'], ['ds', 'DeepSeek-V3']], moeModel) +
        toggle('bal', 'Load balancing', balance) +
        `<div class="pg-row">${button('batch', 'Route a batch of 8 tokens', 'primary')}${button('clear', 'Reset the load')}</div>`,
      onTry() {
        k.ui.seg('moe', (v) => {
          k.finishBuild();
          moeModel = v as typeof moeModel;
          moeReadout();
        });
        k.ui.toggle('bal', (on) => {
          k.finishBuild();
          balance = on;
          m.clear();
          resetLoad(true);
        });
        k.ui.click('batch', () => {
          k.finishBuild();
          batch();
        });
        k.ui.click('clear', () => {
          k.finishBuild();
          m.clear();
          resetLoad(true);
        });
      },
      enter() {
        moeModel = 'mix';
        balance = true;
        resetLoad(false);
      },
      build(t) {
        st.show(t, 'moe', P_MOE);
        t.add(moeReadout, 1.4);
        t.add(batch, 1.8);
        t.add(() => {
          moeModel = 'ds';
          k.ui.mark('moe', 'ds');
          batch();
        }, 6.6);
      },
    },
    {
      title: 'Beyond full attention: the KV cache, sliding windows, hybrids and SSMs',
      body: '<p>The KV cache is the stack of notes that lets a token reread the context: <b>2 × layers × n_kv_heads × head_dim × bytes × tokens</b>. Llama-3-8B in bf16: 128 KiB per token, 4 GiB at 32k, 64 GiB for 16 sequences, more than the ~16 GB of weights.</p><p><b>Sliding windows</b> keep the last W tokens (Mistral 7B: 4,096). A <b>hybrid</b> of 24 local layers (W = 1,024) + 8 global keeps ≈ 1.09 GiB per sequence, 3.7× smaller, with long-range recall. <b>SSMs</b> keep a fixed state: O(N), but weaker exact recall. FlashAttention is not a variant: same exact attention, less memory traffic.</p>',
      try: () =>
        seg('arch', 'Attention', [['full', 'Full'], ['swa', 'Sliding window'], ['hybrid', 'Hybrid'], ['ssm', 'SSM']], arch) +
        `<div class="pg-row">${button('recall', 'Quote a line from 30k back', 'primary')}</div>`,
      onTry() {
        k.ui.seg('arch', (v) => {
          k.finishBuild();
          arch = v as Arch;
          m.clear();
          drawKV(true);
        });
        k.ui.click('recall', () => {
          k.finishBuild();
          m.clear();
          recall();
        });
      },
      enter() {
        arch = 'full';
        drawKV(false);
      },
      build(t) {
        st.show(t, 'kv', P_KV);
        t.add(() => drawKV(false), 1.4);
        t.add(recall, 2);
        t.add(() => {
          arch = 'hybrid';
          k.ui.mark('arch', 'hybrid');
          drawKV(true);
        }, 4.4);
        t.add(recall, 5.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      pair = '0';
      turn.a = 0;
      showAngle();
      att = 't3';
      heads = 'gqa';
      flash = true;
      model = 1;
      served = 0;
      moeModel = 'mix';
      balance = true;
      resetLoad(false);
      cells.forEach((c) => c.setAttribute('opacity', '0.25'));
      arch = 'full';
      drawKV(false);
    },
  };
}

const script: TopicScript = {
  marks: ['Residual stream', 'Attention', 'Scaling laws', 'Mixture of experts', 'Beyond full attention'],
  label:
    'A 3D model of a transformer on a plinth: the token Paris riding a glass residual stream past an embedding table, RMSNorm hexes, attention and MLP towers drawn to parameter scale, a RoPE dial and an LM head; a 3 by 3 attention score grid under a causal mask with query, key-value and latent heads and a FlashAttention SRAM tile; model towers and token strips for scaling laws with a training-plus-serving payback pair; a router sending tokens to a ring of eight Mixtral experts and a 256-expert DeepSeek grid; and a stack of 32 KV-cache layer slabs that shrink for sliding windows, hybrids and state-space models',
  titleBlock: { title: 'TRANSFORMER INTERNALS · THE TOKEN’S JOURNEY', drawing: 'DRAWING T.01 · GENAI.LEARN', scale: '1 PACKET = 1 TOKEN · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
