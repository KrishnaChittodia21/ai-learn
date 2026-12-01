// Inference Optimization playground: "The GPU kitchen", one station per Learn section on one plinth.
// 1 HBM (weights + KV cache) feeds the tensor cores through a narrow door; batch 1, batch 64 and FP8 change the bytes
//   per step and the aggregate tokens per second;
// 2 two H100s' memory as a stacked tower (weights, runtime, KV) beside a pool of user KV blocks (30 users fp16, 60 FP8)
//   and a shared 3,000-token prefix that skips prefill;
// 3 speculative decoding: a drafter proposes γ tokens, the target verifies them in one pass; acceptance α and γ set the
//   speedup tower;
// 4 two 8-GPU nodes: TP inside, PP across InfiniBand (or TP=16 across it), and disaggregated prefill / decode for a
//   30k-token prompt.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import type { Pose, Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.62, zoom: 0.84, fx: 0, fy: -10 };
const P_KV: Pose = { az: -0.14, el: 0.6, zoom: 0.84, fx: 0, fy: 0, cy: 360 };
const P_SPEC: Pose = { az: -0.1, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_DIST: Pose = { az: -0.16, el: 0.64, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE GPU KITCHEN · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const say = (els: SVGTextElement[], lines: string[], c?: Color) => {
    els.forEach((e, i) => (e.textContent = lines[i] ?? ''));
    els[0].style.fill = c ? `var(--${c})` : '';
  };
  const grow = (o: Prism, H: number, z0 = o.z0) => {
    o.H = H;
    if (o.alpha > 0.01) clock.to(o, { h: H, z0, duration: 0.6, ease: 'power2.inOut' });
    else o.z0 = z0;
  };

  /* ================= 1 · prefill vs decode, the bandwidth wall ================= */
  const GB = 3; // height per GB
  const hbm = m.box({ x: -400, y: -110, w: 200, d: 150, h: 4, tone: 'blue', glass: 0.25, shadow: false, look: 'none', label: 'HBM', sub: 'H100 · 3.35 TB/S', labelAt: 'front', spec: 'HBM on one H100: 3.35 TB/s of memory bandwidth.' });
  const wts = m.box({ x: -440, y: -110, z0: 4, w: 70, d: 90, h: 16.1 * GB, tone: 'blue', look: 'none', label: 'WEIGHTS', sub: '16.1 GB BF16', spec: 'Llama-3.1-8B weights in bf16: 16.1 GB, read once per decode step.' });
  const kvb = m.box({ x: -350, y: -110, z0: 4, w: 70, d: 90, h: 17.2 * GB, tone: 'cyan', look: 'none', label: 'KV CACHE', sub: '17.2 GB', spec: 'KV READS at batch 64, 2k context each: 64 × 2,048 × 128 KiB ≈ 17.2 GB per step.' });
  const doorL = m.box({ x: -200, y: -150, w: 30, d: 60, h: 80, tone: 'amber', look: 'none', spec: 'THE NARROW DOOR: memory bandwidth. During decode every weight is carried through it for a tiny bit of cooking.' });
  const doorR = m.box({ x: -200, y: -50, w: 30, d: 60, h: 80, tone: 'amber', look: 'none', label: 'THE DOOR', sub: 'MEMORY BANDWIDTH', labelAt: 'front', spec: 'THE NARROW DOOR: memory bandwidth.' });
  const cores = m.box({ x: 30, y: -100, w: 170, d: 140, h: 44, tone: 'mag', look: 'server', label: 'TENSOR CORES', sub: '~989 TFLOPS BF16', labelAt: 'front', spec: 'THE KITCHEN: ~989 TFLOPS bf16. Ridge point ≈ 989 / 3.35 ≈ 295 FLOP/byte; decode intensity ≈ batch size.' });
  const seqs = Array.from({ length: 64 }, (_, i) => m.box({ x: 230 + (i % 8) * 22, y: -190 + Math.floor(i / 8) * 22, w: 14, d: 14, h: 10, tone: 'grey', look: 'none', shadow: false, spec: `SEQUENCE ${i + 1}: one user being decoded.` }));
  const seqBase = m.box({ x: 307, y: -113, w: 200, d: 200, h: 1, tone: 'blue', glass: 0.12, shadow: false, look: 'none', label: 'SEQUENCES', sub: 'PER WEIGHT READ', labelAt: 'front', spec: 'BATCHING: many sequences share one weight read per step.' });
  const TPK = 1 / 120;
  const tput = m.box({ x: 450, y: 110, w: 70, d: 70, h: 208 * TPK, tone: 'green', look: 'none', label: '≤ 208 TOK/S', sub: 'AGGREGATE', labelAt: 'front', spec: 'AGGREGATE THROUGHPUT, tokens per second across all sequences.' });
  const gpC = card(k, m, { x: -150, y: 235, w: 480, h: 92, spec: 'Decode tok/s ≈ bandwidth / bytes per step.' });
  const gpL = rows(k, gpC.g, -224, 28, 3, 22);
  st.add('gpu', [hbm, wts, kvb, doorL, doorR, cores, ...seqs, seqBase, tput], [gpC]);
  let cfg: 'b1' | 'b64' | 'fp8' = 'b1';
  let phase: 'decode' | 'prefill' = 'decode';
  const CFG: Record<string, [number, number, number, string, string[]]> = {
    b1: [16.1, 0, 208, '≤ 208 TOK/S', ['BATCH 1: 16.1 GB READ PER STEP', 'floor 4.8 ms → ≤ 208 tok/s', 'measured ~150–170 tok/s (overheads)']],
    b64: [16.1, 17.2, 6400, '≈ 6,400 TOK/S', ['BATCH 64, 2K CONTEXT: ~33 GB PER STEP', '~10 ms/step · per-user speed halved', '64 × ~100 tok/s: throughput up ~31×']],
    fp8: [8, 8.6, 12800, '~12,800 TOK/S', ['FP8 WEIGHTS + FP8 KV: ~16.6 GB PER STEP', '~5 ms/step at the same batch', 'carry fewer bytes through the door']],
  };
  function drawGpu() {
    const [w, kv, tps, lbl, lines] = CFG[cfg];
    grow(wts, w * GB);
    m.toggle(kv > 0, kvb);
    grow(kvb, Math.max(1, kv * GB));
    m.setLabel(wts, 'WEIGHTS', cfg === 'fp8' ? '~8 GB FP8' : '16.1 GB BF16');
    m.setLabel(kvb, 'KV CACHE', `${kv} GB`);
    seqs.forEach((s, i) => m.tone(s, i < (cfg === 'b1' ? 1 : 64) ? 'green' : 'grey'));
    grow(tput, Math.max(2, tps * TPK));
    m.setLabel(tput, lbl, 'AGGREGATE');
    m.tone(cores, phase === 'prefill' ? 'amber' : 'mag');
    if (phase === 'prefill') {
      say(gpL, ['PREFILL: ALL PROMPT TOKENS AT ONCE', 'big GEMMs (T × d): compute-bound → TTFT', 'levers: FlashAttention, FP8, prefix caching'], 'amber');
      k.readout('PREFILL', 'COMPUTE-BOUND', 'USER METRIC: TTFT', 'amber');
    } else {
      say(gpL, lines, cfg === 'b1' ? 'amber' : 'green');
      k.readout('DECODE · BANDWIDTH-BOUND', lbl, cfg === 'b1' ? 'INTENSITY ≈ 1 FLOP/BYTE, RIDGE ≈ 295' : 'MORE SEQUENCES PER WEIGHT READ', cfg === 'b1' ? 'amber' : 'green');
    }
  }
  function step() {
    if (phase === 'prefill') {
      route([wts, doorR, cores], 'blue', 520, () => land(cores, 'amber', 18));
      return;
    }
    const n = Math.round((CFG[cfg][0] + CFG[cfg][1]) / 4);
    for (let i = 0; i < n; i++)
      clock.call(i * 0.12, () =>
        route([i % 2 && CFG[cfg][1] ? kvb : wts, doorR, cores], i % 2 && CFG[cfg][1] ? 'cyan' : 'blue', 620, () => i === n - 1 && route([cores, seqs[cfg === 'b1' ? 0 : 27]], 'green', 520)),
      );
  }

  /* ================= 2 · KV cache ================= */
  const MK = 1.3; // height per GB
  const mW = m.box({ x: -440, y: -110, w: 90, d: 90, h: 71 * MK, tone: 'blue', look: 'none', label: 'WEIGHTS 71 GB', labelAt: 'side', spec: 'Llama-3.1-70B in FP8: weights ≈ 71 GB.' });
  const mR = m.box({ x: -440, y: -110, z0: 71 * MK, w: 90, d: 90, h: 8 * MK, tone: 'grey', look: 'none', label: 'RUNTIME 8 GB', labelAt: 'side', spec: 'Runtime and activations ≈ 8 GB.' });
  const mK = m.box({ x: -440, y: -110, z0: 79 * MK, w: 90, d: 90, h: 81 * MK, tone: 'cyan', glass: 0.6, look: 'none', label: '~81 GB FOR KV', sub: '2 × H100 = 160 GB', labelAt: 'side', spec: 'WHAT IS LEFT for the KV cache: ~81 GB of 2 × H100 (160 GB).' });
  const UX = (i: number) => -160 + (i % 10) * 46;
  const UY = (i: number) => -250 + Math.floor(i / 10) * 40;
  const users = Array.from({ length: 60 }, (_, i) => m.box({ x: UX(i), y: UY(i), w: 32, d: 28, h: 14, tone: 'grey', look: 'none', shadow: false, spec: `USER ${i + 1}: an 8k-token conversation’s KV blocks (PagedAttention: fixed 16-token blocks, a block table per sequence).` }));
  const pool = m.box({ x: UX(0) + 207, y: UY(0) + 100, w: 470, d: 250, h: 1, tone: 'cyan', glass: 0.12, shadow: false, look: 'none', spec: 'KV POOL · PAGEDATTENTION: KV stored in fixed blocks with a per-sequence block table; allocated on demand, near-zero fragmentation, shareable.' });
  const prefix = m.box({ x: 50, y: 60, w: 300, d: 40, h: 14, tone: 'amber', look: 'none', label: 'SHARED PREFIX', sub: '3,000 TOKENS · ≈ 0.98 GB', labelAt: 'front', spec: 'PREFIX CACHING: the 3,000-token system prompt + tool schemas, stored once (≈ 0.98 GB fp16); blocks are keyed by a hash of all tokens up to them.' });
  const TTK = 1 / 6;
  const ttft = m.box({ x: 420, y: -90, w: 70, d: 70, h: 650 * TTK, tone: 'rose', look: 'none', label: 'TTFT 650 MS', sub: 'NO PREFIX CACHE', spec: 'TTFT for the support bot without prefix caching.' });
  const kvC = card(k, m, { x: -170, y: 245, w: 480, h: 70, spec: 'bytes = layers × 2 (K and V) × kv_heads × head_dim × bytes_per_value × tokens' });
  const kvL = rows(k, kvC.g, -224, 28, 2, 22);
  st.add('kv', [mW, mR, mK, ...users, pool, prefix, ttft], [kvC]);
  let prec: 'fp16' | 'fp8' = 'fp16';
  let pfx = true;
  function drawKv() {
    const n = prec === 'fp16' ? 30 : 60;
    users.forEach((u, i) => m.tone(u, i < n ? 'cyan' : 'grey'));
    users.forEach((u, i) => clock.to(u, { lift: i < n ? 4 : 0, duration: 0.3 }));
    say(kvL, prec === 'fp16' ? ['70B: 80 × 2 × 8 × 128 × 2 B = 320 KiB / token', '81e9 / 327,680 ≈ 247k tokens: 30 users × 8k'] : ['FP8 KV: 160 KiB / token', '~494k tokens: 60 users × 8k'], 'cyan');
    m.tone(prefix, pfx ? 'amber' : 'grey');
    grow(ttft, (pfx ? 180 : 650) * TTK);
    m.tone(ttft, pfx ? 'green' : 'rose');
    m.setLabel(ttft, `TTFT ${pfx ? 180 : 650} MS`, pfx ? 'PREFIX CACHED' : 'NO PREFIX CACHE');
    k.readout(prec === 'fp16' ? 'FP16 KV · 320 KiB / TOKEN' : 'FP8 KV · 160 KiB / TOKEN', `${n} USERS × 8K`, pfx ? 'SHARED PREFIX: PREFILL GPU TIME ~80% LOWER' : 'EVERY REQUEST RE-PREFILLS 3,000 TOKENS', 'cyan');
  }
  function request() {
    const u = users[Math.floor(Math.random() * (prec === 'fp16' ? 30 : 60))];
    if (pfx) route([prefix, u], 'amber', 560, () => land(u, 'green', 8));
    else route([prefix, ttft], 'rose', 520, () => land(ttft, 'rose', 10));
  }

  /* ================= 3 · speculative decoding ================= */
  const drafter = m.box({ x: -430, y: -160, w: 60, d: 50, h: 26, tone: 'cyan', look: 'robot', label: 'DRAFTER', sub: 'EAGLE-STYLE · c ≈ 0.05', labelAt: 'front', spec: 'THE DRAFTER: a cheap junior writer proposing γ tokens; c ≈ 0.05 of the target’s cost.' });
  const target = m.box({ x: -150, y: -180, w: 120, d: 100, h: 60, tone: 'mag', look: 'robot', label: 'TARGET 70B', sub: 'ONE PASS OVER ALL γ', spec: 'THE TARGET: one forward pass over all γ positions; checking 5 tokens costs about the same as generating 1, since decode is memory-bound.' });
  const SX = (i: number) => -300 + i * 62;
  const slots = Array.from({ length: 9 }, (_, i) => m.box({ x: SX(i), y: 70, w: 44, d: 44, h: 20, tone: 'grey', look: 'none', spec: `DRAFT POSITION ${i + 1}: accept with probability min(1, p_target / p_draft); at the first rejection sample a correction and stop.` }));
  const lane = m.box({ x: SX(4), y: 70, w: 560, d: 70, h: 1, tone: 'blue', glass: 0.12, shadow: false, look: 'none', label: 'OUTPUT TOKENS', sub: 'EXACTLY THE TARGET’S DISTRIBUTION', labelAt: 'front', spec: 'REJECTION SAMPLING keeps the output distribution exactly the target’s: quality unchanged.' });
  const SPK = 40;
  const speed = m.box({ x: 400, y: -160, w: 80, d: 80, h: 2.8 * SPK, tone: 'green', look: 'none', label: '≈ 2.8×', sub: 'SPEEDUP', spec: 'SPEEDUP ≈ expected tokens per pass / (1 + γ·c).' });
  const spC = card(k, m, { x: 280, y: 240, w: 400, h: 70, spec: 'expected tokens per target pass = (1 − α^(γ+1)) / (1 − α)' });
  const spL = rows(k, spC.g, -184, 28, 2, 22);
  st.add('spec', [drafter, target, ...slots, lane, speed], [spC]);
  const SCN: Record<string, [number, number, number, string, string[]]> = {
    chat: [0.8, 4, 2.8, 'CHAT · α = 0.8 · γ = 4', ['(1 − 0.8⁵) / 0.2 = 3.36 tokens per pass', 'cost 1 + 4 × 0.05 = 1.2 → ITL 40 → ~14 ms']],
    creative: [0.55, 4, 1.76, 'CREATIVE · α = 0.55 · γ = 4', ['(1 − 0.55⁵) / 0.45 = 2.11 tokens per pass', 'speedup ≈ 1.76×']],
    long: [0.55, 8, 1.58, 'CREATIVE · α = 0.55 · γ = 8', ['(1 − 0.55⁹) / 0.45 = 2.21 tokens, cost 1.4', 'worse: long drafts wasted at low acceptance']],
    batch: [0.8, 4, 1.1, 'SAME CHAT · BATCH 128', ['GPU already near compute-bound', 'enable speculation only below batch 32']],
  };
  let scn: keyof typeof SCN = 'chat';
  function drawSpec() {
    const [, g, sp, h, lines] = SCN[scn];
    slots.forEach((s, i) => {
      m.tone(s, 'grey');
      m.toggle(i <= g, s);
    });
    grow(speed, sp * SPK);
    m.setLabel(speed, `≈ ${sp}×`, 'SPEEDUP');
    m.tone(speed, sp >= 2 ? 'green' : sp >= 1.5 ? 'amber' : 'rose');
    say(spL, lines, sp >= 2 ? 'green' : 'amber');
    k.readout(h, `≈ ${sp}×`, scn === 'batch' ? 'MEASURED GAIN AT BATCH 128' : 'SPEEDUP OVER PLAIN DECODING', sp >= 2 ? 'green' : 'amber');
  }
  function pass() {
    const [a, g] = SCN[scn];
    slots.forEach((s) => m.tone(s, 'grey'));
    for (let i = 0; i < g; i++) clock.call(i * 0.15, () => route([drafter, slots[i]], 'cyan', 700, () => m.tone(slots[i], 'amber')));
    clock.call(g * 0.15 + 0.9, () => {
      for (let i = 0; i < g; i++) route([target, slots[i]], 'mag', 700);
    });
    clock.call(g * 0.15 + 2, () => {
      let i = 0;
      while (i < g && Math.random() < a) i++;
      for (let j = 0; j < i; j++) clock.call(j * 0.18, () => (m.tone(slots[j], 'green'), land(slots[j], 'green', 4)));
      clock.call(i * 0.18, () => {
        if (i < g) {
          m.tone(slots[i], 'rose');
          land(slots[i], 'rose', 8);
          k.readout('ONE TARGET PASS', `${i + 1} TOKENS`, `${i} ACCEPTED + 1 CORRECTION`, 'amber');
        } else {
          m.tone(slots[g], 'cyan');
          land(slots[g], 'cyan', 10);
          k.readout('ONE TARGET PASS', `${g + 1} TOKENS`, `ALL ${g} ACCEPTED + 1 BONUS TOKEN`, 'green');
        }
      });
    });
  }

  /* ================= 4 · distributed inference ================= */
  const NX = [-240, 220];
  const nodes = NX.map((x, n) => m.box({ x, y: -100, w: 340, d: 200, h: 3, tone: n ? 'mag' : 'blue', glass: 0.2, shadow: false, look: 'none', label: `NODE ${n + 1} · 8 × H100 80 GB`, sub: 'NVLINK 900 GB/S INSIDE', labelAt: 'front', spec: `NODE ${n + 1}: 8 × H100 80 GB joined by NVLink (900 GB/s).` }));
  const gpus = NX.flatMap((x, n) => Array.from({ length: 8 }, (_, i) => m.box({ x: x - 120 + (i % 4) * 80, y: -150 + Math.floor(i / 4) * 95, z0: 3, w: 50, d: 50, h: 34, tone: n ? 'mag' : 'blue', look: 'server', spec: `GPU ${n * 8 + i + 1} of 16: ~25 GB of FP8 weights each with TP=8 × PP=2, leaving ~45–50 GB for KV.` })));
  const ib = m.box({ x: -10, y: -100, w: 40, d: 40, h: 10, tone: 'amber', look: 'none', label: 'INFINIBAND', sub: '~50 GB/S PER LINK', spec: 'BETWEEN NODES: InfiniBand / RoCE at ~50 GB/s per link: fine for pipeline activations, too slow for per-layer all-reduces.' });
  const prompt = m.box({ x: -440, y: 160, w: 50, d: 44, h: 30, look: 'doc', label: '30K-TOKEN PROMPT', sub: 'RAG CONTEXT', labelAt: 'front', spec: 'A 30k-token RAG prompt: its prefill took ~2.5 s.' });
  const streamers = m.box({ x: 380, y: 160, w: 70, d: 60, h: 30, label: 'USERS', sub: '40 STREAMING', labelAt: 'front', spec: '40 STREAMING USERS whose decoding a co-located prefill freezes.' });
  const dT = m.trace([[-70, -100], [50, -100]], { dashed: true });
  st.add('dist', [...nodes, ...gpus, ib, prompt, streamers], [], [dT]);
  let layout: 'pp' | 'tp16' = 'pp';
  let disagg = false;
  function drawDist() {
    if (disagg) {
      m.setLabel(nodes[0], 'NODE 1 · PREFILL POOL', 'SIZED FOR TTFT');
      m.setLabel(nodes[1], 'NODE 2 · DECODE POOL', 'SIZED FOR ITL');
      k.readout('DISAGGREGATED PREFILL / DECODE', 'ITL P99 45 MS', 'KV OVER RDMA ≈ 7.7 GB PER REQUEST (FP8)', 'green');
    } else if (layout === 'pp') {
      m.setLabel(nodes[0], 'NODE 1 · TP=8 · PP STAGE 1', 'NVLINK 900 GB/S INSIDE');
      m.setLabel(nodes[1], 'NODE 2 · TP=8 · PP STAGE 2', 'NVLINK 900 GB/S INSIDE');
      k.readout('LLAMA-3.1-405B FP8 · ~405 GB', 'TP=8 × PP=2', '~25 GB WEIGHTS PER GPU · ~750 GB LEFT FOR KV', 'green');
    } else {
      m.setLabel(nodes[0], 'NODE 1 · TP=16', 'ALL-REDUCES CROSS NODES');
      m.setLabel(nodes[1], 'NODE 2 · TP=16', 'ALL-REDUCES CROSS NODES');
      k.readout('TP=16 ACROSS BOTH NODES', 'TENS OF MS PER TOKEN', '2 ALL-REDUCES × 126 LAYERS OVER ~50 GB/S', 'rose');
    }
    gpus.forEach((g, i) => m.tone(g, i < 8 ? (disagg ? 'amber' : 'blue') : disagg ? 'green' : layout === 'tp16' ? 'blue' : 'mag'));
  }
  function tokenStep() {
    if (disagg) return;
    if (layout === 'pp') {
      [0, 8].forEach((o) => [0, 1, 2, 3].forEach((i) => route([gpus[o + i], gpus[o + i + 4]], 'cyan', 700)));
      clock.call(0.4, () => route([gpus[3], ib, gpus[8]], 'amber', 500));
    } else for (let i = 0; i < 6; i++) clock.call(i * 0.12, () => route([gpus[i], ib, gpus[8 + i]], 'rose', 420));
  }
  function bigPrompt() {
    if (!disagg) {
      route([prompt, gpus[4]], 'amber', 520, () => {
        gpus.forEach((g) => land(g, 'amber', 3));
        route([gpus[12], streamers], 'rose', 300, () => land(streamers, 'rose', 16));
        k.readout('30K-TOKEN PREFILL · ~2.5 S', 'ITL 35 → 900 MS', 'DECODING FROZEN FOR 40 STREAMING USERS', 'rose');
      });
      return;
    }
    route([prompt, gpus[4]], 'amber', 520, () => {
      land(gpus[4], 'amber', 12);
      route([gpus[3], ib, gpus[8]], 'cyan', 380, () => route([gpus[12], streamers], 'green', 520, () => land(streamers, 'green', 12)));
      k.readout('PREFILL POOL → KV OVER RDMA', '≈ 7.7 GB', 'DECODE POOL KEEPS STREAMING · ITL P99 45 MS', 'green');
    });
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Prefill vs decode and the memory-bandwidth wall',
      body: '<p>A GPU is a huge kitchen (compute) fed by a narrow door (memory bandwidth). <b>Prefill</b> processes all prompt tokens at once: big GEMMs, compute-bound, it sets TTFT. <b>Decode</b> makes 1 token per sequence per step and must carry <i>every</i> weight through the door: bandwidth-bound, it sets ITL. Decode intensity ≈ batch size FLOP/byte; the H100 ridge is ≈ 295. So for decode: batch more sequences per weight read, or carry fewer bytes (FP8 / INT4, KV quantisation).</p><p>Llama-3.1-8B, 16.1 GB bf16, one H100 (3.35 TB/s). Batch 1: 4.8 ms floor → ≤ 208 tok/s. Batch 64 at 2k context: + 17.2 GB of KV → ~33 GB, ~10 ms → ≈ 6,400 tok/s. FP8 weights + KV: ~16.6 GB, ~5 ms → ~12,800 tok/s.</p>',
      try: () =>
        seg('cfg', 'Serving', [['b1', 'Batch 1 · bf16'], ['b64', 'Batch 64 · bf16'], ['fp8', 'Batch 64 · FP8']], cfg) +
        seg('ph', 'Phase', [['decode', 'Decode'], ['prefill', 'Prefill']], phase) +
        `<div class="pg-row">${button('step', 'Run a step', 'primary')}</div>`,
      onTry() {
        k.ui.seg('cfg', (v) => {
          k.finishBuild();
          cfg = v as typeof cfg;
          drawGpu();
          step();
        });
        k.ui.seg('ph', (v) => {
          k.finishBuild();
          phase = v as typeof phase;
          drawGpu();
          step();
        });
        k.ui.click('step', () => {
          k.finishBuild();
          step();
        });
      },
      enter() {
        cfg = 'b1';
        phase = 'decode';
        wts.H = 16.1 * GB;
        kvb.H = 17.2 * GB;
        tput.H = 208 * TPK;
      },
      build(t) {
        st.show(t, 'gpu', HOME, true);
        t.add(() => {
          drawGpu();
          step();
        }, 1.8);
        (['b64', 'fp8'] as const).forEach((c, i) =>
          t.add(() => {
            cfg = c;
            k.ui.mark('cfg', c);
            drawGpu();
            step();
          }, 4 + i * 2.4),
        );
      },
    },
    {
      title: 'The KV cache: size, paged blocks, prefix caching, FP8',
      body: '<p>The KV cache is the model’s short-term notes: each past token’s keys and values are kept, so a decode step only processes the newest token. Size = <b>layers × 2 × kv_heads × head_dim × bytes × tokens</b>: Llama-3-8B 128 KiB per token, 70B 320 KiB (fp16). <b>PagedAttention</b> stores it in fixed blocks with a block table; <b>prefix caching</b> keys blocks by a hash of all tokens up to them so a shared prompt is stored once; <b>FP8 KV</b> halves memory and decode reads.</p><p>70B in FP8 on 2 × H100 (160 GB): weights ≈ 71 GB, runtime ≈ 8 GB → ~81 GB for KV: ≈ 247k tokens in fp16 (30 users × 8k), ~494k in FP8 (60 users). A shared 3,000-token prompt (≈ 0.98 GB) cached once: TTFT ~650 → ~180 ms.</p>',
      try: () => seg('prec', 'KV precision', [['fp16', 'fp16 KV'], ['fp8', 'FP8 KV']], prec) + toggle('pfx', 'Prefix caching', pfx) + `<div class="pg-row">${button('req', 'New request', 'primary')}</div>`,
      onTry() {
        k.ui.seg('prec', (v) => {
          k.finishBuild();
          prec = v as typeof prec;
          drawKv();
        });
        k.ui.toggle('pfx', (v) => {
          k.finishBuild();
          pfx = v;
          drawKv();
          request();
        });
        k.ui.click('req', () => {
          k.finishBuild();
          request();
        });
      },
      enter() {
        prec = 'fp16';
        pfx = false;
        ttft.H = 650 * TTK;
      },
      build(t) {
        st.show(t, 'kv', P_KV);
        t.add(() => {
          drawKv();
          request();
        }, 1.8);
        t.add(() => {
          prec = 'fp8';
          k.ui.mark('prec', 'fp8');
          drawKv();
        }, 3.8);
        t.add(() => {
          pfx = true;
          const box = k.ui.el<HTMLInputElement>('pfx');
          if (box) box.checked = true;
          drawKv();
          request();
        }, 5.6);
      },
    },
    {
      title: 'Speculative decoding: draft, then verify in one pass',
      body: '<p>A junior writer drafts the next few words; a senior editor checks them all in one glance, keeps the correct prefix and fixes the first wrong word. A cheap <b>drafter</b> proposes γ tokens; the <b>target</b> runs one forward pass over all of them; each is accepted with probability min(1, p_target / p_draft), the first rejection gets a correction, and if all pass a <b>bonus token</b> comes free. The output distribution is exactly the target’s. Expected tokens per pass = (1 − α^(γ+1)) / (1 − α); speedup ≈ that / (1 + γ·c).</p><p>70B target, EAGLE-style drafter, c ≈ 0.05, γ = 4. Chat (α = 0.8): 3.36 tokens per pass, ≈ 2.8× (ITL 40 → ~14 ms). Creative (α = 0.55): ≈ 1.76×; γ = 8 there: 1.58×. At batch 128 the gain fell to ~1.1×.</p>',
      try: () => seg('scn', 'Traffic', [['chat', 'Chat α 0.8'], ['creative', 'Creative α 0.55'], ['long', 'Creative γ 8'], ['batch', 'Batch 128']], scn) + `<div class="pg-row">${button('pass', 'Run a pass', 'primary')}</div>`,
      onTry() {
        k.ui.seg('scn', (v) => {
          k.finishBuild();
          scn = v as typeof scn;
          m.clear();
          drawSpec();
          pass();
        });
        k.ui.click('pass', () => {
          k.finishBuild();
          m.clear();
          drawSpec();
          pass();
        });
      },
      enter() {
        scn = 'chat';
        speed.H = 2.8 * SPK;
      },
      build(t) {
        st.show(t, 'spec', P_SPEC);
        t.add(() => {
          drawSpec();
          pass();
        }, 1.8);
      },
    },
    {
      title: 'Distributed inference: TP, PP, EP and disaggregated prefill/decode',
      body: '<p>When one GPU cannot hold or serve a model fast enough, split the work. <b>Tensor parallel</b>: several chefs cut the same onion (2 all-reduces per layer, keep it inside an NVLink node, TP ≤ 8). <b>Pipeline parallel</b>: an assembly line of layer stages across nodes. <b>Expert parallel</b>: each order to its specialist (MoE). Replicas first; split only when the model or its KV does not fit. <b>Disaggregation</b> runs separate prefill and decode pools and ships the KV cache between them.</p><p>405B in FP8 (~405 GB) on 2 nodes of 8 × H100: TP=8 inside, PP=2 across, ~25 GB of weights per GPU. TP=16 would put the all-reduces on ~50 GB/s InfiniBand: tens of ms per token. A 30k-token prefill (~2.5 s) froze 40 streaming users (ITL 35 → 900 ms); disaggregated, with ~7.7 GB of KV over RDMA, ITL p99 was 45 ms.</p>',
      try: () =>
        seg('lay', 'Layout', [['pp', 'TP=8 × PP=2'], ['tp16', 'TP=16 across nodes']], layout) +
        toggle('dis', 'Disaggregate prefill / decode', disagg) +
        `<div class="pg-row">${button('big', 'Send a 30k-token prompt', 'primary')}${button('tok', 'Decode a token')}</div>`,
      onTry() {
        k.ui.seg('lay', (v) => {
          k.finishBuild();
          layout = v as typeof layout;
          drawDist();
          tokenStep();
        });
        k.ui.toggle('dis', (v) => {
          k.finishBuild();
          disagg = v;
          drawDist();
        });
        k.ui.click('big', () => {
          k.finishBuild();
          bigPrompt();
        });
        k.ui.click('tok', () => {
          k.finishBuild();
          tokenStep();
        });
      },
      enter() {
        layout = 'pp';
        disagg = false;
      },
      build(t) {
        st.show(t, 'dist', P_DIST);
        m.drawTrace(t, 1.2, true, dT);
        t.add(() => {
          drawDist();
          tokenStep();
        }, 1.8);
        t.add(bigPrompt, 3.6);
        t.add(() => {
          disagg = true;
          drawDist();
          bigPrompt();
        }, 6.4);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      cfg = 'b1';
      phase = 'decode';
      prec = 'fp16';
      pfx = false;
      scn = 'chat';
      layout = 'pp';
      disagg = false;
    },
  };
}

const script: TopicScript = {
  marks: ['Bandwidth wall', 'KV cache', 'Speculative', 'Distributed'],
  label:
    'A 3D model of LLM inference optimization on a plinth: HBM holding weights and KV cache feeding tensor cores through a narrow bandwidth door beside a grid of sequences and a throughput tower; a GPU memory tower and a pool of paged KV blocks with a shared prefix and a TTFT tower; a drafter and a target model verifying a row of drafted tokens beside a speedup tower; and two 8-GPU nodes joined by InfiniBand with a long prompt and streaming users',
  titleBlock: { title: 'INFERENCE · THE GPU KITCHEN', drawing: 'DRAWING I.01 · GENAI.LEARN', scale: '1 PACKET = 1 TRANSFER · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
