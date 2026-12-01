// Fine-Tuning playground: "The training bench", one station per Learn section on one plinth.
// 1 when to tune: a failure forks to RAG ("didn't know") or prompt → data check → SFT ("did it wrong"), with the support
// team's accuracy, template and prompt-size towers; 2 SFT: a 410-token conversation whose labels are masked to the
// assistant, and packing that shrinks the steps per epoch; 3 LoRA: a frozen W beside thin A and B planks, the target
// modules and merging; 4 QLoRA: an RTX 4090's 24 GB with the bf16-LoRA and QLoRA memory stacks, and the 8B / 70B table;
// 5 PEFT: one base model with adapter slots fed from 120 adapters in CPU RAM, against 24 GPUs of merged copies.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, toggle } from '../engine/controls';
import { hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_SFT: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_LORA: Pose = { az: -0.2, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_Q: Pose = { az: -0.14, el: 0.56, zoom: 0.84, fx: 0, fy: 0, cy: 370 };
const P_PEFT: Pose = { az: -0.16, el: 0.64, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE TRAINING BENCH · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const grow = (o: Prism, h: number, animate: boolean) => {
    o.H = Math.max(1, h);
    if (animate) clock.to(o, { h: o.H, duration: 0.7, ease: 'power3.inOut' });
    else if (o.alpha > 0.5) o.h = o.H;
  };
  /** a try-it switch follows a state the build changed (a no-op once its panel is gone) */
  const check = (id: string, v: boolean) => k.ui.all<HTMLInputElement>(`#pg-${id}`).forEach((i) => (i.checked = v));
  /** move a part's floor (stacked layers) */
  const lift0 = (o: Prism, z0: number, animate: boolean) => {
    if (animate) clock.to(o, { z0, duration: 0.7, ease: 'power3.inOut' });
    else o.z0 = z0;
  };

  /* ================= 1 · when to change the weights ================= */
  const fail = m.prism({ x: -460, y: -20, base: hex(44), h: 30, tone: 'mag', look: 'none', label: 'FAILURE', labelAt: 'front', spec: 'IS THE FAILURE “didn’t KNOW” or “didn’t DO it right”?' });
  const rag = m.box({ x: -220, y: -170, w: 100, d: 70, h: 34, tone: 'cyan', look: 'db', label: 'RAG / TOOLS', sub: 'FRESH, CITABLE', spec: 'DIDN’T KNOW → RAG, tools or search: facts change and need citations. Fine-tuning is a poor way to inject knowledge.' });
  const prompt = m.box({ x: -240, y: 120, w: 100, d: 70, h: 26, tone: 'blue', look: 'none', label: 'PROMPT', sub: '+ 3–5 EXAMPLES', spec: 'DID IT WRONG → first a strong prompt with 3–5 examples and an eval set of 100–300 cases.' });
  const data = m.prism({ x: -50, y: 120, base: hex(44), h: 28, tone: 'amber', look: 'none', label: '≥ 500–1,000', sub: 'CLEAN EXAMPLES?', labelAt: 'front', spec: 'STILL BELOW TARGET? Fine-tune only with ≥ 500–1,000 high-quality examples and an eval set (LIMA: 1,000 curated examples carry a lot of style). No: collect or synthesise data first.' });
  const sft = m.box({ x: 140, y: 120, w: 100, d: 70, h: 34, tone: 'green', look: 'none', label: 'SFT / LORA', spec: 'SFT / LoRA / QLoRA: bakes in behaviour (format, tone, style), shorter prompts.' });
  const TW: [string, string][] = [
    ['FACTS', 'correct on the 200-question policy eval'],
    ['TEMPLATE', '4-part template adherence (greeting, decision, policy clause id, next step)'],
    ['PROMPT', 'prompt size in tokens'],
  ];
  const tw = TW.map(([n, s], i) => m.box({ x: 300 + i * 110, y: -60, w: 64, d: 64, h: 1, tone: 'blue', look: 'none', spec: `${n}: ${s}.` }));
  st.add('when', [fail, rag, prompt, data, sft, ...tw]);
  let useRag = true;
  let useLora = true;
  let failKind: 'know' | 'do' = 'do';
  function drawWhen(animate: boolean) {
    const v = [useRag ? 93 : 71, useLora ? 98 : 82];
    v.forEach((p, i) => {
      grow(tw[i], p * 1.6, animate);
      m.setLabel(tw[i], `${p}%`, TW[i][0]);
      m.tone(tw[i], p > 90 ? 'green' : 'amber');
    });
    grow(tw[2], (useLora ? 150 : 1200) * 0.1, animate);
    m.setLabel(tw[2], useLora ? '150' : '1,200', 'PROMPT TOK');
    m.tone(tw[2], useLora ? 'green' : 'amber');
    m.tone(rag, useRag ? 'cyan' : 'grey');
    m.tone(sft, useLora ? 'green' : 'grey');
    const both = useRag && useLora;
    k.readout(both ? 'FINAL DESIGN' : 'SUPPORT BOT · 2026 REFUND POLICY', both ? 'RAG + LORA' : `${useRag ? 'RAG' : 'NO RAG'} · ${useLora ? 'LORA' : 'NO FINE-TUNE'}`, both ? 'RAG FOR THE POLICY FACTS (THEY CHANGE QUARTERLY) · LORA FOR THE FORMAT · ~8× CHEAPER PER REQUEST' : 'FACTS: “DIDN’T KNOW” → RAG · FORMAT: “DID IT WRONG” → FINE-TUNE', both ? 'green' : 'amber');
  }
  function sendFail() {
    if (failKind === 'know') route([fail, rag], 'cyan', 560, () => land(rag, 'cyan', 12));
    else route([fail, prompt, data, sft], 'green', 560, () => land(sft, 'green', 12));
  }

  /* ================= 2 · SFT ================= */
  const SEG: [string, number, string][] = [
    ['SYSTEM', 60, 'the system prompt, 60 tokens'],
    ['USER', 110, 'the user turn, 110 tokens'],
    ['ASSISTANT', 240, 'the perfect reply, 240 tokens: the only tokens that should teach'],
  ];
  let sx = -470;
  const segs = SEG.map(([n, w, s]) => {
    const o = m.box({ x: sx + w, y: -140, w: w * 2 - 6, d: 70, h: 22, tone: n === 'ASSISTANT' ? 'green' : 'blue', look: 'none', label: n, spec: `${n}: ${s}. Rendered with the model’s own chat template.` });
    sx += w * 2;
    return o;
  });
  const loss = m.prism({ x: -60, y: 110, base: hex(50), h: 30, tone: 'amber', look: 'none', label: 'CROSS-ENTROPY', labelAt: 'front', spec: 'THE LOSS: minimise surprise on the perfect reply. Labels are −100 wherever the loss is masked.' });
  const lossBeams = segs.map((s) => m.beam(() => [s.x, s.y, s.h + 4], () => [loss.x, loss.y, loss.h + 4], 'amber'));
  const batches = Array.from({ length: 25 }, (_, i) => m.box({ x: -470 + (i % 13) * 40, y: 200 + Math.floor(i / 13) * 40, w: 30, d: 30, h: 10, tone: 'cyan', look: 'none', shadow: false, spec: 'ONE TILE = 15 OPTIMISER STEPS (batch 8).' }));
  const em = m.box({ x: 420, y: 80, w: 70, d: 70, h: 1, tone: 'green', look: 'none', spec: 'EXACT-MATCH JSON on a 3,000-example extraction task.' });
  st.add('sft', [...segs, loss, ...batches, em], [], lossBeams);
  let mask = true;
  let pack = true;
  function drawSft(animate: boolean) {
    segs.forEach((o, i) => {
      const off = mask && i < 2;
      m.tone(o, off ? 'grey' : i === 2 ? 'green' : 'blue');
      m.setLabel(o, SEG[i][0], off ? 'LABELS −100' : `${SEG[i][1]} TOKENS`);
      lossBeams[i].on = off ? 0 : 1;
    });
    grow(em, (mask ? 94 : 88) * 1.6, animate);
    m.setLabel(em, mask ? '94%' : '88%', 'EXACT MATCH');
    batches.forEach((o, i) => {
      const show = pack ? i < 5 : true;
      if (animate) m.toggle(show, o);
      else if (o.alpha > 0.5 || show) o.H = 10;
    });
    k.readout(
      mask ? 'assistant_only_loss=True' : 'LOSS OVER ALL 410 TOKENS',
      mask ? '240 OF 410 TEACH' : '41% WASTED',
      `${mask ? 'NO MORE “CONTINUING” THE USER’S QUESTION' : '41% OF THE SIGNAL IMITATES THE SYSTEM PROMPT AND USER'} · PACKING ${pack ? 'ON: ~75 STEPS / EPOCH, ~2.5× FASTER' : 'OFF: 375 STEPS / EPOCH'}`,
      mask ? 'green' : 'rose',
    );
  }
  function trainStep() {
    segs.forEach((o, i) => {
      if (!(mask && i < 2)) clock.call(i * 0.2, () => route([o, loss], 'amber', 520, () => land(loss, 'amber', 6)));
    });
  }

  /* ================= 3 · LoRA ================= */
  const xIn = m.box({ x: -480, y: 0, w: 50, d: 50, h: 24, tone: 'blue', look: 'none', label: 'x', sub: 'd_in = 4096', labelAt: 'front', spec: 'THE INPUT x, d_in = 4096 (Llama-3.1-8B hidden size).' });
  const W = m.box({ x: -230, y: 0, w: 230, d: 230, h: 30, tone: 'grey', look: 'none', label: 'W · FROZEN', sub: '4096 × 4096 · 16.7M', spec: 'W (d_out × d_in): frozen. A full fine-tune would train all 16.7M of this matrix.' });
  const A = m.box({ x: 90, y: -150, w: 200, d: 32, h: 20, tone: 'amber', look: 'none', label: 'A · RANDOM', sub: 'r × d_in', spec: 'A (r × d_in): random init.' });
  const B = m.box({ x: 90, y: 70, w: 32, d: 160, h: 20, tone: 'mag', look: 'none', label: 'B · ZEROS', sub: 'd_out × r', spec: 'B (d_out × r): zero init, so step 0 equals the base model exactly.' });
  const sum = m.prism({ x: 330, y: 0, base: hex(40), h: 28, tone: 'green', look: 'none', label: 'h = Wx + (α/r)·BAx', labelAt: 'front', spec: 'ΔW = (α/r)·B·A. Trainable per matrix: r·(d_in + d_out). Raising r without alpha shrinks the update; rsLoRA uses α/√r.' });
  const MODS = ['Q', 'K', 'V', 'O', 'GATE', 'UP', 'DOWN'];
  const mods = MODS.map((n, i) => m.box({ x: -420 + i * 100, y: 235, w: 54, d: 44, h: 16, tone: 'grey', look: 'none', label: n, labelAt: 'front', spec: `${n} projection: ${['16 × (4096 + 4096) = 131,072', '16 × (4096 + 1024) = 81,920', '16 × (4096 + 1024) = 81,920', '16 × (4096 + 4096) = 131,072', '16 × (4096 + 14336) = 294,912', '16 × (4096 + 14336) = 294,912', '16 × (4096 + 14336) = 294,912'][i]} at r = 16.` }));
  st.add('lora', [xIn, W, A, B, sum, ...mods]);
  let allLin = true;
  let merged = false;
  function drawLora(animate: boolean) {
    mods.forEach((o, i) => m.tone(o, allLin || i === 0 || i === 2 ? 'green' : 'grey'));
    const r = allLin ? 16 : 8;
    const ab = (o: Prism, x: number, y: number) => {
      const tgt = merged ? { x: W.x, y: W.y, z0: 30, lift: 0 } : { x, y, z0: 0, lift: 0 };
      if (animate) clock.to(o, { ...tgt, duration: 0.8, ease: 'power3.inOut' });
      else Object.assign(o, tgt);
    };
    ab(A, 90, -150);
    ab(B, 90, 70);
    grow(A, merged ? 2 : r * 1.4, animate);
    grow(B, merged ? 2 : r * 1.4, animate);
    m.setLabel(A, merged ? '' : 'A · RANDOM', merged ? '' : `${r} × 4096`);
    m.setLabel(B, merged ? '' : 'B · ZEROS', merged ? '' : `4096 × ${r}`);
    m.setLabel(W, merged ? 'W + (α/r)BA' : 'W · FROZEN', '4096 × 4096 · 16.7M');
    k.readout(
      allLin ? 'r = 16 · ALL LINEAR LAYERS' : 'r = 8 · q AND v ONLY',
      allLin ? '41.9M TRAINABLE' : '3.4M TRAINABLE',
      `${allLin ? '1,310,720 PER LAYER × 32 · 0.52% OF 8.03B · ADAPTER ≈ 84 MB' : 'ADAPTER 6.8 MB · USUALLY WEAKER ON FORMAT-HEAVY TASKS'} · ${merged ? 'MERGED: ZERO OVERHEAD' : 'SEPARATE: HOT-SWAP PER TENANT'}`,
      allLin ? 'green' : 'amber',
    );
  }
  function forward() {
    route([xIn, W, sum], 'blue', 520, () => land(sum, 'green', 10));
    if (!merged) route([xIn, A, B, sum], 'amber', 600);
  }

  /* ================= 4 · QLoRA ================= */
  const QK = 7; // height per GB in the 4090 box
  const gpu = m.box({ x: -280, y: -10, w: 230, d: 220, h: 24 * QK, tone: 'blue', glass: 0.12, look: 'none', label: 'RTX 4090 · 24 GB', spec: 'ONE 24 GB CONSUMER GPU, fine-tuning Llama-3.1-8B.' });
  // [name, GB, label]: bf16 LoRA and QLoRA stacks (the section's breakdown)
  const STACK: Record<'lora' | 'q', [string, number, Color][]> = {
    lora: [
      ['bf16 weights 16.1 GB', 16.1, 'blue'],
      ['adapters, grads, Adam: 42M × 16 B ≈ 0.67 GB', 0.67, 'amber'],
      ['activations at 2,048 tokens × batch 2, checkpointed: ~3–5 GB', 4, 'mag'],
    ],
    q: [
      ['NF4 weights: 8.03B × 0.5 B = 4.0 GB', 4.0, 'cyan'],
      ['quant constants: 8.03B × 0.127 / 8 ≈ 0.13 GB', 0.13, 'green'],
      ['embeddings / lm_head kept in bf16: ~1 GB', 1, 'blue'],
      ['adapter state: 0.67 GB', 0.67, 'amber'],
      ['activations: ~4 GB', 4, 'mag'],
    ],
  };
  const layers = Array.from({ length: 5 }, () => m.box({ x: -280, y: -10, w: 170, d: 160, h: 1, tone: 'blue', look: 'none', shadow: false, spec: 'MEMORY LAYER' }));
  const qC = card(k, m, { x: -270, y: 220, w: 470, h: 72, spec: 'Llama-3.1-8B on a 24 GB RTX 4090.' });
  const qL = rows(k, qC.g, -219, 28, 2, 22);
  const TAB: Record<'8' | '70', [number, string][]> = {
    '8': [
      [130, '~130 GB'],
      [20, '~20 GB'],
      [9, '~8–10 GB'],
    ],
    '70': [
      [1100, '~1.1 TB'],
      [150, '~150 GB'],
      [45, '~42–48 GB'],
    ],
  };
  const TN = ['FULL FT', 'LORA', 'QLORA'];
  const tab = TN.map((n, i) => m.box({ x: 150 + i * 130, y: 40, w: 70, d: 70, h: 1, tone: i === 2 ? 'green' : i ? 'blue' : 'rose', look: 'none', spec: `${n}: training memory (bf16 adapters, gradient checkpointing). ${['AdamW on every weight', 'bf16 base', 'NF4 base'][i]}.` }));
  const cap = m.box({ x: 280, y: 40, w: 380, d: 110, h: 2, tone: 'amber', glass: 0.25, look: 'none', shadow: false, label: '', labelAt: 'side', spec: 'THE GPU: 8–14B fits an RTX 4090 (24 GB) with QLoRA; 70B fits one H100 / A100-80GB.' });
  st.add('q', [gpu, ...layers, ...tab, cap], [qC]);
  let qm: 'lora' | 'q' = 'q';
  let size: '8' | '70' = '8';
  function drawQ(animate: boolean) {
    const s = STACK[qm];
    let z = 0;
    layers.forEach((o, i) => {
      const L = s[i];
      if (!L) {
        grow(o, 1, animate);
        if (animate) m.toggle(false, o);
        return;
      }
      lift0(o, z, animate);
      if (animate && o.alpha < 0.5) {
        o.H = L[1] * QK;
        m.toggle(true, o);
      } else grow(o, L[1] * QK, animate);
      m.tone(o, L[2]);
      o.g.dataset.spec = L[0];
      o.g.setAttribute('aria-label', L[0]);
      z += L[1] * QK;
    });
    const tot = qm === 'q' ? '≈ 10 GB' : '≈ 21 GB';
    qL[0].textContent = qm === 'q' ? 'QLoRA ≈ 10 GB: room for batch 4 or 4,096 tokens' : 'bf16 LoRA ≈ 21 GB: borderline, OOMs on long batches';
    qL[0].style.fill = qm === 'q' ? 'var(--green)' : 'var(--rose)';
    qL[1].textContent = '2k-example extraction: LoRA 93.1%, QLoRA 92.7%';
    const K = size === '8' ? 1.3 : 0.15;
    TAB[size].forEach(([gb, l], i) => {
      grow(tab[i], gb * K, animate);
      m.setLabel(tab[i], l, TN[i]);
    });
    const gpuGb = size === '8' ? 24 : 80;
    if (animate) clock.to(cap, { z0: gpuGb * K, duration: 0.7, ease: 'power3.inOut' });
    else cap.z0 = gpuGb * K;
    m.setLabel(cap, size === '8' ? 'RTX 4090 · 24 GB' : 'H100 · 80 GB');
    k.readout(qm === 'q' ? 'QLORA ON THE 4090' : 'BF16 LORA ON THE 4090', tot, `${size}B: FULL ${TAB[size][0][1]} · LORA ${TAB[size][1][1]} · QLORA ${TAB[size][2][1]} · QLORA IS ~20–40% SLOWER PER STEP`, qm === 'q' ? 'green' : 'amber');
  }

  /* ================= 5 · PEFT serving ================= */
  const tenants = m.box({ x: -470, y: -170, w: 80, d: 60, h: 30, look: 'people', label: 'TENANTS', sub: '120 ENTERPRISES', labelAt: 'front', spec: '120 ENTERPRISE TENANTS, each wanting its own tone and output schema.' });
  const router = m.prism({ x: -300, y: -170, base: hex(40), h: 26, tone: 'amber', look: 'none', label: 'ROUTER', sub: 'adapter_id', spec: 'ROUTE PER REQUEST to the tenant’s adapter.' });
  const base = m.box({ x: -100, y: -60, w: 240, d: 140, h: 30, tone: 'blue', look: 'none', label: 'ONE H100 · BASE', sub: 'BF16 · 16 GB', labelAt: 'front', spec: 'ONE bf16 BASE in GPU memory, shared by every tenant. Batched forward: Wx + B_a A_a x per row.' });
  const slots = Array.from({ length: 8 }, (_, i) => m.box({ x: -205 + i * 30, y: -60, z0: 30, w: 22, d: 60, h: 14, tone: 'grey', look: 'none', shadow: false, spec: `ADAPTER SLOT ${i + 1} of --max-loras 8: the most active adapters stay on the GPU.` }));
  const shelf = Array.from({ length: 120 }, (_, i) => m.box({ x: -470 + (i % 20) * 22, y: 130 + Math.floor(i / 20) * 22, w: 16, d: 16, h: 6, tone: 'cyan', look: 'none', shadow: false, spec: `ADAPTER ${i + 1}: LoRA r = 16, ~84 MB, in CPU RAM (LRU swap in).` }));
  const shelfLbl = m.box({ x: -260, y: 270, w: 4, d: 4, h: 1, tone: 'cyan', look: 'none', shadow: false, label: 'CPU RAM · 120 × 84 MB ≈ 10 GB', labelAt: 'front', spec: '120 LoRA adapters at r = 16 kept in CPU RAM.' });
  const farm = Array.from({ length: 24 }, (_, i) => m.box({ x: 200 + (i % 6) * 58, y: -160 + Math.floor(i / 6) * 70, w: 40, d: 46, h: 30, tone: 'rose', look: 'none', spec: 'OPTION A: one merged 8B model per tenant, 16 GB each in bf16: 120 × 16 GB = 1.9 TB, ~24 H100s just to hold them.' }));
  const farmLbl = m.box({ x: 345, y: 160, w: 4, d: 4, h: 1, tone: 'rose', look: 'none', shadow: false, label: '~24 H100s · 1.9 TB', labelAt: 'front', spec: 'Option A: 120 merged models.' });
  st.add('peft', [tenants, router, base, ...slots, ...shelf, shelfLbl]);
  st.add('peft-a', [...farm, farmLbl]);
  let opt: 'A' | 'B' = 'B';
  let lru = 0;
  function drawPeft() {
    k.readout(
      opt === 'B' ? 'OPTION B · ONE BASE + 120 ADAPTERS' : 'OPTION A · 120 MERGED MODELS',
      opt === 'B' ? 'ONE H100' : '~24 H100s',
      opt === 'B' ? 'vLLM --enable-lora --max-loras 8 · p50 +5–10% VS A MERGED MODEL' : '120 × 16 GB = 1.9 TB OF WEIGHTS',
      opt === 'B' ? 'green' : 'rose',
    );
  }
  function request(cold: boolean) {
    const slot = slots[lru % 8];
    if (cold) {
      const tile = shelf[(lru * 37 + 11) % 120];
      route([tile, slot], 'cyan', 520, () => {
        m.tone(slot, 'cyan');
        land(slot, 'cyan', 10);
      });
      lru++;
    }
    route([tenants, router, slot], 'amber', 560, () => land(base, 'green', 10));
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'When to change the weights, and when not to',
      body: '<p>Prompting gives a contractor instructions; RAG hands them the right binder; fine-tuning sends them on a course. Fine-tuning changes <b>habits</b> (format, tone, style), not the facts they look up. Escalate: a strong prompt with 3–5 examples and an eval set; RAG if failures are “didn’t know”; fine-tune only if they are “knew but did it wrong” <b>and</b> you have ≥ 500–1,000 clean examples.</p><p>A support bot on the 2026 refund policy: 71% correct → <b>93%</b> with RAG. A 4-part template: 82% with prompting → <b>98%</b> after SFT of an 8B model on 1,500 transcripts, prompt 1,200 → 150 tokens. Final design: <b>RAG for facts + LoRA for format</b>.</p>',
      try: () => seg('fail', 'The failure', [['know', 'Didn’t know'], ['do', 'Did it wrong']], failKind) + toggle('rag', 'RAG over the policy docs', useRag) + toggle('lora', 'LoRA fine-tune for the format', useLora),
      onTry() {
        k.ui.seg('fail', (v) => {
          k.finishBuild();
          failKind = v as typeof failKind;
          m.clear();
          sendFail();
        });
        const go = () => {
          k.finishBuild();
          drawWhen(true);
        };
        k.ui.toggle('rag', (v) => {
          useRag = v;
          go();
        });
        k.ui.toggle('lora', (v) => {
          useLora = v;
          go();
        });
      },
      enter() {
        useRag = true;
        useLora = true;
        failKind = 'do';
      },
      build(t) {
        useRag = false;
        useLora = false;
        drawWhen(false);
        st.show(t, 'when', HOME, true);
        t.add(() => {
          failKind = 'know';
          k.ui.mark('fail', 'know');
          sendFail();
        }, 2.2);
        t.add(() => {
          useRag = true;
          check('rag', true);
          drawWhen(true);
        }, 3.4);
        t.add(() => {
          failKind = 'do';
          k.ui.mark('fail', 'do');
          sendFail();
        }, 4.6);
        t.add(() => {
          useLora = true;
          check('lora', true);
          drawWhen(true);
        }, 6.4);
      },
    },
    {
      title: 'SFT: imitate the perfect reply, and only the reply',
      body: '<p>SFT is imitation learning: show conversations with the perfect reply and minimise cross-entropy on it. Data is chat JSONL, rendered with the <b>model’s own chat template</b> (train and serve with the same one). By default the loss covers every token, so the model learns to write user questions: set <code>assistant_only_loss=True</code> and labels become −100 everywhere except the assistant.</p><p>A 410-token conversation: system 60, user 110, assistant 240. Unmasked, 41% of the signal imitates the prompt. Masked, exact-match JSON rose from 88% to <b>94%</b>. Packing 3,000 examples into 2,048-token blocks: 375 → ~75 steps per epoch, ~2.5× faster.</p>',
      try: () => toggle('mask', 'assistant_only_loss=True', mask) + toggle('pack', 'Packing into 2,048-token blocks', pack) + hint('One cyan tile = 15 steps per epoch at batch 8. Pass dtype=bfloat16: TRL loads a string model id in float32.'),
      onTry() {
        k.ui.toggle('mask', (v) => {
          k.finishBuild();
          mask = v;
          m.clear();
          drawSft(true);
          trainStep();
        });
        k.ui.toggle('pack', (v) => {
          k.finishBuild();
          pack = v;
          drawSft(true);
        });
      },
      enter() {
        mask = true;
        pack = true;
      },
      build(t) {
        mask = false;
        pack = false;
        drawSft(false);
        st.show(t, 'sft', P_SFT);
        m.beamOn(t, 1.2, true, ...lossBeams);
        t.add(trainStep, 1.6);
        t.add(() => {
          m.clear();
          mask = true;
          check('mask', true);
          drawSft(true);
          trainStep();
        }, 4);
        t.add(() => {
          pack = true;
          check('pack', true);
          drawSft(true);
        }, 6.2);
      },
    },
    {
      title: 'LoRA: two thin matrices beside a frozen one',
      body: '<p>The change a fine-tune makes to a big matrix lives in a few directions. LoRA learns only those: <code>ΔW = (α/r)·B·A</code>, with <code>A</code> random and <code>B</code> <b>zero</b> at init (step 0 equals the base model). Trainable per matrix: <b>r·(d_in + d_out)</b> instead of d_in·d_out. Target <b>all linear layers</b>; r = 16, α = 32, LR 2e-4 is a strong default.</p><p>Llama-3.1-8B, r = 16 on all linear layers: 1,310,720 per layer × 32 = <b>41.9M</b> trainable (0.52%), an <b>84 MB</b> adapter. r = 8 on q and v only: 3.4M (6.8 MB), usually weaker on format-heavy tasks. Merge for zero overhead, or keep separate and hot-swap.</p>',
      try: () => seg('cfg', 'Adapters', [['all', 'r = 16 · all-linear'], ['qv', 'r = 8 · q, v only']], allLin ? 'all' : 'qv') + toggle('merge', 'Merge into W for serving', merged),
      onTry() {
        k.ui.seg('cfg', (v) => {
          k.finishBuild();
          allLin = v === 'all';
          m.clear();
          drawLora(true);
          forward();
        });
        k.ui.toggle('merge', (v) => {
          k.finishBuild();
          merged = v;
          m.clear();
          drawLora(true);
          clock.call(0.9, forward);
        });
      },
      enter() {
        allLin = true;
        merged = false;
      },
      build(t) {
        drawLora(false);
        st.show(t, 'lora', P_LORA);
        t.add(forward, 1.8);
        t.add(() => mods.forEach((o, i) => clock.call(i * 0.12, () => land(o, 'green', 6))), 3);
      },
    },
    {
      title: 'QLoRA: a 4-bit base under bf16 adapters',
      body: '<p>LoRA freezes the base, so why keep it in 16-bit? QLoRA stores it in <b>NF4</b> (16 levels at normal quantiles, blocks of 64 with one absmax scale), <b>double-quantises</b> the scales (0.5 → ≈0.127 bit/param) and uses <b>paged optimizers</b> that spill to CPU RAM instead of OOM. Blocks are dequantised on the fly for bf16 matmuls; set the compute dtype to bf16.</p><p>Llama-3.1-8B on a 24 GB RTX 4090: bf16 LoRA ≈ 21 GB, borderline. QLoRA ≈ <b>10 GB</b>. Extraction: 93.1% vs 92.7%, within noise. QLoRA is ~20–40% slower per step: if memory is not the limit, plain LoRA trains faster.</p>',
      try: () => seg('qm', 'On the 4090', [['lora', 'bf16 LoRA'], ['q', 'QLoRA (NF4)']], qm) + seg('size', 'Memory table', [['8', '8B model'], ['70', '70B model']], size) + hint('Hover each layer of the stack for its share. The table towers use one scale per model.'),
      onTry() {
        k.ui.seg('qm', (v) => {
          k.finishBuild();
          qm = v as typeof qm;
          drawQ(true);
        });
        k.ui.seg('size', (v) => {
          k.finishBuild();
          size = v as typeof size;
          drawQ(true);
        });
      },
      enter() {
        qm = 'q';
        size = '8';
      },
      build(t) {
        qm = 'lora';
        drawQ(false);
        st.show(t, 'q', P_Q);
        t.add(() => {
          qm = 'q';
          k.ui.mark('qm', 'q');
          drawQ(true);
        }, 3.6);
        t.add(() => land(gpu, 'green', 14), 4.6);
      },
    },
    {
      title: 'PEFT: tiny add-ons, one base, many tenants',
      body: '<p><b>PEFT</b> trains a tiny add-on instead of the whole model: LoRA (0.1–1% of an 8B), DoRA, rsLoRA, IA³ (~0.01%), prompt / prefix tuning. Hugging Face <code>peft</code> wraps them all. Serve by <b>merging</b> one adapter, or keep one base on the GPU and <b>batch many adapters</b>: vLLM <code>--enable-lora --max-loras</code> and S-LoRA mix adapters in one forward pass.</p><p>120 tenants: merged copies = 120 × 16 GB = <b>1.9 TB</b>, ~24 H100s. One bf16 base + 120 adapters (84 MB each, ≈10 GB in CPU RAM), 8 on the GPU: <b>one H100</b>, p50 up ~5–10%.</p>',
      try: () => seg('opt', 'Serving', [['A', 'A · 120 merged models'], ['B', 'B · base + adapters']], opt) + `<div class="pg-row">${button('hot', 'Warm tenant request')}${button('cold', 'Cold tenant (swap in)', 'primary')}</div>`,
      onTry() {
        k.ui.seg('opt', (v) => {
          k.finishBuild();
          opt = v as typeof opt;
          m.toggle(opt === 'A', ...farm, farmLbl);
          drawPeft();
        });
        k.ui.click('hot', () => {
          k.finishBuild();
          request(false);
        });
        k.ui.click('cold', () => {
          k.finishBuild();
          request(true);
        });
      },
      enter() {
        opt = 'B';
        lru = 0;
        slots.forEach((o) => m.tone(o, 'grey'));
      },
      build(t) {
        st.show(t, 'peft', P_PEFT);
        t.add(() => {
          opt = 'A';
          k.ui.mark('opt', 'A');
          drawPeft();
        }, 1.2);
        m.raise(t, 1.4, ...farm, farmLbl);
        m.lower(t, 4, ...farm, farmLbl);
        t.add(() => {
          opt = 'B';
          k.ui.mark('opt', 'B');
          drawPeft();
          for (let i = 0; i < 8; i++) clock.call(i * 0.25, () => request(true));
        }, 4.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      useRag = true;
      useLora = true;
      failKind = 'do';
      mask = true;
      pack = true;
      allLin = true;
      merged = false;
      qm = 'q';
      size = '8';
      opt = 'B';
      lru = 0;
    },
  };
}

const script: TopicScript = {
  marks: ['When to tune', 'SFT', 'LoRA', 'QLoRA', 'PEFT'],
  label:
    'A 3D model of fine-tuning on a plinth: a failure forking to RAG or to prompt, data check and SFT, with accuracy, template and prompt-size towers; a conversation bar whose system and user tokens are masked from the loss, with packed batches; a frozen weight slab beside thin LoRA planks and seven target modules; a 24 GB GPU holding the bf16 LoRA or QLoRA memory stack beside an 8B and 70B memory table; and one base model with eight adapter slots fed from 120 adapters in CPU RAM, against 24 GPUs of merged copies',
  titleBlock: { title: 'FINE-TUNING · THE TRAINING BENCH', drawing: 'DRAWING F.03 · GENAI.LEARN', scale: '1 PACKET = 1 TOKEN BATCH · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
