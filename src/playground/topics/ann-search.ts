// ANN Search playground: "The road map", one station per Learn section on one plinth.
// 1 five indexes as towers on a floor chart (log latency across, recall up), and a race from the query to the exact
//   answer and to an approximate one; 2 HNSW as three floating layers of a road network the query descends greedily,
//   beside IVF's centroids and inverted lists, with efSearch and probes as knobs; 3 product quantization squeezing a
//   1,536-d vector into one byte per sub-vector, RAM towers for 50M vectors, and the PQ → top-100 → exact re-rank funnel.
// Every number on the sheet is the section's own (its text or worked example).
import { seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.12, el: 0.56, zoom: 0.84, fx: 0, fy: -10 };
const P_HI: Pose = { az: -0.18, el: 0.5, zoom: 0.86, fx: 0, fy: 0 };
const P_PQ: Pose = { az: -0.14, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE ROAD MAP · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => (Array.isArray(s) ? s : R(s))), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · exact vs ANN ================= */
  const LX = (ms: number) => -330 + (Math.log10(ms) + 1) * 230; // 0.1 ms → −330, 100 ms → 360
  const RZ = (r: number) => (r - 0.8) * 600; // recall 0.80 → 0, 1.00 → 120
  const METH: [string, string, number, number, number, Color][] = [
    // name, sub, latency p50 ms, Recall@10, row (y), colour
    ['FLAT', 'EXACT · NUMPY/BLAS', 95, 1.0, -40, 'blue'],
    ['HNSW', 'M=16 · EF 32', 0.4, 0.9, -170, 'cyan'],
    ['HNSW', 'M=16 · EF 128', 1.2, 0.98, -170, 'cyan'],
    ['IVF', 'NLIST 4096 · NPROBE 16', 1.8, 0.93, 30, 'amber'],
    ['IVF-PQ', 'M=48 · NPROBE 32 · RERANK 40', 1.1, 0.95, 120, 'mag'],
  ];
  const chart = m.plane({ x: 0, y: 0, kind: 'floor', spec: 'LATENCY (p50, log scale) across the floor; recall@10 is the height. 1M chunks × 768 dims, 300 queries, k = 10, one CPU core.' });
  k.mk('path', { class: 'pg-ink-thin', d: `M${LX(0.1)},262 H${LX(100) + 20}` }, chart.g);
  [0.1, 0.5, 1, 5, 20, 100].forEach((ms) => {
    k.mk('path', { class: 'pg-ink-thin', d: `M${LX(ms)},256 V268` }, chart.g);
    txt(k, chart.g, LX(ms), 288, `${ms}`, 'pg-lbl-s', 'middle').style.fontSize = '15px';
  });
  txt(k, chart.g, LX(100) + 30, 268, 'MS (LOG)', 'pg-lbl-s').style.fontSize = '15px';
  const towers = METH.map(([n, s, ms, r, y, c]) => m.prism({ x: LX(ms), y, base: cyl(20, 12), h: RZ(r), tone: c, look: 'none', label: `${n} · ${r.toFixed(r === 1 ? 3 : 2)}`, sub: `${s} · ${ms} MS`, labelAt: n === 'IVF-PQ' ? 'below' : 'top', spec: `${n} ${s}: p50 ${ms} ms, Recall@10 ${r.toFixed(r === 1 ? 3 : 2)}.` }));
  const scale = m.box({ x: LX(0.1) - 60, y: -170, w: 4, d: 4, h: RZ(1), tone: 'grey', look: 'none', label: 'RECALL 1.00', sub: '0.80 AT THE FLOOR', spec: 'THE RECALL AXIS: 0.80 at the floor, 1.00 at the top.' });
  const qry = m.prism({ x: -470, y: 190, base: cyl(16, 12), h: 16, tone: 'amber', look: 'none', label: 'QUERY', labelAt: 'front', spec: 'A QUERY: k = 10.' });
  st.add('ann', [...towers, scale, qry], [chart]);
  let meth = 2;
  function drawMeth() {
    towers.forEach((o, i) => clock.to(o, { lift: i === meth ? 12 : 0, duration: 0.35 }));
    const [n, s, ms, r] = METH[meth];
    k.readout(`${n} · ${s}`, `${ms} MS · ${r.toFixed(r === 1 ? 3 : 2)}`, meth === 2 ? '~80× FASTER THAN EXACT · MISSES 0.2 OF THE TRUE TOP-10 ON AVERAGE' : meth === 0 ? 'EXACT: O(N·d) PER QUERY' : 'RECALL@k = OVERLAP WITH EXACT TOP-k ÷ k', meth === 2 ? 'green' : undefined);
  }
  function race(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawMeth();
      // travel time ∝ latency (1 ms of search = 50 ms on screen), with a floor so the fast one is still visible
      const go = (o: Prism, ms: number, c: Color) => {
        const len = Math.hypot(o.x - qry.x, o.y - qry.y) + 80;
        m.send([R(qry), R(o)], c, { speed: len / Math.max(0.35, ms * 0.05), onDone: () => land(o, c, 14) });
      };
      go(towers[0], METH[0][2], 'blue');
      if (meth) go(towers[meth], METH[meth][2], METH[meth][5]);
    }, at);
  }

  /* ================= 2 · HNSW and IVF ================= */
  const LZ = [0, 55, 110];
  const NODES: Record<string, [number, number]> = { A: [-470, -60], D: [-400, 40], F: [-350, -110], G: [-300, 30], Q: [-250, -40], H: [-200, 60], E: [-150, -90], B: [-90, 10] };
  const LAYERS = [['A', 'D', 'F', 'G', 'Q', 'H', 'E', 'B'], ['A', 'D', 'E', 'B'], ['A', 'B']];
  const slabs = LZ.map((z, li) => m.box({ x: -280, y: -25, z0: z - 3, w: 460, d: 240, h: 3, tone: 'cyan', glass: 0.12, shadow: li === 0, look: 'none', label: `LAYER ${li}`, sub: li === 0 ? 'EVERY NODE' : li === 1 ? 'REGIONAL ROADS' : 'HIGHWAYS', labelAt: 'side', spec: `HNSW LAYER ${li}: ${li === 0 ? 'every node; a beam search keeps the best efSearch candidates' : 'exponentially fewer nodes, longer links'}.` }));
  const nodes: Record<string, Prism>[] = LAYERS.map((ids, li) =>
    Object.fromEntries(ids.map((id) => [id, m.prism({ x: NODES[id][0], y: NODES[id][1], z0: LZ[li], base: cyl(id === 'Q' ? 10 : 8, 8), h: 10, tone: id === 'Q' ? 'green' : 'blue', look: 'none', shadow: false, label: li === 0 || (li === 2 && id === 'A') ? (id === 'Q' ? 'q*' : id) : undefined, spec: id === 'Q' ? 'q*: the true nearest neighbour.' : `NODE ${id} on layer ${li}.` })])),
  );
  const lane = (li: number, a: string, b: string) => m.beam(() => [NODES[a][0], NODES[a][1], LZ[li] + 5], () => [NODES[b][0], NODES[b][1], LZ[li] + 5], 'blue');
  const links = [lane(2, 'A', 'B'), lane(1, 'A', 'D'), lane(1, 'D', 'E'), lane(1, 'E', 'B'), ...LAYERS[0].slice(1).map((id, i) => lane(0, LAYERS[0][i], id))];
  links.forEach((b) => m.beamStyle(b, { dash: 'solid', width: 1.2, color: 'pen' }));
  // IVF: six centroids, each with its inverted list of vectors around it
  const CEN: [number, number][] = [[170, -170], [330, -170], [480, -170], [170, 10], [330, 10], [480, 10]];
  const cents = CEN.map(([x, y], i) => m.prism({ x, y, base: cyl(14, 10), h: 30, tone: 'amber', look: 'none', label: `C${i + 1}`, spec: `CENTROID C${i + 1}: a k-means centre; its inverted list holds the vectors nearest to it.` }));
  const lists = CEN.map(([x, y], ci) => Array.from({ length: 6 }, (_, j) => m.box({ x: x + Math.cos((j * Math.PI) / 3 + ci) * 46, y: y + Math.sin((j * Math.PI) / 3 + ci) * 46, w: 14, d: 14, h: 8, tone: 'grey', look: 'none', shadow: false, spec: `A VECTOR in list C${ci + 1}.` })));
  const iq = m.prism({ x: 260, y: 170, base: cyl(12, 10), h: 14, tone: 'green', look: 'none', label: 'QUERY', labelAt: 'front', spec: 'THE QUERY: compared with the centroids, then only the nprobe closest lists are scanned.' });
  const KNOBS: [string, string, number, number, number][] = [
    // label, index, recall, ms, how many layer-0 candidates or lists light up (a drawing, not a count)
    ['ef_search 40', 'hnsw', 0.91, 3, 2],
    ['ef_search 100', 'hnsw', 0.97, 6, 4],
    ['ef_search 200', 'hnsw', 0.985, 11, 7],
    ['probes 1', 'ivf', 0.52, 1, 1],
    ['probes 38', 'ivf', 0.94, 8, 3],
    ['probes 80', 'ivf', 0.97, 15, 5],
  ];
  st.add('hi', [...slabs, ...nodes.flatMap((l) => Object.values(l)), ...cents, ...lists.flat(), iq], [], links);
  let knob = 1;
  const ORDER0 = ['Q', 'G', 'H', 'F', 'E', 'D', 'B'];
  const IVF_NEAR = [3, 4, 0, 1, 5];
  function drawKnob() {
    const [lbl, ix, r, ms, n] = KNOBS[knob];
    const h = ix === 'hnsw';
    Object.entries(nodes[0]).forEach(([id, o]) => m.tone(o, h && ORDER0.indexOf(id) > -1 && ORDER0.indexOf(id) < n ? 'green' : id === 'Q' ? 'green' : 'blue'));
    lists.forEach((l, ci) => l.forEach((o) => m.tone(o, !h && IVF_NEAR.indexOf(ci) > -1 && IVF_NEAR.indexOf(ci) < n ? 'amber' : 'grey')));
    k.readout(`PGVECTOR · 2M × 768 · ${h ? 'HNSW M=16' : 'IVFFLAT LISTS=1414'} · ${lbl.toUpperCase()}`, `RECALL ${r} · ${ms} MS`, h ? 'BUILD 14 MIN (8 WORKERS) · EF_SEARCH 100 MEETS 0.95 AT 6 MS' : 'BUILD 3 MIN · NEEDS 2.5× THE LATENCY FOR THE SAME RECALL', r >= 0.95 ? 'green' : r < 0.9 ? 'rose' : 'amber');
  }
  function descend(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawKnob();
      const P = (li: number, id: string): Way => [NODES[id][0], NODES[id][1], LZ[li] + 14, 1];
      if (KNOBS[knob][1] === 'hnsw') m.send([P(2, 'A'), P(2, 'B'), P(1, 'B'), P(1, 'E'), P(0, 'E'), P(0, 'H'), P(0, 'Q')], 'green', { speed: 380, onDone: () => land(nodes[0].Q, 'green', 16) });
      else {
        const n = KNOBS[knob][4];
        IVF_NEAR.slice(0, n).forEach((ci, i) => clock.call(i * 0.15, () => route([iq, cents[ci], ...lists[ci].slice(0, 3)], 'amber', 620)));
      }
    }, at);
  }

  /* ================= 3 · PQ and re-ranking ================= */
  const VX0 = -480;
  const strip = Array.from({ length: 24 }, (_, i) => m.box({ x: VX0 + 10 + i * 19, y: -190, w: 17, d: 30, h: 22, tone: i % 2 ? 'blue' : 'cyan', look: 'none', shadow: false, label: i === 0 ? '1,536-D FLOAT32 · 6,144 B' : undefined, labelAt: 'side', labelDx: 380, spec: 'ONE SUB-VECTOR of the 1,536-d vector (16 dims when m = 96).' }));
  const CODES = ['17', '203', '5', '', '', '', '', '', '', '', '', '88'];
  const codes = CODES.map((c, i) => m.box({ x: VX0 + 20 + i * 38, y: -60, w: 22, d: 22, h: 8, tone: 'mag', look: 'none', label: c ? `[${c}]` : undefined, spec: c ? `CODE [${c}]: the nearest of 256 centroids for this sub-space, one byte.` : 'ONE BYTE: the nearest of 256 centroids.' }));
  const big = m.box({ x: 250, y: -170, w: 90, d: 90, h: 211 * 0.6, tone: 'rose', look: 'none', label: '≈ 211 GB', sub: 'FLOAT32 HNSW', spec: 'FLOAT32 HNSW for 50M × 1,024: 50M × (4,096 + 128) B ≈ 211 GB RAM, several large nodes.' });
  const small = m.box({ x: 420, y: -150, w: 90, d: 90, h: 6, tone: 'green', look: 'none', label: '≈ 3.6 GB', sub: 'IVF-PQ · NLIST 16,384 · m = 64', labelAt: 'front', spec: 'IVF-PQ: 50M × 64 B = 3.2 GB of codes + ~0.4 GB ids/lists ≈ 3.6 GB RAM.' });
  const F: [string, string, Color, string][] = [
    ['PQ DISTANCE', 'TABLE LOOKUPS', 'mag', 'PQ DISTANCE: precompute query-to-centroid tables; each vector’s distance is m lookups.'],
    ['TOP-100', 'CANDIDATES', 'amber', 'OVERSAMPLE: keep k′ = 4–10 × k candidates (here 100).'],
    ['EXACT RE-RANK', 'FLOAT32 ON NVME', 'blue', 'REFINE: re-score with full vectors from NVMe, 100 × 4 KB = 400 KB per query, ~0.2 ms.'],
    ['TOP-10', 'k = 10', 'green', 'THE ANSWER: top-10.'],
  ];
  const funnel = F.map(([n, s, c, spec], i) => m.prism({ x: -330 + i * 210, y: 150, base: hex(46 - i * 6), h: 26 - i * 3, tone: c, look: 'none', label: n, sub: s, labelAt: 'front', spec }));
  st.add('pq', [...strip, ...codes, big, small, ...funnel]);
  let mSub: 96 | 192 = 96;
  let refine = true;
  function drawPq() {
    m.tone(funnel[2], refine ? 'blue' : 'grey');
    k.readout(`1,536-D · m = ${mSub} · ${mSub} B PER VECTOR (${mSub === 96 ? 64 : 32}× SMALLER)`, refine ? 'RECALL@10 ≈ 0.96' : 'RECALL@10 ≈ 0.70', refine ? '50M × 1,024 · IVF-PQ m = 64 + REFINE · P95 ≈ 9 MS · ~1/50TH OF THE RAM' : '50M × 1,024 · IVF-PQ m = 64 ALONE', refine ? 'green' : 'rose');
  }
  function squeeze(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawPq();
      strip.forEach((s, i) => {
        const ci = Math.min(codes.length - 1, Math.floor((i / strip.length) * codes.length));
        if (i % 2 === 0) m.send([R(s), R(codes[ci])], 'mag', { speed: 420 });
      });
    }, at);
    t.add(() => {
      const path = refine ? funnel : [funnel[0], funnel[1], funnel[3]];
      route([codes[6], ...path], refine ? 'green' : 'rose', 520, () => land(funnel[3], refine ? 'green' : 'rose', 14));
    }, at + 1.4);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'ANN: trade a little recall for a lot of speed',
      body: '<p>Exact search compares the query with all N vectors: O(N·d), like checking every house in a country for the nearest café. <b>ANN</b> looks only in the right neighbourhood: graphs (HNSW, DiskANN), partitions (IVF), compression (PQ, scalar, binary). Every index has a knob that moves along a <b>recall vs latency curve</b>.</p><p>Recall@k = overlap with the exact top-k ÷ k, measured on real queries. 1M × 768 dims, one core: flat <b>95 ms</b> at 1.000; HNSW efSearch 128 <b>1.2 ms</b> at 0.98, ~80× faster, missing 0.2 of the true top-10 on average. RAG aims for ≈ 0.95+ with reranking.</p>',
      try: () => seg('meth', 'Index', ['Flat', 'HNSW ef 32', 'HNSW ef 128', 'IVF nprobe 16', 'IVF-PQ + rerank'].map((n, i) => [String(i), n] as [string, string]), String(meth)),
      onTry() {
        k.ui.seg('meth', (v) => {
          k.finishBuild();
          meth = +v;
          m.clear();
          k.rerun('ann', (t) => race(t, 0));
        });
      },
      enter() {
        meth = 2;
      },
      build(t) {
        st.show(t, 'ann', HOME, true);
        t.add(() => drawMeth(), 0.05);
        race(t, 2);
        k.note(t, 3, m.atPose(HOME, towers[2].x, towers[2].y, RZ(0.98)), { x: 560, y: 110 }, ['1.2 ms at 0.98'], 'green');
      },
    },
    {
      title: 'HNSW drives highways; IVF checks a few shelves',
      body: '<p><b>HNSW</b> is a road network: few long highways on top, every street on layer 0. Search greedily descends, then keeps the best <b>efSearch</b> candidates at layer 0. <b>M</b> = links per node (16 default), efConstruction = build effort. <b>IVF</b> sorts vectors into <b>nlist</b> k-means lists and scans only the <b>nprobe</b> closest (start at √nlist).</p><p>pgvector, 2M × 768: HNSW ef_search 40 → 0.91 at 3 ms, 100 → 0.97 at 6 ms, 200 → 0.985 at 11 ms. IVFFlat lists = 1414: probes 1 → 0.52, 38 → 0.94 at 8 ms, 80 → 0.97 at 15 ms. Tune the knob against a recall target, not by feel.</p>',
      try: () => seg('knob', 'Knob', KNOBS.map(([l], i) => [String(i), i < 3 ? l.replace('ef_search', 'ef') : l] as [string, string]), String(knob)),
      onTry() {
        k.ui.seg('knob', (v) => {
          k.finishBuild();
          knob = +v;
          m.clear();
          k.rerun('hi', (t) => descend(t, 0));
        });
      },
      enter() {
        knob = 1;
      },
      build(t) {
        st.show(t, 'hi', P_HI);
        m.beamOn(t, 0.9, true, ...links);
        descend(t, 1.6);
        t.add(() => {
          knob = 4;
          k.ui.mark('knob', '4');
        }, 4.4);
        descend(t, 4.5);
        t.add(() => {
          knob = 1;
          k.ui.mark('knob', '1');
          drawKnob();
        }, 7);
      },
    },
    {
      title: 'Product quantization: a face from a catalogue of parts',
      body: '<p>PQ splits a d-dim vector into <b>m sub-vectors</b>, runs k-means with 256 centroids per sub-space, and stores each sub-vector as one byte. 1,536-d float32 is 6,144 B; m = 96 → <b>96 B (64×)</b>, m = 192 → 192 B (32×). Distances come from lookup tables.</p><p>Compressed distances are approximate, so <b>oversample and re-rank</b> with full vectors. 50M × 1,024: float32 HNSW ≈ 211 GB of RAM; IVF-PQ ≈ 3.6 GB at recall@10 ≈ 0.70; re-scoring the top-100 from NVMe lifts it to <b>≈ 0.96</b> at p95 ≈ 9 ms, at ~1/50th of the RAM.</p>',
      try: () => seg('m', 'Sub-vectors', [['96', 'm = 96'], ['192', 'm = 192']], String(mSub)) + toggle('refine', 'Re-rank the top-100 with full vectors', refine),
      onTry() {
        k.ui.seg('m', (v) => {
          k.finishBuild();
          mSub = +v as 96 | 192;
          drawPq();
        });
        k.ui.toggle('refine', (on) => {
          k.finishBuild();
          refine = on;
          m.clear();
          k.rerun('pq', (t) => squeeze(t, 0));
        });
      },
      enter() {
        mSub = 96;
        refine = false;
      },
      build(t) {
        st.show(t, 'pq', P_PQ);
        squeeze(t, 1.6);
        t.add(() => {
          refine = true;
          k.ui.all<HTMLInputElement>('#pg-refine').forEach((i) => (i.checked = true));
        }, 4.4);
        squeeze(t, 4.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      meth = 2;
      knob = 1;
      mSub = 96;
      refine = true;
    },
  };
}

const script: TopicScript = {
  marks: ['Exact vs ANN', 'HNSW & IVF', 'PQ & re-rank'],
  label:
    'A 3D model of approximate nearest-neighbour search, one station per section on a plinth: five index towers on a log-latency floor chart with recall as height, HNSW as three floating graph layers beside IVF centroids and lists, and product quantization compressing a vector into byte codes beside RAM towers and a re-rank funnel',
  titleBlock: { title: 'ANN SEARCH · THE ROAD MAP', drawing: 'DRAWING A.01 · GENAI.LEARN', scale: '1 PACKET = 1 QUERY · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
