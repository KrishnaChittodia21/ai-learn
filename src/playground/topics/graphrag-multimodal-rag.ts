// GraphRAG and Multimodal RAG playground: "Beyond the five nearest paragraphs", one station per Learn section.
// 1 GraphRAG: 1,800 incident reviews become an entity graph in Leiden communities with a report each; global search
// map-reduces over the reports, local search expands from a matched entity, DRIFT mixes the two, vector RAG grabs five
// random incidents. 2 Multimodal RAG: an investor-deck chart page read by OCR + text search or by ColPali's patch
// vectors and MaxSim, with the index size in bf16 or binary.
// Every number on the sheet is the section's own (its text or worked example).
import { seg } from '../engine/controls';
import { cyl, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.18, el: 0.66, zoom: 0.84, fx: 0, fy: -10 };
const P_MM: Pose = { az: -0.12, el: 0.52, zoom: 0.86, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'BEYOND THE FIVE NEAREST PARAGRAPHS · ONE STATION PER SECTION' });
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

  /* ================= 1 · GraphRAG ================= */
  const reviews = m.box({ x: -470, y: -190, w: 60, d: 54, h: 30, look: 'doc', label: 'REVIEWS', sub: '1,800 · ≈ 2.4M TOKENS', spec: 'THE CORPUS: 1,800 post-incident reviews, about 2.4M tokens, split into 8,000 text units.' });
  const extract = m.box({ x: -460, y: 20, w: 120, d: 76, h: 28, tone: 'mag', look: 'none', label: 'EXTRACT', sub: 'LLM · ENTITIES + RELATIONS', labelAt: 'front', spec: 'INDEXING: an LLM extracts entities and relationships (21,000 raw mentions → 6,400 merged entities, 15,000 relationships), Leiden builds the community hierarchy and an LLM writes a report per community.' });
  // four of the 14 level-0 communities, as rings on the floor
  const COMM: [number, number, number, Color][] = [
    [-200, -100, 135, 'blue'],
    [90, -170, 95, 'green'],
    [-170, 175, 95, 'amber'],
    [120, 90, 105, 'mag'],
  ];
  const rings = m.plane({ x: 0, y: 0, kind: 'floor', spec: 'LEIDEN COMMUNITIES: neighbourhoods of the entity graph (14 at level 0, 310 leaves). Four are drawn.' });
  COMM.forEach(([x, y, r, c]) => {
    const e = k.mk('circle', { cx: x, cy: y, r, 'stroke-width': 1.6, 'stroke-dasharray': '5 5' }, rings.g);
    e.style.fill = `var(--${c})`;
    e.style.fillOpacity = '0.08';
    e.style.stroke = `var(--${c})`;
  });
  const node = (x: number, y: number, c: Color, label?: string, labelAt: 'top' | 'side' | 'front' = 'top', spec = 'AN ENTITY (service, team, vendor or failure mode), with an LLM-written description.') =>
    m.prism({ x, y, base: cyl(label ? 17 : 12, 12), h: label ? 22 : 14, tone: c, look: 'none', label, labelAt, spec });
  const ledger = node(-200, -100, 'blue', 'LEDGER-SERVICE', 'top', 'ENTITY LEDGER-SERVICE: matched by the local query.');
  const NB = [
    node(-330, -150, 'blue', 'PAYMENTS-TEAM', 'front', 'PAYMENTS-TEAM: a 1-hop neighbour of LEDGER-SERVICE.'),
    node(-90, -190, 'blue', 'BILLING-API', 'top', 'BILLING-API: a 1-hop neighbour of LEDGER-SERVICE.'),
    node(-110, -20, 'blue', 'RISK-ENGINE', 'side', 'RISK-ENGINE: a 1-hop neighbour of LEDGER-SERVICE.'),
  ];
  const others = [
    node(-290, -40, 'blue'),
    node(60, -200, 'green'),
    node(130, -150, 'green'),
    node(80, -110, 'green'),
    node(-210, 150, 'amber'),
    node(-130, 200, 'amber'),
    node(-180, 230, 'amber'),
    node(80, 60, 'mag'),
    node(170, 70, 'mag'),
    node(110, 140, 'mag'),
    node(170, 140, 'mag'),
  ];
  const top = (o: Prism): [number, number, number] => [o.x, o.y, o.z0 + o.h + o.lift];
  const nbBeams = NB.map((n) => m.beam(() => top(ledger), () => top(n), 'blue'));
  const EDGES: [Prism, Prism][] = [
    [others[0], ledger],
    [others[1], others[2]],
    [others[2], others[3]],
    [others[3], NB[1]],
    [others[4], others[5]],
    [others[5], others[6]],
    [others[4], NB[2]],
    [others[7], others[8]],
    [others[8], others[10]],
    [others[9], others[10]],
    [others[7], NB[2]],
  ];
  const edgeBeams = EDGES.map(([a, b]) => m.beam(() => top(a), () => top(b), 'blue'));
  edgeBeams.forEach((b) => m.beamStyle(b, { color: 'pen', width: 1 }));
  nbBeams.forEach((b) => m.beamStyle(b, { color: 'pen', width: 1 }));
  const RX = [170, 250, 330, 410];
  const reports = COMM.map(([, , , c], i) => m.box({ x: RX[i], y: -230, w: 50, d: 44, h: 30, look: 'doc', tone: c, spec: 'COMMUNITY REPORT: title, summary, key findings and a rating, written bottom-up by an LLM.' }));
  const repF = m.plane({ x: RX[0] - 30, y: -175, kind: 'floor' });
  txt(k, repF.g, 0, 22, 'COMMUNITY REPORTS · 4 OF 14 LEVEL-0', 'pg-lbl-s').style.fontSize = '15px';
  const repBeams = COMM.map(([x, y], i) => m.beam(() => [x, y, 1], () => top(reports[i]), COMM[i][3]));
  const units = Array.from({ length: 6 }, (_, i) => m.box({ x: 260 + (i % 3) * 52, y: 190 + Math.floor(i / 3) * 52, w: 40, d: 40, h: 10, tone: 'grey', look: 'none', spec: 'A SOURCE TEXT UNIT (a chunk of a review).' }));
  const gLlm = m.box({ x: 460, y: 30, w: 110, d: 90, h: 42, tone: 'mag', look: 'robot', label: 'LLM', sub: 'MAP → REDUCE', labelAt: 'front', spec: 'THE ANSWERING LLM: map over reports and reduce (global), or answer from the expanded neighbourhood (local).' });
  st.add('graph', [reviews, extract, ledger, ...NB, ...others, ...reports, ...units, gLlm], [rings, repF], [...nbBeams, ...edgeBeams, ...repBeams]);
  type GMode = 'global' | 'local' | 'drift' | 'vector';
  let gMode: GMode = 'global';
  const GQ: Record<GMode, string> = {
    global: '“What are the recurring root-cause themes?”',
    local: '“Which teams depend on the ledger-service?”',
    drift: 'A specific question that benefits from broader context',
    vector: '“What are the recurring root-cause themes?” (vector RAG)',
  };
  function drawGraph() {
    const loc = gMode === 'local' || gMode === 'drift';
    nbBeams.forEach((b) => m.beamStyle(b, loc ? { color: 'green', dash: 'solid', width: 2.4 } : { color: 'pen', dash: 'dashed', width: 1 }));
    [ledger, ...NB].forEach((o, i) => m.tone(o, loc ? (i ? 'green' : 'amber') : 'blue'));
    repBeams.forEach((b) => (b.on = gMode === 'global' || gMode === 'drift' ? 1 : 0.25));
    units.forEach((o, i) => m.tone(o, gMode === 'local' ? 'green' : gMode === 'vector' && i < 5 ? 'rose' : 'grey'));
    const RO: Record<GMode, [string, string, string, Color?]> = {
      global: ['GLOBAL SEARCH · MAP → REDUCE', '5 THEMES', '14 LEVEL-0 REPORTS → RATED POINTS → TOP-RATED POINTS', 'green'],
      local: ['LOCAL SEARCH · MATCH → EXPAND', '3 TEAMS · 6 TEXT UNITS', 'PAYMENTS-TEAM · BILLING-API · RISK-ENGINE', 'green'],
      drift: ['DRIFT', 'PRIMER → FOLLOW-UPS', 'COMMUNITY-LEVEL CONTEXT, THEN LOCAL SEARCHES'],
      vector: ['VECTOR RAG, SAME QUESTION', '2 THEMES', 'FIVE RANDOM INCIDENTS: NO PARAGRAPH HOLDS THE ANSWER', 'rose'],
    };
    const [a, b, c, col] = RO[gMode];
    k.readout(a, b, c, col);
  }
  function indexing(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      k.readout('INDEXING', '6,400 ENTITIES · 15,000 RELATIONS', '8,000 TEXT UNITS · 14 LEVEL-0 + 310 LEAF COMMUNITIES');
      route([reviews, extract], 'blue', 600, () => land(extract, 'mag'));
    }, at);
    t.add(() => [ledger, others[2], others[5], others[9]].forEach((o) => route([extract, o], 'mag', 620)), at + 1);
    t.add(() => COMM.forEach(([x, y], i) => route([[x, y, 4, 0], reports[i]], COMM[i][3], 560)), at + 2.2);
  }
  function askGraph(t: gsap.core.Timeline, at: number, mode: GMode = gMode) {
    t.add(() => {
      gMode = mode;
      k.ui.mark('gm', mode);
      m.clear();
      drawGraph();
      m.tag(300, 270, 0, GQ[gMode], 'amber');
    }, at);
    if (mode === 'global') {
      t.add(() => reports.forEach((r) => route([r, gLlm], 'cyan', 560, () => land(gLlm, 'cyan', 4))), at + 0.6);
      t.add(() => m.tag(reports[1].x, reports[1].y + 90, 10, '“certificate expiry recurs in payments and auth” · 85', 'green'), at + 1.6);
    } else if (mode === 'local') {
      t.add(() => route([gLlm, ledger], 'amber', 560, () => land(ledger, 'amber')), at + 0.6);
      t.add(() => NB.forEach((n) => route([ledger, n], 'green', 600)), at + 1.8);
      t.add(() => [...NB, ...units].forEach((n) => route([n, gLlm], 'green', 640)), at + 2.8);
    } else if (mode === 'drift') {
      t.add(() => route([reports[0], gLlm], 'cyan', 560), at + 0.6);
      t.add(() => route([gLlm, ledger], 'amber', 560, () => land(ledger, 'amber')), at + 1.8);
      t.add(() => NB.forEach((n) => route([ledger, n, gLlm], 'green', 600)), at + 2.8);
    } else {
      t.add(() => units.slice(0, 5).forEach((u) => route([u, gLlm], 'rose', 600, () => land(gLlm, 'rose', 4))), at + 0.6);
    }
  }

  /* ================= 2 · multimodal RAG ================= */
  const deck = m.box({ x: -470, y: -170, w: 66, d: 56, h: 34, look: 'doc', label: 'INVESTOR DECKS', sub: '900 PAGES', spec: '900 INVESTOR-DECK PAGES: charts, tables and narrative slides.' });
  const PG = { w: 190, h: 160 };
  const chartPg = card(k, m, { x: -230, y: -190, w: PG.w, h: PG.h, kind: 'board', spec: 'PAGE 412: the margin chart. Half the knowledge in a PDF lives in charts that text extraction mangles.' });
  txt(k, chartPg.g, -84, 22, 'PAGE 412 · MARGIN', 'pg-lbl');
  k.mk('path', { class: 'pg-ink-thin', d: 'M-80,140 H84 M-80,140 V40' }, chartPg.g);
  const BARS = [41, 38, 44];
  const barEls = BARS.map((v, i) => {
    const b = k.mk('rect', { x: -60 + i * 48, y: 140 - v * 2.2, width: 30, height: v * 2.2, rx: 2 }, chartPg.g);
    b.style.fill = 'var(--blue)';
    b.style.fillOpacity = '0.45';
    return b;
  });
  const patches = k.mk('g', {}, chartPg.g);
  for (let x = -90; x <= 90; x += 20) k.mk('line', { x1: x, x2: x, y1: 32, y2: 156, class: 'pg-ring' }, patches);
  for (let y = 36; y <= 156; y += 20) k.mk('line', { x1: -90, x2: 90, y1: y, y2: y, class: 'pg-ring' }, patches);
  const narrPg = card(k, m, { x: 0, y: -190, w: PG.w, h: PG.h, kind: 'board', spec: 'A NARRATIVE PAGE: a paragraph that mentions “margin pressure”.' });
  txt(k, narrPg.g, -84, 22, 'NARRATIVE PAGE', 'pg-lbl');
  [46, 64, 82, 100, 118, 136].forEach((y, i) => k.mk('line', { x1: -80, x2: i % 3 === 2 ? 30 : 80, y1: y, y2: y, class: 'pg-tick' }, narrPg.g));
  txt(k, narrPg.g, -80, 152, '… margin pressure …', 'pg-note');
  const mmUser = m.box({ x: -470, y: 160, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', labelAt: 'front', spec: 'THE QUESTION: “What was EMEA gross margin in Q3 FY25?”' });
  const toks = Array.from({ length: 12 }, (_, i) => m.box({ x: -380 + i * 20, y: 160, w: 14, d: 14, h: 12, tone: 'amber', look: 'none', shadow: false, spec: 'ONE OF THE QUERY’S 12 TOKEN VECTORS (ColPali embeds each query token).' }));
  const ocr = m.box({ x: -110, y: 0, w: 170, d: 80, h: 30, tone: 'blue', look: 'none', label: 'OCR + TEXT EMBED', sub: 'TEXT PIPELINE', labelAt: 'front', spec: 'OCR + TEXT EMBEDDING: the chart becomes a string of words and numbers; the numbers lose their labels.' });
  const colpali = m.box({ x: -110, y: 0, w: 170, d: 80, h: 38, tone: 'mag', look: 'none', label: 'COLPALI', sub: '~1,030 PATCHES × 128-D', labelAt: 'front', spec: 'COLPALI: a PaliGemma-based VLM gives every page patch and every query token its own 128-d vector. Score = for each query token, the max similarity over patches, summed (MaxSim).' });
  const sc412 = m.box({ x: 170, y: -40, w: 64, d: 64, h: 18.7 * 7, tone: 'green', look: 'none', label: '18.7', sub: 'PAGE 412', spec: 'PAGE 412 (the margin chart): MaxSim 18.7.' });
  const scNarr = m.box({ x: 260, y: -40, w: 64, d: 64, h: 14.2 * 7, tone: 'grey', look: 'none', label: '14.2', sub: 'NARRATIVE', spec: 'THE NARRATIVE PAGE: MaxSim 14.2.' });
  const vlm = m.box({ x: 460, y: 60, w: 110, d: 90, h: 42, tone: 'mag', look: 'robot', label: 'LLM', labelAt: 'front', spec: 'THE ANSWERING MODEL: a text LLM after OCR, or a VLM that reads the top 3 page images (~1,500 image tokens each).' });
  const index = m.prism({ x: 470, y: -200, base: cyl(40), h: 118, tone: 'cyan', look: 'db', label: '237 MB', sub: 'INDEX · BF16', spec: 'INDEX SIZE: 900 pages × 1,030 vectors × 128 dims × 2 bytes (bf16) ≈ 237 MB; with binary quantisation ≈ 15 MB.' });
  const mmC = card(k, m, { x: 230, y: 265, w: 560, h: 66, spec: 'WHAT REACHED THE MODEL, and its answer.' });
  const mmL = rows(k, mmC.g, -264, 28, 2, 24);
  mmL[0].classList.add('pg-note-k');
  st.add('mm', [deck, mmUser, ...toks, vlm, index], [chartPg, narrPg, mmC]);
  st.add('mm-ocr', [ocr]);
  st.add('mm-col', [colpali, sc412, scNarr]); // raised only in ColPali mode
  let colOn = true;
  let binary = false;
  function drawMm(anim: boolean) {
    if (anim) {
      m.toggle(!colOn, ocr);
      m.toggle(colOn, colpali, sc412, scNarr);
    }
    patches.style.opacity = colOn ? '1' : '0';
    barEls.forEach((b, i) => (b.style.fill = `var(--${colOn && i === 0 ? 'green' : 'blue'})`));
    m.setLabel(vlm, colOn ? 'VLM' : 'LLM');
    toks.forEach((o) => m.tone(o, colOn ? 'amber' : 'grey'));
    mmL[0].textContent = colOn ? '“EMEA gross margin was 41% in Q3 FY25 (slide 37).”' : 'OCR: “EMEA APAC NA 41 38 44 Q1 Q2 Q3”: the numbers lose their labels';
    mmL[1].textContent = colOn ? 'The top 3 page images (~1,500 image tokens each) go to a VLM.' : 'Top chunk: a narrative paragraph about “margin pressure”. Wrong answer.';
    mmL[0].style.fill = `var(--${colOn ? 'green' : 'rose'})`;
    k.readout(colOn ? 'COLPALI · LATE-INTERACTION MAXSIM' : 'TEXT PIPELINE · OCR', colOn ? 'PAGE 412 · 18.7 VS 14.2' : 'WRONG ANSWER', colOn ? '12 QUERY TOKEN VECTORS · NO OCR OR LAYOUT PIPELINE' : 'THE BAR CHART’S LABELS AND NUMBERS COME APART', colOn ? 'green' : 'rose');
  }
  function drawIdx(anim: boolean) {
    setH(index, binary ? 15 / 2 : 237 / 2, anim);
    m.setLabel(index, binary ? '≈ 15 MB' : '≈ 237 MB', binary ? 'INDEX · BINARY' : 'INDEX · BF16');
  }
  function askMm(t: gsap.core.Timeline, at: number, col = colOn) {
    t.add(() => {
      if (col !== colOn) {
        colOn = col;
        k.ui.mark('mm', col ? 'col' : 'ocr');
        drawMm(true);
      }
      m.clear();
      m.tag(-250, 250, 0, '“What was EMEA gross margin in Q3 FY25?”', 'amber');
      route([deck, col ? colpali : ocr], 'blue', 560);
    }, at);
    if (col) {
      t.add(() => toks.forEach((o, i) => clock.call(i * 0.05, () => route([o, colpali], 'amber', 640))), at + 0.8);
      t.add(() => {
        route([colpali, cardPtOf(chartPg, -30, 80)], 'green', 560, () => land(sc412, 'green'));
        route([colpali, cardPtOf(narrPg, 0, 80)], 'cyan', 560);
      }, at + 1.9);
      t.add(() => route([sc412, vlm], 'green', 560, () => land(vlm, 'green', 14)), at + 3);
      t.add(() => m.tag(chartPg.origin[0] - 45, chartPg.origin[1], 185, 'EMEA 41%', 'green'), at + 3.6);
    } else {
      t.add(() => route([cardPtOf(chartPg, 0, 80), ocr], 'blue', 560), at + 0.8);
      t.add(() => route([mmUser, ocr], 'amber', 600), at + 1.4);
      t.add(() => route([cardPtOf(narrPg, 0, 80), ocr, vlm], 'rose', 520, () => land(vlm, 'rose')), at + 2.4);
    }
  }
  const cardPtOf = (pl: typeof chartPg, lx: number, ly: number): Way => [pl.origin[0] + lx, pl.origin[1], pl.origin[2] + PG.h / 2 - ly, 1];

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'GraphRAG: entity graphs, community reports, local vs global',
      body: '<p>Vector RAG finds the five most similar paragraphs, which fails for “what are the main risks across these 4,000 reports?”: no paragraph holds the answer. GraphRAG first reads everything: an LLM extracts <b>entities</b> and <b>relationships</b>, <b>Leiden</b> groups them into a hierarchy of <b>communities</b>, and an LLM writes a <b>report</b> for each.</p><p><b>Global</b> search map-reduces over community reports (corpus-wide themes). <b>Local</b> search matches an entity and expands to its neighbours and text units. <b>DRIFT</b> starts from community context, then runs local follow-ups. Over 1,800 reviews, global found 5 themes where vector RAG named 2. Keep vector RAG for point lookups.</p>',
      try: () => seg('gm', 'Query mode', [['global', 'Global'], ['local', 'Local'], ['drift', 'DRIFT'], ['vector', 'Vector RAG']], gMode),
      onTry() {
        k.ui.seg('gm', (v) => {
          k.finishBuild();
          gMode = v as GMode;
          k.rerun('graph', (t) => askGraph(t, 0));
        });
      },
      enter() {
        gMode = 'global';
      },
      build(t) {
        st.show(t, 'graph', HOME, true);
        m.beamOn(t, 1.2, true, ...edgeBeams, ...nbBeams);
        indexing(t, 1.6);
        t.add(() => m.beamOn(clock.timeline(), 0, true, ...repBeams), 4);
        askGraph(t, 5, 'global');
        askGraph(t, 8.7, 'local');
      },
    },
    {
      title: 'Multimodal RAG: let a vision model read the page',
      body: '<p>Half the knowledge in a PDF lives in charts, tables and scans that text extraction mangles. Three approaches: <b>caption</b> visual elements as text, a <b>shared</b> image-text embedding (CLIP-style), or <b>page-image retrieval</b>. The multi-vector pattern indexes a summary for search but hands the raw element to the model.</p><p><b>ColPali</b> gives every page patch (~1,030 per page) and every query token a 128-d vector and scores with late-interaction <b>MaxSim</b>. For “EMEA gross margin in Q3 FY25?” OCR separates the numbers from their labels; ColPali ranks the chart page 18.7 vs 14.2 and a VLM reads the bar: <b>41%</b>.</p>',
      try: () => seg('mm', 'Pipeline', [['ocr', 'OCR + text search'], ['col', 'ColPali page images']], colOn ? 'col' : 'ocr') + seg('q', 'Index vectors', [['bf16', 'bf16'], ['bin', 'Binary quantised']], binary ? 'bin' : 'bf16'),
      onTry() {
        k.ui.seg('mm', (v) => {
          k.finishBuild();
          colOn = v === 'col';
          drawMm(true);
          k.rerun('mm', (t) => askMm(t, 0));
        });
        k.ui.seg('q', (v) => {
          k.finishBuild();
          binary = v === 'bin';
          drawIdx(true);
        });
      },
      enter() {
        colOn = false;
        binary = false;
        drawMm(false);
        drawIdx(false);
      },
      build(t) {
        st.show(t, 'mm', P_MM);
        m.raise(t, 0.4, ocr);
        askMm(t, 1.8, false);
        askMm(t, 5.6, true);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      gMode = 'global';
      colOn = true;
      binary = false;
    },
  };
}

const script: TopicScript = {
  marks: ['GraphRAG', 'Multimodal RAG'],
  label:
    'A 3D model of GraphRAG and multimodal RAG on a plinth: an entity graph in four community rings with community reports and source text units, searched globally, locally, with DRIFT or by plain vectors; and a chart page and a narrative page read by OCR or by ColPali patch vectors, with the index size in bf16 or binary',
  titleBlock: { title: 'GRAPHRAG · MULTIMODAL', drawing: 'DRAWING R.07 · GENAI.LEARN', scale: '1 CYLINDER = 1 ENTITY · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
