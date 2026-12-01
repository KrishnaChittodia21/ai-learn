// Open-Source & Local LLMs playground: "The model garage", one station per Learn section on one plinth.
// 1 choosing: the open-weights families on a shelf, a bank's three candidates through the licence, hardware and own-eval
// gates under one H100's 80 GB; 2 local runtimes: an app calling Ollama, llama-server or LM Studio on localhost, a 16 GB
// GPU with the model and its KV cache, and a 6,500-token prompt cut to the context window; 3 quantisation: Llama-3.1-70B's
// weights in BF16, FP8, AWQ, Q4_K_M and Q2_K moving between the hardware that holds them.
// Every number on the sheet is the section's own (its text or worked example).
import { hint, seg } from '../engine/controls';
import { hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10, cy: 360 };
const P_LOC: Pose = { az: -0.14, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_QZ: Pose = { az: -0.12, el: 0.56, zoom: 0.84, fx: 0, fy: 0, cy: 370 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE MODEL GARAGE · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const grow = (o: Prism, h: number, animate: boolean) => {
    o.H = Math.max(1, h);
    if (animate) clock.to(o, { h: o.H, duration: 0.7, ease: 'power3.inOut' });
    else if (o.alpha > 0.5) o.h = o.H;
  };

  /* ================= 1 · choosing open weights ================= */
  const FAM: [string, string][] = [
    ['LLAMA', 'Llama (Meta): dense 1B–405B; Llama 4 MoE. Llama Community Licence: commercial OK, >700M MAU needs a separate licence, attribution, acceptable-use policy.'],
    ['QWEN', 'Qwen (Alibaba): dense 0.6B–32B, MoE. Apache 2.0 for most; some flagships custom.'],
    ['MISTRAL', 'Mistral: Small / Mixtral / Large. Apache 2.0 for open models; some research licences.'],
    ['GEMMA', 'Gemma (Google): 1B–27B, multimodal. Gemma Terms of Use for earlier generations.'],
    ['DEEPSEEK', 'DeepSeek: V3 / R1 671B MoE (37B active), distilled small models. MIT.'],
    ['GPT-OSS', 'gpt-oss (OpenAI): 120B and 20B MoE. Apache 2.0.'],
  ];
  const fams = FAM.map(([n, s], i) => m.box({ x: -450 + i * 160, y: -200, w: 70, d: 50, h: 22, tone: 'grey', look: 'none', label: n, spec: `${s} Verify the licence per release.` }));
  const bank = m.box({ x: -470, y: 90, w: 70, d: 60, h: 30, look: 'people', label: 'BANK', sub: '3,000 EMPLOYEES', labelAt: 'front', spec: 'A EUROPEAN BANK: on-prem assistant for 3,000 employees, no data to third parties, budget 2 × H100 80 GB.' });
  const GATES = ['LICENCE', 'HARDWARE', 'OWN EVAL'];
  const gates = GATES.map((n, i) => m.prism({ x: -300 + i * 110, y: 90, base: hex(30), h: 22, tone: 'grey', look: 'none', label: n, labelAt: i % 2 ? 'top' : 'front', spec: ['LICENCE FILTER: Apache / MIT / custom? MAU caps, acceptable-use policy, EU restrictions.', 'HARDWARE FIT: memory = params × bytes (+ KV). MoE needs ALL experts in memory.', 'YOUR OWN EVAL, at the quantisation you will actually serve. Then pin the exact revision (commit sha).'][i] }));
  const CAND: [string, string, number, number, string][] = [
    // name, short, FP8 GB, own eval %, licence verdict
    ['LLAMA-4-SCOUT', 'SCOUT', 109, 85, 'EXTRA REVIEW'],
    ['QWEN3-32B', 'QWEN3-32B', 32, 84, 'APACHE 2.0'],
    ['GPT-OSS-120B', 'GPT-OSS', 65, 87, 'APACHE 2.0'],
  ];
  const cands = CAND.map(([n], i) => m.box({ x: 90 + i * 150, y: 100, w: 70, d: 70, h: 1, tone: 'blue', look: 'none', spec: `${n}: ${['109B MoE, 17B active', 'dense, Apache 2.0', 'MoE, Apache 2.0, ships MXFP4 for its MoE weights'][i]}.` }));
  const MK = 1.15; // height per GB
  const h100 = m.box({ x: 240, y: 100, z0: 80 * MK, w: 420, d: 120, h: 2, tone: 'amber', glass: 0.25, look: 'none', shadow: false, label: 'ONE H100 · 80 GB', labelAt: 'side', spec: 'ONE H100 80 GB: the decision runs gpt-oss-120b on one H100 per replica, two replicas for HA.' });
  st.add('pick', [...fams, bank, ...gates, ...cands]);
  st.add('pick-cap', [h100]);
  let gate = 2;
  function drawPick(animate: boolean) {
    gates.forEach((g, i) => m.tone(g, i === gate ? 'amber' : i < gate ? 'green' : 'grey'));
    CAND.forEach(([, s, gb, ev, lic], i) => {
      if (gate === 0) {
        grow(cands[i], 30, animate);
        m.setLabel(cands[i], lic, s);
        m.tone(cands[i], i ? 'green' : 'amber');
      } else if (gate === 1) {
        grow(cands[i], gb * MK, animate);
        m.setLabel(cands[i], `${gb} GB`, s);
        m.tone(cands[i], gb <= 80 ? 'blue' : 'rose');
      } else {
        grow(cands[i], (ev - 70) * 6, animate);
        m.setLabel(cands[i], `${ev}%`, s);
        m.tone(cands[i], i === 2 ? 'green' : i === 1 ? 'cyan' : 'grey');
      }
      cands[i].lift = gate === 2 && i === 2 ? 12 : 0;
    });
    fams.forEach((f, i) => m.tone(f, [0, 1, 5].includes(i) ? 'blue' : 'grey'));
    const rd: [string, string, string, Color][] = [
      ['1 · LICENCE FILTER', 'APACHE 2.0 PASSES', 'LEGAL FLAGS LLAMA’S ACCEPTABLE-USE POLICY AND EU MULTIMODAL RESTRICTIONS FOR EXTRA REVIEW', 'amber'],
      ['2 · HARDWARE FIT · FP8', 'SCOUT 109 GB', 'QWEN3-32B ≈ 32 GB · GPT-OSS-120B ≈ 65 GB · MOE NEEDS ALL EXPERTS IN MEMORY', 'blue'],
      ['3 · OWN EVAL · 400 INTERNAL Q&A WITH RAG', 'GPT-OSS-120B 87%', 'ONE H100 PER REPLICA, TWO REPLICAS · QWEN3-32B AS THE FALLBACK', 'green'],
    ];
    k.readout(...rd[gate]);
  }
  function runPick() {
    route([bank, gates[0], ...gates.slice(1, gate + 1)], 'amber', 560, () => land(gates[gate], 'amber', 10));
    clock.call(1, () => cands.forEach((c, i) => clock.call(i * 0.2, () => land(c, gate === 2 && i === 2 ? 'green' : 'blue', 8))));
  }

  /* ================= 2 · local runtimes ================= */
  const app = m.box({ x: -470, y: -60, w: 80, d: 60, h: 40, look: 'laptop', label: 'YOUR APP', sub: 'OPENAI SDK', labelAt: 'front', spec: 'YOUR APP: OpenAI-SDK code; only the base URL changes (from env).' });
  const RTS: [string, string, string][] = [
    ['OLLAMA', ':11434/v1', 'Ollama: native + OpenAI-compatible /v1. Pulls GGUF models; Modelfile for params; OLLAMA_KEEP_ALIVE keeps models warm.'],
    ['LLAMA-SERVER', ':8080/v1', 'llama.cpp llama-server: the engine under many tools. Flags: -ngl GPU offload, -c context, -np parallel slots.'],
    ['LM STUDIO', ':1234/v1', 'LM Studio: desktop GUI, GGUF and MLX (Apple) backends.'],
  ];
  const rts = RTS.map(([n, p, s], i) => m.box({ x: -260 + i * 170, y: -190, w: 90, d: 60, h: 30, tone: 'grey', look: 'none', label: n, sub: p, spec: s }));
  const VK = 9; // height per GB of VRAM
  const vram = m.box({ x: 250, y: 0, w: 200, d: 180, h: 16 * VK, tone: 'blue', glass: 0.12, look: 'none', label: 'LAPTOP GPU · 16 GB', spec: 'A 16 GB LAPTOP GPU: fully on GPU or it is slow.' });
  const model = m.box({ x: 250, y: 0, w: 150, d: 130, h: 5.2 * VK, tone: 'mag', look: 'none', shadow: false, spec: 'qwen3:8b, Q4_K_M, ~5.2 GB of weights.' });
  const kv = m.box({ x: 250, y: 0, z0: 5.2 * VK, w: 150, d: 130, h: 1, tone: 'cyan', look: 'none', shadow: false, spec: 'KV CACHE: Qwen3-8B, 36 layers × 2 × 8 KV heads × 128 × 2 B ≈ 144 KB per token.' });
  const cpu = m.box({ x: 470, y: 120, w: 70, d: 70, h: 24, tone: 'grey', look: 'none', label: 'CPU', labelAt: 'front', spec: 'CPU: layers that spill here run 5–20× slower.' });
  const spill = m.box({ x: 470, y: 120, z0: 24, w: 54, d: 54, h: 40, tone: 'mag', look: 'none', shadow: false, spec: 'AN OVERSIZED 32B MODEL partially offloaded to the CPU (ollama ps shows the split).' });
  const CH = 13; // 500-token chunks of the 6,500-token prompt
  const chunks = Array.from({ length: CH }, (_, i) => m.box({ x: -450 + i * 44, y: 200, w: 36, d: 40, h: 10, tone: 'cyan', look: 'none', shadow: false, spec: `PROMPT TOKENS ${i * 500 + 1}–${(i + 1) * 500} of the 6,500-token RAG prompt.` }));
  const chLbl = m.box({ x: -186, y: 250, w: 4, d: 4, h: 1, tone: 'grey', look: 'none', shadow: false, label: '6,500-TOKEN RAG PROMPT', labelAt: 'front', spec: 'THE RAG APP’S PROMPT: retrieved documents first, then the question.' });
  st.add('loc', [app, ...rts, vram, model, kv, cpu, ...chunks, chLbl]);
  st.add('loc-x', [spill]);
  let ctx: '4k' | '16k' = '16k';
  let big = false;
  let rtSel = 0;
  function drawLoc(animate: boolean) {
    const short = ctx === '4k';
    const cut = short ? Math.ceil((6500 - 4096) / 500) : 0;
    chunks.forEach((c, i) => m.tone(c, i < cut ? 'grey' : 'cyan'));
    grow(kv, short ? 0.5 * VK : 2.3 * VK, animate);
    m.setLabel(kv, short ? 'KV · 4,096' : 'KV · 16,384', short ? '' : '+1.8 GB');
    rts.forEach((r, i) => m.tone(r, i === rtSel ? 'amber' : 'grey'));
    m.tone(model, big ? 'rose' : 'mag');
    if (animate) m.toggle(big, spill);
    const speed = big ? '~9 TOKENS/S' : '~70 TOKENS/S';
    k.readout(
      short ? 'CONTEXT 4,096 · PROMPT 6,500' : 'num_ctx: 16384',
      short ? 'GROUNDING 41%' : 'GROUNDING 88%',
      `${short ? 'TRUNCATED FROM THE FRONT: THE DOCUMENTS ARE DROPPED' : 'STILL FITS FULLY ON GPU'} · ${big ? 'OVERSIZED 32B, PARTLY ON CPU' : 'QWEN3:8B ON GPU'} ${speed}`,
      short || big ? 'rose' : 'green',
    );
  }
  function ask() {
    const rt = rts[rtSel];
    const firstKept = ctx === '4k' ? Math.ceil((6500 - 4096) / 500) : 0;
    route([app, rt, model], 'amber', 560, () => land(model, 'mag', 10));
    chunks.forEach((c, i) => {
      if (i < firstKept) clock.call(i * 0.05, () => land(c, 'rose', 4));
      else if (i % 3 === 0) clock.call(0.3 + i * 0.05, () => route([c, kv], 'cyan', 700));
    });
    if (big) clock.call(1, () => route([model, spill], 'rose', 300));
    clock.call(1.6, () => route([model, rt, app], ctx === '4k' || big ? 'rose' : 'green', big ? 260 : 620));
  }

  /* ================= 3 · quantisation ================= */
  const QK = 0.9; // height per GB
  const HW: [string, number, number][] = [
    ['2 × H100 80 GB', 160, -380],
    ['1 × H100 80 GB', 80, -160],
    ['L40S 48 GB', 48, 40],
    ['64 GB MAC', 64, 230],
  ];
  const hws = HW.map(([n, gb, x]) => m.box({ x, y: -40, w: 150, d: 150, h: gb * QK, tone: 'blue', glass: 0.12, look: 'none', label: n, labelAt: 'front', spec: `${n}: ${gb} GB.` }));
  type F = 'bf16' | 'fp8' | 'awq' | 'q4' | 'q2';
  const FMT: Record<F, [string, number, number, number, string]> = {
    // name, GB, bits/weight, hardware index (-1: rejected), note
    bf16: ['BF16', 141, 16, 0, '70.6e9 × 2 = 141 GB → 2 × H100 80 GB'],
    fp8: ['FP8', 71, 8, 1, '1 × H100, ~7 GB left for KV (≈ 22k tokens, ~45k with FP8 KV)'],
    awq: ['AWQ 4-BIT', 37.5, 4.25, 2, '70.6e9 × 4.25 / 8 ≈ 37.5 GB → L40S with ~9 GB for KV'],
    q4: ['GGUF Q4_K_M', 42.8, 4.85, 3, '≈ 42.8 GB → a 64 GB Mac with a 16k context'],
    q2: ['GGUF Q2_K', 25, 2.6, -1, 'SQL EVAL 81% (Q4_K_M) → 62%: REJECTED'],
  };
  const weights = m.box({ x: -380, y: -40, w: 100, d: 100, h: 1, tone: 'mag', look: 'none', shadow: false, depthBias: 10, spec: 'LLAMA-3.1-70B WEIGHTS (70.6B params): GB ≈ params × bits / 8, plus KV cache and ~1–2 GB overhead.' });
  const W3 = ['0.0213', '-0.4410', '0.1022']; // the section's first three bf16 weights
  const bits = Array.from({ length: 8 }, (_, i) => m.box({ x: -420 + i * 60, y: 200, w: 40, d: 40, h: 1, tone: 'cyan', look: 'none', shadow: false, spec: i < 3 ? `WEIGHT ${W3[i]} (bf16) → an int code × a group scale at 4-bit.` : 'A WEIGHT in the same group of 32–128 sharing one scale.' }));
  const bitsLbl = m.box({ x: -210, y: 250, w: 4, d: 4, h: 1, tone: 'grey', look: 'none', shadow: false, label: 'BITS PER WEIGHT', labelAt: 'front', spec: 'Decode speed ~ memory bandwidth / bytes of weights read per token.' });
  st.add('qz', [...hws, weights, ...bits, bitsLbl]);
  let fmt: F = 'q4';
  function drawQz(animate: boolean) {
    const [n, gb, b, hi, note] = FMT[fmt];
    const x = hi < 0 ? 430 : HW[hi][2];
    if (animate) clock.to(weights, { x, duration: 0.8, ease: 'power3.inOut' });
    else weights.x = x;
    grow(weights, gb * QK, animate);
    m.setLabel(weights, `${gb} GB`, n);
    m.tone(weights, hi < 0 ? 'rose' : 'mag');
    hws.forEach((h, i) => m.tone(h, i === hi ? 'green' : 'blue'));
    bits.forEach((o) => {
      grow(o, b * 5, animate);
      m.tone(o, b >= 8 ? 'cyan' : b >= 4 ? 'amber' : 'rose');
    });
    m.setLabel(bits[0], `${b}`);
    const q = b >= 8 ? '8-BIT ≈ LOSSLESS' : b >= 4 ? 'GOOD 4-BIT ≈ −1–3% ON TYPICAL BENCHMARKS' : '≤ 3 BITS DEGRADES SHARPLY: MATH, CODE, LONG CONTEXT';
    k.readout(`LLAMA-3.1-70B · ${n} · ~${b} BITS/WEIGHT`, `${gb} GB`, `${note} · ${q}`, hi < 0 ? 'rose' : b >= 8 ? 'green' : 'amber');
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Open weights: families, licences and how to choose',
      body: '<p>An open-weights model is buying a car instead of taking taxis: you own the running costs and can park it anywhere, but the <b>licence</b> still says where you may drive. Most “open” LLMs publish weights, not data or recipe; the OSI definition also needs those. Choose by <b>licence</b>, then <b>hardware</b> (params × bytes; MoE needs <i>all</i> experts in memory), a shortlist, then <b>your own eval</b> at the quantisation you will serve.</p><p>A bank: on-prem, 2 × H100. At FP8, Scout ≈ 109 GB, Qwen3-32B ≈ 32 GB, gpt-oss-120b ≈ 65 GB. Own eval: 85%, 84%, <b>87%</b>. Decision: gpt-oss-120b, one H100 per replica; Qwen3-32B as fallback.</p>',
      try: () => seg('gate', 'Gate', GATES.map((g, i) => [String(i), g.toLowerCase()] as [string, string]), String(gate)) + hint('Hover the shelf: each family’s licence. Pin the exact revision you pick.'),
      onTry() {
        k.ui.seg('gate', (v) => {
          k.finishBuild();
          gate = +v;
          m.clear();
          m.toggle(gate === 1, h100);
          drawPick(true);
          runPick();
        });
      },
      enter() {
        gate = 2;
      },
      build(t) {
        gate = 0;
        drawPick(false);
        st.show(t, 'pick', HOME, true);
        t.add(runPick, 2.2);
        t.add(() => {
          gate = 1;
          k.ui.mark('gate', '1');
          drawPick(true);
          runPick();
        }, 4);
        m.raise(t, 4.2, h100);
        m.lower(t, 6.8, h100);
        t.add(() => {
          gate = 2;
          k.ui.mark('gate', '2');
          drawPick(true);
          runPick();
        }, 7);
      },
    },
    {
      title: 'Local runtimes: Ollama, llama.cpp and LM Studio',
      body: '<p>Local runtimes are Docker for models: one command pulls a quantised model and serves an <b>OpenAI-compatible API on localhost</b>; your SDK code only changes the base URL. Ollama <code>:11434</code>, llama-server <code>:8080</code>, LM Studio <code>:1234</code>, all with <code>/v1</code>. What bites: Ollama’s default context is only a few thousand tokens and longer prompts are <b>silently truncated</b>; a model that spills out of VRAM runs 5–20× slower.</p><p><code>qwen3:8b</code> (~5.2 GB) on a 16 GB laptop GPU, 6,500-token RAG prompts, a 4,096 context: documents cut from the front, grounding <b>41%</b>. <code>num_ctx: 16384</code> adds ~1.8 GB of KV cache, still on GPU: <b>88%</b>, ~70 tokens/s (vs ~9 for an oversized, offloaded 32B).</p>',
      try: () =>
        seg('rt', 'Runtime', RTS.map(([n], i) => [String(i), n === 'LLAMA-SERVER' ? 'llama-server' : n === 'LM STUDIO' ? 'LM Studio' : 'Ollama'] as [string, string]), String(rtSel)) +
        seg('ctx', 'Context', [['4k', '4,096 (default)'], ['16k', 'num_ctx 16384']], ctx) +
        seg('mdl', 'Model', [['8b', 'qwen3:8b on GPU'], ['32b', 'Oversized 32B']], big ? '32b' : '8b'),
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          drawLoc(true);
          clock.call(0.5, ask);
        };
        k.ui.seg('rt', (v) => {
          rtSel = +v;
          go();
        });
        k.ui.seg('ctx', (v) => {
          ctx = v as typeof ctx;
          go();
        });
        k.ui.seg('mdl', (v) => {
          big = v === '32b';
          go();
        });
      },
      enter() {
        ctx = '16k';
        big = false;
        rtSel = 0;
      },
      build(t) {
        ctx = '4k';
        drawLoc(false);
        st.show(t, 'loc', P_LOC);
        t.add(ask, 1.8);
        t.add(() => {
          m.clear();
          ctx = '16k';
          k.ui.mark('ctx', '16k');
          drawLoc(true);
        }, 4.6);
        t.add(ask, 5.2);
      },
    },
    {
      title: 'Quantization: fewer bits per weight, with the memory maths',
      body: '<p>Quantisation is saving a photo as a good JPEG: fewer bits per weight, a small loss in fidelity, a file 2–4× smaller that also runs faster, because decoding is limited by how fast weights stream from memory. <code>GB ≈ params × bits / 8</code>, plus KV cache and ~1–2 GB. GGUF for local, AWQ / GPTQ 4-bit for GPU servers, FP8 on H100-class.</p><p>Llama-3.1-70B: BF16 <b>141 GB</b> (2 × H100), FP8 <b>71 GB</b> (1 × H100), AWQ 4-bit <b>37.5 GB</b> (L40S 48 GB), Q4_K_M <b>42.8 GB</b> (64 GB Mac). Q2_K ≈ 25 GB, but SQL exact-match fell from 81% to 62%: rejected.</p>',
      try: () => seg('fmt', 'Format', (Object.keys(FMT) as F[]).map((f) => [f, FMT[f][0].replace('GGUF ', '').replace(' 4-BIT', '')] as [string, string]), fmt) + hint('A larger model at 4-bit usually beats a smaller one at 16-bit with the same memory.'),
      onTry() {
        k.ui.seg('fmt', (v) => {
          k.finishBuild();
          fmt = v as F;
          m.clear();
          drawQz(true);
          clock.call(0.8, () => land(weights, FMT[fmt][3] < 0 ? 'rose' : 'green', 14));
        });
      },
      enter() {
        fmt = 'q4';
      },
      build(t) {
        fmt = 'bf16';
        drawQz(false);
        st.show(t, 'qz', P_QZ);
        (['fp8', 'awq', 'q4'] as F[]).forEach((f, i) =>
          t.add(() => {
            fmt = f;
            k.ui.mark('fmt', f);
            drawQz(true);
            clock.call(0.8, () => land(weights, 'green', 10));
          }, 2.4 + i * 2),
        );
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      gate = 2;
      ctx = '16k';
      big = false;
      rtSel = 0;
      fmt = 'q4';
    },
  };
}

const script: TopicScript = {
  marks: ['Choosing', 'Local runtimes', 'Quantization'],
  label:
    'A 3D model of open-weights LLMs on a plinth: a shelf of model families, a bank and three candidate models passing licence, hardware and own-evaluation gates under one H100’s 80 GB; an app calling local runtimes on localhost, a 16 GB GPU holding the model and its KV cache, and a 6,500-token prompt cut to the context window; and a 70B model’s weight block moving between hardware boxes as it is quantised, with a row of bits-per-weight cubes',
  titleBlock: { title: 'OPEN & LOCAL LLMS · THE GARAGE', drawing: 'DRAWING O.05 · GENAI.LEARN', scale: '1 TOWER UNIT = 1 GB · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
