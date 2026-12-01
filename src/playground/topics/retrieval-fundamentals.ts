// Retrieval Fundamentals playground: "The search floor", one station per Learn section on one plinth.
// 1 an inverted index: three chunks, five term keys with their posting lists, a query that reads only its own lists;
// 2 keyword search: the four-stage analyser and the IDF towers of a rare error code and a common word;
// 3 BM25: tf-saturation towers under the k1 + 1 cap and the score stacks of Doc A and Doc B;
// 4 dense retrieval: one encoder, a meaning floor where nearer = higher cosine, two queries, dense vs BM25;
// 5 sparse vectors: a vocabulary row of mostly-zero term bars, counted (BM25) or learned with expansion (SPLADE);
// 6 hybrid: BM25 and dense lanes in parallel into RRF and a reranker, with recall@20 towers per query slice.
// Every number on the sheet is the section's own (its text or worked example).
import { hint, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_KW: Pose = { az: -0.2, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_BM: Pose = { az: -0.12, el: 0.5, zoom: 0.86, fx: 0, fy: 0, cy: 380 };
const P_DENSE: Pose = { az: -0.1, el: 0.72, zoom: 0.84, fx: 0, fy: 0 };
const P_SPARSE: Pose = { az: -0.18, el: 0.56, zoom: 0.84, fx: 0, fy: 0, cy: 360 };
const P_HYB: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE SEARCH FLOOR · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const say = (els: SVGTextElement[], lines: string[], c?: Color) => {
    els.forEach((e, i) => (e.textContent = lines[i] ?? ''));
    els[0].style.fill = c ? `var(--${c})` : '';
  };

  /* ================= 1 · the inverted index ================= */
  const DOCS = ['Refunds for damaged items are issued within 30 days.', 'Shipping takes 3-5 business days.', 'Damaged packaging should be reported to the courier.'];
  const docs = DOCS.map((s, i) => m.box({ x: -470 + i * 105, y: -190, w: 50, d: 44, h: 30, look: 'doc', label: `D${i + 1}`, spec: `CHUNK d${i + 1}: “${s}”` }));
  // term → posting list (the section's index after lowercasing and stopword removal)
  const TERMS: [string, number[]][] = [
    ['refunds', [0]],
    ['damaged', [0, 2]],
    ['items', [0]],
    ['shipping', [1]],
    ['packaging', [2]],
  ];
  const TX = [-90, 40, 170, 300, 430];
  const keys = TERMS.map(([t, ds], i) => m.box({ x: TX[i], y: 70, w: 96, d: 50, h: 14, tone: 'amber', look: 'none', label: t.toUpperCase(), labelAt: 'front', spec: `TERM “${t}” → posting list [${ds.map((d) => `d${d + 1}`).join(', ')}]` }));
  const posts = TERMS.map(([t, ds], i) => ds.map((d, j) => m.box({ x: TX[i], y: -10 - j * 90, w: 60, d: 44, h: 12, tone: 'blue', look: 'none', label: `d${d + 1}`, labelAt: 'side', spec: `POSTING: “${t}” appears in d${d + 1} (with its term frequency and positions).` })));
  const qUser = m.box({ x: -470, y: -50, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', labelAt: 'front', spec: 'THE QUERY: its terms pick which posting lists are read. Nothing else is touched.' });
  const irC = card(k, m, { x: -320, y: 225, w: 400, h: 92, spec: 'RANKED OUTPUT: documents that match more query terms rank higher.' });
  const irL = rows(k, irC.g, -184, 28, 3, 22);
  st.add('ir', [...docs, ...keys, ...posts.flat(), qUser], [irC]);
  const QUERIES: Record<string, number[]> = { 'damaged refunds': [1, 0], shipping: [3], 'damaged packaging': [1, 4] };
  let irQ = 'damaged refunds';
  function askIr(t: gsap.core.Timeline, at: number) {
    const terms = QUERIES[irQ];
    const hits = new Map<number, number>();
    terms.forEach((ti) => TERMS[ti][1].forEach((d) => hits.set(d, (hits.get(d) ?? 0) + 1)));
    const ranked = [...hits.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    t.add(() => {
      keys.forEach((o, i) => {
        m.tone(o, terms.includes(i) ? 'amber' : 'grey');
        clock.to(o, { lift: terms.includes(i) ? 8 : 0, duration: 0.3 });
      });
      posts.flat().forEach((o) => m.tone(o, 'grey'));
      docs.forEach((o) => m.tone(o, ''));
      say(irL, [`“${irQ}”`, '', '']);
      m.tag(qUser.x, qUser.y, 80, `“${irQ}”`, 'amber');
      k.readout('POSTING LISTS READ', `${terms.length} OF ${TERMS.length}`, 'A QUERY TOUCHES ONLY ITS OWN TERMS');
    }, at);
    terms.forEach((ti, n) =>
      t.add(() => {
        route([qUser, keys[ti], ...posts[ti]], 'amber', 600, () => posts[ti].forEach((o) => land(o, 'blue', 6)));
        posts[ti].forEach((o) => m.tone(o, 'blue'));
      }, at + 0.4 + n * 0.5),
    );
    t.add(() => {
      docs.forEach((o, d) => m.tone(o, hits.has(d) ? 'green' : 'grey'));
      ranked.forEach(([d]) => land(docs[d], 'green', 8));
      const untouched = DOCS.map((_, d) => d).filter((d) => !hits.has(d));
      say(irL, [`RANKED: ${ranked.map(([d]) => `d${d + 1}`).join(', ')}`, ranked.map(([d, n]) => `d${d + 1} matches ${n} term${n > 1 ? 's' : ''}`).join(' · '), untouched.length ? `${untouched.map((d) => `d${d + 1}`).join(', ')} never touched` : ''], 'green');
    }, at + 2.6);
  }

  /* ================= 2 · keyword search: analysers and IDF ================= */
  const STAGES: [string, string][] = [
    ['TOKENISE', '“E-1043/firmware” → tokens'],
    ['NORMALISE', 'lowercase, strip accents'],
    ['STOPWORDS', 'drop “the”, “of” (optional)'],
    ['STEM', '“refunds”, “refunded” → “refund”'],
  ];
  const raw = m.box({ x: -480, y: -200, w: 50, d: 44, h: 30, look: 'doc', label: 'DOCS', labelAt: 'front', spec: 'DOCUMENTS go through the analyser at index time.' });
  const stages = STAGES.map(([n, s], i) => m.prism({ x: -330 + i * 150, y: -200, base: hex(40), h: 22, tone: 'blue', look: 'none', label: n, labelAt: i % 2 ? 'front' : 'top', spec: `${n}: ${s}.` }));
  const kIndex = m.prism({ x: 330, y: -200, base: cyl(48), h: 44, tone: 'cyan', look: 'db', label: 'INVERTED INDEX', sub: 'KEY “refund”', spec: 'THE INDEX stores analysed terms: “refund”, not “Refunds”.' });
  const kUser = m.box({ x: -480, y: 110, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', labelAt: 'front', spec: 'THE QUERY must go through the same analyser, or “Refunds” never matches “refund”.' });
  const tLine = m.trace([[-480, -200], [330, -200]]);
  const IDF: [string, string, number][] = [
    ['ERR_CONN_RESET', 'IN 3 OF 50K DOCS', 9.7],
    ['CHROME', 'IN 4,000 DOCS', 2.5],
  ];
  const idf = IDF.map(([n, s, v], i) => m.box({ x: 240 + i * 190, y: 200, w: 80, d: 80, h: v * 9, tone: i ? 'grey' : 'amber', look: 'none', label: `IDF ≈ ${v}`, sub: n, spec: `${n}: ${s.toLowerCase()} → idf = ln(50000/df) ≈ ${v}. Rare terms are more informative.` }));
  const kwC = card(k, m, { x: -170, y: 200, w: 340, h: 96, spec: 'Query “ERR_CONN_RESET chrome” over a 50K-chunk support KB.' });
  const kwL = rows(k, kwC.g, -154, 28, 3, 22);
  st.add('kw', [raw, ...stages, kIndex, kUser, ...idf], [kwC], [tLine]);
  let sameAnalyser = true;
  let kwRet: 'kw' | 'dense' = 'kw';
  function drawKw() {
    if (kwRet === 'kw') say(kwL, ['KEYWORD (POSTGRES FTS)', 'top 3 contain err_conn_reset', 'rank scores 0.61, 0.48, 0.33'], 'green');
    else say(kwL, ['DENSE ONLY', '“network timeout troubleshooting”,', '“browser crashes” first; the code page #9'], 'rose');
  }
  function askKw(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.tag(kUser.x, kUser.y, 80, '“Refunds”', 'amber');
      k.readout(sameAnalyser ? 'SAME ANALYSER' : 'NO QUERY ANALYSIS', sameAnalyser ? '“refund” = “refund”' : '“Refunds” ≠ “refund”', sameAnalyser ? 'DOCS AND QUERIES, ALWAYS THE SAME' : 'THE QUERY NEVER MATCHES', sameAnalyser ? 'green' : 'rose');
      if (sameAnalyser) route([kUser, ...stages, kIndex], 'amber', 620, () => land(kIndex, 'green', 14));
      else route([kUser, kIndex], 'rose', 520, () => land(kIndex, 'rose', 14));
    }, at);
  }

  /* ================= 3 · BM25 ================= */
  const SAT: [number, number][] = [
    [1, 1.0],
    [3, 1.57],
    [10, 1.96],
  ];
  const SK = 60; // height per unit of tf factor
  const satT = SAT.map(([tf, f], i) => m.box({ x: -430 + i * 110, y: -130, w: 70, d: 70, h: f * SK, tone: 'blue', look: 'none', label: f.toFixed(2), sub: `tf = ${tf}`, labelAt: 'below', spec: `tf = ${tf}: tf factor ${f.toFixed(2)} (k1 = 1.2, an average-length doc).` }));
  const cap = m.box({ x: -320, y: -130, z0: 2.2 * SK, w: 330, d: 110, h: 2, tone: 'amber', glass: 0.22, shadow: false, look: 'none', label: 'CAP = k1 + 1 = 2.2', labelAt: 'side', spec: 'SATURATION: the tf factor approaches k1 + 1. The tenth “refund” adds little; keyword stuffing stops paying.' });
  const SS = 15; // height per score point
  const aRef = m.box({ x: 110, y: -130, w: 90, d: 90, h: 4.9 * SS, tone: 'blue', look: 'none', spec: 'DOC A · refund: 2.987 × (3·2.2)/(3 + 1.02) = 4.90' });
  const aDam = m.box({ x: 110, y: -130, z0: 4.9 * SS, w: 90, d: 90, h: 4.96 * SS, tone: 'mag', look: 'none', label: '9.87', sub: 'DOC A · 80 WORDS', spec: 'DOC A · damaged: 4.557 × 2.2/2.02 = 4.96. Total 9.87.' });
  const bRef = m.box({ x: 320, y: -130, w: 90, d: 90, h: 4.87 * SS, tone: 'blue', look: 'none', label: '4.87', sub: 'DOC B · 200 WORDS', spec: 'DOC B · refund: 2.987 × 13.2/8.1 = 4.87; no “damaged”. Total 4.87.' });
  const bmC = card(k, m, { x: 270, y: 230, w: 480, h: 116, spec: 'Query “refund damaged”: N = 1,000 chunks, avgdl = 100, k1 = 1.2, b = 0.75.' });
  const bmH = txt(k, bmC.g, -224, 28, '', 'pg-lbl');
  const bmL = rows(k, bmC.g, -224, 54, 3, 22);
  const idfC = card(k, m, { x: -320, y: 235, w: 360, h: 70, spec: 'IDF(t) = ln(1 + (N − n + 0.5) / (n + 0.5)), Lucene.' });
  rows(k, idfC.g, -164, 28, 2, 22).forEach((e, i) => (e.textContent = ['IDF(refund), n = 50: 2.987', 'IDF(damaged), n = 10: 4.557'][i]));
  st.add('bm', [...satT, cap, aRef, aDam, bRef], [bmC, idfC]);
  let bmDoc: 'A' | 'B' = 'A';
  function drawBm() {
    const a = bmDoc === 'A';
    [aRef, aDam].forEach((o) => clock.to(o, { lift: a ? 10 : 0, duration: 0.3 }));
    clock.to(bRef, { lift: a ? 0 : 10, duration: 0.3 });
    bmH.textContent = a ? 'DOC A · 80 WORDS · refund×3, damaged×1' : 'DOC B · 200 WORDS · refund×6, damaged×0';
    say(
      bmL,
      a
        ? ['length factor 1 − 0.75 + 0.75·0.8 = 0.85 → k1·0.85 = 1.02', 'refund 4.90 + damaged 4.96 = 9.87', 'it covers the rare term']
        : ['length factor 1.75 → k1·1.75 = 2.1', 'refund 4.87 → total 4.87', 'six “refund”s saturate and are length-discounted'],
      a ? 'green' : 'amber',
    );
    k.readout(`BM25 · DOC ${bmDoc}`, a ? '9.87' : '4.87', a ? 'A WINS CLEARLY' : 'MORE “REFUND”S, LOWER SCORE', a ? 'green' : 'amber');
  }

  /* ================= 4 · dense retrieval ================= */
  const enc = m.box({ x: -280, y: -100, w: 140, d: 100, h: 44, tone: 'blue', look: 'none', label: 'SAME ENCODER', sub: 'QUERIES + CHUNKS', spec: 'BI-ENCODER: one model embeds every chunk offline and every query online, into one vector space.' });
  const dUser = m.box({ x: -480, y: 20, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', labelAt: 'front', spec: 'THE QUERY is embedded with the same model as the chunks.' });
  const dDocs = m.box({ x: -480, y: -210, w: 50, d: 44, h: 30, look: 'doc', label: 'CHUNKS', labelAt: 'front', spec: 'THE CHUNKS, embedded offline and stored in an ANN index (HNSW).' });
  const C0 = { x: 230, y: 0 };
  const field = m.plane({ x: C0.x, y: C0.y, kind: 'floor', spec: 'THE MEANING FLOOR: the nearer a chunk lands to the query, the higher its cosine.' });
  [90, 180, 270].forEach((r) => k.mk('circle', { class: 'pg-ring', cx: 0, cy: 0, r }, field.g));
  const qPt = m.prism({ x: C0.x, y: C0.y, base: cyl(14, 12), h: 56, tone: 'amber', look: 'none', spec: 'THE QUERY’S VECTOR' });
  const CH: [string, string][] = [
    ['REFUND POLICY', '“Refunds for damaged items are issued within 30 days”'],
    ['X200 MANUAL', '“Blender model X200 user manual: cleaning the jar”'],
    ['SHIPPING', '“Shipping times for kitchen appliances”'],
    ['TROUBLESHOOTING', 'a generic “blender troubleshooting” page'],
  ];
  const cPts = CH.map(([n, s]) => m.prism({ x: C0.x, y: C0.y, base: cyl(14, 12), h: 40, tone: 'cyan', look: 'none', label: n, spec: `CHUNK: ${s}` }));
  const dBeam = m.beam(() => [qPt.x, qPt.y, 56], () => [cPts[0].x, cPts[0].y, 40], 'green');
  m.beamStyle(dBeam, { dash: 'solid', width: 2.2 });
  const dC = card(k, m, { x: -270, y: 225, w: 420, h: 96 });
  const dL = rows(k, dC.g, -194, 28, 3, 22);
  st.add('dense', [enc, dUser, dDocs, qPt, ...cPts.slice(0, 3)], [field, dC], [dBeam]);
  st.add('dense-x', [cPts[3]]); // only the identifier query shows it
  // per query: [angle, radius] of each chunk on the floor (radius = (1 − cosine) × 400 where the section gives a cosine)
  type DQ = 'money' | 'x200';
  let dq: DQ = 'money';
  let dRet: 'dense' | 'bm25' = 'dense';
  const SPOT: Record<DQ, ([number, number] | null)[]> = {
    money: [[-2.4, 168], [-0.6, 236], [0.9, 268], null],
    x200: [[-2.4, 300], [-0.6, 200], [0.9, 300], [2.6, 150]],
  };
  const dTags: ReturnType<typeof m.tag>[] = [];
  function drawDense(animate: boolean) {
    dTags.splice(0).forEach((x) => m.untag(x));
    const spots = SPOT[dq];
    cPts.forEach((p, i) => {
      const s = spots[i];
      const x = s ? C0.x + Math.cos(s[0]) * s[1] : C0.x;
      const y = s ? C0.y + Math.sin(s[0]) * s[1] * 0.8 : C0.y;
      if (animate) clock.to(p, { x, y, duration: 0.8, ease: 'power3.inOut' });
      else Object.assign(p, { x, y });
      if (animate) m.toggle(!!s, p);
      else if (!s) m.set(false, p);
    });
    const top = dRet === 'dense' ? (dq === 'money' ? 0 : 3) : 1;
    cPts.forEach((p, i) => m.tone(p, i === top ? 'green' : spots[i] ? 'cyan' : 'grey'));
    dBeam.to = () => [cPts[top].x, cPts[top].y, 40];
    dBeam.on = dRet === 'dense' ? 1 : 0;
    const money = dq === 'money';
    if (money && dRet === 'dense') ['COS 0.58', 'COS 0.41', 'COS 0.33'].forEach((s, i) => dTags.push(m.tag(cPts[i].x, cPts[i].y, 70, s, i ? undefined : 'green')));
    if (money && dRet === 'bm25') ['BM25 0.0', 'BM25 6.1', 'BM25 0.0'].forEach((s, i) => dTags.push(m.tag(cPts[i].x, cPts[i].y, 70, s, i === 1 ? 'amber' : undefined)));
    m.tag(dUser.x, dUser.y, 80, money ? '“How do I get my money back for a broken blender?”' : '“X200-B error E4”', 'amber');
    const lines: Record<string, string[]> = {
      'money dense': ['#1 REFUND POLICY · cosine 0.58', 'zero shared words, nearest in meaning', 'paraphrase is where dense shines'],
      'money bm25': ['#1 X200 MANUAL · BM25 6.1 (“blender”)', 'the refund policy scores 0.0:', 'no shared terms after stopwords'],
      'x200 dense': ['#1 generic “blender troubleshooting”', 'ranked above the X200 manual', 'dense is weak on exact identifiers'],
      'x200 bm25': ['#1 X200 MANUAL', 'the exact identifier matches', 'this is why you want both'],
    };
    const ok = (money && dRet === 'dense') || (!money && dRet === 'bm25');
    say(dL, lines[`${dq} ${dRet}`], ok ? 'green' : 'rose');
    k.readout(dRet === 'dense' ? 'DENSE · NEAREST NEIGHBOUR' : 'BM25 · SHARED WORDS', ok ? 'RIGHT CHUNK #1' : 'WRONG CHUNK #1', money ? 'PARAPHRASE QUERY' : 'IDENTIFIER QUERY', ok ? 'green' : 'rose');
  }
  function askDense(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawDense(false);
      route([dUser, enc, qPt], 'amber', 560, () => land(qPt, 'amber', 10));
    }, at);
  }

  /* ================= 5 · sparse vectors ================= */
  // term, passage SPLADE weight, query SPLADE weight, literal in the passage, literal in the query, expansion
  const VOC: [string, number, number, boolean, boolean][] = [
    ['refund', 2.41, 0.6, true, false],
    ['damaged', 2.18, 0.7, true, false],
    ['30', 1.55, 0, true, false],
    ['days', 1.32, 0, true, false],
    ['issued', 0.97, 0, true, false],
    ['return', 0.88, 0, false, false],
    ['damage', 0.84, 0, false, false],
    ['money', 0.41, 0, false, false],
    ['reimbursement', 0.37, 1.6, false, false],
    ['reimbursed', 0, 0, false, true],
    ['broken', 0, 1.9, false, true],
    ['toaster', 0, 2.3, false, true],
  ];
  const VX = (i: number) => -440 + i * 80;
  const WK = 34; // height per weight unit
  const pBars = VOC.map(([t, w, , lit]) => m.box({ x: 0, y: -200, w: 40, d: 40, h: Math.max(w, 1) * WK, tone: lit ? 'blue' : 'mag', look: 'none', spec: `PASSAGE · “${t}”${lit ? '' : ' (expansion: never in the text)'}` }));
  const qBars = VOC.map(([t]) => m.box({ x: 0, y: 100, w: 40, d: 40, h: 1, tone: 'amber', look: 'none', spec: `QUERY · “${t}”` }));
  pBars.forEach((o, i) => (o.x = VX(i)));
  qBars.forEach((o, i) => (o.x = VX(i)));
  const vocab = m.plane({ x: 0, y: 170, kind: 'floor', spec: 'THE VOCABULARY: one dimension per term (~30K), almost all of them zero.' });
  VOC.forEach(([t], i) => {
    txt(k, vocab.g, VX(i), i % 2 ? 30 : -14, t, 'pg-lbl-s', 'middle').style.fontSize = '14px';
  });
  for (let x = -520; x <= 520; x += 8) k.mk('path', { class: 'pg-ink-thin', d: `M${x},-44 v6 M${x},46 v6`, opacity: 0.5 }, vocab.g);
  const pLbl = m.box({ x: -530, y: -200, w: 4, d: 4, h: 1, tone: 'blue', look: 'none', shadow: false, label: 'PASSAGE', labelAt: 'front', spec: '“Refunds for damaged items are issued within 30 days”' });
  const qLbl = m.box({ x: -530, y: 100, w: 4, d: 4, h: 1, tone: 'amber', look: 'none', shadow: false, label: 'QUERY', labelAt: 'front', spec: '“can I get reimbursed for a broken toaster”' });
  const spBeams = VOC.map((_, i) => m.beam(() => [pBars[i].x, pBars[i].y, pBars[i].h + 4], () => [qBars[i].x, qBars[i].y, qBars[i].h + 4], 'green'));
  spBeams.forEach((b) => m.beamStyle(b, { dash: 'solid', width: 2 }));
  st.add('sparse', [...pBars, ...qBars, pLbl, qLbl], [vocab], spBeams);
  let learned = true;
  function drawSparse(animate: boolean) {
    // zero weights stay as flat tiles: the vector is mostly zeros
    VOC.forEach(([, pw, qw, pl, ql], i) => {
      const p = learned ? pw : pl ? 1.2 : 0;
      const q = learned ? qw : ql ? 1.2 : 0;
      ([
        [pBars[i], p],
        [qBars[i], q],
      ] as [Prism, number][]).forEach(([b, w]) => {
        b.H = Math.max(1, w * WK);
        if (animate) clock.to(b, { h: b.H, duration: 0.7, ease: 'power3.inOut' });
        else if (b.alpha > 0.5) b.h = b.H;
        m.setLabel(b, learned && w > 0 ? w.toFixed(2) : '');
      });
      spBeams[i].on = p > 0 && q > 0 ? 1 : 0;
    });
    k.readout(learned ? 'SPLADE · DOT PRODUCT OVER SHARED TERMS' : 'BM25 · COUNTED, LITERAL WORDS ONLY', learned ? '≈ 3.6 · RETRIEVED' : '0 · MISSED', learned ? '1.6×0.37 + 0.7×2.18 + 0.6×2.41 (reimbursement, damaged, refund)' : '“reimbursed”, “broken”, “toaster” never appear in the passage', learned ? 'green' : 'rose');
  }

  /* ================= 6 · hybrid search ================= */
  const hUser = m.box({ x: -490, y: -60, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', labelAt: 'front', spec: 'ONE QUERY, two retrievers in parallel.' });
  const hBm = m.box({ x: -300, y: -190, w: 130, d: 70, h: 30, tone: 'amber', look: 'none', label: 'BM25', sub: 'TOP 50', spec: 'LEXICAL: BM25 nails “E1043”, “SKU-88213” and names.' });
  const hDense = m.box({ x: -300, y: 70, w: 130, d: 70, h: 30, tone: 'blue', look: 'none', label: 'DENSE', sub: 'TOP 50', labelAt: 'front', spec: 'SEMANTIC: dense nails “my money back for a broken blender”.' });
  const fuse = m.prism({ x: -110, y: -60, base: hex(52), h: 34, tone: 'mag', look: 'none', label: 'RRF', sub: 'Σ 1/(60 + rank)', spec: 'FUSE: Reciprocal Rank Fusion, k = 60, the robust default.' });
  const rer = m.box({ x: 80, y: -60, w: 120, d: 76, h: 30, tone: 'cyan', look: 'none', label: 'RERANK', sub: 'FUSED TOP 50–100', spec: 'RERANK the fused top 50–100 with a cross-encoder.' });
  const hLlm = m.box({ x: 280, y: -210, w: 100, d: 80, h: 36, tone: 'mag', look: 'robot', label: 'LLM', sub: 'TOP 5–20', spec: 'THE LLM gets the top 5–20 after reranking.' });
  const SLICES = ['ID-STYLE', 'NATURAL', 'OVERALL'];
  const RECALL: Record<string, [number, number, number]> = { bm25: [94, 71, 80], dense: [68, 89, 81], hybrid: [93, 88, 90] };
  const rec = SLICES.map((s, i) => m.box({ x: 250 + i * 110, y: 170, w: 70, d: 70, h: 90, tone: 'green', look: 'none', label: '', sub: s, spec: `RECALL@20 · ${s.toLowerCase()} queries (golden set of 300 support questions, 40% with an error code or product ID).` }));
  st.add('hyb', [hUser, hBm, hDense, fuse, rer, hLlm, ...rec]);
  let hMode: keyof typeof RECALL = 'hybrid';
  function drawHyb(animate: boolean) {
    const v = RECALL[hMode];
    rec.forEach((o, i) => {
      const best = Math.max(...Object.values(RECALL).map((r) => r[i])) === v[i];
      o.H = v[i] * 1.1;
      if (animate) clock.to(o, { h: o.H, duration: 0.6, ease: 'power3.inOut' });
      else if (o.alpha > 0.5) o.h = o.H;
      m.setLabel(o, `${v[i]}%`);
      m.tone(o, best ? 'green' : 'grey');
    });
    m.tone(hBm, hMode === 'dense' ? 'grey' : 'amber');
    m.tone(hDense, hMode === 'bm25' ? 'grey' : 'blue');
    m.tone(fuse, hMode === 'hybrid' ? 'mag' : 'grey');
    const name = { bm25: 'BM25 ONLY', dense: 'DENSE ONLY', hybrid: 'HYBRID (RRF)' }[hMode];
    k.readout(`RECALL@20 · ${name}`, `${v[2]}% OVERALL`, hMode === 'hybrid' ? 'LATENCY 35 → 48 MS · SEARCHES RUN IN PARALLEL' : `ID ${v[0]}% · NATURAL LANGUAGE ${v[1]}%`, hMode === 'hybrid' ? 'green' : undefined);
  }
  function askHyb(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawHyb(false);
      if (hMode !== 'dense') route([hUser, hBm, fuse, rer, hLlm], 'amber', 560, () => land(hLlm, 'green'));
      if (hMode !== 'bm25') route([hUser, hDense, fuse, rer, hLlm], 'blue', 560, () => land(hLlm, 'green'));
    }, at);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Information retrieval: find the needle, then rank it',
      body: '<p><b>IR</b> finds the relevant items in a large collection for a query and <b>ranks</b> them so the best come first. The <b>inverted index</b> maps each term to a <b>posting list</b> of the documents that contain it, so a query reads only its own terms’ lists.</p><p>“damaged refunds” reads 2 posting lists: d1 matches both terms, d3 one. Ranked output: <b>d1, d3</b>; d2 is never touched. In RAG, retrieval recall is a hard ceiling: a chunk that is not retrieved cannot be cited.</p>',
      try: () => seg('irq', 'Query', [['damaged refunds', 'damaged refunds'], ['shipping', 'shipping'], ['damaged packaging', 'damaged packaging']], irQ) + hint('With 10M chunks the same idea holds: 2 posting lists of 40K and 8K entries, not a scan of 10M documents.'),
      onTry() {
        k.ui.seg('irq', (v) => {
          k.finishBuild();
          irQ = v;
          m.clear();
          k.rerun('ir', (t) => askIr(t, 0));
        });
      },
      enter() {
        irQ = 'damaged refunds';
      },
      build(t) {
        st.show(t, 'ir', HOME, true);
        docs.forEach((d, i) => TERMS.forEach(([, ds], ti) => ds.includes(i) && t.add(() => route([d, keys[ti]], 'blue', 640), 2 + i * 0.35)));
        t.add(() => k.readout('INDEXING', 'TERM → POSTING LIST', 'LOWERCASED, STOPWORDS REMOVED'), 2);
        askIr(t, 3.8);
        k.note(t, 6.2, m.atPose(HOME, posts[3][0].x, posts[3][0].y, 14), { x: 900, y: 110 }, ['never read for this query'], 'blue');
      },
    },
    {
      title: 'Keyword search: analysers, TF-IDF and exact matches',
      body: '<p>Keyword search matches the <b>words</b> of the query against the words of documents: Ctrl+F with ranking. An <b>analyser</b> decides what a word is: tokenise, normalise, drop stopwords, stem. Docs and queries <b>must use the same analyser</b>, or “Refunds” never matches “refund”.</p><p><b>TF-IDF</b> ranks by term frequency × inverse document frequency, idf = log(N / df). For “ERR_CONN_RESET chrome” over 50K chunks the rare code has idf ≈ <b>9.7</b>, “chrome” ≈ <b>2.5</b>: the code dominates, exactly what the user wanted.</p>',
      try: () => toggle('same', 'Run the query through the same analyser', sameAnalyser) + seg('kwret', 'Retriever', [['kw', 'Keyword (FTS)'], ['dense', 'Dense only']], kwRet),
      onTry() {
        k.ui.toggle('same', (on) => {
          k.finishBuild();
          sameAnalyser = on;
          m.clear();
          k.rerun('kw', (t) => askKw(t, 0));
        });
        k.ui.seg('kwret', (v) => {
          k.finishBuild();
          kwRet = v as typeof kwRet;
          drawKw();
          idf.forEach((o, i) => clock.to(o, { lift: kwRet === 'kw' && i === 0 ? 12 : 0, duration: 0.3 }));
        });
      },
      enter() {
        sameAnalyser = true;
        kwRet = 'kw';
      },
      build(t) {
        st.show(t, 'kw', P_KW);
        m.drawTrace(t, 0.8, true, tLine);
        t.add(() => {
          drawKw();
          route([raw, ...stages, kIndex], 'blue', 600);
        }, 1.4);
        askKw(t, 4.2);
      },
    },
    {
      title: 'BM25: saturating term frequency, normalised length',
      body: '<p><b>BM25</b> is TF-IDF with two fixes and still the default in Lucene, Elasticsearch and OpenSearch. <b>k1</b> (Lucene 1.2) saturates tf: the factor is 1.0 at tf = 1, 1.57 at 3, 1.96 at 10, capped at k1 + 1 = 2.2. <b>b</b> (default 0.75) discounts long documents.</p><p>Query “refund damaged”: Doc A (80 words, refund×3, damaged×1) scores <b>9.87</b>; Doc B (200 words, refund×6) only <b>4.87</b>. A covers the rare term; B’s six “refund”s saturate and are discounted for length.</p>',
      try: () => seg('doc', 'Document', [['A', 'Doc A · 80 words'], ['B', 'Doc B · 200 words']], bmDoc) + hint('Short, uniform RAG chunks often do well with lower b (0.3–0.5). Tune on a labelled set, never by feel.'),
      onTry() {
        k.ui.seg('doc', (v) => {
          k.finishBuild();
          bmDoc = v as typeof bmDoc;
          drawBm();
        });
      },
      enter() {
        bmDoc = 'A';
      },
      build(t) {
        st.show(t, 'bm', P_BM);
        t.add(() => k.readout('TF SATURATION · k1 = 1.2', '1.0 → 1.57 → 1.96', 'APPROACHING THE CAP OF 2.2'), 1);
        t.add(() => drawBm(), 3.2);
        t.add(() => {
          bmDoc = 'B';
          drawBm();
        }, 5.4);
        t.add(() => {
          bmDoc = 'A';
          drawBm();
        }, 7.4);
      },
    },
    {
      title: 'Dense retrieval: matching meaning, not words',
      body: '<p>A <b>bi-encoder</b> embeds every chunk offline and each query online with the <b>same model</b>; an ANN index (HNSW) returns the nearest neighbours by cosine or dot product. “How do I get my money back for a broken blender?” finds the refund policy at <b>#1 (cosine 0.58)</b> with zero shared words, where BM25 scores it 0.0.</p><p>The weakness is exact identifiers: for “X200-B error E4” dense ranks a generic troubleshooting page above the X200 manual, while BM25 ranks the manual first. BEIR showed many dense models underperform BM25 out of domain.</p>',
      try: () => seg('dq', 'Query', [['money', 'Money back, broken blender'], ['x200', 'X200-B error E4']], dq) + seg('dret', 'Retriever', [['dense', 'Dense'], ['bm25', 'BM25']], dRet),
      onTry() {
        const go = () => {
          m.clear();
          drawDense(true);
          route([dUser, enc, qPt], 'amber', 600);
        };
        k.ui.seg('dq', (v) => {
          k.finishBuild();
          dq = v as DQ;
          go();
        });
        k.ui.seg('dret', (v) => {
          k.finishBuild();
          dRet = v as typeof dRet;
          go();
        });
      },
      enter() {
        dq = 'money';
        dRet = 'dense';
      },
      build(t) {
        st.show(t, 'dense', P_DENSE);
        t.add(() => {
          dq = 'money';
          dRet = 'dense';
          drawDense(false);
          dBeam.on = 0;
          k.readout('OFFLINE', 'EMBED EVERY CHUNK', 'THEN STORE THEM IN AN ANN INDEX');
        }, 0.05);
        t.add(() => cPts.slice(0, 3).forEach((p, i) => clock.call(i * 0.3, () => route([dDocs, enc, p], 'blue', 620))), 1.6);
        askDense(t, 3.8);
        t.add(() => {
          dq = 'x200';
          m.clear();
          drawDense(true);
          route([dUser, enc, qPt], 'amber', 600);
        }, 7.2);
      },
    },
    {
      title: 'Sparse vectors: counted weights or learned ones',
      body: '<p>A <b>sparse vector</b> has one dimension per vocabulary term (~30K) but only a handful are non-zero. BM25’s weights are <b>counted</b>; <b>SPLADE</b>’s are <b>learned</b> by a transformer, which re-weights important terms and <b>expands</b> to related ones that never appear (“refund” → return, money, reimbursement). It still lives in an inverted index and scores by dot product.</p><p>“can I get reimbursed for a broken toaster” shares no word with the refund passage: BM25 scores <b>0</b>. SPLADE’s shared terms give 1.6×0.37 + 0.7×2.18 + 0.6×2.41 ≈ <b>3.6</b>.</p>',
      try: () => seg('sp', 'Weights', [['bm25', 'BM25 (counted)'], ['splade', 'SPLADE (learned)']], learned ? 'splade' : 'bm25') + hint('~30K vocabulary terms, only a handful non-zero. Purple bars are expansion terms the passage never says (illustrative SPLADE weights).'),
      onTry() {
        k.ui.seg('sp', (v) => {
          k.finishBuild();
          learned = v === 'splade';
          drawSparse(true);
        });
      },
      enter() {
        learned = true;
      },
      build(t) {
        learned = false;
        drawSparse(false);
        st.show(t, 'sparse', P_SPARSE);
        t.add(() => {
          learned = true;
          drawSparse(true);
        }, 4.4);
        k.note(t, 5.6, m.atPose(P_SPARSE, VX(8), -200, 16), { x: 760, y: 120 }, ['expansion: not in the passage'], 'mag');
      },
    },
    {
      title: 'Hybrid search: lexical and semantic, together',
      body: '<p><b>Hybrid search</b> runs BM25 (top 50) and dense (top 50) <b>in parallel</b>, fuses the lists with Reciprocal Rank Fusion (Σ 1/(60 + rank)), then reranks the fused top 50–100 and sends the top 5–20 to the LLM. Their failure modes are complementary.</p><p>On 300 support questions (40% with an error code or ID), recall@20: BM25 80%, dense 81%, hybrid <b>90%</b>. Hybrid loses at most a point on each slice but wins overall; latency rose from 35 ms to 48 ms.</p>',
      try: () => seg('hm', 'Retriever', [['bm25', 'BM25 only'], ['dense', 'Dense only'], ['hybrid', 'Hybrid (RRF)']], hMode) + hint('Illustrative internal benchmark from the section. Measure per slice: ID-style vs natural-language queries.'),
      onTry() {
        k.ui.seg('hm', (v) => {
          k.finishBuild();
          hMode = v as typeof hMode;
          m.clear();
          drawHyb(true);
          k.rerun('hyb', (t) => askHyb(t, 0));
        });
      },
      enter() {
        hMode = 'hybrid';
      },
      build(t) {
        hMode = 'bm25';
        drawHyb(false);
        st.show(t, 'hyb', P_HYB);
        (['bm25', 'dense', 'hybrid'] as const).forEach((v, i) =>
          t.add(() => {
            hMode = v;
            drawHyb(true);
          }, 1.4 + i * 2.4).add(() => askHyb(clock.timeline(), 0), 1.5 + i * 2.4),
        );
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      dTags.length = 0;
      irQ = 'damaged refunds';
      sameAnalyser = true;
      kwRet = 'kw';
      bmDoc = 'A';
      dq = 'money';
      dRet = 'dense';
      learned = true;
      hMode = 'hybrid';
    },
  };
}

const script: TopicScript = {
  marks: ['Inverted index', 'Keyword search', 'BM25', 'Dense', 'Sparse', 'Hybrid'],
  label:
    'A 3D model of retrieval, one station per section on a plinth: an inverted index with posting lists, a text analyser and IDF towers, BM25 saturation and score stacks, a meaning floor for dense retrieval, a vocabulary row of sparse term weights, and hybrid BM25 and dense lanes fused by RRF with recall towers',
  titleBlock: { title: 'RETRIEVAL · THE SEARCH FLOOR', drawing: 'DRAWING R.02 · GENAI.LEARN', scale: '1 BAR = 1 TERM WEIGHT · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
