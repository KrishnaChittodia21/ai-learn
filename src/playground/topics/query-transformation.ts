// Query Transformation playground: "The query workshop", one station per Learn section on one plinth.
// 1 rewriting: a chat's last turn goes to the retriever raw or through a rewriter, and the right policy's cosine tower
// grows; 2 expansion: the query grows a stack of expansion terms and the target policy climbs a 14-slot rank lane;
// 3 multi-query: four lanes (original + 3 variants) leave rank blocks per doc, fused by RRF into towers;
// 4 decomposition: one question, single-shot vs a parallel split into leave-length towers vs a sequential chain;
// 5 HyDE: a hypothetical passage is embedded instead of the question and the true chunk climbs a 6-level rack;
// 6 self-query: the LLM splits a request into a query plus filter blocks, validated, and a grid of report tiles.
// Every number on the sheet is the section's own (its text or worked example).
import { hint, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_EXP: Pose = { az: -0.2, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_MQ: Pose = { az: -0.12, el: 0.66, zoom: 0.84, fx: 0, fy: 0 };
const P_DEC: Pose = { az: -0.16, el: 0.56, zoom: 0.84, fx: 0, fy: 0, cy: 370 };
const P_HYDE: Pose = { az: -0.1, el: 0.5, zoom: 0.86, fx: 0, fy: 0, cy: 380 };
const P_SQ: Pose = { az: -0.18, el: 0.64, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE QUERY WORKSHOP · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const say = (els: SVGTextElement[], lines: string[], c?: Color) => {
    els.forEach((e, i) => (e.textContent = lines[i] ?? ''));
    els[0].style.fill = c ? `var(--${c})` : '';
  };
  /** move a part's height now (try-its) or set it (builds; only once it is up) */
  const grow = (o: Prism, H: number, animate: boolean) => {
    o.H = H;
    if (animate) clock.to(o, { h: H, duration: 0.7, ease: 'power3.inOut' });
    else if (o.alpha > 0.5) o.h = H;
  };

  /* ================= 1 · query rewriting ================= */
  const chatC = card(k, m, { x: -360, y: -150, w: 380, h: 96, spec: 'THE CHAT HISTORY: the retriever never sees it, only the last message.' });
  const chatL = rows(k, chatC.g, -176, 28, 3, 22);
  ['User: “What’s the laptop policy for new hires?”', 'Bot: “New hires get a 14-inch laptop,', '      refreshed every 3 years.”'].forEach((s, i) => (chatL[i].textContent = s));
  const rUser = m.box({ x: -470, y: 120, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE LAST TURN: “and for contractors?”' });
  const rewriter = m.prism({ x: -230, y: 120, base: hex(50), h: 30, tone: 'mag', look: 'none', label: 'REWRITER', sub: 'SMALL MODEL · ~250 MS', labelAt: 'front', spec: 'REWRITE: one small-model call, ~60 input tokens of history summary + 15 output tokens. Keep IDs, numbers and quotes verbatim.' });
  const retr = m.prism({ x: 0, y: 20, base: cyl(48), h: 44, tone: 'cyan', look: 'db', label: 'RETRIEVER', sub: 'NO CHAT MEMORY', spec: 'THE RETRIEVER sees only the text it is given.' });
  const RDOCS: [string, string][] = [
    ['EQUIPMENT ADDENDUM', 'the contractor equipment addendum (the answer)'],
    ['ONBOARDING CHECKLIST', 'the contractor onboarding checklist'],
    ['INVOICE RULES', 'contractor invoice rules'],
  ];
  const rDocs = RDOCS.map(([n, s], i) => m.box({ x: 230 + i * 120, y: -130 + i * 60, w: 70, d: 70, h: i ? 40 : 0.44 * 150, tone: i ? 'blue' : 'amber', look: 'none', label: i ? n : '0.44', sub: i ? '' : n, labelAt: i ? 'below' : 'top', spec: `DOC: ${s}.` }));
  st.add('rewrite', [rUser, rewriter, retr, ...rDocs], [chatC]);
  let rewrite = true;
  function drawRewrite(animate: boolean) {
    grow(rDocs[0], (rewrite ? 0.81 : 0.44) * 150, animate);
    m.setLabel(rDocs[0], rewrite ? '0.81 · #1' : '0.44 · NOT IN TOP 10');
    m.tone(rDocs[0], rewrite ? 'green' : 'grey');
    rDocs.slice(1).forEach((o) => {
      m.tone(o, rewrite ? 'grey' : 'rose');
      clock.to(o, { lift: rewrite ? 0 : 14, duration: animate ? 0.35 : 0.01 });
    });
    k.readout(rewrite ? 'REWRITTEN · STANDALONE' : 'RAW LAST TURN', rewrite ? 'COSINE 0.81 · #1' : 'NOT IN THE TOP 10', rewrite ? '“laptop policy for contractors”' : '“and for contractors?” → onboarding checklist, invoice rules', rewrite ? 'green' : 'rose');
  }
  function askRewrite(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.tag(rUser.x, rUser.y, 80, '“and for contractors?”', 'amber');
      if (rewrite) {
        route([rUser, rewriter], 'amber', 560, () => m.tag(retr.x - 40, retr.y + 120, 10, '“laptop policy for contractors”', 'green'));
      } else route([rUser, retr], 'rose', 560);
    }, at);
    t.add(() => {
      if (rewrite) route([rewriter, retr, rDocs[0]], 'green', 560, () => land(rDocs[0], 'green', 14));
      else rDocs.slice(1).forEach((o) => route([retr, o], 'rose', 600, () => land(o, 'rose')));
      drawRewrite(true);
    }, at + 1.4);
  }

  /* ================= 2 · query expansion ================= */
  const EXP = ['involuntary separation', 'termination', 'redundancy', 'separation pay', 'notice period'];
  const eUser = m.box({ x: -480, y: 60, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE QUERY: “laid off severance” over an HR corpus with BM25.' });
  const eLlm = m.box({ x: -280, y: 150, w: 90, d: 70, h: 34, tone: 'mag', look: 'robot', label: 'LLM', sub: '+200 MS · CACHEABLE', labelAt: 'front', spec: 'LLM EXPANSION: one extra ~200 ms call that suggests the words the documents use.' });
  const qBase = m.box({ x: -330, y: -220, w: 110, d: 70, h: 24, tone: 'amber', look: 'none', label: 'laid off severance', sub: 'ORIGINAL TERMS ×2', labelAt: 'side', spec: 'THE ORIGINAL TERMS, boosted ×2 so expansions add recall without hijacking the query.' });
  const terms = EXP.map((s, i) => m.box({ x: -330, y: -220, z0: 24 + i * 14, w: 100, d: 62, h: 12, tone: 'mag', look: 'none', label: s, labelAt: 'side', spec: `EXPANSION TERM: “${s}”.` }));
  const SLOT = (r: number) => -40 + (r - 1) * 42;
  const slots = m.plane({ x: 0, y: 0, kind: 'floor', spec: 'THE BM25 RANKING: slot 1 at the left, slot 14 at the right.' });
  for (let r = 1; r <= 14; r++) {
    k.mk('rect', { class: 'pg-ink-thin', x: SLOT(r) - 18, y: -26, width: 36, height: 52, rx: 4 }, slots.g);
    txt(k, slots.g, SLOT(r), 50, `#${r}`, 'pg-lbl-s', 'middle').style.fontSize = '14px';
  }
  const TOP3 = ['Layoffs FAQ for managers', 'Severance tax form', 'Office closures'];
  const top3 = TOP3.map((s, i) => m.box({ x: SLOT(i + 1), y: 0, w: 34, d: 40, h: 26, tone: 'blue', look: 'none', spec: `ORIGINAL BM25 #${i + 1}: “${s}”.` }));
  const target = m.box({ x: SLOT(14), y: 0, w: 34, d: 40, h: 40, tone: 'amber', look: 'none', label: 'SEPARATION BENEFITS', spec: 'THE POLICY the user needs, “Involuntary Separation Benefits”: it never says “laid off”.' });
  const expC = card(k, m, { x: 180, y: 230, w: 460, h: 70 });
  const expL = rows(k, expC.g, -214, 28, 2, 22);
  st.add('expand', [eUser, eLlm, qBase, target], [slots, expC]);
  st.add('expand-live', [...terms, ...top3]); // raised by the chapter, not by the station
  let expand = true;
  function drawExpand(animate: boolean) {
    if (animate) {
      clock.to(target, { x: SLOT(expand ? 1 : 14), duration: 1, ease: 'power3.inOut' });
      m.toggle(expand, ...terms);
      m.toggle(!expand, ...top3);
    } else {
      target.x = SLOT(expand ? 1 : 14);
      if (!expand) m.set(false, ...terms);
      else m.set(false, ...top3);
    }
    m.tone(target, expand ? 'green' : 'amber');
    say(expL, expand ? ['EXPANDED · “Involuntary Separation Benefits” #1', 'original terms boosted ×2; rerank to recover precision'] : ['ORIGINAL · top 3: ' + TOP3.join(', '), 'the separation policy ranks #14'], expand ? 'green' : 'rose');
    k.readout('RECALL@10 · 120 HR QUESTIONS', expand ? '79%' : '64%', expand ? '+ ONE ~200 MS LLM CALL (CACHEABLE)' : 'BM25 CANNOT MATCH SYNONYMS', expand ? 'green' : 'rose');
  }

  /* ================= 3 · multi-query ================= */
  const LANES = ['ORIGINAL', 'V1', 'V2', 'V3'];
  const VARIANTS = ['“Why is my build slow?”', '“CI pipeline performance troubleshooting”', '“reduce Docker image build time cache layers”', '“Gradle build speed optimisation”'];
  // lanes run front to back (one column each); each doc is a row that ends in its fused tower
  const LX = (i: number) => -250 + i * 120;
  const mUser = m.box({ x: -490, y: -120, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE QUESTION: “Why is my build slow?” over engineering docs.' });
  const mLlm = m.box({ x: -470, y: 140, w: 90, d: 70, h: 34, tone: 'mag', look: 'robot', label: 'LLM', sub: '3 VARIANTS', labelAt: 'front', spec: 'ONE LLM CALL (~200–600 ms) writes 3 phrasings; keep the original too.' });
  const heads = LANES.map((n, i) => m.box({ x: LX(i), y: 175, w: 70, d: 44, h: 16, tone: i ? 'mag' : 'amber', look: 'none', label: n, labelAt: 'front', spec: `${n}: ${VARIANTS[i]}` }));
  const laneTr = LANES.map((_, i) => m.trace([[LX(i), 175], [LX(i), -250]], { dashed: true }));
  const MDOCS = ['BUILD CACHING GUIDE', 'DOCKER LAYER CACHING', 'SLOW LAPTOP FAQ'];
  const DY = [-220, -85, 50];
  // rank of each doc in each lane (null = not found), and its RRF score (k = 60)
  const RANKS: (number | null)[][] = [
    [4, 1, 2, 3],
    [null, 5, 1, null],
    [1, null, null, null],
  ];
  const RRF = [0.064, 0.0318, 0.0164];
  const marks = RANKS.flatMap((rs, d) => rs.map((r, l) => (r ? m.box({ x: LX(l), y: DY[d], w: 44, d: 44, h: (7 - r) * 7, tone: 'cyan', look: 'none', label: `#${r}`, spec: `${MDOCS[d].toLowerCase()} at rank ${r} for ${LANES[l].toLowerCase()}.` }) : null)));
  const rowTr = DY.map((y) => m.trace([[LX(0) - 40, y], [300, y]], { dashed: true }));
  const fused = MDOCS.map((n, d) => m.box({ x: 330, y: DY[d], w: 64, d: 56, h: RRF[d] * 1500, tone: 'green', look: 'none', label: RRF[d].toFixed(4), sub: n, labelAt: 'side', spec: `${n}: RRF score ${RRF[d].toFixed(4)} = Σ 1/(60 + rank) over the lists that found it.` }));
  const mqC = card(k, m, { x: 360, y: 235, w: 380, h: 70 });
  const mqL = rows(k, mqC.g, -174, 28, 2, 22);
  st.add('multi', [mUser, mLlm, ...heads, ...marks.filter((x): x is Prism => !!x), ...fused], [mqC], [...laneTr, ...rowTr]);
  let fuseAll = true;
  function drawMq(animate: boolean) {
    const on = (l: number) => fuseAll || l === 0;
    RANKS.forEach((rs, d) =>
      rs.forEach((_, l) => {
        const o = marks[d * 4 + l];
        if (o) m.tone(o, on(l) ? (d === 0 ? 'green' : 'cyan') : 'grey');
      }),
    );
    heads.forEach((o, l) => m.tone(o, on(l) ? (l ? 'mag' : 'amber') : 'grey'));
    fused.forEach((o, d) => {
      // original only: the top of that one list stands tallest
      grow(o, fuseAll ? RRF[d] * 1500 : RANKS[d][0] ? (7 - (RANKS[d][0] ?? 7)) * 7 : 2, animate);
      m.setLabel(o, fuseAll ? RRF[d].toFixed(4) : RANKS[d][0] ? `#${RANKS[d][0]}` : '—', MDOCS[d]);
      m.tone(o, (fuseAll ? d === 0 : d === 2) ? (fuseAll ? 'green' : 'rose') : 'grey');
    });
    say(mqL, fuseAll ? ['RAG-FUSION · RRF k = 60', '#1 Build caching guide: every list found it'] : ['ORIGINAL QUERY ONLY', '#1 “Slow laptop FAQ”: unrelated'], fuseAll ? 'green' : 'rose');
    k.readout('RECALL@10 · 150 QUESTIONS', fuseAll ? '82%' : '71%', fuseAll ? '4 LISTS, RETRIEVED IN PARALLEL, FUSED' : 'ONE GUESS AT THE WORDING', fuseAll ? 'green' : 'rose');
  }
  function askMq(t: gsap.core.Timeline, at: number) {
    t.add(() => route([mUser, mLlm], 'amber', 600, () => land(mLlm, 'mag')), at);
    t.add(() => {
      drawMq(false);
      LANES.forEach((_, l) => {
        if (!fuseAll && l) return;
        const stops = RANKS.map((rs, d) => (rs[l] ? marks[d * 4 + l] : null)).filter((x): x is Prism => !!x);
        route([mLlm, heads[l], ...stops], l ? 'mag' : 'amber', 620);
      });
    }, at + 0.9);
    t.add(() => RANKS.forEach((rs, d) => rs.forEach((r, l) => r && (fuseAll || !l) && route([marks[d * 4 + l]!, fused[d]], 'green', 640))), at + 2.8);
  }

  /* ================= 4 · decomposition ================= */
  const dUser = m.box({ x: -490, y: 0, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE QUESTION: “How does our parental leave in the US compare with India, and which is longer?”' });
  const decomp = m.prism({ x: -320, y: 0, base: hex(52), h: 32, tone: 'mag', look: 'none', label: 'DECOMPOSER', sub: '~400 MS', labelAt: 'front', spec: 'DECOMPOSE: 1 extra LLM call (~400 ms) writes self-contained sub-questions; “return [] if it is simple”.' });
  const subUs = m.box({ x: -120, y: -150, w: 120, d: 60, h: 20, tone: 'blue', look: 'none', label: 'SUB-Q 1 · US', spec: 'SUB-QUESTION 1: “parental leave policy United States duration”.' });
  const subIn = m.box({ x: -150, y: 90, w: 120, d: 60, h: 20, tone: 'blue', look: 'none', label: 'SUB-Q 2 · INDIA', labelAt: 'front', spec: 'SUB-QUESTION 2: “parental leave policy India duration”.' });
  const WK = 5; // height per week of leave
  const usT = m.box({ x: 60, y: -170, w: 80, d: 80, h: 12 * WK, tone: 'cyan', look: 'none', label: '12 WEEKS PAID', sub: 'US HANDBOOK §4.2', spec: 'US Benefits Handbook section 4.2: 12 weeks paid.' });
  const inT = m.box({ x: 120, y: 110, w: 80, d: 80, h: 26 * WK, tone: 'cyan', look: 'none', label: '26 WEEKS', sub: 'MATERNITY · INDIA', labelAt: 'side', spec: 'India HR Policy 2026: 26 weeks maternity.' });
  const inP = m.box({ x: 30, y: 120, w: 60, d: 60, h: 4 * WK, tone: 'cyan', look: 'none', label: '4 WEEKS', sub: 'PATERNITY', labelAt: 'front', spec: 'India HR Policy 2026: 4 weeks paternity.' });
  const synth = m.box({ x: 420, y: -40, w: 110, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'SYNTHESIS', sub: 'CITES PER SUB-QUESTION', spec: 'SYNTHESISE: each sub-question with its labelled evidence; cite [1][2].' });
  const step1 = m.box({ x: -100, y: -200, w: 150, d: 54, h: 16, tone: 'amber', look: 'none', label: 'WHICH SERVICE CAUSED THE OUTAGE?', labelAt: 'front', spec: 'SEQUENTIAL STEP 1: answer it first.' });
  const step2 = m.box({ x: 250, y: -200, w: 150, d: 54, h: 16, tone: 'amber', look: 'none', label: 'WHO OWNS PAYMENTS-API?', labelAt: 'front', spec: 'SEQUENTIAL STEP 2: built from step 1’s answer, payments-api.' });
  const decC = card(k, m, { x: -290, y: 265, w: 480, h: 70 });
  const decL = rows(k, decC.g, -224, 28, 2, 22);
  st.add('decomp', [dUser, decomp, subUs, subIn, usT, inT, inP, synth], [decC]);
  st.add('decomp-seq', [step1, step2]); // only the sequential shape raises them
  let dMode: 'single' | 'parallel' | 'seq' = 'parallel';
  function drawDec(animate: boolean) {
    const par = dMode === 'parallel';
    const sub = [subUs, subIn];
    const india = [inT, inP];
    if (animate) {
      m.toggle(dMode !== 'seq', usT, synth);
      m.toggle(par, ...sub, ...india);
      m.toggle(dMode === 'seq', step1, step2);
    } else {
      if (!par) m.set(false, ...sub, ...india);
      if (dMode === 'seq') m.set(false, usT, synth);
      if (dMode !== 'seq') m.set(false, step1, step2);
    }
    if (dMode === 'single') say(decL, ['SINGLE QUERY · only the US handbook', 'the India policy ranked #13: a one-sided answer'], 'rose');
    else if (par) say(decL, ['PARALLEL · “India offers 26 weeks of maternity leave', 'versus 12 weeks paid parental leave in the US [1][2]”'], 'green');
    else say(decL, ['SEQUENTIAL (MULTI-HOP) · answer step 1 first,', 'feed it into step 2 (Self-Ask, least-to-most)'], 'amber');
    k.readout(dMode === 'single' ? 'SINGLE-QUERY RETRIEVAL' : par ? 'PARALLEL · 2 SUB-QUESTIONS' : 'SEQUENTIAL · MULTI-HOP', dMode === 'single' ? 'ONE-SIDED' : par ? '+1 LLM CALL · ~400 MS' : 'STEP 1 → STEP 2', par ? '2 RETRIEVALS IN PARALLEL' : dMode === 'single' ? 'DON’T DECOMPOSE SIMPLE LOOKUPS, DO THIS ONE' : 'A COMPARISON CAN RUN IN PARALLEL; A CHAIN CANNOT', par ? 'green' : dMode === 'single' ? 'rose' : 'amber');
  }
  function askDec(t: gsap.core.Timeline, at: number, mode = dMode) {
    t.add(() => {
      dMode = mode;
      drawDec(false);
    }, at);
    if (mode === 'single') t.add(() => route([dUser, usT, synth], 'rose', 560, () => land(synth, 'rose')), at + 0.4);
    else if (mode === 'parallel') {
      t.add(() => route([dUser, decomp], 'amber', 600, () => land(decomp, 'mag')), at + 0.3);
      t.add(() => {
        route([decomp, subUs, usT, synth], 'blue', 560);
        route([decomp, subIn, inT, synth], 'blue', 560, () => land(synth, 'green', 14));
      }, at + 1.2);
    } else {
      t.add(() => route([dUser, decomp, step1], 'amber', 600, () => m.tag(step1.x + 120, step1.y, 30, 'payments-api', 'amber')), at + 0.3);
      t.add(() => route([step1, step2], 'amber', 560, () => land(step2, 'amber')), at + 2.2);
    }
  }

  /* ================= 5 · HyDE ================= */
  const hUser = m.box({ x: -490, y: 130, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', labelAt: 'front', spec: 'THE QUESTION: “how long do refunds take” (short, interrogative).' });
  const hLlm = m.box({ x: -330, y: -120, w: 90, d: 70, h: 34, tone: 'mag', look: 'robot', label: 'LLM', sub: 'gpt-5-mini', spec: 'WRITE A PASSAGE THAT ANSWERS the question: an extra generation before retrieval.' });
  const hypo = m.box({ x: -150, y: -120, w: 60, d: 50, h: 36, look: 'doc', label: 'HYPOTHETICAL', sub: '60 TOKENS · “5 TO 10 DAYS”', spec: '“Refunds are typically processed within 5 to 10 business days after we receive the returned item…” (wrong: the policy says 5–7).' });
  const hEnc = m.box({ x: 0, y: 30, w: 130, d: 80, h: 36, tone: 'blue', look: 'none', label: 'EMBED', sub: 'text-embedding-3-small', labelAt: 'front', spec: 'EMBED the chosen text, then run normal dense retrieval over 8K help-centre chunks.' });
  const LV = (r: number) => (6 - r) * 26; // rack level height for rank r
  const rack = [1, 2, 3, 4, 5, 6].map((r) => m.box({ x: 300, y: -40, z0: LV(r), w: 170, d: 100, h: 8, tone: 'grey', look: 'none', glass: 0.5, label: `#${r}`, labelAt: 'side', labelDx: 40, spec: `RANK ${r}` }));
  const truth = m.box({ x: 300, y: -40, z0: LV(6) + 8, w: 90, d: 60, h: 14, tone: 'amber', look: 'none', label: 'TRUE POLICY CHUNK', labelAt: 'side', labelDx: 110, spec: 'THE REAL POLICY: “Refunds are processed within 5–7 business days of receipt.”' });
  const hyC = card(k, m, { x: -260, y: 260, w: 380, h: 50 });
  const hyL = rows(k, hyC.g, -174, 30, 1, 22);
  st.add('hyde', [hUser, hLlm, hypo, hEnc, ...rack, truth], [hyC]);
  type HV = 'query' | 'hyde' | 'mean';
  const HY: Record<HV, [number, number, string]> = { query: [6, 0.52, 'QUERY ONLY'], hyde: [1, 0.83, 'HYDE PASSAGE'], mean: [1, 0.78, 'MEAN(QUERY, HYDE)'] };
  let hv: HV = 'hyde';
  function drawHyde(animate: boolean) {
    const [r, cos, name] = HY[hv];
    if (animate) clock.to(truth, { z0: LV(r) + 8, duration: 0.9, ease: 'power3.inOut' });
    else truth.z0 = LV(r) + 8;
    m.tone(truth, r === 1 ? 'green' : 'amber');
    rack.forEach((o, i) => m.tone(o, i + 1 === r ? (r === 1 ? 'green' : 'amber') : 'grey'));
    say(hyL, [hv === 'query' ? 'Question-shaped text vs answer-shaped chunks' : 'Answer-shaped text finds answer-shaped text'], r === 1 ? 'green' : 'amber');
    k.readout(`RETRIEVAL VECTOR · ${name}`, `RANK ${r} · COSINE ${cos.toFixed(2)}`, 'ILLUSTRATIVE NUMBERS FROM THE SECTION', r === 1 ? 'green' : 'amber');
  }
  function askHyde(t: gsap.core.Timeline, at: number, v = hv) {
    t.add(() => {
      hv = v;
      drawHyde(false);
      m.tag(hUser.x, hUser.y, 80, '“how long do refunds take”', 'amber');
      if (v === 'query') route([hUser, hEnc, truth], 'amber', 560, () => land(truth, 'amber'));
      else route([hUser, hLlm, hypo], 'mag', 560, () => land(hypo, 'mag'));
    }, at);
    if (v !== 'query') {
      t.add(() => {
        if (v === 'mean') route([hUser, hEnc], 'amber', 560);
        route([hypo, hEnc, truth], 'green', 560, () => land(truth, 'green', 14));
      }, at + 1.6);
    }
  }

  /* ================= 6 · self-query ================= */
  const sUser = m.box({ x: -490, y: 150, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: '“incident reports about the payments service from Q3 2026 with severity 1”' });
  const sLlm = m.box({ x: -460, y: -110, w: 90, d: 70, h: 34, tone: 'mag', look: 'robot', label: 'LLM', sub: 'STRUCTURED OUTPUT', spec: 'THE LLM returns { query, filter }. Its output is untrusted input.' });
  const sq = m.box({ x: -290, y: -200, w: 150, d: 50, h: 18, tone: 'blue', look: 'none', label: '“payments service incident”', labelAt: 'side', spec: 'THE SEMANTIC QUERY: what the embedding should match.' });
  const FILT = ['service = payments', 'severity = 1', 'date in Q3 2026'];
  const filts = FILT.map((s, i) => m.box({ x: -290, y: -70 + i * 80, w: 110, d: 46, h: 14, tone: 'amber', look: 'none', label: s, labelAt: 'side', spec: i === 2 ? 'FILTER: date_gte 2026-07-01, date_lte 2026-09-30' : `FILTER: ${s}` }));
  const gate = m.box({ x: -20, y: -40, w: 24, d: 200, h: 60, tone: 'green', glass: 0.35, look: 'none', label: 'VALIDATE', spec: 'VALIDATE against a schema (zod) and allow-lists, clamp ranges, inject tenant and permission filters yourself, then translate to Qdrant’s filter.' });
  // 7 reports truly match; 16 more are semantically similar but older or lower severity
  const tiles = Array.from({ length: 23 }, (_, i) => {
    const ok = i < 7;
    const c = i % 6;
    const r = Math.floor(i / 6);
    return { ok, o: m.box({ x: 140 + c * 70, y: -180 + r * 80, w: 56, d: 56, h: 12, tone: 'grey', look: 'none', spec: ok ? 'A Q3 2026 severity-1 payments incident report.' : 'Semantically similar, but older or lower severity.' }) };
  });
  // which of the 7 true matches the unfiltered top 20 found (4 of them)
  const unfiltered = new Set([0, 2, 4, 6, ...tiles.map((_, i) => i).filter((i) => i >= 7)]);
  const sqC = card(k, m, { x: 260, y: 255, w: 420, h: 50 });
  const sqL = rows(k, sqC.g, -194, 30, 1, 22);
  st.add('self', [sUser, sLlm, sq, ...filts, gate, ...tiles.map((x) => x.o)], [sqC]);
  let filtered = true;
  function drawSelf() {
    tiles.forEach(({ ok, o }, i) => {
      const shown = filtered ? ok : unfiltered.has(i);
      m.tone(o, shown ? (ok ? 'green' : 'rose') : 'grey');
      clock.to(o, { lift: shown ? 16 : 0, duration: 0.4, delay: (i % 6) * 0.03 });
    });
    filts.forEach((o) => m.tone(o, filtered ? 'amber' : 'grey'));
    m.tone(gate, filtered ? 'green' : 'grey');
    say(sqL, [filtered ? '7 results, all correct · nothing out of range shown' : '20 results, only 4 are Q3 severity-1 payments'], filtered ? 'green' : 'rose');
    k.readout('PRECISION@10', filtered ? '0.70' : '0.30', filtered ? 'ONLY 7 EXIST · FILTER APPLIED INSIDE THE INDEX' : 'A SIMILAR $250 JACKET LOOKS LIKE A $90 ONE', filtered ? 'green' : 'rose');
  }
  function askSelf(t: gsap.core.Timeline, at: number) {
    t.add(() => route([sUser, sLlm], 'amber', 600, () => land(sLlm, 'mag')), at);
    t.add(() => {
      route([sLlm, sq], 'blue', 600);
      if (filtered) filts.forEach((f) => route([sLlm, f, gate], 'amber', 600, () => land(gate, 'green', 6)));
    }, at + 0.9);
    t.add(() => {
      drawSelf();
      tiles.forEach(({ o }, i) => (filtered ? tiles[i].ok : unfiltered.has(i)) && route([filtered ? gate : sq, o], filtered ? 'green' : 'cyan', 700));
    }, at + 2.4);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Query rewriting: make the query standalone',
      body: '<p>A retriever has <b>no chat memory</b>: it sees only “and for contractors?”. A <b>rewriter</b> (an LLM or rules) resolves pronouns and ellipsis from the history, fixes typos and drops greetings, keeping IDs, numbers and quoted strings verbatim.</p><p>Raw, the retriever returns the contractor onboarding checklist and invoice rules; the laptop policy is not in the top 10. Rewritten to “laptop policy for contractors”, the equipment addendum ranks <b>#1</b> (cosine <b>0.81</b> vs 0.44), for one small-model call of ~250 ms.</p>',
      try: () => toggle('rw', 'Rewrite before retrieving', rewrite) + hint('Fall back to the original query on error or timeout, and fuse original + rewritten retrieval for safety.'),
      onTry() {
        k.ui.toggle('rw', (on) => {
          k.finishBuild();
          rewrite = on;
          m.clear();
          k.rerun('rw', (t) => askRewrite(t, 0));
        });
      },
      enter() {
        rewrite = true;
      },
      build(t) {
        st.show(t, 'rewrite', HOME, true);
        t.add(() => {
          rewrite = false;
          drawRewrite(false);
        }, 1.2);
        askRewrite(t, 2);
        t.add(() => {
          rewrite = true;
          m.clear();
        }, 5.2);
        askRewrite(t, 5.3);
      },
    },
    {
      title: 'Query expansion: add the words the documents use',
      body: '<p>Users say “laid off”; the HR policy says “involuntary separation”. <b>Query expansion</b> adds related terms so the query meets the documents halfway: a thesaurus, pseudo-relevance feedback (RM3) or an LLM (query2doc reported 3–15% BM25 gains). It matters most for <b>BM25</b>, which cannot match synonyms.</p><p>Here the policy ranks <b>#14</b>. With five LLM terms and the original terms boosted ×2 it ranks <b>#1</b>, and recall@10 on 120 HR questions rises from 64% to <b>79%</b>.</p>',
      try: () => toggle('exp', 'Expand with the LLM’s terms', expand),
      onTry() {
        k.ui.toggle('exp', (on) => {
          k.finishBuild();
          expand = on;
          m.clear();
          drawExpand(true);
          if (on) route([eUser, eLlm, qBase], 'mag', 600);
        });
      },
      enter() {
        expand = true;
      },
      build(t) {
        expand = false;
        drawExpand(false);
        st.show(t, 'expand', P_EXP);
        m.raise(t, 0.6, ...top3);
        t.add(() => {
          m.tag(eUser.x, eUser.y, 80, '“laid off severance”', 'amber');
          route([eUser, qBase], 'amber', 600);
        }, 1.4);
        t.add(() => {
          expand = true;
          route([eUser, eLlm, qBase], 'mag', 600);
        }, 3.4);
        t.add(() => drawExpand(true), 4.8);
      },
    },
    {
      title: 'Multi-query retrieval: several phrasings, one fused result',
      body: '<p>A single query is one guess at how the answer is phrased. <b>Multi-query</b> asks an LLM for 3–5 variants, retrieves for each <b>in parallel</b> and fuses the lists; <b>RAG-Fusion</b> uses RRF, which rewards documents that several variants found.</p><p>For “Why is my build slow?” the original’s #1 is an unrelated “Slow laptop FAQ”. The build caching guide is found by every list (ranks 4, 1, 2, 3), so RRF puts it first at <b>0.0640</b>. Recall@10 on 150 questions: 71% → <b>82%</b>.</p>',
      try: () => toggle('fuse', 'Retrieve with all variants and fuse (RRF)', fuseAll) + hint('Skip it for precise lookups like “SKU-88213 price”: variants only add noise.'),
      onTry() {
        k.ui.toggle('fuse', (on) => {
          k.finishBuild();
          fuseAll = on;
          m.clear();
          drawMq(true);
          k.rerun('mq', (t) => askMq(t, 0));
        });
      },
      enter() {
        fuseAll = true;
      },
      build(t) {
        fuseAll = false;
        drawMq(false);
        st.show(t, 'multi', P_MQ);
        m.drawTrace(t, 0.8, true, ...laneTr, ...rowTr);
        askMq(t, 1.4);
        t.add(() => {
          fuseAll = true;
          m.clear();
          drawMq(true);
        }, 5.6);
        askMq(t, 5.7);
      },
    },
    {
      title: 'Query decomposition: split a question no chunk can answer',
      body: '<p>“How does our parental leave in the US compare with India?” needs two documents. <b>Decomposition</b> splits it into self-contained sub-questions, retrieves for each and synthesises with evidence labelled per sub-question. Comparisons run in <b>parallel</b>; multi-hop questions are <b>sequential</b>: answer step 1, feed it into step 2.</p><p>Single-query retrieval found only the US handbook (India ranked #13). Decomposed: <b>12 weeks</b> paid in the US vs <b>26 weeks</b> maternity in India, for 1 extra LLM call (~400 ms) + 2 parallel retrievals.</p>',
      try: () => seg('dm', 'Shape', [['single', 'Single query'], ['parallel', 'Parallel'], ['seq', 'Sequential']], dMode) + hint('Don’t decompose simple lookups: a classifier, or the decomposer returning [], gates it.'),
      onTry() {
        k.ui.seg('dm', (v) => {
          k.finishBuild();
          dMode = v as typeof dMode;
          m.clear();
          drawDec(true);
          k.rerun('dec', (t) => askDec(t, 0.6));
        });
      },
      enter() {
        dMode = 'parallel';
      },
      build(t) {
        st.show(t, 'decomp', P_DEC);
        t.add(() => {
          dMode = 'single';
          drawDec(true);
        }, 1);
        askDec(t, 1.4, 'single');
        t.add(() => {
          dMode = 'parallel';
          m.clear();
          drawDec(true);
        }, 4);
        askDec(t, 4.8, 'parallel');
      },
    },
    {
      title: 'HyDE: embed a hypothetical answer instead of the question',
      body: '<p>Questions and answers look different. <b>HyDE</b> asks an LLM to write a plausible answer passage, embeds <b>that</b>, and searches with it: answer-shaped text matched to answer-shaped text.</p><p>The passage may be wrong (it says “5 to 10 days”; the policy says 5–7) and that is fine: retrieval finds the real document, which supplies the facts. The true chunk climbs from <b>rank 6 (0.52)</b> to <b>rank 1 (0.83)</b>. Avoid it for exact lookups, and budget the extra 300–1,000 ms generation.</p>',
      try: () => seg('hv', 'Retrieval vector', [['query', 'Query only'], ['hyde', 'HyDE passage'], ['mean', 'Mean(query, HyDE)']], hv),
      onTry() {
        k.ui.seg('hv', (v) => {
          k.finishBuild();
          hv = v as HV;
          m.clear();
          drawHyde(true);
          k.rerun('hy', (t) => askHyde(t, 0));
        });
      },
      enter() {
        hv = 'hyde';
      },
      build(t) {
        st.show(t, 'hyde', P_HYDE);
        t.add(() => {
          hv = 'query';
          drawHyde(false);
        }, 0.05);
        askHyde(t, 1.4, 'query');
        t.add(() => m.clear(), 3.6);
        askHyde(t, 3.7, 'hyde');
        t.add(() => drawHyde(true), 5.4);
      },
    },
    {
      title: 'Self-query: natural language into a filter plus a search',
      body: '<p>Embeddings blur hard constraints: an older or lower-severity report is semantically almost identical to the one you want. <b>Self-query</b> has an LLM split the request into a <b>semantic query</b> and a <b>structured filter</b>, validated with a schema and allow-lists, then searches with the filter applied <b>inside</b> the index.</p><p>Unfiltered: 20 results, only 4 correct. Filtered: the 7 that exist, all correct; precision@10 <b>0.30 → 0.70</b>. The LLM’s output is untrusted: never interpolate it into SQL, and inject tenant and permission filters yourself.</p>',
      try: () => toggle('flt', 'Apply the validated filter inside the index', filtered),
      onTry() {
        k.ui.toggle('flt', (on) => {
          k.finishBuild();
          filtered = on;
          m.clear();
          k.rerun('sq', (t) => askSelf(t, 0));
        });
      },
      enter() {
        filtered = true;
      },
      build(t) {
        st.show(t, 'self', P_SQ);
        t.add(() => (filtered = false), 0.05);
        askSelf(t, 1.2);
        t.add(() => {
          filtered = true;
          m.clear();
        }, 5);
        askSelf(t, 5.1);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      rewrite = true;
      expand = true;
      fuseAll = true;
      dMode = 'parallel';
      hv = 'hyde';
      filtered = true;
    },
  };
}

const script: TopicScript = {
  marks: ['Rewriting', 'Expansion', 'Multi-query', 'Decomposition', 'HyDE', 'Self-query'],
  label:
    'A 3D model of query transformation, one station per section on a plinth: a rewriter between a chat and the retriever, a query growing expansion terms over a BM25 rank lane, four query variants fused by RRF, a question decomposed into leave-length towers, a hypothetical answer lifting the true chunk up a rank rack, and a request split into a query and validated filters over report tiles',
  titleBlock: { title: 'QUERY · THE WORKSHOP', drawing: 'DRAWING Q.01 · GENAI.LEARN', scale: '1 SLOT = 1 RANK · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
