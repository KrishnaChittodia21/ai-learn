// RAG Fundamentals playground: "The retrieval line", one station per Learn section on one plinth.
// 1 the two-phase pipeline (docs → chunker → embedder → vector store; user → embed → top-k → numbered prompt → LLM),
// 2 naive retrieve-read with its top-k cut, 3 advanced RAG's rerank towers under a sliding threshold plate,
// 4 a router choosing one of three module lanes, 5 long context vs RAG as cost towers, 6 conversational turns through
// a classifier and turn state, 7 ACL-stamped chunk tiles searched with a post-filter or a pre-filter.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, cardPt, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_NAIVE: Pose = { az: -0.1, el: 0.56, zoom: 0.86, fx: 0, fy: 0 };
const P_ADV: Pose = { az: -0.2, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_MOD: Pose = { az: -0.12, el: 0.66, zoom: 0.84, fx: 0, fy: 0 };
const P_LONG: Pose = { az: -0.1, el: 0.56, zoom: 0.86, fx: 0, fy: 0 };
const P_CHAT: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_ACL: Pose = { az: -0.18, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE RETRIEVAL LINE · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  /** one packet along a route of parts (hopping roof to roof) and waypoints; sparks where it lands */
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) =>
    m.send(
      stops.map((s) => (Array.isArray(s) ? s : R(s))),
      c,
      { speed, onDone },
    );
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · the end-to-end pipeline ================= */
  const docs = m.box({ x: -450, y: -170, w: 64, d: 56, h: 30, look: 'doc', label: 'DOCUMENTS', sub: '1,200 HR PDFS', spec: 'DOCUMENTS: the private corpus. Indexing re-runs on ingest or when a document changes.' });
  const chunker = m.box({ x: -250, y: -170, w: 130, d: 70, h: 24, label: 'CHUNKER', sub: '~500-TOKEN CHUNKS', spec: 'LOAD → PARSE → CHUNK: 300–800 tokens per chunk (here 18,400 chunks of ~500 tokens).' });
  const embedder = m.box({ x: -30, y: -170, w: 130, d: 84, h: 40, tone: 'blue', look: 'none', label: 'EMBEDDER', sub: '1536-D', spec: 'EMBED: text-embedding-3-small turns each chunk, and later each query, into a 1536-number vector.' });
  const store = m.prism({ x: 200, y: -170, base: cyl(56), h: 52, tone: 'cyan', label: 'VECTOR STORE', sub: 'TEXT + VECTOR + METADATA', spec: 'UPSERT: Postgres + pgvector holds every chunk’s text, vector and metadata (doc id, version, ACL).' });
  const user = m.box({ x: -450, y: 150, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'USER: asks a question at query time (online, every request).' });
  const llm = m.box({ x: 440, y: 20, w: 120, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'LLM', sub: 'ANSWERS FROM [1]–[3]', spec: 'GENERATE: the model answers only from the numbered sources and cites them.' });
  const promptC = card(k, m, { x: 170, y: 225, w: 400, h: 172, spec: 'THE PROMPT is the contract between retriever and generator: numbered chunks, answer only from them, cite, and a refusal path.' });
  txt(k, promptC.g, -184, 26, 'PROMPT · NUMBERED SOURCES', 'pg-lbl');
  const srcRows = rows(k, promptC.g, -184, 54, 3, 22);
  [
    '[1] parental-leave-2025.pdf §3 · 0.82',
    '[2] contractor-handbook.pdf §7 · 0.79',
    '[3] holiday-calendar.pdf · 0.61',
  ].forEach((s, i) => (srcRows[i].textContent = s));
  txt(k, promptC.g, -184, 128, 'Answer only from [1]–[3]; cite [n].', 'pg-note-k');
  txt(k, promptC.g, -184, 152, 'Not in the sources? Say you don’t know.', 'pg-note');
  const tIndex = m.trace([[-450, -110], [200, -110]], { dashed: true });
  const tQuery = m.trace([[-400, 150], [-30, 150], [-30, -110]]);
  st.add('pipe', [docs, chunker, embedder, store, user, llm], [promptC], [tIndex, tQuery]);
  const PIPE_ROUTES = { index: [docs, chunker, embedder, store], query: [user, embedder, store] };
  function indexing(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      k.readout('1 · INDEXING', 'OFFLINE', 'LOAD → PARSE → CHUNK → EMBED → UPSERT');
      m.tube(clock.timeline(), 0, true, tIndex);
      m.tube(clock.timeline(), 0, false, tQuery);
      route(PIPE_ROUTES.index, 'blue', 520, () => land(store, 'cyan', 14));
    }, at);
  }
  function querying(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      k.readout('2 · QUERY', 'ONLINE', 'RETRIEVAL ≈ 40 MS + GENERATION ≈ 900 MS');
      m.tube(clock.timeline(), 0, false, tIndex);
      m.tube(clock.timeline(), 0, true, tQuery);
      route(PIPE_ROUTES.query, 'amber', 560);
    }, at);
    // the top 3 leave the store for the prompt card, then the prompt goes to the model and the answer comes back
    [0, 1, 2].forEach((i) => t.add(() => route([store, cardPt(m, promptC, -60 + i * 60, 60)], 'cyan', 620), at + 1.5 + i * 0.15));
    t.add(() => route([cardPt(m, promptC, 150, 20), llm], 'cyan', 560, () => land(llm, 'mag')), at + 2.6);
    t.add(() => route([llm, user], 'green', 520, () => land(user, 'green', 14)), at + 3.6);
    t.add(() => m.tag(user.x + 60, user.y, 110, '“…up to 10 days unpaid [2]. Employee leave is 16 weeks [1].”', 'green'), at + 4.6);
  }

  /* ================= 2 · naive RAG ================= */
  const NAIVE: [string, number, string][] = [
    ['ELIGIBILITY', 0.81, 'Remote work eligibility criteria…'],
    ['DUPLICATE', 0.8, 'A duplicate of rank 1 from an older PDF.'],
    ['ERGONOMICS', 0.77, 'Home office ergonomics tips…'],
    ['EQUIPMENT', 0.71, '“Equipment reimbursement: up to $300 for peripherals.” Never says “monitor” or “working from home”.'],
  ];
  const NX = [-320, -190, -60, 330];
  const towers = NAIVE.map(([name, sim, spec], i) =>
    m.box({ x: NX[i], y: -60, w: 80, d: 80, h: sim * 150, tone: i === 3 ? 'amber' : 'blue', look: 'none', label: sim.toFixed(2), sub: name, spec: `RANK ${i === 3 ? 7 : i + 1} · sim ${sim.toFixed(2)}: ${spec}` }),
  );
  const ghost = m.box({ x: 135, y: -60, w: 200, d: 80, h: 10, tone: 'grey', look: 'none', label: 'RANKS 4–6', spec: 'RANKS 4–6: other chunks, still above the one the answer needs.' });
  const cut = m.box({ x: 20, y: -60, w: 4, d: 170, h: 150, tone: 'rose', glass: 0.3, shadow: false, look: 'none', label: 'TOP-K CUT · k = 3', spec: 'TOP-K: only the 3 best-scoring chunks are stuffed into the prompt. Everything right of the cut is never seen.' });
  const nUser = m.box({ x: -460, y: 170, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE RAW QUESTION goes straight to retrieval: no rewrite, no rerank, no checks.' });
  const nLlm = m.box({ x: 440, y: 170, w: 110, d: 84, h: 36, tone: 'mag', look: 'robot', label: 'LLM', labelAt: 'front', spec: 'GENERATE from whatever was stuffed: here three chunks that never mention the limit.' });
  const naiveC = card(k, m, { x: 0, y: 240, w: 500, h: 92, spec: 'THE ANSWER naive RAG produced for this question.' });
  txt(k, naiveC.g, -234, 26, '“Can I expense a monitor for WFH, and what’s the limit?”', 'pg-note');
  const naiveL = rows(k, naiveC.g, -234, 52, 2, 22);
  naiveL[0].classList.add('pg-note-k');
  st.add('naive', [...towers, ghost, cut, nUser, nLlm], [naiveC]);
  let hybrid = false;
  function drawNaive(animate: boolean) {
    // BM25 on "expense" + dedupe: the duplicate goes, the equipment chunk moves to rank 2 (the section's example)
    const order = hybrid ? [0, 3, 2] : [0, 1, 2];
    const place = (o: Prism, x: number) => (animate ? clock.to(o, { x, duration: 0.8, ease: 'power3.inOut' }) : (o.x = x));
    place(towers[3], hybrid ? NX[1] : NX[3]);
    if (animate) m.toggle(!hybrid, towers[1]);
    else m.set(!hybrid, towers[1]);
    m.setLabel(towers[3], hybrid ? 'BM25 + DENSE' : '0.71');
    m.tone(towers[3], hybrid ? 'green' : 'amber');
    naiveL[0].textContent = hybrid ? 'The $300 peripherals chunk is in the top 3.' : '“Yes, you may expense a monitor.” Cites [3].';
    naiveL[1].textContent = hybrid ? 'BM25 caught “expense”; dedupe dropped the copy.' : 'No limit: partially correct and unsupported.';
    naiveL[0].style.fill = `var(--${hybrid ? 'green' : 'rose'})`;
    k.readout('RECALL@3 · NEEDED CHUNK', hybrid ? '1 / 1' : '0 / 1', hybrid ? 'EQUIPMENT CHUNK AT RANK 2' : 'EQUIPMENT CHUNK AT RANK 7', hybrid ? 'green' : 'rose');
    return order;
  }
  function askNaive(t: gsap.core.Timeline, at: number) {
    const order = drawNaive(false);
    t.add(() => route([nUser, ...order.map((i) => towers[i])], 'amber', 640), at);
    t.add(() => route([towers[order[2]], nLlm], 'cyan', 560, () => land(nLlm, hybrid ? 'green' : 'rose')), at + 2);
  }

  /* ================= 3 · advanced RAG ================= */
  const SCORES: [number, string][] = [
    [0.94, '2025 equipment policy: “$400, up from $300”'],
    [0.88, '2024 policy: “$300”'],
    [0.41, 'a weaker candidate'],
    [0.33, 'a weaker candidate'],
    [0.12, 'barely related'],
  ];
  const aUser = m.box({ x: -470, y: 160, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE QUESTION: “What’s the reimbursement cap for a WFH monitor, and did it change in 2025?”' });
  const decomp = m.box({ x: -300, y: 160, w: 130, d: 76, h: 30, tone: 'blue', look: 'none', label: 'DECOMPOSE', sub: '2 SUB-QUERIES · FILTER', labelAt: 'front', spec: 'PRE-RETRIEVAL: decompose into 2 sub-queries, and self-query extracts the filter doc_type = policy.' });
  const pool = m.plane({ x: -200, y: -150, kind: 'floor', spec: 'HYBRID RETRIEVE: BM25 + dense, 40 candidates per sub-query. Retrieve wide.' });
  for (let i = 0; i < 80; i++) k.mk('circle', { cx: (i % 16) * 16 - 120, cy: Math.floor(i / 16) * 16 - 32, r: 4.2, fill: 'var(--cyan)', opacity: 0.55 }, pool.g);
  txt(k, pool.g, -122, 62, '80 CANDIDATES · HYBRID', 'pg-lbl-s').style.fontSize = '15px';
  const rerank = m.box({ x: 60, y: -150, w: 120, d: 80, h: 36, tone: 'mag', look: 'none', label: 'RERANK', sub: 'CROSS-ENCODER 80 → 5', spec: 'POST-RETRIEVAL: a cross-encoder rescores the 80 candidates and keeps the best 5.' });
  const RX = [-40, 50, 140, 230, 320];
  const bars = SCORES.map(([s, what], i) => m.box({ x: RX[i], y: 30, w: 62, d: 62, h: s * 150, tone: 'cyan', look: 'none', label: s.toFixed(2), labelAt: 'below', spec: `RERANK SCORE ${s.toFixed(2)}: ${what}.` }));
  const plate = m.box({ x: 140, y: 30, z0: 0.3 * 150, w: 450, d: 120, h: 2, tone: 'amber', glass: 0.22, shadow: false, look: 'none', label: 'THRESHOLD', labelAt: 'side', spec: 'THRESHOLD: chunks scoring under the cut-off never reach the prompt. If none clear it, refuse or fall back.' });
  const aLlm = m.box({ x: 470, y: -110, w: 110, d: 84, h: 36, tone: 'mag', look: 'robot', label: 'LLM', sub: 'STRONGEST FIRST', spec: 'GENERATE from the kept chunks, strongest first, to counter lost-in-the-middle.' });
  const advC = card(k, m, { x: 410, y: 270, w: 360, h: 70 });
  const advL = rows(k, advC.g, -166, 28, 2, 22);
  advL[0].classList.add('pg-note-k');
  st.add('adv', [aUser, decomp, rerank, ...bars, plate, aLlm], [pool, advC]);
  let thr = 3; // tenths
  function drawThr(animate: boolean) {
    const cutoff = thr / 10;
    const kept = SCORES.map(([s]) => s >= cutoff);
    const n = kept.filter(Boolean).length;
    bars.forEach((b, i) => m.tone(b, kept[i] ? 'green' : 'grey'));
    if (animate) clock.to(plate, { z0: cutoff * 150, duration: 0.45, ease: 'power3.out' });
    else plate.z0 = cutoff * 150;
    const both = kept[0] && kept[1];
    advL[0].textContent = n === 0 ? 'No good evidence: refuse or fall back.' : both ? '“The cap is $400 [1]; it was raised from' : `Only [1] clears the cut-off.`;
    advL[1].textContent = n === 0 ? 'The threshold is the explicit refusal path.' : both ? ' $300 in 2025 [1][2].”' : 'The 2024 policy no longer reaches the prompt.';
    advL[0].style.fill = `var(--${n === 0 ? 'amber' : both ? 'green' : 'amber'})`;
    k.readout(`THRESHOLD ${cutoff.toFixed(1)}`, `KEEPS ${n} OF 5`, 'RETRIEVE WIDE (80) · RERANK NARROW (5)', n ? undefined : 'amber');
    return kept;
  }
  function askAdv(t: gsap.core.Timeline, at: number) {
    t.add(() => route([aUser, decomp], 'amber', 600), at);
    t.add(() => {
      route([decomp, [-200, -150, 10, 1]], 'amber', 600);
      route([decomp, [-120, -170, 10, 1]], 'amber', 600);
    }, at + 0.7);
    t.add(() => route([[-160, -150, 10, 0], rerank], 'cyan', 600), at + 1.7);
    SCORES.forEach((_, i) => t.add(() => route([rerank, bars[i]], 'cyan', 700), at + 2.3 + i * 0.12));
    t.add(() => {
      const kept = drawThr(false);
      bars.forEach((b, i) => kept[i] && route([b, aLlm], 'green', 640));
      if (!kept.some(Boolean)) m.tag(aLlm.x, aLlm.y, 80, 'NO EVIDENCE ABOVE THE CUT-OFF → REFUSE', 'amber');
    }, at + 3.4);
  }

  /* ================= 4 · modular RAG ================= */
  const mUser = m.box({ x: -480, y: 0, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THREE QUESTIONS, three different flows.' });
  const router = m.prism({ x: -300, y: 0, base: hex(56), h: 36, tone: 'mag', look: 'none', label: 'ROUTER', sub: 'SMALL LLM · JSON · ~150 MS', spec: 'ROUTING: a small LLM returns {route: sql | docs | multi_hop}, about 150 ms.' });
  const sql = m.box({ x: -40, y: -180, w: 150, d: 70, h: 28, tone: 'amber', look: 'none', label: 'TEXT-TO-SQL', spec: 'SQL ROUTE: “how many” questions become a SQL query.' });
  const hyb = m.box({ x: -60, y: 0, w: 130, d: 70, h: 28, tone: 'cyan', look: 'none', label: 'HYBRID RETRIEVE', spec: 'DOCS ROUTE: hybrid retrieve → rerank → generate.' });
  const rr = m.box({ x: 140, y: 0, w: 110, d: 70, h: 28, tone: 'cyan', look: 'none', label: 'RERANK', spec: 'DOCS ROUTE: rerank before generating.' });
  const hop1 = m.box({ x: -60, y: 180, w: 130, d: 70, h: 28, tone: 'blue', look: 'none', label: 'RETRIEVE', spec: 'MULTI-HOP ROUTE: retrieve the incident, extract the service, retrieve ownership + runbook (a loop, 2 hops).' });
  const hop2 = m.box({ x: 140, y: 180, w: 110, d: 70, h: 28, tone: 'blue', look: 'none', label: 'EXTRACT', spec: 'MULTI-HOP ROUTE: what the first hop found decides the next query.' });
  const gen = m.box({ x: 420, y: 0, w: 110, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'GENERATE', spec: 'GENERATE: every flow ends here.' });
  const modC = card(k, m, { x: 160, y: 285, w: 560, h: 50 });
  const modQ = txt(k, modC.g, 0, 31, '', 'pg-note-k', 'middle');
  st.add('mod', [mUser, router, sql, hyb, rr, hop1, hop2, gen], [modC]);
  type Route = 'sql' | 'docs' | 'multi_hop';
  const QS: Record<Route, string> = {
    sql: '“How many P1 incidents in Q3?” → sql',
    docs: '“How do I rotate the Kafka TLS cert?” → docs',
    multi_hop: '“Who owns the service that failed in INC-4821…?” → multi_hop',
  };
  let routeSel: Route = 'docs';
  function askMod(t: gsap.core.Timeline, at: number, r: Route) {
    t.add(() => {
      routeSel = r;
      modQ.textContent = QS[r];
      [sql, hyb, rr, hop1, hop2].forEach((o) => clock.to(o, { lift: 0, duration: 0.3 }));
      route([mUser, router], 'amber', 600, () => land(router, 'mag'));
    }, at);
    const lane: Prism[] = r === 'sql' ? [sql] : r === 'docs' ? [hyb, rr] : [hop1, hop2, hop1, hop2];
    t.add(() => {
      new Set(lane).forEach((o) => clock.to(o, { lift: 10, duration: 0.3 }));
      route([router, ...lane, gen], r === 'sql' ? 'amber' : r === 'docs' ? 'cyan' : 'blue', 520, () => land(gen, 'green', 14));
      if (r === 'multi_hop') m.tag(40, 180, 120, 'LOOP · 2 HOPS (BOUNDED)', 'blue');
    }, at + 0.9);
  }

  /* ================= 5 · long context vs RAG ================= */
  const LONG: [string, string, number, Color, string[]][] = [
    ['STUFF EVERY REQUEST', '~$0.90', 0.9, 'rose', ['time to first token: many seconds of prefill', 'per-user permissions: no', 'citations: coarse']],
    ['STUFF + PROMPT CACHE', '~$0.09', 0.09, 'amber', ['cache read ≈ 0.1× the input price', 'byte-identical, warm prefix only', 'an edit invalidates the cache']],
    ['RAG (~5K TOKENS)', '~$0.015', 0.015, 'green', ['time to first token: < 1 s', 'per-user permissions: yes (filter)', 'citations: chunk-level']],
  ];
  const LX = [-200, 40, 280];
  const corpus = m.box({ x: -450, y: -100, w: 110, d: 110, h: 90, tone: 'blue', look: 'none', label: '300K-TOKEN CORPUS', labelAt: 'front', spec: 'A 300K-TOKEN CORPUS: current models accept 200K–1M tokens, but each question re-reads whatever you send.' });
  const costT = LONG.map(([name, c, v, tone], i) => m.box({ x: LX[i], y: -40, w: 90, d: 90, h: 30 + 40 * Math.log10(v / 0.01), tone, look: 'none', label: c, sub: name, spec: `${name}: input cost per question ${c} at an illustrative $3 per 1M input tokens.` }));
  const lLlm = m.box({ x: 470, y: -40, w: 110, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'LLM', labelAt: 'front', spec: 'THE MODEL reads every token you send, every time, unless the prefix is cached.' });
  const longC = card(k, m, { x: 60, y: 220, w: 520, h: 120, spec: 'THE TRADE-OFF for this corpus. Long context wins for small, stable, uniformly permissioned corpora; RAG for large, changing or permissioned ones.' });
  const longH = txt(k, longC.g, -244, 28, '', 'pg-lbl');
  const longL = rows(k, longC.g, -244, 56, 3, 22);
  st.add('long', [corpus, ...costT, lLlm], [longC]);
  let strat = 2;
  function drawLong() {
    const [name, c, , tone, lines] = LONG[strat];
    costT.forEach((o, i) => clock.to(o, { lift: i === strat ? 12 : 0, duration: 0.35 }));
    longH.textContent = `${name} · ${c} PER QUESTION`;
    longH.style.fill = `var(--${tone})`;
    lines.forEach((s, i) => (longL[i].textContent = s));
    k.readout('INPUT COST / QUESTION', c, `${name} · $3 PER 1M TOKENS (ILLUSTRATIVE)`, tone);
  }
  function askLong(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawLong();
      const o = costT[strat];
      route([corpus, o, lLlm], LONG[strat][3], 560, () => land(lLlm, LONG[strat][3], strat === 0 ? 22 : 10));
      if (strat === 1) m.tag(lLlm.x, lLlm.y, 140, 'CACHED PREFIX · QUESTION LAST', 'amber');
    }, at);
  }

  /* ================= 6 · conversational RAG ================= */
  const cUser = m.box({ x: -470, y: 140, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'A CHAT: the latest message is rarely a complete question.' });
  const classify = m.prism({ x: -270, y: 140, base: hex(54), h: 32, tone: 'mag', look: 'none', label: 'CLASSIFY', sub: 'STANDALONE · FOLLOW-UP · SOURCE-REF · NONE', labelAt: 'below', spec: 'CLASSIFY each turn first: standalone, follow-up, a reference to a previous source, or no retrieval needed.' });
  const state = m.prism({ x: -270, y: -150, base: cyl(48), h: 40, tone: 'amber', look: 'db', label: 'TURN STATE', sub: '[1] hw-cat#12 · [2] hw-cat#14', spec: 'TURN STATE: each turn stores the message, the standalone query, the answer and the cited source ids.' });
  const cStore = m.prism({ x: 80, y: -150, base: cyl(52), h: 44, tone: 'cyan', label: 'VECTOR STORE', spec: 'RETRIEVE with the standalone query (and, for a source reference, a doc_id filter).' });
  const cLlm = m.box({ x: 420, y: 140, w: 110, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'LLM', labelAt: 'front', spec: 'ANSWER, then store the turn.' });
  const chatC = card(k, m, { x: 80, y: 200, w: 470, h: 116 });
  const chatL = rows(k, chatC.g, -220, 28, 4, 24);
  chatL[0].classList.add('pg-note-k');
  st.add('chat', [cUser, classify, state, cStore, cLlm], [chatC]);
  let resolveRefs = true;
  type Turn = 1 | 2 | 3;
  function sayTurn(lines: string[], c: Color) {
    lines.forEach((s, i) => (chatL[i].textContent = s));
    for (let i = lines.length; i < 4; i++) chatL[i].textContent = '';
    chatL[0].style.fill = `var(--${c})`;
  }
  function askTurn(t: gsap.core.Timeline, at: number, n: Turn) {
    t.add(() => route([cUser, classify], 'amber', 600, () => land(classify, 'mag')), at);
    if (n === 1) {
      t.add(() => {
        sayTurn(['T1 “Which laptops can contractors order?”', 'standalone → retrieve as asked', '[1] Dell Latitude 7450 · [2] MacBook Air 13', 'stored: hw-cat#12, hw-cat#14'], 'blue');
        route([classify, cStore, cLlm, cUser], 'cyan', 560);
      }, at + 0.8);
      t.add(() => route([cLlm, state], 'amber', 560, () => land(state, 'amber')), at + 2.6);
    } else if (n === 2 && resolveRefs) {
      t.add(() => {
        sayTurn(['T2 “what about the second one, battery life?”', 'source-ref → [2] = hw-cat#14 (no LLM call)', 'standalone: “MacBook Air 13 battery life”', 'doc_id = hw-cat → hw-cat#15 “up to 18 hours”'], 'green');
        route([classify, state, cStore, cLlm, cUser], 'green', 540);
      }, at + 0.8);
    } else if (n === 2) {
      t.add(() => {
        sayTurn(['T2 “what about the second one, battery life?”', 'raw message embedded as it is', '→ battery replacement policy (sim 0.52)', 'the wrong document'], 'rose');
        route([classify, cStore, cLlm], 'rose', 540, () => land(cLlm, 'rose'));
      }, at + 0.8);
    } else {
      t.add(() => {
        sayTurn(['T3 “thanks!”', 'no-retrieval: no search, ~0 ms', 'reuse the previous context and answer'], 'amber');
        route([classify, cLlm, cUser], 'amber', 600);
      }, at + 0.8);
    }
  }

  /* ================= 7 · permission-aware retrieval ================= */
  const DOCS: [string, string, Color, number][] = [
    ['handbook', 'group:all-staff', 'green', 3],
    ['salary-bands-2026', 'group:hr-comp', 'amber', 4],
    ['board-minutes-q3', 'user:ceo, group:board', 'rose', 2],
  ];
  const tiles: { o: Prism; doc: number }[] = [];
  DOCS.forEach(([name, acl, c, n], d) => {
    for (let i = 0; i < n; i++)
      tiles.push({ doc: d, o: m.box({ x: -60 + i * 70, y: -200 + d * 110, w: 56, d: 56, h: 14, tone: c, look: 'none', label: i === 0 ? name.toUpperCase() : undefined, labelAt: 'side', labelDx: n * 70 - 40, spec: `CHUNK OF ${name}: acl_principals [${acl}], tenant acme.` }) });
  });
  const alice = m.box({ x: -470, y: 150, w: 56, d: 56, h: 30, look: 'person', label: 'ALICE', sub: 'all-staff · eng', labelAt: 'front', spec: 'ALICE: user:alice, group:all-staff, group:eng. Asks: “What is the salary band for L5?”' });
  const filt = m.box({ x: -280, y: 150, w: 120, d: 70, h: 30, tone: 'blue', look: 'none', label: 'ACL FILTER', labelAt: 'front', spec: 'THE FILTER: tenant_id = acme AND acl_principals overlaps the caller’s principals.' });
  const aclLlm = m.box({ x: 440, y: 150, w: 110, d: 84, h: 36, tone: 'mag', look: 'robot', label: 'LLM', labelAt: 'front', spec: 'THE MODEL must never see a chunk the user could not open: anything in the prompt can end up in the answer.' });
  const logC = card(k, m, { x: 120, y: 250, w: 460, h: 92, spec: 'THE TRACE: what left the store on this request.' });
  const logL = rows(k, logC.g, -214, 28, 3, 24);
  logL[0].classList.add('pg-note-k');
  st.add('acl', [...tiles.map((t) => t.o), alice, filt, aclLlm], [logC]);
  let pre = true;
  function askAcl(t: gsap.core.Timeline, at: number, isPre: boolean) {
    const allowed = tiles.filter((x) => x.doc === 0);
    const forbidden = tiles.filter((x) => x.doc !== 0);
    t.add(() => {
      tiles.forEach((x) => clock.to(x.o, { lift: 0, duration: 0.3 }));
      if (isPre) {
        logL.forEach((e) => (e.textContent = ''));
        m.toggle(false, ...forbidden.map((x) => x.o));
        k.readout('PRE-FILTER', 'INSIDE THE QUERY', 'ONLY [alice, all-staff, eng] CHUNKS ARE SEARCHED', 'green');
      } else {
        m.toggle(true, ...forbidden.map((x) => x.o));
        k.readout('POST-FILTER', 'TOP-5, THEN DROP', 'THE FORBIDDEN TEXT HAS ALREADY LEFT THE STORE', 'rose');
      }
      route([alice, filt], 'amber', 600);
    }, at);
    if (isPre) {
      t.add(() => route([filt, allowed[0].o, aclLlm], 'green', 520, () => land(aclLlm, 'green')), at + 1);
      t.add(() => {
        logL[0].textContent = 'Best hit: handbook. “Compensation bands are';
        logL[1].textContent = 'available from your HR partner.”';
        logL[2].textContent = 'Nothing forbidden was fetched or logged.';
        logL[0].style.fill = 'var(--green)';
      }, at + 2.4);
    } else {
      // ANN top-5 = 4 salary-band chunks + 1 handbook chunk (the section's example)
      const top5 = [...tiles.filter((x) => x.doc === 1), allowed[0]];
      t.add(() => top5.forEach((x, i) => clock.to(x.o, { lift: 26, duration: 0.4, delay: i * 0.08 })), at + 1);
      t.add(() => top5.forEach((x) => route([filt, x.o], x.doc === 1 ? 'rose' : 'green', 640)), at + 1);
      t.add(() => {
        top5.filter((x) => x.doc === 1).forEach((x) => land(x.o, 'rose', 12));
        route([allowed[0].o, aclLlm], 'green', 560);
        logL[0].textContent = 'Fetched: 4 salary-band chunks + 1 handbook.';
        logL[1].textContent = 'Dropped 4, left with 1 weak chunk.';
        logL[2].textContent = 'The forbidden text was written to the trace log.';
        logL[0].style.fill = 'var(--rose)';
      }, at + 2.4);
    }
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'RAG is an open-book exam in two phases',
      body: '<p>An LLM never saw your company wiki. RAG hands it the few pages most likely to hold the answer and asks it to answer <b>from those pages</b>, citing which one it used.</p><p><b>Indexing</b> (offline): load → parse → chunk (300–800 tokens) → embed → upsert with metadata. <b>Query</b> (online): embed the query → top-k search → a prompt with <b>numbered sources</b> → generate → answer with citations. The prompt is the <b>contract</b>: answer only from the sources, cite them, and say “I don’t know” otherwise.</p>',
      try: () => seg('phase', 'Phase', [['index', 'Indexing (offline)'], ['query', 'Query (online)']], 'query') + hint('Run either phase again. Indexing happens once per document change; the query path runs on every request.'),
      onTry() {
        k.ui.seg('phase', (v) => {
          k.finishBuild();
          m.clear();
          k.rerun('pipe', (t) => (v === 'index' ? indexing(t, 0) : querying(t, 0)));
        });
      },
      build(t) {
        st.show(t, 'pipe', HOME, true);
        m.drawTrace(t, 1.6, true, tIndex, tQuery);
        indexing(t, 2.2);
        querying(t, 4.6);
        k.note(t, 3.2, m.atPose(HOME, chunker.x, chunker.y, 26), { x: 430, y: 128 }, ['offline: once per document change'], 'blue');
      },
    },
    {
      title: 'Naive RAG: retrieve, stuff, generate',
      body: '<p>Naive RAG is <b>Retrieve-Read</b>: embed the raw question, take the top-k by cosine, paste them in and generate. No rewrite, no rerank, no checks. It works surprisingly often and fails in predictable ways.</p><p>Here, with k = 3, a duplicate and two near-misses fill the prompt. The chunk with the answer (“up to $300 for peripherals”) never says “monitor”, so it sits at <b>rank 7</b> and the model answers without the limit. Keep naive RAG as the <b>baseline</b> you measure every improvement against.</p>',
      try: () => toggle('hyb', 'Add BM25 on “expense” + dedupe', hybrid) + `<div class="pg-row">${button('ask', 'Ask again', 'primary')}</div>`,
      onTry() {
        k.ui.toggle('hyb', (on) => {
          k.finishBuild();
          hybrid = on;
          drawNaive(true);
        });
        k.ui.click('ask', () => {
          k.finishBuild();
          m.clear();
          k.rerun('naive', (t) => askNaive(t, 0));
        });
      },
      enter() {
        hybrid = false;
      },
      build(t) {
        st.show(t, 'naive', P_NAIVE);
        t.add(() => drawNaive(false), 0.05);
        askNaive(t, 1.8);
        k.note(t, 3.6, m.atPose(P_NAIVE, towers[3].x, towers[3].y, 110), { x: 760, y: 120 }, ['rank 7: never reaches the prompt'], 'amber');
      },
    },
    {
      title: 'Advanced RAG: fix the query before, curate the evidence after',
      body: '<p>Same line, two additions. <b>Pre-retrieval</b> improves what you search for: decompose a two-part question, extract filters, search <b>hybrid</b> (BM25 + dense). <b>Post-retrieval</b> improves what the model sees: retrieve wide (30–100), <b>rerank</b> narrow (3–8), strongest evidence first.</p><p>A rerank-score <b>threshold</b> turns “no good evidence” into an explicit refusal path. At 0.3, four of the five chunks stay.</p>',
      try: () => slider('thr', 'Threshold', 0, 10, thr, '') + hint('Raise the plate. Above 0.94 nothing is left, and the system refuses instead of guessing.'),
      onTry() {
        k.ui.bind(
          'thr',
          '',
          (v) => {
            k.finishBuild();
            thr = v;
            const kept = drawThr(true);
            m.clear();
            bars.forEach((b, i) => kept[i] && route([b, aLlm], 'green', 700));
          },
          (v) => (v / 10).toFixed(1),
        );
      },
      enter() {
        thr = 3;
      },
      build(t) {
        st.show(t, 'adv', P_ADV);
        t.add(() => drawThr(false), 0.05);
        askAdv(t, 1.8);
      },
    },
    {
      title: 'Modular RAG: a router picks the flow',
      body: '<p>Naive and advanced RAG are fixed assembly lines. <b>Modular RAG</b> is a kit of interchangeable modules (retrieve, rewrite, rerank, generate, judge) wired into the <b>flow</b> each question needs: linear, conditional, branching or a loop.</p><p>Here a small <b>router</b> sends “how many” to SQL, “how do I” to hybrid docs search, and a multi-hop question round a bounded two-hop loop. On 300 labelled questions: routing <b>94%</b> right, answers <b>81%</b> vs <b>66%</b> for one advanced-RAG line.</p>',
      try: () => seg('route', 'Question', [['sql', 'How many P1s?'], ['docs', 'Rotate the cert'], ['multi_hop', 'Who owns INC-4821?']], routeSel),
      onTry() {
        k.ui.seg('route', (v) => {
          k.finishBuild();
          m.clear();
          k.rerun('mod', (t) => askMod(t, 0, v as Route));
        });
      },
      enter() {
        routeSel = 'docs';
      },
      build(t) {
        st.show(t, 'mod', P_MOD);
        t.add(() => k.readout('ROUTING ACCURACY', '94%', 'ANSWERS 81% VS 66% FOR ONE LINE'), 1);
        askMod(t, 1.6, 'sql');
        askMod(t, 4.2, 'docs');
        askMod(t, 6.6, 'multi_hop');
      },
    },
    {
      title: 'Long context vs RAG: what does each question cost?',
      body: '<p>If the whole book fits on the desk, you may not need a librarian. The real question is not “does it fit?” but what each question <b>costs</b>, how <b>fast</b> it is and how <b>accurate</b>.</p><p>For a 300K-token corpus at an illustrative $3 per 1M input tokens: stuffing it costs ~$0.90 a question, a <b>prompt cache</b> cuts that to ~$0.09 (only for a byte-identical, warm prefix), and RAG sends ~5K tokens for ~$0.015, with per-user filters and chunk-level citations. Long context wins for small, stable, uniformly permissioned corpora.</p>',
      try: () => seg('strat', 'Strategy', [['0', 'Stuff'], ['1', 'Stuff + cache'], ['2', 'RAG']], String(strat)),
      onTry() {
        k.ui.seg('strat', (v) => {
          k.finishBuild();
          strat = +v;
          m.clear();
          k.rerun('long', (t) => askLong(t, 0));
        });
      },
      enter() {
        strat = 2;
      },
      build(t) {
        st.show(t, 'long', P_LONG);
        [0, 1, 2].forEach((i) =>
          t.add(() => {
            strat = i;
          }, 1.5 + i * 1.6).add(() => askLong(clock.timeline(), 0), 1.5 + i * 1.6),
        );
      },
    },
    {
      title: 'Conversational RAG: make each turn searchable',
      body: '<p>In a chat, “what about the second one?” means nothing to a retriever. <b>Classify</b> each turn first: standalone, follow-up, a reference to a previous source, or no retrieval at all.</p><p>Resolve “the second one” <b>deterministically</b> from the stored source ids of the last answer, then search with one standalone query. Don’t rewrite standalone messages or “thanks!”. Store every turn’s message, query, answer and cited ids.</p>',
      try: () =>
        seg('turn', 'Turn', [['1', 'T1 laptops'], ['2', 'T2 the second one'], ['3', 'T3 thanks!']], '2') + toggle('refs', 'Resolve references from turn state', resolveRefs),
      onTry() {
        let turn: Turn = 2;
        const go = () => {
          m.clear();
          k.rerun('chat', (t) => askTurn(t, 0, turn));
        };
        k.ui.seg('turn', (v) => {
          k.finishBuild();
          turn = +v as Turn;
          go();
        });
        k.ui.toggle('refs', (on) => {
          k.finishBuild();
          resolveRefs = on;
          turn = 2;
          k.ui.mark('turn', '2');
          go();
        });
      },
      enter() {
        resolveRefs = true;
      },
      build(t) {
        st.show(t, 'chat', P_CHAT);
        askTurn(t, 1.6, 1);
        askTurn(t, 5, 2);
        askTurn(t, 8.4, 3);
      },
    },
    {
      title: 'Permission-aware retrieval: filter inside the search',
      body: '<p>RAG is a new way to read documents, so the rule is strict: a user must never retrieve a chunk they could not open in the source system, and the model must never see one. Stamp <b>tenant + ACL principals</b> on every chunk at index time.</p><p>Then <b>pre-filter</b> inside the vector query. A <b>post-filter</b> (top-k, then drop forbidden hits) leaves too few results, and the forbidden text has already left the store. Alice asks for the L5 salary band; switch the filter and watch what gets fetched.</p>',
      try: () => seg('filt', 'Filter', [['pre', 'Pre-filter'], ['post', 'Post-filter (buggy)']], pre ? 'pre' : 'post'),
      onTry() {
        k.ui.seg('filt', (v) => {
          k.finishBuild();
          pre = v === 'pre';
          m.clear();
          k.rerun('acl', (t) => askAcl(t, 0, pre));
        });
      },
      enter() {
        pre = true;
      },
      build(t) {
        st.show(t, 'acl', P_ACL);
        t.add(() => m.tag(alice.x, alice.y, 80, '“What is the salary band for L5?”', 'amber'), 1.2);
        askAcl(t, 1.6, false);
        askAcl(t, 5.6, true);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      hybrid = false;
      thr = 3;
      strat = 2;
      resolveRefs = true;
      pre = true;
      routeSel = 'docs';
    },
  };
}

const script: TopicScript = {
  marks: ['Pipeline', 'Naive RAG', 'Advanced RAG', 'Modular RAG', 'Long context', 'Conversational', 'Permissions'],
  label:
    'A 3D model of retrieval-augmented generation, one station per section on a plinth: the indexing and query pipeline, naive top-k retrieval, reranking under a threshold, a router choosing module lanes, long-context cost towers, conversational turns with turn state, and permission-filtered chunk tiles',
  titleBlock: { title: 'RAG · THE RETRIEVAL LINE', drawing: 'DRAWING R.01 · GENAI.LEARN', scale: '1 TILE = 1 CHUNK · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
