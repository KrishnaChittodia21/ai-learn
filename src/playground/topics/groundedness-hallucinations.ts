// Groundedness and Hallucinations playground: "Every claim needs a witness", one station per Learn section.
// 1 an answer decomposed into five claims, each verified against two context chunks by an NLI model, with the
// grounded-vs-correct matrix on the floor; 2 five statements and six citations wired by beams, scored for citation
// recall and precision (with leave-one-out on S4); 3 SelfCheckGPT: five stochastic samples checking four sentences
// under a threshold plate, and the production detector chain; 4 why guessing wins under accuracy-only scoring, and a
// row of nine defence gates a question passes through. Every number on the sheet is the section's own.
import { seg, slider } from '../engine/controls';
import { type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_CITE: Pose = { az: -0.1, el: 0.58, zoom: 0.86, fx: 0, fy: 0 };
const P_SELF: Pose = { az: -0.22, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_WHY: Pose = { az: -0.14, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'EVERY CLAIM NEEDS A WITNESS · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) =>
    m.send(
      stops.map((s) => (Array.isArray(s) ? s : R(s))),
      c,
      { speed, onDone },
    );
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const setH = (o: Prism, H: number, anim: boolean, z0?: number) => {
    o.H = H;
    if (anim) clock.to(o, { h: H, ...(z0 === undefined ? {} : { z0 }), duration: 0.6, ease: 'power3.out' });
    else {
      if (o.alpha > 0.01) o.h = H;
      if (z0 !== undefined) o.z0 = z0;
    }
  };
  const ft = (g: Element, x: number, y: number, s: string, cls = 'pg-lbl-s', anchor = 'start') => {
    const e = txt(k, g, x, y, s, cls, anchor);
    e.style.fontSize = '15px';
    return e;
  };

  /* ================= 1 · faithfulness, claim by claim ================= */
  const ctx1 = m.box({ x: -470, y: -210, w: 54, d: 48, h: 30, look: 'doc', label: '[1]', labelAt: 'side', spec: '[1] “Damaged items can be returned within 30 days.”' });
  const ctx2 = m.box({ x: -470, y: -90, w: 54, d: 48, h: 30, look: 'doc', label: '[2]', labelAt: 'side', spec: '[2] “Refunds go to the original payment method within 5 business days of approval.”' });
  const nli = m.box({ x: -250, y: -150, w: 150, d: 80, h: 30, tone: 'blue', look: 'none', label: 'NLI CROSS-ENCODER', sub: 'PREMISE CHUNK · HYPOTHESIS CLAIM', spec: 'VERIFY: an NLI model (e.g. DeBERTa-v3 on MNLI/SNLI) gives P(entailment); take the max over chunks. Or an LLM judge with an evidence quote.' });
  const CL: [string, number, number][] = [
    ['Damaged items returnable within 30 days', 0.97, 1],
    ['Refunds within 5 business days', 0.93, 2],
    ['Refund goes to original card', 0.81, 2],
    ['Return shipping is free', 0.08, 0],
    ['Store credit is available', 0.04, 0],
  ];
  const CX = (i: number) => -60 + i * 86;
  const claims = CL.map(([s, p, c], i) => m.box({ x: CX(i), y: -150, w: 60, d: 60, h: p * 130, tone: p > 0.5 ? 'green' : 'rose', look: 'none', label: p.toFixed(2), sub: `CLAIM ${i + 1}`, spec: `CLAIM ${i + 1} “${s}”: best P(entail) ${p.toFixed(2)}${c ? ` (chunk ${c})` : ''} → ${p > 0.5 ? 'supported' : 'unsupported'}.` }));
  const faith = m.box({ x: 440, y: -150, w: 76, d: 76, h: 0.6 * 130, tone: 'amber', look: 'none', label: '0.60', sub: 'FAITHFULNESS', spec: 'FAITHFULNESS = supported claims ÷ total claims = 3 ÷ 5. Keep the per-claim verdicts: they drive UI flags and fixes.' });
  const matrix = m.plane({ x: -480, y: 40, kind: 'floor', spec: 'GROUNDED ≠ CORRECT: measure both.' });
  const MQ: [number, number, string, Color][] = [
    [0, 0, 'ideal', 'green'],
    [1, 0, 'lucky guess', 'amber'],
    [0, 1, 'stale source', 'amber'],
    [1, 1, 'hallucination', 'rose'],
  ];
  MQ.forEach(([cx, cy, s, c]) => {
    const r = k.mk('rect', { x: 110 + cx * 150, y: 30 + cy * 70, width: 146, height: 66, rx: 4 }, matrix.g);
    r.style.fill = `var(--${c})`;
    r.style.fillOpacity = '0.12';
    r.style.stroke = `var(--${c})`;
    ft(matrix.g, 116 + cx * 150, 70 + cy * 70, s);
  });
  ft(matrix.g, 110, 20, 'GROUNDED        NOT GROUNDED', 'pg-lbl').style.whiteSpace = 'pre';
  ft(matrix.g, 0, 70, 'CORRECT', 'pg-lbl');
  ft(matrix.g, 0, 140, 'INCORRECT', 'pg-lbl');
  const faC = card(k, m, { x: 250, y: 200, w: 520, h: 116, spec: 'THE ANSWER as the user would see it.' });
  const faL = rows(k, faC.g, -244, 28, 4, 22);
  faL[0].classList.add('pg-note-k');
  st.add('faith', [ctx1, ctx2, nli, ...claims, faith], [matrix, faC]);
  let safe = false;
  let judge: 'nli' | 'llm' = 'nli';
  function drawFaith(anim: boolean) {
    claims.forEach((o, i) => {
      if (CL[i][1] > 0.5) return;
      if (anim) m.toggle(!safe, o);
    });
    faL[0].textContent = safe ? 'SAFE OUTPUT · unsupported sentences dropped' : 'RAW ANSWER · 2 unsupported sentences flagged';
    faL[0].style.fill = `var(--${safe ? 'green' : 'rose'})`;
    faL[1].textContent = 'You can return damaged items within 30 days.';
    faL[2].textContent = 'Refunds arrive within 5 business days to your original card.';
    faL[3].textContent = safe ? '' : 'Shipping for the return is free. Store credit is also available.';
    faL[3].style.fill = 'var(--rose)';
    k.readout(
      judge === 'nli' ? 'NLI · MAX P(ENTAIL) OVER CHUNKS' : 'LLM JUDGE · STRUCTURED OUTPUT',
      'FAITHFULNESS 3 ÷ 5 = 0.60',
      judge === 'nli' ? 'MILLISECONDS PER PAIR ON GPU · ~512-TOKEN PREMISE LIMIT' : '{claim, verdict, evidence_quote}: CHECK THE QUOTE EXISTS VERBATIM',
      'amber',
    );
  }
  function askFaith(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      [ctx1, ctx2].forEach((c) => route([c, nli], 'blue', 600));
    }, at);
    CL.forEach(([, p, c], i) =>
      t.add(() => {
        if (c) route([c === 1 ? ctx1 : ctx2, nli, claims[i]], 'green', 640, () => land(claims[i], 'green', 6));
        else route([nli, claims[i]], 'rose', 640, () => land(claims[i], 'rose', 14));
        if (i === 4) clock.call(1.2, () => claims.forEach((o, j) => CL[j][1] > 0.5 && route([o, faith], 'amber', 640)));
        if (judge === 'llm' && i === 3) m.tag(claims[i].x, claims[i].y, 90, '{verdict: "unsupported", evidence_quote: ""}', 'rose');
        void p;
      }, at + 0.8 + i * 0.35),
    );
  }

  /* ================= 2 · citation evaluation ================= */
  const SX = (i: number) => -380 + i * 140;
  const stmts = [0, 1, 2, 3, 4].map((i) => m.box({ x: SX(i), y: 40, w: 90, d: 46, h: 46, tone: 'blue', look: 'none', label: `S${i + 1}`, labelAt: 'front', spec: `STATEMENT ${i + 1} of the answer.` }));
  // statement → its citations
  const CITE: number[][] = [[1], [2, 3], [4], [5, 6], []];
  const citeX = (c: number) => {
    const s = CITE.findIndex((l) => l.includes(c));
    const l = CITE[s];
    return SX(s) + (l.length === 2 ? (l.indexOf(c) ? 28 : -28) : 0);
  };
  const cites = [1, 2, 3, 4, 5, 6].map((c) => m.box({ x: citeX(c), y: -170, z0: 40, w: 36, d: 36, h: 24, tone: 'cyan', look: 'none', label: `[${c}]`, spec: `CITATION [${c}]` }));
  const citeBeams = [1, 2, 3, 4, 5, 6].map((c) => {
    const s = CITE.findIndex((l) => l.includes(c));
    return m.beam(() => [cites[c - 1].x, cites[c - 1].y, cites[c - 1].z0 + cites[c - 1].lift], () => [stmts[s].x, stmts[s].y, stmts[s].H], 'cyan');
  });
  const SUP = [true, true, false, true, false];
  const RELC = [true, true, false, false, true, true]; // [1] [2] relevant, [3] [4] irrelevant, [5] [6] jointly relevant
  const CT: [string, number][] = [
    ['RECALL', 0.6],
    ['PRECISION', 0.667],
    ['F1', 0.632],
  ];
  const ctTow = CT.map(([n, v], i) => m.box({ x: 250 + i * 115, y: -150, w: 60, d: 60, h: v * 140, tone: i === 2 ? 'amber' : 'green', look: 'none', label: v.toFixed(v === 0.6 ? 2 : 3), sub: n, spec: n === 'RECALL' ? 'CITATION RECALL = supported statements ÷ statements = {S1, S2, S4} = 3 ÷ 5.' : n === 'PRECISION' ? 'CITATION PRECISION = relevant ÷ all citations = {1, 2, 5, 6} = 4 ÷ 6.' : 'CITATION F1 = 2 × 0.60 × 0.667 ÷ (0.60 + 0.667) = 0.800 ÷ 1.267.' }));
  const ciC = card(k, m, { x: -120, y: 250, w: 600, h: 80, spec: 'CHECKS THAT CATCH REAL BUGS, before any semantic check.' });
  const ciL = rows(k, ciC.g, -284, 28, 3, 22);
  ciL[0].classList.add('pg-note-k');
  st.add('cite', [...stmts, ...cites, ...ctTow], [ciC], citeBeams);
  type CView = 'recall' | 'precision' | 'loo';
  let cView: CView = 'recall';
  function drawCite() {
    stmts.forEach((o, i) => m.tone(o, cView === 'recall' ? (SUP[i] ? 'green' : 'rose') : 'blue'));
    cites.forEach((o, c) => m.tone(o, cView === 'precision' ? (RELC[c] ? 'green' : 'rose') : 'cyan'));
    citeBeams.forEach((b, c) => m.beamStyle(b, { color: cView === 'precision' ? (RELC[c] ? 'green' : 'rose') : 'cyan' }));
    ctTow.forEach((o, i) => clock.to(o, { lift: (cView === 'recall' && i === 0) || (cView === 'precision' && i === 1) ? 12 : 0, duration: 0.3 }));
    const TXT: Record<CView, [string, string, string]> = {
      recall: ['Citation recall: does each statement’s citations entail it?', 'S1 ✔ [1] · S2 ✔ [2] · S3 ✘ [4] · S4 ✔ [5]+[6] · S5 ✘ no citation', '3 of 5 statements supported → 0.60'],
      precision: ['Citation precision: is each citation pulling its weight?', '[3]: doesn’t entail S2 alone, not needed → irrelevant · [4] irrelevant', '[1] [2] [5] [6] relevant → 4 ÷ 6 = 0.667'],
      loo: ['Leave-one-out on S4: neither [5] nor [6] entails it alone', 'together they do; remove either and support breaks', 'so both are jointly necessary → both relevant'],
    };
    TXT[cView].forEach((s, i) => (ciL[i].textContent = s));
    k.readout(cView === 'recall' ? 'CITATION RECALL' : cView === 'precision' ? 'CITATION PRECISION' : 'LEAVE-ONE-OUT', cView === 'recall' ? '3 ÷ 5 = 0.60' : cView === 'precision' ? '4 ÷ 6 = 0.667' : 'S4 NEEDS [5] AND [6]', 'F1 = 0.632 · VALIDATE CITED IDS AND QUOTED SPANS FIRST', cView === 'loo' ? 'amber' : 'green');
  }
  function askCite(t: gsap.core.Timeline, at: number, view: CView = cView) {
    t.add(() => {
      cView = view;
      k.ui.mark('cv', view);
      m.clear();
      cites.forEach((o) => (o.lift = 0));
      drawCite();
    }, at);
    if (view === 'loo') {
      t.add(() => clock.to(cites[4], { lift: 60, duration: 0.6, ease: 'power2.out' }), at + 0.6);
      t.add(() => {
        m.tone(stmts[3], 'rose');
        land(stmts[3], 'rose', 14);
        m.tag(stmts[3].x, stmts[3].y, 110, 'WITHOUT [5]: [6] ALONE DOES NOT ENTAIL S4', 'rose');
      }, at + 1.3);
      t.add(() => {
        clock.to(cites[4], { lift: 0, duration: 0.6 });
        m.tone(stmts[3], 'green');
      }, at + 3.2);
      return;
    }
    t.add(() => cites.forEach((o, c) => route([o, stmts[CITE.findIndex((l) => l.includes(c + 1))]], view === 'precision' ? (RELC[c] ? 'green' : 'rose') : 'cyan', 560)), at + 0.6);
    t.add(() => {
      if (view === 'recall') m.tag(stmts[4].x, stmts[4].y, 90, 'NO CITATION → 0', 'rose');
      route([view === 'recall' ? stmts[3] : cites[5], ctTow[view === 'recall' ? 0 : 1]], 'green', 600);
    }, at + 1.8);
  }

  /* ================= 3 · hallucination detection ================= */
  const main = m.box({ x: -470, y: 30, w: 100, d: 86, h: 40, tone: 'mag', look: 'robot', label: 'MAIN ANSWER', labelAt: 'front', spec: 'CLOSED-BOOK: “Give a short bio of the physicist Lise Meitner.” No retrieval, no logits needed.' });
  const samples = [0, 1, 2, 3, 4].map((i) => m.box({ x: -260 + i * 120, y: -220, w: 56, d: 50, h: 28, tone: 'blue', look: 'robot', label: `SAMPLE ${i + 1}`, spec: `STOCHASTIC SAMPLE ${i + 1} (temperature 1.0): if the model knows a fact, samples repeat it.` }));
  const SENT: [string, number][] = [
    ['Born in Vienna in 1878', 0.04],
    ['Co-discovered nuclear fission with Otto Hahn', 0.11],
    ['Won the Nobel Prize in Physics in 1944', 0.83],
    ['Element 109, meitnerium, is named after her', 0.07],
  ];
  const sents = SENT.map(([s, v], i) => m.box({ x: -230 + i * 120, y: 30, w: 76, d: 66, h: Math.max(4, v * 150), tone: 'green', look: 'none', label: v.toFixed(2), sub: `SENTENCE ${i + 1}`, spec: `“${s}” · SelfCheck-NLI contradiction ${v.toFixed(2)} (0 = consistent, 1 = contradicted).` }));
  const thrPlate = m.box({ x: -50, y: 30, z0: 75, w: 520, d: 120, h: 2, tone: 'amber', glass: 0.2, shadow: false, look: 'none', label: 'THRESHOLD', labelAt: 'side', spec: 'THE THRESHOLD: sentences scoring at or above it are flagged. Tune it on in-domain labelled data.' });
  const passT = m.box({ x: 480, y: 30, w: 70, d: 70, h: 0.26 * 150, tone: 'amber', look: 'none', label: '0.26', sub: 'PASSAGE SCORE', spec: 'PASSAGE SCORE = (0.04 + 0.11 + 0.83 + 0.07) ÷ 4 = 0.26.' });
  const CHAIN: [string, string, string][] = [
    ['CHEAP DETECTOR', '100% OF RESPONSES', 'NLI, HHEM-2.1-Open (0–1 score) or LettuceDetect (token spans): low cost, run on everything.'],
    ['LLM JUDGE', 'FLAGGED + SAMPLED', 'AN LLM JUDGE lists unsupported spans with evidence, on flagged and sampled responses.'],
    ['HUMAN REVIEW', 'THE DISAGREEMENTS', 'HUMANS review where the detector and the judge disagree.'],
  ];
  const chain = CHAIN.map(([n, s, sp], i) => m.box({ x: -280 + i * 260, y: 220, w: 140, d: 56, h: 18, tone: i === 2 ? 'amber' : 'blue', look: 'none', label: n, sub: s, labelAt: 'front', spec: sp }));
  const chainT = m.trace([[-280, 220], [240, 220]]);
  st.add('detect', [main, ...samples, ...sents, thrPlate, passT, ...chain], [], [chainT]);
  let thr = 50; // hundredths
  function drawDetect(anim: boolean) {
    const t = thr / 100;
    if (anim) clock.to(thrPlate, { z0: t * 150, duration: 0.4, ease: 'power3.out' });
    else thrPlate.z0 = t * 150;
    const flagged = SENT.filter(([, v]) => v >= t).length;
    sents.forEach((o, i) => m.tone(o, SENT[i][1] >= t ? 'rose' : 'green'));
    m.setLabel(thrPlate, `THRESHOLD ${t.toFixed(2)}`);
    k.readout(`SELFCHECK-NLI · THRESHOLD ${t.toFixed(2)}`, `${flagged} OF 4 FLAGGED`, flagged === 1 ? '“WON THE NOBEL PRIZE IN PHYSICS IN 1944”: HAHN GOT THE 1944 CHEMISTRY PRIZE' : 'A MISSED HALLUCINATION VS A FALSE ALARM: TUNE BY THEIR COST', flagged === 1 ? 'rose' : 'amber');
  }
  function askDetect(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      samples.forEach((s, i) => clock.call(i * 0.12, () => route([main, s], 'blue', 640)));
    }, at);
    t.add(() => samples.forEach((s, i) => sents.forEach((o, j) => (i + j) % 2 === 0 && route([s, o], SENT[j][1] > 0.5 ? 'rose' : 'green', 600))), at + 1.4);
    t.add(() => {
      sents.forEach((o, j) => SENT[j][1] >= thr / 100 && land(o, 'rose', 16));
      route([sents[2], passT], 'amber', 560);
    }, at + 3);
  }
  function chainFlow() {
    m.drawTrace(clock.timeline(), 0, true, chainT);
    clock.loop(() => route([chain[0], chain[1], chain[2]], 'blue', 360), 1.4);
  }

  /* ================= 4 · why LLMs hallucinate, and the defences ================= */
  const SH = { z: 90, s: 1.1 }; // the scoreboard shelf height and units per point
  // the zero line: bars above it score points, bars below lose them
  const zero = m.beam(() => [-460, 170, SH.z + 3], () => [-200, 170, SH.z + 3], 'amber');
  m.beamStyle(zero, { color: 'pen', dash: 'solid', width: 2 });
  const guess = m.box({ x: -400, y: 170, z0: SH.z + 3, w: 64, d: 64, h: 20 * SH.s, tone: 'amber', look: 'none', label: '20', sub: 'ALWAYS GUESS', spec: 'ALWAYS GUESS: 20 right, 80 wrong.' });
  const idk = m.box({ x: -260, y: 170, z0: SH.z + 3, w: 64, d: 64, h: 2, tone: 'green', look: 'none', label: '0', sub: '“I DON’T KNOW”', spec: 'SAY “I DON’T KNOW”: 0 points, but no wrong answers.' });
  const GATES = ['1 GROUND', '2 ABSTAIN', '3 QUOTE FIRST', '4 VERIFY IN CODE', '5 CONSTRAIN', '6 LOW TEMP', '7 VERIFY, THEN ANSWER', '8 DETECT', '9 HUMAN REVIEW'];
  const GSPEC = [
    'GROUND with retrieval or tools: move facts out of the weights. The biggest lever.',
    'PERMIT ABSTENTION with an exact phrase (NOT_IN_DOCUMENTS) and count it as a success in evals.',
    'QUOTE FIRST: extract the supporting quote, then answer only from it.',
    'CITE AND VERIFY IN CODE: the quote must exist in the source; cited ids must have been retrieved.',
    'CONSTRAIN OUTPUT: schemas, enums, null for unknown fields.',
    'LOWER RANDOMNESS for factual tasks.',
    'VERIFY, THEN ANSWER: Chain-of-Verification drafts, answers its own check questions, then revises.',
    'DETECT: claim checks and self-consistency.',
    'HUMAN REVIEW for high-stakes output.',
  ];
  const GX = (i: number) => -60 + i * 64;
  const gates = GATES.map((n, i) => m.box({ x: GX(i), y: -190, w: 10, d: 100, h: 70, tone: 'blue', glass: 0.35, shadow: false, look: 'none', label: n, labelAt: i % 2 ? 'below' : 'top', spec: GSPEC[i] }));
  const spec = m.box({ x: -470, y: -190, w: 56, d: 50, h: 30, look: 'doc', label: 'BREWMAX X200', sub: 'SPEC SHEET', spec: 'THE SPEC SHEET: “The glass jug should be washed by hand.”' });
  const asker = m.box({ x: -260, y: -190, w: 56, d: 56, h: 30, look: 'robot', tone: 'mag', label: 'ASSISTANT', spec: 'KITCHENLY’S ASSISTANT, asked: “Is the jug dishwasher-safe?”' });
  const outT = m.box({ x: 520, y: -190, w: 20, d: 20, h: 4, tone: 'grey', look: 'none', shadow: false, spec: 'WHAT THE USER SEES.' });
  const whyC = card(k, m, { x: 260, y: 215, w: 540, h: 110, spec: 'THE PLAYBOOK ON ONE QUESTION. No layer reaches zero: stack them and measure faithfulness and abstention rate.' });
  const whyL = rows(k, whyC.g, -264, 28, 4, 22);
  whyL[0].classList.add('pg-note-k');
  st.add('why', [guess, idk, ...gates, spec, asker, outT], [whyC], [zero]);
  let penal = false;
  type Scn = 'raw' | 'quote' | 'code';
  let scn: Scn = 'quote';
  function drawScore(anim: boolean) {
    const g = penal ? -60 : 20;
    const h = Math.abs(g) * SH.s;
    setH(guess, h, anim, g < 0 ? SH.z - h : SH.z + 3);
    m.setLabel(guess, penal ? '20 − 80 = −60' : '20');
    m.tone(guess, penal ? 'rose' : 'amber');
    m.tone(idk, penal ? 'green' : 'grey');
    k.readout(penal ? 'PENALISE ERRORS (+1 / −1 / 0)' : 'ACCURACY ONLY (+1 / 0 / 0)', penal ? '“I DON’T KNOW” WINS · 0 VS −60' : 'THE GUESSER WINS · 20 VS 0', penal ? 'WRONG ANSWERS NOW COST POINTS' : 'A MODEL TUNED TO THIS LEARNS TO GUESS (KALAI ET AL. 2025)', penal ? 'green' : 'rose');
  }
  const SCN: Record<Scn, { lines: string[]; c: Color; upto: number }> = {
    raw: { lines: ['UNGROUNDED, TEMPERATURE 0.9', '“Yes, the jug is dishwasher-safe.”', 'extrinsic: plausible, unverifiable', ''], c: 'rose', upto: -1 },
    quote: { lines: ['QUOTE-FIRST PROMPT + ABSTAIN PHRASE', '{"quote": "", "answer": "NOT_IN_DOCUMENTS", "found": false}', 'app: “Not stated in the product documents;', 'the care guide says to hand-wash the jug.”'], c: 'green', upto: 2 },
    code: { lines: ['CODE CHECK ON A FABRICATED QUOTE', 'quote: “The jug is dishwasher-safe.”', 'verbatim lookup: 0 matches in 2 documents', 'so the app abstains anyway'], c: 'amber', upto: 3 },
  };
  function drawScn() {
    const S = SCN[scn];
    whyL.forEach((e, i) => {
      e.textContent = S.lines[i];
      e.style.fill = i === 0 ? `var(--${S.c})` : i === 1 && scn === 'raw' ? 'var(--rose)' : '';
    });
    gates.forEach((o, i) => m.tone(o, S.upto < 0 ? 'grey' : i <= S.upto ? (i === S.upto && scn === 'code' ? 'amber' : 'green') : 'blue'));
  }
  function askWhy(t: gsap.core.Timeline, at: number, s: Scn = scn) {
    t.add(() => {
      scn = s;
      k.ui.mark('scn', s);
      drawScn();
      m.clear();
      m.tag(asker.x, asker.y + 80, 0, '“Is the jug dishwasher-safe?”', 'amber');
      route([spec, asker], 'blue', 600);
    }, at);
    t.add(() => {
      const S = SCN[s];
      if (S.upto < 0) route([asker, [GX(0), -130, 90, 1], [GX(8), -130, 90, 0], outT], 'rose', 520, () => land(outT, 'rose', 16));
      else route([asker, ...gates.slice(0, S.upto + 1), outT], S.c, 520, () => land(outT, S.c, 14));
    }, at + 1);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Faithfulness: every claim backed by the context',
      body: '<p>A faithful answer is a good witness: it says only what the documents in front of it say. <b>Decompose</b> the answer into atomic claims, <b>verify</b> each against the context (an NLI cross-encoder, premise = chunk, hypothesis = claim, max over chunks; or an LLM judge with an evidence quote), and <b>score</b> supported ÷ total.</p><p>Here three of five claims are entailed and two (free return shipping, store credit) are not: faithfulness <b>0.60</b>. Keep the per-claim verdicts: the safe output keeps the first two sentences. And grounded is not correct: an answer faithful to a stale source is still wrong.</p>',
      try: () => seg('safe', 'Output', [['raw', 'Raw answer'], ['safe', 'Safe output']], safe ? 'safe' : 'raw') + seg('judge', 'Verifier', [['nli', 'NLI cross-encoder'], ['llm', 'LLM judge']], judge),
      onTry() {
        k.ui.seg('safe', (v) => {
          k.finishBuild();
          safe = v === 'safe';
          drawFaith(true);
        });
        k.ui.seg('judge', (v) => {
          k.finishBuild();
          judge = v as 'nli' | 'llm';
          drawFaith(false);
          k.rerun('faith', (t) => askFaith(t, 0));
        });
      },
      enter() {
        safe = false;
        judge = 'nli';
        drawFaith(false);
      },
      build(t) {
        st.show(t, 'faith', HOME, true);
        askFaith(t, 1.8);
      },
    },
    {
      title: 'Citation evaluation: is each sentence backed by what it cites?',
      body: '<p>A citation is a promise: “you can check this sentence here”. <b>Citation recall</b> (ALCE): a statement counts if its cited passages together entail it; no citation scores 0. <b>Citation precision</b>: a citation is irrelevant if it neither entails the statement alone nor is needed by the others (leave-one-out), so jointly necessary citations count and padding does not.</p><p>Five statements, six citations: recall 3 ÷ 5 = <b>0.60</b>, precision 4 ÷ 6 = <b>0.667</b>, F1 0.632. Before any semantic check, validate that cited ids were retrieved and quoted spans exist verbatim.</p>',
      try: () => seg('cv', 'Show', [['recall', 'Citation recall'], ['precision', 'Citation precision'], ['loo', 'Leave-one-out on S4']], cView),
      onTry() {
        k.ui.seg('cv', (v) => {
          k.finishBuild();
          k.rerun('cite', (t) => askCite(t, 0, v as CView));
        });
      },
      enter() {
        cView = 'recall';
        drawCite();
      },
      build(t) {
        st.show(t, 'cite', P_CITE);
        m.beamOn(t, 1.2, true, ...citeBeams);
        askCite(t, 1.8, 'recall');
        askCite(t, 4.6, 'precision');
      },
    },
    {
      title: 'Hallucination detection: check the documents, or ask again',
      body: '<p>Two ways to catch someone making things up: check their story against the documents (<b>grounding</b> detectors: NLI, HHEM, LettuceDetect, an LLM judge), or ask the same question several times and see if the details change (<b>self-consistency</b>). <b>SelfCheckGPT</b> samples N extra answers and scores each sentence by agreement: no retrieval or logits needed, but a misconception the model always repeats slips through.</p><p>Five samples of a Lise Meitner bio contradict one sentence (0.83: she did not win the 1944 Physics Nobel). At threshold 0.5 one is flagged. In production: a cheap detector on everything, an LLM judge on flagged and sampled, humans on disagreements.</p>',
      try: () => slider('thr', 'Flag threshold', 0, 100, thr, ''),
      onTry() {
        k.ui.bind(
          'thr',
          '',
          (v) => {
            k.finishBuild();
            thr = v;
            drawDetect(true);
          },
          (v) => (v / 100).toFixed(2),
        );
      },
      enter() {
        thr = 50;
        drawDetect(false);
      },
      build(t) {
        st.show(t, 'detect', P_SELF);
        askDetect(t, 1.6);
      },
      ambient: chainFlow,
    },
    {
      title: 'Why LLMs hallucinate, and the defences that stack',
      body: '<p>An LLM is a brilliant improviser, not a database: trained for <b>plausible</b> next tokens, with no built-in “I am unsure”. Rare or post-cutoff facts get guessed, and <b>accuracy-only grading rewards guessing</b>: on 100 unknowable questions a guesser scores 20 and “I don’t know” 0; penalise errors and the guesser drops to −60.</p><p>Prevent it by impact: <b>ground</b>, permit <b>abstention</b>, <b>quote first</b>, <b>verify in code</b>, constrain output, lower temperature, verify-then-answer, detect, human review. No layer reaches zero: stack them and measure faithfulness and abstention rate.</p>',
      try: () => seg('score', 'Grading', [['acc', 'Accuracy only'], ['pen', 'Penalise errors']], penal ? 'pen' : 'acc') + seg('scn', 'The jug question', [['raw', 'Ungrounded'], ['quote', 'Quote-first'], ['code', 'Code check']], scn),
      onTry() {
        k.ui.seg('score', (v) => {
          k.finishBuild();
          penal = v === 'pen';
          drawScore(true);
        });
        k.ui.seg('scn', (v) => {
          k.finishBuild();
          k.rerun('why', (t) => askWhy(t, 0, v as Scn));
        });
      },
      enter() {
        penal = false;
        scn = 'raw';
        drawScore(false);
        drawScn();
      },
      build(t) {
        st.show(t, 'why', P_WHY);
        m.beamOn(t, 1, true, zero);
        t.add(() => {
          penal = true;
          k.ui.mark('score', 'pen');
          drawScore(true);
        }, 2.4);
        askWhy(t, 3.4, 'raw');
        askWhy(t, 6.4, 'quote');
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      safe = false;
      judge = 'nli';
      cView = 'recall';
      thr = 50;
      penal = false;
      scn = 'quote';
    },
  };
}

const script: TopicScript = {
  marks: ['Faithfulness', 'Citations', 'Detection', 'Why + prevention'],
  label:
    'A 3D model of groundedness and hallucinations, one station per section on a plinth: an answer split into five claims verified against two chunks next to a grounded-versus-correct matrix, statements wired to citations scored for recall and precision, five stochastic samples checking four sentences under a threshold plate, and a guessing scoreboard beside a row of nine defence gates',
  titleBlock: { title: 'GROUNDEDNESS · HALLUCINATIONS', drawing: 'DRAWING R.09 · GENAI.LEARN', scale: '1 BLOCK = 1 CLAIM · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
