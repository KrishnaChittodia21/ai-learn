// RAG Evaluation playground: "Grade the librarian, then the writer", one station per Learn section on one plinth.
// 1 one golden item scored four ways (context precision and recall on the retrieval side, faithfulness and response
// relevancy on the generation side); 2 pooling labels into qrels and three pipelines' Hit@5, Recall@50 and MRR;
// 3 a top-10 rank strip under a sliding K window for Precision@K; 4 the same ranking filling a vault of five needed
// pieces of evidence for Recall@K, plus macro vs micro averaging; 5 NDCG as gain cubes on a log-discount staircase and
// MRR as four query lanes. Every number on the sheet is the section's own (its text or worked example).
import { seg } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_RET: Pose = { az: -0.22, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_PREC: Pose = { az: -0.1, el: 0.56, zoom: 0.88, fx: 0, fy: 0 };
const P_REC: Pose = { az: -0.2, el: 0.66, zoom: 0.84, fx: 0, fy: 0 };
const P_RANK: Pose = { az: -0.14, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'GRADE THE LIBRARIAN, THEN THE WRITER · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) =>
    m.send(
      stops.map((s) => (Array.isArray(s) ? s : R(s))),
      c,
      { speed, onDone },
    );
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const setH = (o: Prism, H: number, anim: boolean) => {
    o.H = H;
    if (anim) clock.to(o, { h: H, duration: 0.6, ease: 'power3.out' });
    else if (o.alpha > 0.01) o.h = H;
  };
  const ft = (g: Element, x: number, y: number, s: string, cls = 'pg-lbl', anchor = 'start') => {
    const e = txt(k, g, x, y, s, cls, anchor);
    e.style.fontSize = '15px';
    return e;
  };
  const REL = [1, 0, 1, 1, 0, 0, 1, 0, 0, 0]; // the section's top-10 relevance by rank (5 relevant in the corpus)

  /* ================= 1 · component vs end-to-end, RAGAS ================= */
  const CTX: [string, boolean][] = [
    ['refund timing', true],
    ['shipping rates', false],
    ['damaged-item photo rule', true],
    ['gift cards', false],
    ['refund method', true],
  ];
  const ctx = CTX.map(([n, ok], i) => m.box({ x: -440 + i * 64, y: -170, w: 50, d: 50, h: ok ? 30 : 12, tone: ok ? 'green' : 'rose', look: 'none', label: `C${i + 1}`, spec: `C${i + 1} · rank ${i + 1}: ${n} ${ok ? '✔ relevant' : '✘ not relevant'}.` }));
  const ref = m.box({ x: -480, y: 170, w: 56, d: 50, h: 30, look: 'doc', label: 'REFERENCE', sub: '2 CLAIMS', labelAt: 'front', spec: 'THE REFERENCE ANSWER: “Refunds for damaged items are issued within 5 business days after the photo is approved.”' });
  const CLAIMS: [string, boolean, number][] = [
    ['refunds take 5 business days', true, 0],
    ['after photo approval', true, 2],
    ['usually to the original card', true, 4],
    ['you also get a 10% voucher', false, -1],
  ];
  const claims = CLAIMS.map(([s, ok], i) => m.box({ x: 130 + i * 84, y: -170, w: 56, d: 50, h: ok ? 30 : 16, tone: ok ? 'cyan' : 'rose', look: 'none', label: `CLAIM ${i + 1}`, spec: `ANSWER CLAIM ${i + 1}: “${s}” · ${ok ? 'supported by the contexts' : 'unsupported'}.` }));
  const MET: [string, number, Color][] = [
    ['CONTEXT PRECISION', 0.756, 'blue'],
    ['CONTEXT RECALL', 1.0, 'blue'],
    ['FAITHFULNESS', 0.75, 'cyan'],
    ['RESPONSE RELEVANCY', 0.9, 'cyan'],
  ];
  const MX = [-400, -250, 150, 320];
  const mets = MET.map(([n, v, c], i) => m.box({ x: MX[i], y: 90, w: 64, d: 64, h: v * 60, tone: c, look: 'none', label: v.toFixed(v === 1 ? 1 : v === 0.756 ? 3 : 2), sub: n, labelAt: 'top', spec: `${n} = ${v}` }));
  const ragC = card(k, m, { x: 60, y: 262, w: 640, h: 58, spec: 'THE CALCULATION for the selected metric.' });
  const ragL = rows(k, ragC.g, -304, 26, 2, 22);
  ragL[0].classList.add('pg-note-k');
  st.add('ragas', [...ctx, ref, ...claims, ...mets], [ragC]);
  type Met = 'prec' | 'rec' | 'faith' | 'rel';
  let met: Met = 'prec';
  const MTEXT: Record<Met, [string, string]> = {
    prec: ['Context precision = (P@1·1 + P@3·1 + P@5·1) ÷ 3', '= (1/1 + 2/3 + 3/5) ÷ 3 = (1 + 0.667 + 0.6) ÷ 3 = 0.756'],
    rec: ['Context recall: the reference has 2 claims', '(5 business days; after photo approval): both attributable → 1.0'],
    faith: ['Faithfulness = supported claims ÷ total claims = 3 / 4 = 0.75', 'the 10% voucher claim is not in any context'],
    rel: ['Response relevancy: 3 questions generated from the answer', 'cosine to the original question 0.93, 0.90, 0.87 → 0.90'],
  };
  function askMet(t: gsap.core.Timeline, at: number, which: Met = met) {
    const i = ['prec', 'rec', 'faith', 'rel'].indexOf(which);
    t.add(() => {
      met = which;
      k.ui.mark('met', which);
      m.clear();
      mets.forEach((o, j) => clock.to(o, { lift: j === i ? 14 : 0, duration: 0.3 }));
      ragL[0].textContent = MTEXT[which][0];
      ragL[1].textContent = MTEXT[which][1];
      k.readout(i < 2 ? 'RETRIEVAL · LLM-JUDGED' : 'GENERATION', `${MET[i][0]} ${MET[i][1]}`, '“How long do refunds take for damaged items?”', MET[i][1] === 1 ? 'green' : undefined);
    }, at);
    if (which === 'prec')
      [0, 2, 4].forEach((c, j) =>
        t.add(() => {
          route([ctx[c], mets[0]], 'green', 560);
          m.tag(ctx[c].x, ctx[c].y, 60, ['P@1 = 1/1', 'P@3 = 2/3', 'P@5 = 3/5'][j], 'green');
        }, at + 0.4 + j * 0.6),
      );
    else if (which === 'rec') {
      t.add(() => [0, 2].forEach((c) => route([ref, ctx[c]], 'amber', 560, () => land(ctx[c], 'green'))), at + 0.4);
      t.add(() => route([ctx[2], mets[1]], 'green', 560), at + 1.8);
    } else if (which === 'faith')
      CLAIMS.forEach(([, ok, c], j) =>
        t.add(() => {
          if (ok) route([claims[j], ctx[c], mets[2]], 'cyan', 620);
          else {
            land(claims[j], 'rose', 16);
            m.tag(claims[j].x, claims[j].y, 70, 'UNSUPPORTED', 'rose');
          }
        }, at + 0.4 + j * 0.5),
      );
    else
      [0.93, 0.9, 0.87].forEach((c, j) =>
        t.add(() => {
          m.tag(220 + j * 40, -20 + j * 40, 40, `Q${j + 1} · cos ${c.toFixed(2)}`, 'cyan');
          route([claims[1], mets[3]], 'cyan', 560);
        }, at + 0.4 + j * 0.5),
      );
  }

  /* ================= 2 · retrieval evaluation ================= */
  const RETR = ['BM25', 'DENSE', 'HYBRID'];
  const rets = RETR.map((n, i) => m.box({ x: -470, y: -210 + i * 115, w: 100, d: 60, h: 24, tone: 'blue', look: 'none', label: n, labelAt: 'side', spec: `${n}: one of several retrievers whose top 10 are pooled for labelling.` }));
  const pool = m.plane({ x: -270, y: -100, kind: 'floor', spec: 'POOLING: the union of every retriever’s top 10, labelled by humans or an LLM judge.' });
  for (let i = 0; i < 24; i++) k.mk('circle', { cx: (i % 6) * 18 - 45, cy: Math.floor(i / 6) * 18 - 27, r: 5, fill: 'var(--cyan)', opacity: 0.55 }, pool.g);
  ft(pool.g, -50, 64, 'POOLED TOP 10s', 'pg-lbl-s');
  const judge = m.box({ x: -70, y: -100, w: 56, d: 56, h: 30, look: 'person', label: 'JUDGE', sub: 'HUMAN OR LLM', labelAt: 'front', spec: 'LABEL THE POOL: relevance per query, optionally graded 0 = not, 1 = partial, 2 = relevant, 3 = perfect.' });
  const qrels = m.prism({ x: 110, y: -100, base: cyl(48), h: 40, tone: 'amber', look: 'db', label: 'QRELS', sub: '300 QUERIES', spec: 'QRELS: which doc / chunk ids are relevant for each query. 300 queries: 200 from logs, 100 synthetic.' });
  const run = m.box({ x: -20, y: 130, w: 120, d: 70, h: 24, tone: 'cyan', look: 'none', label: 'RUN', sub: 'YOUR RANKED RESULTS', labelAt: 'front', spec: 'THE RUN: your system’s ranked results with scores, for each query.' });
  const PIPES: [string, number, number, number][] = [
    ['Dense only', 0.71, 0.88, 0.58],
    ['Hybrid (BM25 + dense, RRF)', 0.79, 0.94, 0.64],
    ['Hybrid + cross-encoder rerank', 0.87, 0.94, 0.76],
  ];
  const TX = [290, 380, 470];
  const rTow = ['HIT@5', 'RECALL@50', 'MRR'].map((n, i) => m.box({ x: TX[i], y: 0, w: 60, d: 60, h: 80, tone: i === 1 ? 'blue' : 'green', look: 'none', label: '', sub: n, spec: i === 1 ? 'RECALL@50, candidate depth: the ceiling a reranker can reach.' : i === 0 ? 'HIT@5, context depth: what the LLM sees.' : 'MRR: how early the first gold chunk appears.' }));
  const retC = card(k, m, { x: 300, y: 245, w: 480, h: 70, spec: 'READING THE TABLE: measure at candidate depth and at context depth.' });
  const retL = rows(k, retC.g, -224, 28, 2, 22);
  retL[0].classList.add('pg-note-k');
  st.add('ret', [...rets, judge, qrels, run, ...rTow], [pool, retC]);
  let pipe = 2;
  function drawRet(anim: boolean) {
    const [n, h5, r50, mrr] = PIPES[pipe];
    [h5, r50, mrr].forEach((v, i) => {
      setH(rTow[i], v * 160, anim);
      m.setLabel(rTow[i], v.toFixed(2));
    });
    retL[0].textContent = pipe === 0 ? 'Dense only: the baseline.' : pipe === 1 ? 'Hybrid raises the ceiling: Recall@50 0.88 → 0.94.' : 'Rerank: same Recall@50; the missing 6% is content.';
    retL[1].textContent = pipe === 2 ? 'Gold moves up: Hit@5 0.79 → 0.87, MRR 0.64 → 0.76.' : pipe === 1 ? 'Hit@5 0.71 → 0.79 · MRR 0.58 → 0.64.' : 'Hit@5 0.71 · Recall@50 0.88 · MRR 0.58.';
    k.readout('RUN VS QRELS · 300 QUERIES', n.toUpperCase(), `HIT@5 ${h5} · RECALL@50 ${r50} · MRR ${mrr}`, pipe === 2 ? 'green' : undefined);
  }
  function askRet(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      rets.forEach((o) => route([o, [-270, -100, 8, 1]], 'blue', 600));
    }, at);
    t.add(() => route([[-270, -100, 8, 0], judge, qrels], 'amber', 560, () => land(qrels, 'amber')), at + 1);
    t.add(() => {
      route([qrels, rTow[0]], 'amber', 600);
      route([run, rTow[0]], 'cyan', 600);
      route([run, rTow[1]], 'cyan', 600);
      route([run, rTow[2]], 'cyan', 600, () => land(rTow[2], 'green'));
    }, at + 2.4);
  }

  /* ================= 3 · Precision@K ================= */
  const PX = (i: number) => -420 + i * 68;
  const pTiles = REL.map((r, i) => m.box({ x: PX(i), y: -60, w: 52, d: 52, h: r ? 40 : 8, tone: r ? 'green' : 'grey', look: 'none', label: `${i + 1}`, labelAt: 'below', spec: `RANK ${i + 1}: ${r ? 'relevant (1)' : 'not relevant (0)'}.` }));
  const win = m.box({ x: PX(2), y: -60, w: 68 * 5, d: 90, h: 60, tone: 'amber', glass: 0.16, shadow: false, look: 'none', label: 'TOP K', spec: 'THE TOP K: what you hand the model. Precision ignores order inside it and everything below it.' });
  const lost = m.box({ x: PX(0), y: 150, w: 52, d: 52, h: 40, tone: 'green', glass: 0.35, look: 'none', label: '5TH RELEVANT', sub: 'NOT IN THE TOP 10', labelAt: 'side', spec: 'THE 5TH RELEVANT CHUNK: the corpus has 5; one is not in the top 10 (never retrieved). Precision never notices it.' });
  const pTow = m.box({ x: 360, y: -60, w: 80, d: 80, h: 90, tone: 'green', look: 'none', label: '', sub: 'PRECISION@K', spec: 'PRECISION@K = relevant in the top K ÷ K.' });
  const precC = card(k, m, { x: 230, y: 235, w: 560, h: 90, spec: 'THE QUERY: “refund policy for damaged items”.' });
  const precL = rows(k, precC.g, -264, 28, 3, 22);
  precL[0].classList.add('pg-note-k');
  st.add('prec', [...pTiles, win, lost, pTow], [precC]);
  const KS = [1, 3, 5, 10];
  let pk = 5;
  const relIn = (K: number) => REL.slice(0, K).reduce((a, b) => a + b, 0);
  function drawPrec(anim: boolean) {
    const n = relIn(pk);
    const p = n / pk;
    const x = (PX(0) + PX(pk - 1)) / 2;
    const w = 68 * pk;
    if (anim)
      clock.to(win, {
        x,
        duration: 0.5,
        ease: 'power3.inOut',
        onUpdate: () => void (win.base = [[-w / 2, -45], [w / 2, -45], [w / 2, 45], [-w / 2, 45]]),
      });
    else {
      win.x = x;
      win.base = [[-w / 2, -45], [w / 2, -45], [w / 2, 45], [-w / 2, 45]];
    }
    m.setLabel(win, `TOP ${pk}`);
    pTiles.forEach((o, i) => clock.to(o, { lift: i < pk ? 6 : 0, duration: anim ? 0.3 : 0.01 }));
    setH(pTow, Math.max(6, p * 150), anim);
    m.setLabel(pTow, p.toFixed(p === 1 || pk === 10 ? 2 : pk === 3 ? 3 : 2));
    precL[0].textContent = `P@${pk} = ${n} ÷ ${pk} = ${p.toFixed(pk === 3 ? 3 : 2)}`;
    precL[1].textContent = 'Upper bound = min(1, #relevant ÷ K): with 2 relevant, P@10 ≤ 0.2.';
    precL[2].textContent = 'A second query with P@5 0.20: mean P@5 = 0.40.';
    k.readout(`PRECISION@${pk}`, p.toFixed(pk === 3 ? 3 : 2), 'RELEVANCE BY RANK 1 0 1 1 0 0 1 0 0 0', p >= 0.6 ? 'green' : 'amber');
  }
  function askPrec(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      pTiles.slice(0, pk).forEach((o, i) => REL[i] && clock.call(i * 0.08, () => route([o, pTow], 'green', 620)));
    }, at);
  }

  /* ================= 4 · Recall@K ================= */
  const RX = (i: number) => -430 + i * 58;
  const rStrip = REL.map((r, i) => m.box({ x: RX(i), y: -210, w: 44, d: 44, h: r ? 22 : 6, tone: r ? 'green' : 'grey', look: 'none', label: i === 0 ? 'RANK 1' : i === 9 ? '10' : undefined, labelAt: 'front', spec: `RANK ${i + 1}: ${r ? 'one of the needed pieces of evidence' : 'not relevant'}.` }));
  const VX = (j: number) => -320 + j * 92;
  const vault = [0, 1, 2, 3, 4].map((j) => m.prism({ x: VX(j), y: 20, base: hex(34), h: 46, tone: 'grey', glass: 0.25, look: 'none', label: `E${j + 1}`, spec: j === 4 ? 'EVIDENCE 5: the 5th relevant chunk is not in the top 10.' : `EVIDENCE ${j + 1}: needed for a complete answer.` }));
  const vaultF = m.plane({ x: -380, y: 112, kind: 'floor' });
  ft(vaultF.g, 0, 0, 'THE 5 RELEVANT CHUNKS THE ANSWER NEEDS', 'pg-lbl-s');
  const recT = m.box({ x: 300, y: -60, w: 80, d: 80, h: 90, tone: 'cyan', look: 'none', label: '', sub: 'RECALL@K', spec: 'RECALL@K = relevant in the top K ÷ all relevant for the query (here 5). Never decreases as K grows.' });
  const DQ: [string, number, string][] = [
    ['A', 0.6, '3/5'],
    ['B', 1.0, '1/1'],
    ['C', 0.0, '0/2'],
  ];
  const dTow = DQ.map(([q, v, f], i) => m.box({ x: 230 + i * 90, y: 190, w: 54, d: 54, h: Math.max(4, v * 90), tone: v ? 'cyan' : 'rose', look: 'none', label: f, sub: `QUERY ${q}`, spec: `QUERY ${q}: Recall@5 = ${f} = ${v.toFixed(2)}.` }));
  const meanT = m.box({ x: 500, y: 190, w: 54, d: 54, h: 0.533 * 90, tone: 'amber', look: 'none', label: '', sub: 'MEAN', spec: 'THE DATASET SCORE: macro (mean of per-query recall) or micro (pooled counts). Say which you report.' });
  st.add('rec', [...rStrip, ...vault, recT, ...dTow, meanT], [vaultF]);
  let rk = 5;
  let micro = false;
  // relevant ranks 1, 3, 4, 7 are evidence 1–4
  const EV_RANK = [0, 2, 3, 6];
  function drawRec(anim: boolean) {
    const n = relIn(rk);
    const r = n / 5;
    vault.forEach((o, j) => {
      const found = j < 4 && EV_RANK[j] < rk;
      m.tone(o, found ? 'green' : 'grey');
      o.glass = found ? 1 : 0.25;
      o.fill = o.alpha > 0.01 ? o.glass : o.fill;
    });
    rStrip.forEach((o, i) => clock.to(o, { lift: i < rk ? 8 : 0, duration: anim ? 0.3 : 0.01 }));
    setH(recT, Math.max(6, r * 150), anim);
    m.setLabel(recT, r.toFixed(2));
    setH(meanT, (micro ? 0.5 : 0.533) * 90, anim);
    m.setLabel(meanT, micro ? '0.50' : '0.533', micro ? 'MICRO' : 'MACRO MEAN');
    k.readout(`RECALL@${rk}`, `${n} ÷ 5 = ${r.toFixed(2)}`, micro ? 'DATASET, MICRO: (3 + 1 + 0) ÷ (5 + 1 + 2) = 4 ÷ 8 = 0.50' : 'DATASET, MACRO: (0.60 + 1.00 + 0.00) ÷ 3 = 0.533', r >= 0.6 ? 'green' : 'amber');
  }
  function askRec(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      EV_RANK.forEach((ri, j) => ri < rk && clock.call(j * 0.15, () => route([rStrip[ri], vault[j]], 'green', 600, () => land(vault[j], 'green', 8))));
      if (rk === 10) m.tag(vault[4].x, vault[4].y, 80, 'NOT IN THE TOP 10', 'rose');
    }, at);
  }

  /* ================= 5 · MRR and NDCG ================= */
  const DISC = [1, 1.585, 2, 2.322, 2.585];
  const SX = (i: number) => -440 + i * 78;
  const peds = DISC.map((d, i) => m.box({ x: SX(i), y: -170, w: 60, d: 60, h: 60 / d, tone: 'blue', glass: 0.5, look: 'none', label: `RANK ${i + 1}`, sub: `÷ ${d}`, labelAt: 'front', spec: `RANK ${i + 1}: its gain is divided by log2(${i + 1} + 1) = ${d}.` }));
  const gains = DISC.map((d, i) => m.box({ x: SX(i), y: -170, z0: 60 / d, w: 44, d: 44, h: 18, tone: 'amber', look: 'none', label: '', spec: 'GAIN: the judged grade of the document at this rank (0–3; judged docs here are graded 3, 2, 1, others 0).' }));
  const dcgT = m.box({ x: -20, y: -170, w: 66, d: 66, h: 90, tone: 'amber', look: 'none', label: '', sub: 'DCG@5', spec: 'DCG@5 = Σ rel_i ÷ log2(i + 1).' });
  const idcgT = m.box({ x: 80, y: -170, w: 66, d: 66, h: 4.762 * 25, tone: 'grey', glass: 0.3, look: 'none', label: '4.762', sub: 'IDCG@5', spec: 'IDCG@5: the DCG of the ideal ordering of all judged docs (grades 3, 2, 1) = 3 + 1.262 + 0.5.' });
  const RANKS: Record<string, number[]> = { sys: [0, 2, 3, 0, 1], rr: [2, 3, 0, 1, 0], ideal: [3, 2, 1, 0, 0] };
  const DCG: Record<string, [string, string]> = { sys: ['3.149', '0.661'], rr: ['4.323', '0.908'], ideal: ['4.762', '1'] };
  // MRR: four queries, first relevant result at rank 1, 3, none, 2
  const FIRST = [1, 3, 0, 2];
  const LY = (q: number) => 40 + q * 62;
  const lanes = FIRST.flatMap((f, q) => [0, 1, 2, 3, 4].map((r) => m.box({ x: -420 + r * 56, y: LY(q), w: 42, d: 40, h: f === r + 1 ? 22 : 5, tone: f === r + 1 ? 'green' : 'grey', look: 'none', shadow: false, spec: f === r + 1 ? `QUERY ${q + 1}: its first relevant result is at rank ${f}.` : `QUERY ${q + 1}, rank ${r + 1}.` })));
  const RR = ['1', '0.333', '0', '0.5'];
  const rrT = FIRST.map((f, q) => m.box({ x: -80, y: LY(q), w: 40, d: 40, h: f ? 40 / f : 2, tone: f ? 'cyan' : 'rose', look: 'none', label: RR[q], labelAt: 'side', spec: `QUERY ${q + 1}: reciprocal rank ${f ? `1 ÷ ${f}` : '0 (none in the list)'} = ${RR[q]}.` }));
  const mrrT = m.box({ x: 150, y: 140, w: 66, d: 66, h: 0.458 * 120, tone: 'cyan', look: 'none', label: '0.458', sub: 'MRR', spec: 'MRR = (1 + 0.333 + 0 + 0.5) ÷ 4 = 1.833 ÷ 4 = 0.458.' });
  const laneF = m.plane({ x: -450, y: 285, kind: 'floor' });
  ft(laneF.g, 0, 0, 'MRR · 4 QUERIES · RANKS 1 → 5', 'pg-lbl-s');
  const ndC = card(k, m, { x: 400, y: 40, w: 300, h: 110, spec: 'NDCG@5 = DCG@5 ÷ IDCG@5, in [0, 1].' });
  const ndL = rows(k, ndC.g, -134, 28, 3, 26);
  ndL[0].classList.add('pg-note-k');
  st.add('rank', [...peds, ...gains, dcgT, idcgT, ...lanes, ...rrT, mrrT], [laneF, ndC]);
  let order: 'sys' | 'rr' | 'ideal' = 'sys';
  function drawRank(anim: boolean) {
    const g = RANKS[order];
    gains.forEach((o, i) => {
      setH(o, Math.max(0.01, g[i] * 18), anim);
      m.setLabel(o, g[i] ? String(g[i]) : '');
      m.tone(o, g[i] === 3 ? 'green' : g[i] === 2 ? 'cyan' : 'amber');
    });
    const [dcg, nd] = DCG[order];
    setH(dcgT, +dcg * 25, anim);
    m.setLabel(dcgT, dcg);
    ndL[0].textContent = `NDCG@5 = ${dcg} ÷ 4.762 = ${nd === '1' ? '1' : nd}`;
    ndL[1].textContent = `grades by rank: [${g.join(', ')}]`;
    ndL[2].textContent = order === 'ideal' ? 'the ideal ordering: its own IDCG' : order === 'rr' ? 'reranked: big gains moved up' : 'system ranking: grade 3 at rank 3';
    ndL[0].style.fill = order === 'sys' ? 'var(--amber)' : 'var(--green)';
    k.readout(`NDCG@5 · ${order === 'sys' ? 'SYSTEM RANKING' : order === 'rr' ? 'RERANKED' : 'IDEAL ORDER'}`, nd === '1' ? '1.000' : nd, 'MRR OVER 4 QUERIES = 0.458', order === 'sys' ? 'amber' : 'green');
  }
  function askRank(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      gains.forEach((o, i) => RANKS[order][i] && clock.call(i * 0.15, () => route([o, dcgT], 'amber', 600)));
    }, at);
    t.add(() => rrT.forEach((o, q) => FIRST[q] && route([lanes[q * 5 + FIRST[q] - 1], o, mrrT], 'cyan', 600)), at + 1.2);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'RAG evaluation: grade the librarian and the writer separately',
      body: '<p>A RAG answer fails because the librarian brought the wrong books (<b>retrieval</b>) or the writer misread the right ones (<b>generation</b>). Measure both. Retrieval: <b>context precision</b> (relevant chunks ranked above irrelevant ones) and <b>context recall</b> (do the contexts cover every reference claim?). Generation: <b>faithfulness</b> (supported claims ÷ claims) and <b>response relevancy</b> (questions generated from the answer, compared with the original).</p><p>Build a golden set of 100–500 real questions with reference answers and gold ids, including unanswerable ones. Run it offline in CI; sample production for the reference-free metrics.</p>',
      try: () => seg('met', 'Metric', [['prec', 'Context precision'], ['rec', 'Context recall'], ['faith', 'Faithfulness'], ['rel', 'Relevancy']], met),
      onTry() {
        k.ui.seg('met', (v) => {
          k.finishBuild();
          k.rerun('ragas', (t) => askMet(t, 0, v as Met));
        });
      },
      enter() {
        met = 'prec';
      },
      build(t) {
        st.show(t, 'ragas', HOME, true);
        askMet(t, 1.6, 'prec');
        askMet(t, 4.2, 'faith');
      },
    },
    {
      title: 'Retrieval evaluation: qrels, a run, and two depths',
      body: '<p>Before grading the essay, check the student was handed the right pages. <b>Qrels</b> say which chunks are relevant per query; the <b>run</b> is your ranked output; metrics compare them at a cut-off K. Get labels cheaply: synthetic questions from chunks, <b>pooling</b> several retrievers’ top 10 for a judge, and production signals.</p><p>On 300 queries, hybrid raises the ceiling (Recall@50 0.88 → 0.94); reranking leaves Recall@50 alone but moves gold up (Hit@5 0.79 → 0.87, MRR 0.64 → 0.76). The 6% missing at depth 50 is a content or chunking problem: no reranker fixes it.</p>',
      try: () => seg('pipe', 'Pipeline', [['0', 'Dense only'], ['1', 'Hybrid (RRF)'], ['2', 'Hybrid + rerank']], String(pipe)),
      onTry() {
        k.ui.seg('pipe', (v) => {
          k.finishBuild();
          pipe = +v;
          drawRet(true);
        });
      },
      enter() {
        pipe = 0;
        drawRet(false);
      },
      build(t) {
        st.show(t, 'ret', P_RET);
        askRet(t, 1.6);
        [1, 2].forEach((p, i) =>
          t.add(() => {
            pipe = p;
            k.ui.mark('pipe', String(p));
            drawRet(true);
          }, 5 + i * 1.8),
        );
      },
    },
    {
      title: 'Precision@K: how much of what you returned is relevant',
      body: '<p>You hand the model K chunks; <b>Precision@K</b> is the fraction that are useful: relevant in the top K ÷ K (divide by K even if fewer came back). It ignores order inside the top K and anything below it. Low precision means the model wades through noise, paying tokens for distractors.</p><p>For “refund policy for damaged items” (relevance 1 0 1 1 0 0 1 0 0 0): P@1 = 1.00, P@3 = 0.667, P@5 = 0.60, P@10 = 0.40. It usually falls as K grows, and has a ceiling when a query has fewer relevant docs than K, so it misleads for one-gold-chunk questions.</p>',
      try: () => seg('pk', 'K', KS.map((x) => [String(x), `K = ${x}`] as [string, string]), String(pk)),
      onTry() {
        k.ui.seg('pk', (v) => {
          k.finishBuild();
          pk = +v;
          drawPrec(true);
          k.rerun('prec', (t) => askPrec(t, 0.3));
        });
      },
      enter() {
        pk = 5;
        drawPrec(false);
      },
      build(t) {
        st.show(t, 'prec', P_PREC);
        askPrec(t, 1.6);
      },
    },
    {
      title: 'Recall@K: how much of the needed evidence you found',
      body: '<p>If the answer needs five pieces of evidence and your top K holds three, the model can at best give three-fifths of the answer. <b>Recall@K</b> = relevant in the top K ÷ all relevant for the query. It never decreases with K, and with one gold chunk it equals Hit@K. Recall at context depth bounds answer completeness; at candidate depth (@50) it bounds what a reranker can reach.</p><p>Same ranking: R@1 = 0.20, R@3 = 0.40, R@5 = 0.60, R@10 = 0.80 (the 5th is not in the top 10). Across queries A, B, C, the macro mean is 0.533 and the micro average 0.50: say which you report. Retrieve wide for recall, rerank narrow for precision.</p>',
      try: () => seg('rk', 'K', KS.map((x) => [String(x), `K = ${x}`] as [string, string]), String(rk)) + seg('avg', 'Dataset average', [['macro', 'Macro (per query)'], ['micro', 'Micro (pooled)']], micro ? 'micro' : 'macro'),
      onTry() {
        k.ui.seg('rk', (v) => {
          k.finishBuild();
          rk = +v;
          drawRec(true);
          k.rerun('rec', (t) => askRec(t, 0.3));
        });
        k.ui.seg('avg', (v) => {
          k.finishBuild();
          micro = v === 'micro';
          drawRec(true);
        });
      },
      enter() {
        rk = 5;
        micro = false;
        drawRec(false);
      },
      build(t) {
        st.show(t, 'rec', P_REC);
        askRec(t, 1.6);
      },
    },
    {
      title: 'MRR and NDCG: rewarding relevant results that appear early',
      body: '<p>Rank 1 beats rank 9, though both are hits. <b>MRR</b> averages 1 ÷ the rank of the <b>first</b> relevant result: ranks 1, 3, none, 2 give (1 + 0.333 + 0 + 0.5) ÷ 4 = <b>0.458</b>. Use it when one good result is what counts.</p><p><b>NDCG@K</b> handles graded relevance and several relevant results: each gain is divided by log2(rank + 1), summed into DCG and divided by the <b>ideal</b> DCG (4.762 here). The system ranking scores 0.661; reranking the big gains upward lifts it to 0.908. nDCG@10 is the headline metric on BEIR-style benchmarks.</p>',
      try: () => seg('ord', 'Ranking', [['sys', 'System [0,2,3,0,1]'], ['rr', 'Reranked [2,3,0,1,0]'], ['ideal', 'Ideal [3,2,1,0,0]']], order),
      onTry() {
        k.ui.seg('ord', (v) => {
          k.finishBuild();
          order = v as typeof order;
          drawRank(true);
          k.rerun('rank', (t) => askRank(t, 0.4));
        });
      },
      enter() {
        order = 'sys';
        drawRank(false);
      },
      build(t) {
        st.show(t, 'rank', P_RANK);
        askRank(t, 1.8);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      met = 'prec';
      pipe = 2;
      pk = 5;
      rk = 5;
      micro = false;
      order = 'sys';
    },
  };
}

const script: TopicScript = {
  marks: ['RAG eval', 'Retrieval eval', 'Precision@K', 'Recall@K', 'MRR · NDCG'],
  label:
    'A 3D model of RAG evaluation, one station per section on a plinth: ranked contexts and answer claims scored by four RAGAS metric towers, pooled labels becoming qrels next to three pipelines’ metrics, a rank strip under a sliding top-K window, a vault of five needed pieces of evidence filling as K grows, and NDCG gain cubes on a log-discount staircase beside four MRR query lanes',
  titleBlock: { title: 'RAG EVALUATION', drawing: 'DRAWING R.08 · GENAI.LEARN', scale: '1 TILE = 1 RANKED CHUNK · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
