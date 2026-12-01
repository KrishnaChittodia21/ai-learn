// Advanced Retrieval playground: "Small to big", one station per Learn section on one plinth.
// 1 parent documents: child tiles on parent slabs; search the children, hand the LLM their deduped parents;
// 2 sentence window: a line of sentence bricks, a glass window that widens around the hit, and two index cylinders;
// 3 multi-hop: two islands joined by a bridge entity, single-shot vs two hops, with accuracy towers;
// 4 iterative: a retrieve → judge → new-query ring and an evidence tower that grows a layer per iteration;
// 5 adaptive: a router splitting live traffic into no / single-step / multi-step lanes with share and accuracy towers;
// 6 contextual retrieval: a context cap set on a chunk, and the failure-rate towers of four setups.
// Every number on the sheet is the section's own (its text or worked example).
import { hint, seg, toggle } from '../engine/controls';
import { cyl, hex, rect, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_WIN: Pose = { az: -0.12, el: 0.56, zoom: 0.86, fx: 0, fy: 0, cy: 360 };
const P_HOP: Pose = { az: -0.2, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_ITER: Pose = { az: -0.14, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_ADAPT: Pose = { az: -0.1, el: 0.66, zoom: 0.84, fx: 0, fy: 0 };
const P_CTX: Pose = { az: -0.18, el: 0.56, zoom: 0.84, fx: 0, fy: 0, cy: 370 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'SMALL TO BIG · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const say = (els: SVGTextElement[], lines: string[], c?: Color) => {
    els.forEach((e, i) => (e.textContent = lines[i] ?? ''));
    els[0].style.fill = c ? `var(--${c})` : '';
  };
  const grow = (o: Prism, H: number, animate: boolean) => {
    o.H = H;
    if (animate) clock.to(o, { h: H, duration: 0.7, ease: 'power3.inOut' });
    else if (o.alpha > 0.5) o.h = H;
  };

  /* ================= 1 · parent document retrieval ================= */
  const pUser = m.box({ x: -480, y: 20, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE QUESTION: “Can contractors expense home internet?”' });
  const PAR: [string, number, string][] = [
    ['SECTION 4 · REIMBURSEMENTS', -170, 'PARENT (1,600 tokens): “Home internet: up to $50/month reimbursable for remote employees. …Contractors are not eligible for any reimbursement under section 4; see the Contractor Agreement.”'],
    ['ANOTHER SECTION', 140, 'PARENT: another policy section (~1–2K tokens) in the docstore.'],
  ];
  const parents = PAR.map(([n, y, s]) => m.box({ x: -180, y, w: 260, d: 120, h: 22, tone: 'blue', look: 'none', label: n, labelAt: 'front', spec: s }));
  const kids = PAR.flatMap((_, p) => [-90, -30, 30, 90].map((dx, i) => m.box({ x: -180 + dx, y: PAR[p][1], z0: 22, w: 44, d: 80, h: 12, tone: 'cyan', look: 'none', depthBias: 200, spec: p === 0 && i === 0 ? 'CHILD (180 tokens, cosine 0.86): “Home internet: up to $50/month reimbursable for remote employees.”' : 'CHILD CHUNK (100–400 tokens): only children are embedded, each with its parent_id.' })));
  // the top 3 children: two from section 4, one from the other section
  const top3 = [kids[0], kids[2], kids[5]];
  const pVec = m.prism({ x: -380, y: -215, base: cyl(40), h: 36, tone: 'cyan', look: 'db', label: 'CHILD VECTORS', labelAt: 'front', spec: 'VECTOR STORE: embeds children only; top 20–50 child hits.' });
  const pLlm = m.box({ x: 260, y: -60, w: 110, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'LLM', spec: 'GENERATE from what retrieval returned.' });
  const parC = card(k, m, { x: 310, y: 210, w: 460, h: 96 });
  const parL = rows(k, parC.g, -214, 28, 3, 22);
  st.add('parent', [pUser, ...parents, ...kids, pVec, pLlm], [parC]);
  let bigReturn = true;
  function drawParent() {
    kids.forEach((o) => m.tone(o, top3.includes(o) ? 'amber' : 'cyan'));
    parents.forEach((o) => {
      m.tone(o, bigReturn ? 'green' : 'blue');
      clock.to(o, { lift: bigReturn ? 10 : 0, duration: 0.4 });
    });
    kids.forEach((o) => clock.to(o, { lift: bigReturn ? 10 : top3.includes(o) ? 14 : 0, duration: 0.4 }));
    say(
      parL,
      bigReturn
        ? ['PARENTS · 3 child hits → 2 unique parents, 3.1K tokens', '“No. The $50/month allowance covers remote', 'employees only; contractors are excluded under §4.”']
        : ['CHILD ONLY · 180 tokens, cosine 0.86', '“Yes, up to $50/month.”', 'Wrong: the exclusion is later in the parent'],
      bigReturn ? 'green' : 'rose',
    );
    k.readout('ANSWER-BEARING RECALL · 200 POLICY QUESTIONS', bigReturn ? '88%' : '74%', bigReturn ? 'EMBED CHILDREN, RETURN DEDUPED PARENTS (ILLUSTRATIVE)' : 'THE CHILD ALONE LOSES ITS CONDITIONS', bigReturn ? 'green' : 'rose');
  }
  function askParent(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.tag(pUser.x + 60, pUser.y + 100, 0, '“Can contractors expense home internet?”', 'amber');
      route([pUser, pVec], 'amber', 600, () => land(pVec, 'cyan'));
    }, at);
    t.add(() => top3.forEach((o) => route([pVec, o], 'amber', 640, () => land(o, 'amber', 8))), at + 1);
    t.add(() => {
      drawParent();
      if (bigReturn) parents.forEach((o) => route([o, pLlm], 'green', 520, () => land(pLlm, 'green')));
      else route([kids[0], pLlm], 'rose', 520, () => land(pLlm, 'rose'));
    }, at + 2.2);
  }

  /* ================= 2 · sentence window ================= */
  const SENT = [
    'Q3 revenue grew 12% year over year to $2.1B.',
    'Cost of sales fell as a share of revenue.',
    'Operating margin improved to 18.4%.',
    'This excludes a one-off $40M restructuring charge.',
    'Including it, margin was 16.5%.',
  ];
  const SX = (i: number) => -360 + i * 120;
  const bricks = SENT.map((s, i) => m.box({ x: SX(i), y: -130, w: 100, d: 50, h: 22, tone: i === 2 ? 'amber' : 'grey', look: 'none', label: i === 2 ? 'HIT · 0.88' : `S${i + 1}`, spec: `SENTENCE ${i + 1}: “${s}”` }));
  const WIN = { w: 108 };
  const frame = m.box({ x: SX(2), y: -130, w: WIN.w, d: 76, h: 46, tone: 'green', glass: 0.16, shadow: false, look: 'none', label: '', spec: 'THE WINDOW: window_size sentences before and after the hit, swapped in from metadata before reranking.' });
  const swUser = m.box({ x: -480, y: -20, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE QUESTION: “What was the operating margin in Q3?” over an annual report.' });
  const swLlm = m.box({ x: 400, y: -150, w: 100, d: 80, h: 36, tone: 'mag', look: 'robot', label: 'LLM', spec: 'GENERATE from the window, not the lone sentence.' });
  const IDX: [string, string, number, Color][] = [
    ['240 MB', '40K SENTENCE VECTORS', 240, 'amber'],
    ['18 MB', '3K 400-TOKEN CHUNKS', 18, 'cyan'],
  ];
  const idx = IDX.map(([l, s, mb, c], i) => m.prism({ x: 130 + i * 220, y: 180, base: cyl(42), h: 8 + mb * 0.35, tone: c, look: 'db', label: l, sub: s, spec: `${s}: about ${l} at 1536-d float32 (~13x more vectors for sentences).` }));
  const swC = card(k, m, { x: -230, y: 235, w: 520, h: 70 });
  const swL = rows(k, swC.g, -244, 28, 2, 22);
  st.add('window', [...bricks, frame, swUser, swLlm, ...idx], [swC]);
  let win = 2;
  function drawWin(animate: boolean) {
    const w = 108 + win * 2 * 120;
    const apply = () => (frame.base = rect(WIN.w, 76));
    if (animate) clock.to(WIN, { w, duration: 0.8, ease: 'power3.inOut', onUpdate: apply });
    else {
      WIN.w = w;
      apply();
    }
    bricks.forEach((o, i) => {
      const inWin = Math.abs(i - 2) <= win;
      m.tone(o, i === 2 ? 'amber' : inWin ? 'green' : 'grey');
      clock.to(o, { lift: inWin ? 8 : 0, duration: animate ? 0.4 : 0.01 });
    });
    say(swL, win ? ['WINDOW ±2 · the LLM reads 5 sentences', '“18.4% excluding a one-off $40M charge (16.5% including it)”'] : ['SENTENCE ONLY', '“18.4%”: true, and missing the caveat'], win ? 'green' : 'amber');
    k.readout('window_size', win ? '2' : '0', win ? 'EMBED THE SENTENCE · GENERATE FROM THE WINDOW' : 'PRECISE, BUT NO CONTEXT', win ? 'green' : 'amber');
  }
  function askWin(t: gsap.core.Timeline, at: number) {
    t.add(() => route([swUser, bricks[2]], 'amber', 600, () => land(bricks[2], 'amber')), at);
    t.add(() => {
      drawWin(true);
      route([frame, swLlm], win ? 'green' : 'amber', 520, () => land(swLlm, win ? 'green' : 'amber'));
    }, at + 1.3);
  }

  /* ================= 3 · multi-hop ================= */
  const hUser = m.box({ x: -490, y: 120, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE QUESTION: “Who is the on-call lead for the service that caused incident INC-4471?”' });
  const isle1 = m.prism({ x: -230, y: -60, base: hex(120), h: 14, tone: 'blue', look: 'none', label: 'HOP 1', labelAt: 'front', spec: 'HOP 1: retrieve “INC-4471 root cause”.' });
  const pm = m.box({ x: -230, y: -60, z0: 14, w: 60, d: 50, h: 34, look: 'doc', label: 'POSTMORTEM', spec: 'POSTMORTEM CHUNK: “Root cause: a bad config push to ledger-sync.”' });
  const isle2 = m.prism({ x: 240, y: -60, base: hex(120), h: 14, tone: 'blue', look: 'none', label: 'HOP 2', labelAt: 'front', spec: 'HOP 2: retrieve “ledger-sync on-call lead”.' });
  const cat = m.box({ x: 240, y: -60, z0: 14, w: 60, d: 50, h: 34, look: 'doc', label: 'SERVICE CATALOGUE', spec: 'SERVICE CATALOGUE: “ledger-sync — owner: Payments Core; on-call lead: Priya N.”' });
  const bridge = m.box({ x: 5, y: -60, z0: 30, w: 230, d: 40, h: 10, tone: 'amber', look: 'none', label: 'BRIDGE · ledger-sync', spec: 'THE BRIDGE ENTITY, extracted from hop-1 evidence (not from the LLM’s memory).' });
  const generic = m.box({ x: -40, y: 160, w: 140, d: 60, h: 16, tone: 'grey', look: 'none', label: 'GENERIC ON-CALL PAGES', labelAt: 'front', spec: 'GENERIC ON-CALL ROTATION PAGES: what single-shot retrieval found besides the postmortem.' });
  const ACC: [string, number][] = [
    ['SINGLE-SHOT', 41],
    ['TWO HOPS', 78],
  ];
  const acc = ACC.map(([n, v], i) => m.box({ x: 390 + i * 100, y: 200, w: 64, d: 64, h: v * 1.3, tone: i ? 'green' : 'rose', look: 'none', label: `${v}%`, sub: n, spec: `ANSWER ACCURACY on 80 similar bridge questions: ${n.toLowerCase()} ${v}% (illustrative).` }));
  st.add('hop', [hUser, isle1, pm, isle2, cat, bridge, generic, ...acc]);
  let hops = 2;
  function drawHop() {
    const two = hops === 2;
    m.tone(bridge, two ? 'amber' : 'grey');
    m.tone(cat, two ? 'green' : 'grey');
    m.tone(isle2, two ? 'blue' : 'grey');
    acc.forEach((o, i) => clock.to(o, { lift: (i === 1) === two ? 12 : 0, duration: 0.35 }));
    k.readout(two ? 'TWO HOPS · TOP-2 BRIDGES' : 'SINGLE-SHOT', two ? '“Priya N.”' : 'CATALOGUE AT RANK 37', two ? 'ANSWER WITH BOTH CITATIONS' : 'POSTMORTEM #1 + GENERIC ON-CALL PAGES', two ? 'green' : 'rose');
  }
  function askHop(t: gsap.core.Timeline, at: number, h = hops) {
    t.add(() => {
      hops = h;
      drawHop();
      route([hUser, pm], 'amber', 600, () => land(pm, 'blue'));
    }, at);
    if (h === 1) {
      t.add(() => {
        route([hUser, generic], 'rose', 560, () => land(generic, 'rose'));
        m.tag(cat.x, cat.y, 170, 'CATALOGUE ENTRY: RANK 37', 'rose');
      }, at + 0.8);
      return;
    }
    t.add(() => route([pm, bridge], 'amber', 560, () => land(bridge, 'amber', 14)), at + 1.4);
    t.add(() => route([bridge, cat], 'amber', 560, () => land(cat, 'green', 14)), at + 2.4);
    t.add(() => m.tag(cat.x, cat.y, 170, 'on-call lead: Priya N.', 'green'), at + 3.4);
  }

  /* ================= 4 · iterative retrieval ================= */
  const iUser = m.box({ x: -490, y: -150, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE QUESTION: “Did the 2026 pricing change affect enterprise customers on legacy contracts?”' });
  const iRet = m.prism({ x: -260, y: -120, base: cyl(46), h: 40, tone: 'cyan', look: 'db', label: 'RETRIEVE', spec: 'RETRIEVE for the current query.' });
  const iJudge = m.prism({ x: 60, y: -120, base: hex(50), h: 34, tone: 'mag', look: 'none', label: 'SUFFICIENT?', sub: 'STRUCTURED OUTPUT', spec: 'JUDGE: “Is the evidence sufficient? If not, what single query would fill the gap?”' });
  const iNext = m.box({ x: -100, y: 110, w: 130, d: 70, h: 22, tone: 'amber', look: 'none', label: 'NEXT QUERY', labelAt: 'front', spec: 'THE NEXT QUERY fills the named gap. Stop when a new query returns no novel chunk ids.' });
  const ring = m.trace([[-260, -120], [60, -120], [60, 110], [-260, 110], [-260, -120]], { dashed: true });
  const layers = [0, 1, 2].map((i) => m.box({ x: 330, y: -40, z0: i * 26, w: 110, d: 90, h: 24, tone: 'blue', look: 'none', spec: `EVIDENCE FROM ITERATION ${i + 1}, deduplicated.` }));
  const ITER = [
    ['1 · “2026 pricing update: list prices +8% for all tiers.”', 'missing: legacy contract terms'],
    ['2 · “Contracts signed before 2024 include price protection', 'until renewal.” missing: does 2026 override it?'],
    ['3 · “Customers with price protection keep current rates', 'until renewal.” Sufficient: stop.'],
  ];
  const itC = card(k, m, { x: 250, y: 250, w: 470, h: 70 });
  const itL = rows(k, itC.g, -224, 28, 2, 22);
  st.add('iter', [iUser, iRet, iJudge, iNext], [itC], [ring]);
  st.add('iter-live', layers);
  let maxIt = 3;
  const ANS: Record<number, [string, string, string, Color]> = {
    1: ['1 ITERATION', '“Yes, +8%”', 'SINGLE-SHOT RETRIEVAL GAVE THE WRONG ANSWER', 'rose'],
    2: ['BUDGET OF 2 REACHED', 'NOT SUFFICIENT', 'STILL MISSING: DOES 2026 OVERRIDE PRICE PROTECTION?', 'amber'],
    3: ['3 ITERATIONS · 9 UNIQUE CHUNKS · ~2.4 S', '“No, not until renewal.”', 'STOPPED ON “SUFFICIENT”', 'green'],
  };
  function askIter(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.toggle(false, ...layers);
      say(itL, ['', '']);
      k.readout('MAX ITERATIONS', String(maxIt), 'BOUND ITERATIONS, CHUNKS AND TOKENS');
      route([iUser, iRet], 'amber', 600);
    }, at);
    for (let i = 0; i < maxIt; i++) {
      const at0 = at + 0.8 + i * 2.6;
      t.add(() => {
        route([iRet, iJudge], 'cyan', 560, () => land(iJudge, i === 2 ? 'green' : 'mag'));
        m.toggle(true, layers[i]);
        say(itL, ITER[i], i === 2 ? 'green' : undefined);
      }, at0);
      if (i < maxIt - 1) t.add(() => route([iJudge, iNext, iRet], 'amber', 560), at0 + 1.2);
    }
    t.add(() => {
      const [kk, v, sub, c] = ANS[maxIt];
      k.readout(kk, v, sub, c);
      m.tag(layers[0].x, layers[0].y, maxIt * 26 + 40, maxIt === 3 ? '9 UNIQUE CHUNKS' : v, c);
    }, at + 0.8 + maxIt * 2.6 - 1);
  }

  /* ================= 5 · adaptive retrieval ================= */
  const CLS: [string, string, number, number, number, Color][] = [
    // class, strategy, share %, accuracy before (always single-step), after
    ['NO RETRIEVAL', 'LLM ONLY', 31, 96, 97, 'green'],
    ['SINGLE-STEP', 'HYBRID + RERANK', 58, 84, 84, 'cyan'],
    ['MULTI-STEP', 'ITERATIVE / DECOMPOSE', 11, 47, 71, 'mag'],
  ];
  const CY = [-170, 0, 170];
  const aUser = m.box({ x: -490, y: 0, w: 56, d: 56, h: 30, look: 'people', label: 'TRAFFIC', sub: '100K QUERIES / DAY', labelAt: 'front', spec: 'AN INTERNAL ASSISTANT: 100K queries a day, many of them conversational or simple.' });
  const router = m.prism({ x: -300, y: 0, base: hex(54), h: 34, tone: 'amber', look: 'none', label: 'ROUTER', sub: '~15 MS', labelAt: 'front', spec: 'A SMALL CLASSIFIER (~15 ms) picks the cheapest strategy that answers correctly; bias it towards retrieval for private data.' });
  const lanes = CLS.map(([n, s, , , , c], i) => m.box({ x: -20, y: CY[i], w: 170, d: 70, h: 20 + i * 8, tone: c, look: 'none', label: `${n} · ${s}`, spec: `${n}: ${s.toLowerCase()}.` }));
  const share = CLS.map(([n, , sh, , , c], i) => m.box({ x: 210, y: CY[i], w: 70, d: 70, h: sh * 1.4, tone: c, look: 'none', label: `${sh}%`, sub: 'SHARE', labelAt: 'side', spec: `${n}: ${sh}% of traffic after adding the router.` }));
  const accT = CLS.map(([n, , , b, , c], i) => m.box({ x: 400, y: CY[i], w: 60, d: 60, h: b * 0.9, tone: c, look: 'none', label: `${b}%`, sub: 'ACCURACY', labelAt: 'side', spec: `${n}: accuracy ${b}% before (always single-step), ${CLS[i][4]}% after.` }));
  st.add('adapt', [aUser, router, ...lanes, ...share, ...accT]);
  let routed = true;
  function drawAdapt(animate: boolean) {
    CLS.forEach(([, , sh, b, a], i) => {
      grow(share[i], routed ? sh * 1.4 : i === 1 ? 140 : 2, animate);
      m.setLabel(share[i], routed ? `${sh}%` : i === 1 ? '100%' : '0%', 'SHARE');
      grow(accT[i], (routed ? a : b) * 0.9, animate);
      m.setLabel(accT[i], `${routed ? a : b}%`, routed ? 'AFTER' : 'BEFORE');
      m.tone(lanes[i], routed || i === 1 ? CLS[i][5] : 'grey');
    });
    k.readout(routed ? 'ROUTER ON · RETRIEVAL CALLS −31%' : 'ALWAYS SINGLE-STEP', routed ? 'MULTI-STEP 47% → 71%' : 'MULTI-STEP 47%', routed ? 'AVERAGE LATENCY BARELY MOVED (ILLUSTRATIVE)' : 'EVERY QUERY TAKES THE SAME PATH', routed ? 'green' : 'amber');
  }
  let tick = 0;
  function pulse() {
    // stepping by 37 visits every residue of 100 once per 100 packets: 31 / 58 / 11 when routed
    tick = (tick + 37) % 100;
    const i = !routed ? 1 : tick < 31 ? 0 : tick < 89 ? 1 : 2;
    route([aUser, router, lanes[i], share[i]], CLS[i][5], 640);
  }

  /* ================= 6 · contextual retrieval ================= */
  const doc = m.box({ x: -470, y: -170, w: 60, d: 50, h: 36, look: 'doc', label: 'ACME 10-Q', sub: 'Q2-2023', spec: 'THE WHOLE DOCUMENT: an LLM reads it (cached once with prompt caching) to situate each chunk.' });
  const ctxLlm = m.box({ x: -280, y: -170, w: 90, d: 70, h: 34, tone: 'mag', look: 'robot', label: 'LLM', sub: 'HAIKU-CLASS', spec: 'WRITE A CONTEXT: 50–100 tokens situating the chunk (here 38 tokens).' });
  const chunk = m.box({ x: -120, y: 40, w: 150, d: 90, h: 26, tone: 'blue', look: 'none', label: '', spec: 'THE CHUNK: “The company’s revenue grew by 3% over the previous quarter.” Which company? Which quarter?' });
  const capB = m.box({ x: -120, y: 40, z0: 26, w: 150, d: 90, h: 14, tone: 'amber', look: 'none', label: 'CONTEXT + CHUNK', sub: '38-TOKEN CONTEXT PREPENDED', spec: '“This chunk is from ACME Corp’s SEC filing for Q2 2023; the previous quarter’s revenue was $314M, and this section discusses operating results.”' });
  const cUser = m.box({ x: -470, y: 150, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', labelAt: 'front', spec: 'THE QUERY: “ACME revenue growth Q2 2023”.' });
  const FAIL: [string, number, string][] = [
    ['BASELINE', 5.7, '—'],
    ['CONTEXTUAL EMB.', 3.7, '−35%'],
    ['+ CONTEXTUAL BM25', 2.9, '−49%'],
    ['+ RERANK 150 → 20', 1.9, '−67%'],
  ];
  const fails = FAIL.map(([n, v, red], i) => m.box({ x: 140 + i * 110, y: -120, w: 70, d: 70, h: v * 20, tone: 'grey', look: 'none', label: `${v}%`, sub: n, labelAt: i % 2 ? 'below' : 'top', spec: `TOP-20 RETRIEVAL FAILURE RATE, ${n.toLowerCase()}: ${v}% (${red}), averaged across domains.` }));
  const ctxC = card(k, m, { x: 300, y: 210, w: 400, h: 70 });
  const ctxL = rows(k, ctxC.g, -184, 28, 2, 22);
  st.add('ctx', [doc, ctxLlm, chunk, cUser, ...fails], [ctxC]);
  st.add('ctx-cap', [capB]);
  let withCtx = true;
  let setupSel = 2;
  function drawCtx(animate: boolean) {
    if (animate) m.toggle(withCtx, capB);
    else if (!withCtx) m.set(false, capB);
    m.setLabel(chunk, withCtx ? '' : 'BARE CHUNK');
    say(ctxL, withCtx ? ['CONTEXTUAL · BM25 9.4, cosine 0.79 → rank 2', '“ACME”, “Q2”, “2023” now match'] : ['PLAIN CHUNK · BM25 2.1, cosine 0.61 → rank 31', 'only “revenue”, “growth” match'], withCtx ? 'green' : 'rose');
    fails.forEach((o, i) => {
      m.tone(o, i === setupSel ? 'green' : 'grey');
      clock.to(o, { lift: i === setupSel ? 12 : 0, duration: animate ? 0.35 : 0.01 });
    });
    const [n, v, red] = FAIL[setupSel];
    k.readout(`TOP-20 FAILURE RATE · ${n}`, `${v}%`, `${red === '—' ? 'THE BASELINE' : `${red} VS BASELINE`} · INDEXING 40M DOC TOKENS ≈ $41, ONE-OFF`, setupSel ? 'green' : undefined);
  }
  function askCtx(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.tag(cUser.x, cUser.y, 80, '“ACME revenue growth Q2 2023”', 'amber');
      route([cUser, withCtx ? capB : chunk], withCtx ? 'green' : 'rose', 560, () => land(withCtx ? capB : chunk, withCtx ? 'green' : 'rose', 12));
    }, at);
    t.add(() => m.tag(chunk.x + 40, chunk.y + 110, 0, withCtx ? 'RANK 2' : 'RANK 31', withCtx ? 'green' : 'rose'), at + 1.2);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Parent document retrieval: search small, return big',
      body: '<p>Small chunks embed precisely but carry too little context; big chunks carry context but blur. <b>Parent document retrieval</b> embeds small <b>children</b> (100–400 tokens) and, when one matches, returns its <b>parent</b> (~1–2K tokens) from a docstore, after mapping to parent ids and <b>deduping</b>.</p><p>The child alone says “up to $50/month for remote employees”, so the model answers “Yes”. Its parent continues: contractors are not eligible. The top 3 children map to <b>2 unique parents</b> (3.1K tokens) and the answer becomes “No”. Watch the token budget.</p>',
      try: () => toggle('big', 'Return deduped parents, not children', bigReturn),
      onTry() {
        k.ui.toggle('big', (on) => {
          k.finishBuild();
          bigReturn = on;
          m.clear();
          k.rerun('par', (t) => askParent(t, 0));
        });
      },
      enter() {
        bigReturn = true;
      },
      build(t) {
        st.show(t, 'parent', HOME, true);
        t.add(() => (bigReturn = false), 0.05);
        askParent(t, 2);
        t.add(() => {
          bigReturn = true;
          m.clear();
        }, 5.6);
        askParent(t, 5.7);
      },
    },
    {
      title: 'Sentence-window retrieval: match a sentence, read its neighbourhood',
      body: '<p>The finest-grained small-to-big: embed <b>single sentences</b> for precision, then before generating swap each hit for a <b>window</b> of its neighbours (window_size = 2 → 2 before and 2 after). Rerank <b>after</b> the swap so the reranker judges the full window.</p><p>“What was the operating margin in Q3?” hits “Operating margin improved to 18.4%.” (0.88). Alone: “18.4%”. With the window: “18.4% excluding a one-off $40M charge (16.5% including it)”. The price is index size: 40K sentence vectors, ~<b>240 MB</b> vs 18 MB.</p>',
      try: () => seg('win', 'Window', [['0', 'Sentence only'], ['2', 'window_size = 2']], String(win)) + hint('Great for prose; poor for tables, code and lists, where sentence splitting breaks structure.'),
      onTry() {
        k.ui.seg('win', (v) => {
          k.finishBuild();
          win = +v;
          m.clear();
          k.rerun('win', (t) => askWin(t, 0));
        });
      },
      enter() {
        win = 2;
      },
      build(t) {
        win = 0;
        drawWin(false);
        st.show(t, 'window', P_WIN);
        askWin(t, 1.6);
        t.add(() => {
          win = 2;
          m.clear();
        }, 4.4);
        askWin(t, 4.5);
      },
    },
    {
      title: 'Multi-hop retrieval: follow the bridge entity',
      body: '<p>Some answers live in <b>different documents linked by an intermediate entity</b>. Multi-hop retrieval follows the chain: retrieve for hop 1, extract the <b>bridge entity</b> from the evidence, retrieve again with it. Bridge questions are sequential; comparisons can run in parallel.</p><p>INC-4471’s postmortem names <b>ledger-sync</b>; hop 2 finds its catalogue entry: on-call lead <b>Priya N.</b> Single-shot found the postmortem and generic on-call pages (the catalogue entry was rank 37). Accuracy on 80 bridge questions: 41% → <b>78%</b>. Cap hops at 2–3.</p>',
      try: () => seg('hops', 'Retrieval', [['1', 'Single-shot'], ['2', 'Two hops']], String(hops)),
      onTry() {
        k.ui.seg('hops', (v) => {
          k.finishBuild();
          hops = +v;
          m.clear();
          k.rerun('hop', (t) => askHop(t, 0));
        });
      },
      enter() {
        hops = 2;
      },
      build(t) {
        st.show(t, 'hop', P_HOP);
        askHop(t, 1.6, 1);
        t.add(() => m.clear(), 4);
        askHop(t, 4.1, 2);
      },
    },
    {
      title: 'Iterative retrieval: retrieve, reason, retrieve again',
      body: '<p>When the path is unknown, loop: retrieve, ask the model whether the evidence is <b>sufficient</b> and, if not, which single query would fill the gap; stop on sufficient, on <b>max iterations (2–4)</b>, on a token budget, or when nothing new comes back. IRCoT, ITER-RETGEN and FLARE are the reference patterns.</p><p>“Did the 2026 pricing change affect legacy enterprise contracts?” Single-shot says “Yes, +8%”. Three iterations find price protection and answer “<b>No, not until renewal</b>”: 9 unique chunks, ~2.4 s.</p>',
      try: () => seg('it', 'Max iterations', [['1', '1'], ['2', '2'], ['3', '3']], String(maxIt)) + hint('Each loop adds ~0.5–2 s: overkill for FAQs.'),
      onTry() {
        k.ui.seg('it', (v) => {
          k.finishBuild();
          maxIt = +v;
          m.clear();
          k.rerun('it', (t) => askIter(t, 0));
        });
      },
      enter() {
        maxIt = 3;
      },
      build(t) {
        st.show(t, 'iter', P_ITER);
        m.drawTrace(t, 0.8, true, ring);
        askIter(t, 1.4);
      },
    },
    {
      title: 'Adaptive retrieval: decide whether, and how much, to retrieve',
      body: '<p>Not every question needs retrieval, and few need the heavy path. <b>Adaptive retrieval</b> triages each query: no retrieval, single-step (hybrid + rerank) or multi-step (iterative or decomposition), using a complexity classifier, entity popularity, model confidence and domain rules.</p><p>With a ~15 ms router over 100K queries a day: 31% need no retrieval, 58% single-step, 11% multi-step. Retrieval calls fall 31% and hard questions gain 24 points (47% → <b>71%</b>). Bias it towards retrieval for private data: a missed retrieval is a confident hallucination.</p>',
      try: () => toggle('route', 'Route per query', routed) + hint('Illustrative numbers from the section. Label routes by “cheapest strategy that answers correctly”.'),
      onTry() {
        k.ui.toggle('route', (on) => {
          k.finishBuild();
          routed = on;
          drawAdapt(true);
        });
      },
      enter() {
        routed = true;
      },
      build(t) {
        routed = false;
        drawAdapt(false);
        st.show(t, 'adapt', P_ADAPT);
        t.add(() => {
          routed = true;
          drawAdapt(true);
        }, 3.2);
      },
      ambient: () => clock.loop(pulse, 0.35),
    },
    {
      title: 'Contextual retrieval: chunks that explain themselves',
      body: '<p>“The company’s revenue grew by 3% over the previous quarter”: which company, which quarter? <b>Contextual Retrieval</b> has an LLM read the <b>whole document</b> and write a 50–100-token context for each chunk, <b>prepended</b> before embedding and before BM25 indexing.</p><p>Here a 38-token context lifts the chunk from rank <b>31</b> to <b>2</b> for “ACME revenue growth Q2 2023”. Top-20 failures fall from 5.7% to 3.7% (−35%), 2.9% with contextual BM25 (−49%) and 1.9% with reranking (−67%). With prompt caching: about <b>$1.02 per million document tokens</b>, one-off.</p>',
      try: () => toggle('ctx', 'Prepend the generated context', withCtx) + seg('setup', 'Setup', [['0', 'Baseline'], ['1', 'Ctx emb.'], ['2', '+ BM25'], ['3', '+ rerank']], String(setupSel)),
      onTry() {
        k.ui.toggle('ctx', (on) => {
          k.finishBuild();
          withCtx = on;
          m.clear();
          drawCtx(true);
          k.rerun('ctx', (t) => askCtx(t, 0.5));
        });
        k.ui.seg('setup', (v) => {
          k.finishBuild();
          setupSel = +v;
          drawCtx(false);
        });
      },
      enter() {
        withCtx = true;
        setupSel = 2;
      },
      build(t) {
        st.show(t, 'ctx', P_CTX);
        t.add(() => {
          withCtx = false;
          setupSel = 0;
          drawCtx(false);
        }, 0.05);
        askCtx(t, 1.4);
        t.add(() => route([doc, ctxLlm, chunk], 'mag', 560), 3.4);
        t.add(() => {
          withCtx = true;
          setupSel = 2;
          m.clear();
          drawCtx(true);
        }, 5);
        askCtx(t, 5.8);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      bigReturn = true;
      win = 2;
      hops = 2;
      maxIt = 3;
      routed = true;
      withCtx = true;
      setupSel = 2;
    },
  };
}

const script: TopicScript = {
  marks: ['Parent docs', 'Sentence window', 'Multi-hop', 'Iterative', 'Adaptive', 'Contextual'],
  label:
    'A 3D model of advanced retrieval, one station per section on a plinth: child tiles on parent slabs, a sentence line with a widening window, two islands joined by a bridge entity, a retrieve and judge loop growing an evidence tower, a router splitting traffic into three lanes, and a context cap set on a chunk beside failure-rate towers',
  titleBlock: { title: 'RETRIEVAL · SMALL TO BIG', drawing: 'DRAWING R.03 · GENAI.LEARN', scale: '1 TILE = 1 CHUNK · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
