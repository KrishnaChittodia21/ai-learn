// Vector Databases playground: "The library", one station per Learn section on one plinth.
// 1 the database as a glass slab with its parts (WAL, segments, HNSW index, payload indexes, planner) on an upsert row
//   and a query row, five options as pillars, and the RAM the worked example needs; 2 the index catalogue as a row of
//   small models from exact to approximate (flat grid, IVF clusters, HNSW layers, PQ codes, DiskANN on SSD) beside a
//   64 GB instance holding 5M vectors, and a query that takes the index or falls back to a sequential scan;
// 3 2M chunks as dots on the floor, tenant 7's 2% highlighted, and a ten-slot results tray filled by five strategies.
// Every number on the sheet is the section's own (its text or worked example).
import { seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_IDX: Pose = { az: -0.18, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_FILT: Pose = { az: -0.08, el: 0.74, zoom: 0.86, fx: 0, fy: 10 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE LIBRARY · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => (Array.isArray(s) ? s : R(s))), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · what a vector DB adds ================= */
  const dbSlab = m.box({ x: -150, y: 0, w: 470, d: 440, h: 6, tone: 'blue', glass: 0.25, ground: true, look: 'none', label: 'VECTOR DATABASE', labelAt: 'front', spec: 'A VECTOR DATABASE: ANN index + CRUD/upserts + metadata filters + persistence, replication, sharding, backups.' });
  const upsert = m.box({ x: -470, y: -120, w: 60, d: 56, h: 30, look: 'server', tone: 'amber', label: 'UPSERT', sub: '(id, vec, payload)', labelAt: 'front', spec: 'UPSERT by id while serving queries; deletes are tombstones until compaction.' });
  const query = m.box({ x: -470, y: 120, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', sub: '(vec, k, filter)', labelAt: 'front', spec: 'A QUERY: a vector, k and a filter (tenant, date, ACL, source).' });
  const wal = m.box({ x: -300, y: -120, w: 90, d: 60, h: 24, tone: 'amber', look: 'queue', label: 'WAL / STORAGE', spec: 'WAL / STORAGE: writes survive a power cut.' });
  const segs = m.box({ x: -160, y: -120, w: 80, d: 60, h: 30, tone: 'blue', look: 'none', label: 'SEGMENTS', spec: 'SEGMENTS: replicated, sharded, snapshotted, compacted.' });
  const ann = m.prism({ x: -10, y: -120, base: hex(42), h: 36, tone: 'cyan', look: 'none', label: 'ANN INDEX', sub: 'HNSW', spec: 'THE ANN INDEX (HNSW, IVF, DiskANN): millisecond top-k over millions of vectors.' });
  const payload = m.box({ x: -10, y: 20, w: 80, d: 60, h: 20, tone: 'green', look: 'none', label: 'PAYLOAD INDEXES', sub: 'TENANT · DATE · ACL', labelAt: 'front', spec: 'PAYLOAD INDEXES on the fields you filter by.' });
  const planner = m.prism({ x: -260, y: 120, base: hex(40), h: 26, tone: 'mag', look: 'none', label: 'PLANNER', sub: 'FILTER SELECTIVITY', labelAt: 'front', spec: 'THE PLANNER picks graph search or an exact scan from the filter’s selectivity.' });
  const topk = m.box({ x: 120, y: 160, w: 60, d: 50, h: 18, tone: 'green', look: 'none', label: 'TOP-K', sub: 'IDS + SCORES', labelAt: 'front', spec: 'TOP-K: ids and scores.' });
  const OPT: [string, string, string][] = [
    ['PGVECTOR', '≤ ~10M VECTORS, ON POSTGRES', 'Postgres extension · HNSW, IVFFlat · SQL WHERE (+ iterative scan) · hybrid via tsvector / sparsevec.'],
    ['QDRANT', 'FILTER-HEAVY, MULTITENANT', 'OSS engine + cloud · HNSW (+ quantization) · filterable HNSW, payload indexes · sparse vectors + fusion.'],
    ['PINECONE', 'NO OPS, SPIKY TRAFFIC', 'Managed serverless · metadata filters, namespaces · sparse-dense.'],
    ['WEAVIATE', 'BUILT-IN MODULES / HYBRID', 'OSS + cloud · HNSW, flat, dynamic · filtered HNSW · BM25 + vector.'],
    ['MILVUS', 'BILLION-SCALE, GPU', 'OSS (+ Zilliz Cloud) · HNSW, IVF*, DiskANN, GPU · scalar filters, partition keys · sparse + dense.'],
  ];
  const opts = OPT.map(([n, s, spec], i) => m.prism({ x: 180, y: -220 + i * 100, base: cyl(22, 10), h: 30, tone: 'grey', look: 'none', label: n, sub: s, labelAt: 'side', spec: `${n}: ${spec}` }));
  const inst = m.box({ x: 490, y: 200, w: 110, d: 110, h: 128, tone: 'grey', glass: 0.12, look: 'none', label: '64 GB INSTANCE', labelAt: 'front', spec: 'A 64 GB INSTANCE (2 units of height per GB in this drawing).' });
  const ram = m.box({ x: 490, y: 200, w: 90, d: 90, h: 36, tone: 'cyan', look: 'none', shadow: false, depthBias: 1, spec: 'THE VECTORS IN RAM.' });
  const tUp = m.trace([[-440, -120], [-10, -120]]);
  const tQ = m.trace([[-440, 120], [-260, 120], [-260, 20], [-10, 20], [-10, -80]], { color: 'mag' });
  st.add('db', [dbSlab, upsert, query, wal, segs, ann, payload, planner, topk, ...opts, inst, ram], [], [tUp, tQ]);
  let opt = 0;
  let half = false;
  function drawOpt() {
    opts.forEach((o, i) => {
      m.tone(o, i === opt ? 'cyan' : 'grey');
      clock.to(o, { lift: i === opt ? 10 : 0, duration: 0.3 });
    });
    const gb = opt === 0 ? (half ? 9 : 18) : opt === 1 ? 5 : 0;
    const known = gb > 0;
    if (known) ram.H = gb * 2;
    m.toggle(known, ram, inst);
    if (known && ram.alpha > 0.5) clock.to(ram, { h: ram.H, duration: 0.6, ease: 'power3.out' });
    m.setLabel(ram, known ? `${opt === 1 ? '~' : '≈ '}${gb} GB` : '', opt === 0 ? (half ? 'HALFVEC' : 'FLOAT32 VECTORS') : 'SCALAR QUANTIZATION');
    const [n, sweet] = OPT[opt];
    const sub = opt === 0 ? 'P95 ≈ 15–30 MS · RECALL@10 ≈ 0.95 · ACL = A SQL JOIN' : opt === 1 ? 'SIMILAR LATENCY · A SECOND DATASTORE TO KEEP IN SYNC' : 'BENCHMARK ON YOUR DATA, WITH YOUR FILTERS';
    k.readout(`3M × 1,536 · ${n}`, known ? `${opt === 1 ? '~' : '≈ '}${gb} GB` : sweet, known ? sub : `SWEET SPOT: ${sweet}`, opt === 0 ? 'green' : undefined);
  }
  function flows(t: gsap.core.Timeline, at: number) {
    t.add(() => route([upsert, [-440, -120, 7, 0], wal, segs, ann], 'amber', 520, () => land(ann, 'cyan')), at);
    t.add(() => route([upsert, wal, segs, payload], 'amber', 520), at + 0.4);
    t.add(() => route([query, planner, payload, ann, topk], 'mag', 520, () => land(topk, 'green', 14)), at + 1.6);
  }

  /* ================= 2 · index types ================= */
  const MODS: [string, string, Color, string][] = [
    ['FLAT', 'EXACT · O(N·d)', 'blue', 'FLAT: compare with all N. Exact; no build; RAM = the vectors. Often fast enough under ~100K.'],
    ['IVF', 'PROBE CLUSTERS', 'amber', 'IVF: k-means clusters, search a few. Needs training; drifts.'],
    ['HNSW', 'WALK A GRAPH', 'cyan', 'HNSW: a multi-layer proximity graph. Best trade-off; RAM for the links; online inserts, tombstoned deletes.'],
    ['IVF-PQ', '10–60× SMALLER', 'mag', 'IVF-PQ / QUANTIZED: compressed codes; lower recall, rescore fixes it. Needs training.'],
  ];
  const MX = [-440, -250, -60, 130];
  const MY = -170;
  const modParts: Prism[] = [];
  const flatTiles: Prism[] = [];
  MODS.forEach(([n, s, c, spec], i) => {
    modParts.push(m.box({ x: MX[i], y: MY - 70, w: 130, d: 8, h: 1, tone: c, look: 'none', glass: 0, shadow: false, label: n, sub: s, spec }));
  });
  for (let i = 0; i < 16; i++) flatTiles.push(m.box({ x: MX[0] - 45 + (i % 4) * 30, y: MY - 30 + Math.floor(i / 4) * 30, w: 20, d: 20, h: 8, tone: 'blue', look: 'none', shadow: false, spec: MODS[0][3] }));
  [[-30, -20], [30, -20], [0, 35]].forEach(([dx, dy], ci) => {
    modParts.push(m.prism({ x: MX[1] + dx, y: MY + dy, base: cyl(9, 10), h: 22, tone: 'amber', look: 'none', spec: 'A CENTROID and its inverted list.' }));
    for (let j = 0; j < 4; j++) modParts.push(m.box({ x: MX[1] + dx + Math.cos(j * 1.6 + ci) * 22, y: MY + dy + Math.sin(j * 1.6 + ci) * 22, w: 10, d: 10, h: 6, tone: 'amber', look: 'none', shadow: false, spec: MODS[1][3] }));
  });
  const HN = [[[-40, -30], [40, 30]], [[-40, -30], [0, 0], [40, 30], [-10, 40]], [[-40, -30], [-20, 10], [0, 0], [20, -30], [40, 30], [-10, 40], [30, -5]]];
  const hnsw: Prism[] = [];
  HN.forEach((layer, li) => layer.forEach(([dx, dy]) => hnsw.push(m.prism({ x: MX[2] + dx, y: MY + dy, z0: (2 - li) * 34, base: cyl(6, 8), h: 6, tone: 'cyan', look: 'none', shadow: li === 2, spec: `HNSW LAYER ${2 - li}: ${li === 2 ? 'every node' : 'fewer nodes, longer links'}.` }))));
  for (let i = 0; i < 16; i++) modParts.push(m.box({ x: MX[3] - 45 + (i % 4) * 30, y: MY - 30 + Math.floor(i / 4) * 30, w: 20, d: 20, h: 2, tone: 'mag', look: 'none', shadow: false, spec: MODS[3][3] }));
  const disk = m.box({ x: MX[2], y: MY + 120, w: 150, d: 60, h: 10, tone: 'grey', look: 'none', label: 'DISKANN', sub: 'GRAPH ON SSD', labelAt: 'front', spec: 'DISKANN / ON-DISK: graph + vectors on SSD, RAM ≪ data. Billion-scale, batch-friendly.' });
  modParts.push(...hnsw, ...flatTiles, disk);
  const inst2 = m.box({ x: 400, y: -40, w: 120, d: 120, h: 128, tone: 'grey', glass: 0.12, look: 'none', label: '64 GB INSTANCE', labelAt: 'front', spec: 'A 64 GB INSTANCE for the hot set (2 units of height per GB).' });
  const vecs = m.box({ x: 400, y: -40, w: 100, d: 100, h: 30.7 * 2, tone: 'blue', look: 'none', shadow: false, depthBias: 1, spec: 'THE RAW VECTORS: 5M × 6,144 B ≈ 30.7 GB (vector) or ≈ 15.4 GB (halfvec).' });
  const links = m.box({ x: 400, y: -40, z0: 30.7 * 2, w: 100, d: 100, h: 1.3 * 2, tone: 'cyan', look: 'none', shadow: false, depthBias: 2, label: 'HNSW LINKS ≈ 1.3 GB', labelAt: 'side', spec: 'HNSW (m=16) LINKS: roughly 5M × 16 × 2 × 8 B ≈ 1.3 GB.' });
  const planC = card(k, m, { x: -120, y: 225, w: 520, h: 96, spec: 'EXPLAIN for ORDER BY embedding <=> $1 LIMIT 10.' });
  const planL = rows(k, planC.g, -244, 28, 3, 22);
  st.add('idx', [...modParts, inst2, vecs, links], [planC]);
  let halfIdx = false;
  let opclass = true;
  function drawIdx(animate: boolean) {
    const v = halfIdx ? 15.4 : 30.7;
    const to = (o: Prism, p: { h?: number; z0?: number }) => (animate ? clock.to(o, { ...p, duration: 0.6, ease: 'power3.inOut' }) : Object.assign(o, p));
    vecs.H = v * 2;
    to(vecs, { h: v * 2 });
    to(links, { z0: v * 2 });
    m.setLabel(vecs, halfIdx ? 'HALFVEC ≈ 15.4 GB' : 'VECTOR ≈ 30.7 GB');
    planL[0].textContent = opclass ? 'index built with vector_cosine_ops for <=>' : 'index built with vector_l2_ops by mistake';
    planL[1].textContent = opclass ? 'Index Scan using chunks_embedding_idx' : 'Seq Scan: the mismatch silently skips the index';
    planL[1].style.fill = `var(--${opclass ? 'green' : 'rose'})`;
    planL[2].textContent = 'bulk load first, then CREATE INDEX (maintenance_work_mem 24GB)';
    k.readout('5M × 1,536 IN PGVECTOR', halfIdx ? '≈ 17 GB' : '≈ 32 GB', opclass ? `${halfIdx ? 'RECALL@10 DROPS < 0.5 POINTS · ' : ''}INDEX SCAN` : 'SEQ SCAN · 2.5 S LATENCY', opclass ? 'green' : 'rose');
  }
  function q2(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawIdx(false);
      const start: Way = [-250, 160, 40, 0];
      if (opclass) route([start, ...hnsw.slice(0, 1), hnsw[2], hnsw[8]], 'green', 520, () => land(hnsw[8], 'green', 14));
      else route([start, ...flatTiles], 'rose', 360, () => land(flatTiles[15], 'rose', 14));
    }, at);
  }

  /* ================= 3 · metadata filtering ================= */
  const FW = 560;
  const FD = 330;
  const FX0 = -500;
  const FY0 = -230;
  const field = m.plane({ x: FX0, y: FY0, kind: 'floor', spec: '2M CHUNKS, 50 TENANTS (each ~2%). The highlighted dots are tenant 7.' });
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const Q = { x: FW / 2, y: FD / 2 };
  const pts = Array.from({ length: 600 }, () => ({ x: 10 + rnd() * (FW - 20), y: 10 + rnd() * (FD - 20) }));
  const order = pts.map((p, i) => ({ i, d: Math.hypot(p.x - Q.x, p.y - Q.y) })).sort((a, b) => a.d - b.d).map((o) => o.i);
  // tenant 7's points sit at these ranks from the query: 1 inside the first 40, 8 inside the first 400
  const T7R = [17, 60, 95, 140, 190, 230, 290, 360, 430, 480, 530, 580];
  const t7 = new Set(T7R.map((r) => order[r]));
  const dots = pts.map((p, i) => {
    const c = k.mk('circle', { cx: p.x, cy: p.y, r: t7.has(i) ? 5 : 2.6 }, field.g);
    c.style.fill = t7.has(i) ? 'var(--amber)' : 'var(--pen-3)';
    return c;
  });
  const reach = k.mk('circle', { cx: Q.x, cy: Q.y, r: 0, class: 'pg-ring' }, field.g);
  reach.style.stroke = 'var(--cyan)';
  reach.style.strokeDasharray = 'none';
  reach.style.strokeWidth = '2';
  const t7edges = k.mk('path', { d: 'M' + T7R.map((r) => `${pts[order[r]].x},${pts[order[r]].y}`).join('L'), fill: 'none' }, field.g);
  t7edges.style.stroke = 'var(--amber)';
  t7edges.style.strokeWidth = '2';
  t7edges.style.strokeDasharray = '5 4';
  const fLbl = txt(k, field.g, 0, FD + 30, '2M CHUNKS · 50 TENANTS · TENANT 7 = 2%', 'pg-lbl');
  fLbl.style.fontSize = '15px';
  const qPt = m.prism({ x: FX0 + Q.x, y: FY0 + Q.y, z0: 30, base: cyl(10, 10), h: 14, tone: 'cyan', look: 'none', spec: 'THE QUERY: top-10 for tenant 7.' });
  const part = m.box({ x: 260, y: -150, w: 150, d: 110, h: 6, tone: 'amber', glass: 0.3, look: 'none', ground: true, label: 'PARTITION tenant_id = 7', sub: '40K VECTORS · OWN HNSW', labelAt: 'front', spec: 'PARTITIONED BY tenant_id: an HNSW per partition, each holding only 40K vectors.' });
  const SLOTS = Array.from({ length: 10 }, (_, i) => m.box({ x: 120 + (i % 5) * 52, y: 120 + Math.floor(i / 5) * 52, w: 40, d: 40, h: 10, tone: 'grey', look: 'none', label: i === 2 ? 'TOP-10 FOR TENANT 7' : undefined, spec: 'A RESULT SLOT: the user asked for 10.' }));
  st.add('filt', [qPt, part, ...SLOTS], [field]);
  type Strat = 'post' | 'ef400' | 'iter' | 'part' | 'qdrant';
  const S: Record<Strat, [string, number, string, string, number, Color]> = {
    // name, rows returned, value, sub, rank radius scanned, colour
    post: ['POST-FILTER · EF_SEARCH 40', 2, '0–2 ROWS', 'INDEX RETURNS 40 CANDIDATES, ~2% MATCH · “NO RESULTS”', 40, 'rose'],
    ef400: ['EF_SEARCH 400', 8, '~8 ROWS', 'P95 35 MS · STILL UNDER 10', 400, 'amber'],
    iter: ['ITERATIVE_SCAN = RELAXED_ORDER', 10, '10 ROWS', 'RECALL@10 0.96 · P95 22 MS', 481, 'green'],
    part: ['PARTITIONED BY TENANT_ID', 10, '10 ROWS', 'RECALL 0.98 · P95 6 MS', 0, 'green'],
    qdrant: ['QDRANT · IS_TENANT PAYLOAD INDEX', 10, '10 ROWS', 'FILTERABLE HNSW · RECALL 0.97 · P95 ~8 MS', 0, 'green'],
  };
  let strat: Strat = 'post';
  function drawFilt() {
    const [name, n, val, sub, r, c] = S[strat];
    const rad = r ? Math.hypot(pts[order[r - 1]].x - Q.x, pts[order[r - 1]].y - Q.y) : 0;
    clock.to(reach, { attr: { r: rad }, duration: 0.6, ease: 'power3.out' });
    const inside = new Set(order.slice(0, r));
    dots.forEach((d, i) => {
      if (t7.has(i)) return;
      d.style.fill = inside.has(i) ? 'var(--cyan)' : 'var(--pen-3)';
    });
    t7edges.style.opacity = strat === 'qdrant' ? '1' : '0';
    m.toggle(strat === 'part', part);
    SLOTS.forEach((s, i) => m.tone(s, i < n ? c : 'grey'));
    k.readout(name, val, sub, c);
  }
  function search(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawFilt();
      const [, n, , , , c] = S[strat];
      const hits = T7R.slice(0, n === 2 ? 1 : n).map((r) => pts[order[r]]);
      hits.forEach((p, i) => {
        const from: Way = strat === 'part' ? [part.x, part.y, 10, 0] : [FX0 + p.x, FY0 + p.y, 4, 0];
        m.send([R(qPt), from, R(SLOTS[i])], c, { speed: 620, onDone: () => land(SLOTS[i], c, 6) });
      });
    }, at);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'A vector database is a library, not a pile of cards',
      body: '<p>A list of embeddings in memory is a pile of index cards on your desk. A vector database shelves them for fast lookup (an <b>ANN index</b>), lets you add or withdraw cards while people read (<b>upserts</b>, tombstones + compaction), keeps a catalogue entry to <b>filter</b> by, and survives a power cut (persistence, replication, sharding, backups).</p><p>For 3M chunks × 1,536 dims already on Postgres: <b>pgvector</b> needs ≈ 18 GB of vectors (≈ 9 GB as halfvec), p95 15–30 ms, and the ACL join is plain SQL. <b>Qdrant</b> fits in ~5 GB with scalar quantization but adds a second datastore. Decision: pgvector now, revisit at ~10M vectors.</p>',
      try: () => seg('opt', 'Option', OPT.map(([n], i) => [String(i), n.charAt(0) + n.slice(1).toLowerCase()] as [string, string]), String(opt)) + toggle('half', 'pgvector as halfvec', half),
      onTry() {
        k.ui.seg('opt', (v) => {
          k.finishBuild();
          opt = +v;
          drawOpt();
        });
        k.ui.toggle('half', (on) => {
          k.finishBuild();
          half = on;
          opt = 0;
          k.ui.mark('opt', '0');
          drawOpt();
        });
      },
      enter() {
        opt = 0;
        half = false;
      },
      build(t) {
        st.show(t, 'db', HOME, true);
        t.add(() => drawOpt(), 0.05);
        m.drawTrace(t, 1.4, true, tUp, tQ);
        flows(t, 2);
        t.add(() => {
          opt = 1;
          k.ui.mark('opt', '1');
          drawOpt();
        }, 6.4);
        t.add(() => {
          opt = 0;
          k.ui.mark('opt', '0');
          drawOpt();
        }, 8);
      },
      ambient: () => clock.loop(() => flows(clock.timeline(), 0), 4.5),
    },
    {
      title: 'Index types: a shortcut past every comparison',
      body: '<p>An index lets you skip comparing the query with every vector. <b>Flat</b> is exact, O(N·d); <b>IVF</b> searches a few k-means clusters; <b>HNSW</b> walks a multi-layer graph (best trade-off, more RAM); <b>IVF-PQ</b> compresses 10–60×; <b>DiskANN</b> keeps the graph on SSD.</p><p>5M × 1,536-d in pgvector: ≈ 30.7 GB of vectors + ≈ 1.3 GB of HNSW links ≈ <b>32 GB</b>; as <code>halfvec</code> ≈ <b>17 GB</b>, recall@10 down &lt; 0.5 points. Bulk load, then build. And index the operator you query with: <code>vector_l2_ops</code> under a <code>&lt;=&gt;</code> query silently means a <b>Seq Scan</b>, 2.5 s.</p>',
      try: () => seg('half2', 'Stored as', [['vec', 'vector (32-bit)'], ['half', 'halfvec (16-bit)']], halfIdx ? 'half' : 'vec') + toggle('op', 'Opclass matches the <=> operator', opclass),
      onTry() {
        k.ui.seg('half2', (v) => {
          k.finishBuild();
          halfIdx = v === 'half';
          drawIdx(true);
        });
        k.ui.toggle('op', (on) => {
          k.finishBuild();
          opclass = on;
          m.clear();
          k.rerun('idx', (t) => q2(t, 0));
        });
      },
      enter() {
        halfIdx = false;
        opclass = true;
      },
      build(t) {
        st.show(t, 'idx', P_IDX);
        t.add(() => drawIdx(false), 0.05);
        q2(t, 1.8);
        t.add(() => {
          halfIdx = true;
          k.ui.mark('half2', 'half');
          drawIdx(true);
        }, 4);
      },
    },
    {
      title: 'Metadata filtering: filter and search in the right order',
      body: '<p>“The 10 most similar chunks <b>for tenant 7</b>”. A <b>post-filter</b> takes the ANN candidates, then drops non-matching ones: with a selective filter almost nothing is left. A <b>pre-filter</b> is exact but slow on broad filters. <b>Filtering during search</b> skips non-matching nodes but keeps walking.</p><p>2M chunks, 50 tenants (~2% each). pgvector defaults (ef_search 40): <b>0–2 rows</b>. ef_search 400: ~8. <code>iterative_scan</code>: 10 rows, recall 0.96, 22 ms. A partition per tenant: 10 rows, 0.98, <b>6 ms</b>. Qdrant’s filterable HNSW: 10 rows, 0.97, ~8 ms. Always check filtered recall against exact search.</p>',
      try: () => seg('strat', 'Strategy', [['post', 'Post-filter'], ['ef400', 'ef 400'], ['iter', 'Iterative'], ['part', 'Partition'], ['qdrant', 'Qdrant']], strat),
      onTry() {
        k.ui.seg('strat', (v) => {
          k.finishBuild();
          strat = v as Strat;
          m.clear();
          k.rerun('filt', (t) => search(t, 0));
        });
      },
      enter() {
        strat = 'post';
      },
      build(t) {
        st.show(t, 'filt', P_FILT);
        (['post', 'ef400', 'iter', 'part', 'qdrant'] as Strat[]).forEach((s, i) => {
          t.add(() => {
            strat = s;
            k.ui.mark('strat', s);
            m.clear();
          }, 1.4 + i * 2);
          search(t, 1.45 + i * 2);
        });
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      opt = 0;
      half = false;
      halfIdx = false;
      opclass = true;
      strat = 'post';
      reach.setAttribute('r', '0');
    },
  };
}

const script: TopicScript = {
  marks: ['Vector DBs', 'Index types', 'Filtering'],
  label:
    'A 3D model of vector databases, one station per section on a plinth: a database slab with its WAL, segments, ANN and payload indexes and planner beside five option pillars and an instance’s RAM, a row of index models from flat to DiskANN beside a 64 GB instance, and 2M chunks as dots with one tenant highlighted filling a ten-slot results tray',
  titleBlock: { title: 'VECTOR DBS · THE LIBRARY', drawing: 'DRAWING V.01 · GENAI.LEARN', scale: '1 PACKET = 1 REQUEST · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
