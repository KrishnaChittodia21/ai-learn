// Embeddings playground: "The meaning map", one station per Learn section on one plinth.
// 1 FAQ entries and a query go through one embedding model and land as points in a space of meaning, closest = most
// similar; 2 four model options as storage towers with a dimension strip that Matryoshka truncation shortens;
// 3 the vectors a = [3, 4], b = [6, 8], c = [4, 3] as arrows on the floor, measured by cosine, dot and Euclidean,
// before and after normalising. Every number on the sheet is the section's own (its text or worked example).
import { hint, seg, toggle } from '../engine/controls';
import { cyl, rect, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_MODELS: Pose = { az: -0.22, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };
const P_SIM: Pose = { az: -0.08, el: 0.78, zoom: 0.86, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE MEANING MAP · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · meaning as coordinates ================= */
  const FAQ: [string, string, number, number, number, number][] = [
    // label, text, cosine with the query, x, y, height above the floor
    ['REFUND FAQ', 'Refunds: damaged items can be returned within 30 days', 0.62, 160, -110, 70],
    ['SHIPPING FAQ', 'Shipping takes 3–5 working days', 0.31, 360, 70, 30],
    ['OFFICE HOURS', 'Our office is open 9am–5pm', 0.14, 430, -190, 110],
  ];
  const faqDoc = m.box({ x: -460, y: -150, w: 64, d: 56, h: 30, look: 'doc', label: 'FAQ ENTRIES', sub: 'EMBEDDED OFFLINE', spec: 'THREE FAQ ENTRIES, embedded once, offline, and stored.' });
  const user = m.box({ x: -460, y: 150, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', sub: '11 TOKENS', labelAt: 'front', spec: 'THE QUERY: “I want my money back for a broken kettle” (11 tokens), embedded at query time.' });
  const model = m.box({ x: -200, y: 0, w: 150, d: 100, h: 46, tone: 'blue', look: 'none', label: 'EMBEDDING MODEL', sub: 'text-embedding-3-small · 1536 NUMBERS', spec: 'A TRANSFORMER ENCODER trained with contrastive learning: matching pairs pushed close, non-matching pairs far apart. Any text in, a fixed-length vector out.' });
  const space = m.plane({ x: 300, y: -40, kind: 'floor', spec: 'THE VECTOR SPACE: texts with similar meaning land close together, even with no shared words.' });
  [80, 160, 240].forEach((r) => k.mk('circle', { class: 'pg-ring', cx: 0, cy: 0, r }, space.g));
  txt(k, space.g, -230, 250, 'MEANING SPACE (3 OF 1536 AXES)', 'pg-ring-l').style.fontSize = '15px';
  const pts = FAQ.map(([label, text, cos, x, y, z]) => m.prism({ x, y, z0: z, base: cyl(16, 12), h: 20, tone: 'cyan', look: 'none', label, labelAt: 'top', spec: `“${text}” · cosine ${cos.toFixed(2)} with the query.` }));
  const qPt = m.prism({ x: 190, y: -60, z0: 60, base: cyl(14, 12), h: 18, tone: 'amber', look: 'none', label: 'QUERY', labelAt: 'side', spec: 'THE QUERY’S POINT: it lands next to the refund entry.' });
  const beams = pts.map((p) => m.beam(() => [qPt.x, qPt.y, qPt.z0 + qPt.lift + 9], () => [p.x, p.y, p.z0 + p.lift + 10], 'cyan'));
  st.add('space', [faqDoc, user, model, ...pts, qPt], [space], beams);
  let mode: 'meaning' | 'keywords' = 'meaning';
  const tags: ReturnType<typeof m.tag>[] = [];
  function drawSearch() {
    tags.splice(0).forEach((t) => m.untag(t));
    const kw = mode === 'keywords';
    beams.forEach((b, i) => {
      m.beamStyle(b, { color: i === 0 && !kw ? 'green' : 'pen', dash: i === 0 && !kw ? 'solid' : 'dashed', width: i === 0 && !kw ? 2.2 : 1.2 });
      b.on = kw ? 0.25 : 1;
    });
    pts.forEach((p, i) => m.tone(p, kw ? 'grey' : i === 0 ? 'green' : 'cyan'));
    if (kw) tags.push(m.tag(pts[0].x, pts[0].y, pts[0].z0 + 50, 'BM25: 0 · NO SHARED WORDS', 'rose'));
    else FAQ.forEach(([, , cos], i) => tags.push(m.tag((qPt.x + pts[i].x) / 2, (qPt.y + pts[i].y) / 2, (qPt.z0 + pts[i].z0) / 2 + 26, `COS ${cos.toFixed(2)}`, i === 0 ? 'green' : undefined)));
    k.readout(kw ? 'KEYWORD SEARCH (BM25)' : 'NEAREST BY MEANING', kw ? 'REFUND FAQ SCORES 0' : 'REFUND FAQ · 0.62', kw ? 'MATCHES ON SHARED WORDS' : 'SHIPPING 0.31 · OFFICE 0.14', kw ? 'rose' : 'green');
  }
  function offline(t: gsap.core.Timeline, at: number) {
    t.add(() => k.readout('OFFLINE', 'EMBED THE CORPUS ONCE', 'THEN STORE THE VECTORS'), at);
    pts.forEach((p, i) => t.add(() => m.send([R(faqDoc), R(model), R(p)], 'blue', { speed: 560, onDone: () => land(p, 'cyan', 8) }), at + i * 0.35));
  }
  function online(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      k.readout('ONLINE', 'EMBED ONLY THE QUERY', 'THEN FIND ITS NEAREST NEIGHBOURS');
      m.tag(user.x, user.y, 70, '“I want my money back for a broken kettle”', 'amber');
      m.send([R(user), R(model), R(qPt)], 'amber', { speed: 560, onDone: () => land(qPt, 'amber', 12) });
    }, at);
    t.add(drawSearch, at + 2);
  }

  /* ================= 2 · choosing a model ================= */
  const OPTS: [string, number, number, number, Color][] = [
    // name, dims, Recall@10, storage GB (1M chunks, float32)
    ['all-MiniLM-L6-v2', 384, 0.71, 1.5, 'cyan'],
    ['3-small', 1536, 0.83, 6.1, 'blue'],
    ['3-large', 3072, 0.86, 12.3, 'mag'],
    ['3-large · dims 512', 512, 0.84, 2.0, 'green'],
  ];
  const OX = [-330, -150, 30, 210];
  const towers = OPTS.map(([n, d, r, gb, c], i) => m.box({ x: OX[i], y: -110, w: 90, d: 90, h: gb * 11, tone: c, look: 'none', label: `${gb.toFixed(1)} GB`, sub: n.toUpperCase(), spec: `${n}: ${d}-d, Recall@10 ${r.toFixed(2)} on 150 labelled queries, ${gb.toFixed(1)} GB for 1M chunks in float32.` }));
  const DW = (d: number) => d / 6; // strip length per dimension
  const strip = m.box({ x: -330 + DW(3072) / 2, y: 140, w: DW(3072), d: 26, h: 14, tone: 'mag', look: 'none', shadow: false, spec: 'THE VECTOR: one cell per dimension. Matryoshka models front-load the information, so the first k dimensions are a good embedding on their own.' });
  const ghostStrip = m.box({ x: -330 + DW(3072) / 2, y: 140, w: DW(3072), d: 26, h: 3, tone: 'grey', look: 'none', glass: 0.25, shadow: false, label: '3072 DIMENSIONS', labelAt: 'below', spec: 'THE FULL 3072 DIMENSIONS of text-embedding-3-large.' });
  const prefC = card(k, m, { x: 400, y: 170, w: 330, h: 130, spec: 'ASYMMETRIC MODELS want a hint for short queries vs long passages. Forgetting it silently costs several points of recall.' });
  txt(k, prefC.g, -150, 28, 'PREFIXES · INPUT TYPE', 'pg-lbl');
  rows(k, prefC.g, -150, 56, 3, 22).forEach((e, i) => (e.textContent = ['e5: “query: ” / “passage: ”', 'Cohere, Voyage: input_type', 'cut dims yourself? renormalise'][i]));
  st.add('models', [...towers, strip, ghostStrip], [prefC]);
  let opt = 3;
  const sw = { w: DW(3072) };
  function drawOpt(animate: boolean) {
    const [n, d, r, gb, c] = OPTS[opt];
    towers.forEach((o, i) => clock.to(o, { lift: i === opt ? 14 : 0, duration: animate ? 0.35 : 0.01 }));
    m.tone(strip, c);
    m.setLabel(strip, `${d}-D`);
    const apply = () => {
      strip.base = rect(sw.w, 26);
      strip.x = -330 + sw.w / 2;
    };
    if (animate) clock.to(sw, { w: DW(d), duration: 0.8, ease: 'power3.inOut', onUpdate: apply });
    else {
      sw.w = DW(d);
      apply();
    }
    k.readout(`RECALL@10 · ${n.toUpperCase()}`, r.toFixed(2), `${d}-D · ${gb.toFixed(1)} GB = 1M × ${d} × 4 BYTES`, opt === 3 ? 'green' : undefined);
  }

  /* ================= 3 · similarity ================= */
  const S0 = 40; // sheet units per vector unit before normalising
  const S1 = 200; // per unit after: unit vectors drawn 200 long
  const O = { x: -330, y: 200 };
  const V = { a: [3, 4], b: [6, 8], c: [4, 3] } as const;
  type Name = keyof typeof V;
  const COL: Record<Name, Color> = { a: 'amber', b: 'cyan', c: 'mag' };
  const axes = m.plane({ x: O.x, y: O.y, kind: 'floor' });
  k.mk('path', { class: 'pg-ink-thin', d: 'M-20,0 H400 M0,20 V-380' }, axes.g);
  txt(k, axes.g, 404, 6, 'x₁', 'pg-lbl-s').style.fontSize = '16px';
  txt(k, axes.g, 6, -384, 'x₂', 'pg-lbl-s').style.fontSize = '16px';
  const unit = k.mk('path', { class: 'pg-ring', d: `M${S1},0 A${S1},${S1} 0 0 0 0,${-S1}` }, axes.g);
  const arrows = {} as Record<Name, SVGLineElement>;
  (Object.keys(V) as Name[]).forEach((n) => {
    arrows[n] = k.mk('line', { x1: 0, y1: 0, x2: 0, y2: 0, 'stroke-width': 3.2, 'stroke-linecap': 'round' }, axes.g);
    arrows[n].style.stroke = `var(--${COL[n]})`;
  });
  const tips = {} as Record<Name, Prism>;
  (Object.keys(V) as Name[]).forEach((n) => {
    tips[n] = m.prism({ x: O.x, y: O.y, base: cyl(12, 12), h: 26, tone: COL[n], look: 'none', label: n, sub: `[${V[n].join(', ')}]`, labelAt: n === 'a' ? 'top' : n === 'b' ? 'side' : 'below', spec: `VECTOR ${n} = [${V[n].join(', ')}]` });
  });
  const simC = card(k, m, { x: 330, y: 60, w: 380, h: 150, spec: 'THE THREE METRICS for a against b and c. Higher cosine and dot = closer; lower Euclidean = closer.' });
  const simH = txt(k, simC.g, -170, 28, '', 'pg-lbl');
  const simL = rows(k, simC.g, -170, 58, 4, 24);
  simL.forEach((e) => (e.style.whiteSpace = 'pre')); // the table's columns are spaces
  st.add('sim', Object.values(tips), [axes, simC]);
  let norm = false;
  let metric: 'cos' | 'dot' | 'l2' = 'cos';
  const len = (v: readonly number[]) => Math.hypot(v[0], v[1]);
  const vec = (n: Name) => (norm ? V[n].map((x) => x / len(V[n])) : [...V[n]]);
  const dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1];
  function drawSim(animate: boolean) {
    const s = norm ? S1 : S0;
    (Object.keys(V) as Name[]).forEach((n) => {
      const v = vec(n);
      const x = v[0] * s;
      const y = -v[1] * s;
      const d = animate ? 0.9 : 0.01;
      clock.to(arrows[n], { attr: { x2: x, y2: y }, duration: d, ease: 'power3.inOut' });
      clock.to(tips[n], { x: O.x + x, y: O.y + y, duration: d, ease: 'power3.inOut' });
      // normalised, a and b are one point: b (lifted, on top) carries one label for both
      const both = norm && n !== 'c';
      m.setLabel(tips[n], both ? (n === 'b' ? 'a = b' : '') : n, both && n === 'a' ? '' : `[${v.map((q) => +q.toFixed(2)).join(', ')}]`);
    });
    unit.style.opacity = norm ? '1' : '0';
    const a = vec('a');
    const row = (n: Name) => {
      const v = vec(n);
      return { cos: dot(a, v) / (len(a) * len(v)), dot: dot(a, v), l2: Math.hypot(a[0] - v[0], a[1] - v[1]) };
    };
    const ab = row('b');
    const ac = row('c');
    simH.textContent = norm ? 'UNIT VECTORS · ALL THREE AGREE' : 'RAW VECTORS · THEY DISAGREE';
    simL[0].textContent = '        cosine   dot     euclid';
    simL[1].textContent = `a, b    ${ab.cos.toFixed(2)}     ${ab.dot.toFixed(2).padEnd(6)}  ${ab.l2.toFixed(2)}`;
    simL[2].textContent = `a, c    ${ac.cos.toFixed(2)}     ${ac.dot.toFixed(2).padEnd(6)}  ${ac.l2.toFixed(2)}`;
    const near: Name = metric === 'l2' ? (ab.l2 < ac.l2 ? 'b' : 'c') : ab[metric] > ac[metric] ? 'b' : 'c';
    const name = { cos: 'COSINE', dot: 'DOT PRODUCT', l2: 'EUCLIDEAN' }[metric];
    simL[3].textContent = `nearest to a by ${name.toLowerCase()}: ${near}`;
    simL[3].style.fill = `var(--${COL[near]})`;
    (['b', 'c'] as Name[]).forEach((n) => clock.to(tips[n], { lift: n === near ? 16 : 0, duration: 0.35 }));
    k.readout(`NEAREST TO a · ${name}`, near, norm ? '‖a − b‖² = 2 − 2·cos(a, b)' : 'b IS a, TWICE AS LONG', COL[near]);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'An embedding is a coordinate for meaning',
      body: '<p>An embedding model reads text and returns a <b>vector</b>: a fixed-length list of numbers (here 1536). Texts that mean similar things land <b>close together</b>, even when they share no words.</p><p>Query and documents are embedded <b>independently</b> (a bi-encoder), so the corpus is embedded once, offline; per query you embed only the short query and look up its nearest neighbours. “I want my money back for a broken kettle” lands next to the refund entry: cosine <b>0.62</b>, where a keyword search scores it zero.</p>',
      try: () => seg('mode', 'Search by', [['meaning', 'Meaning (embeddings)'], ['keywords', 'Keywords (BM25)']], mode) + hint('Exact values vary by model; the ranking is what matters. Embeddings are weaker at exact identifiers like a SKU.'),
      onTry() {
        k.ui.seg('mode', (v) => {
          k.finishBuild();
          mode = v as typeof mode;
          drawSearch();
        });
      },
      enter() {
        mode = 'meaning';
      },
      build(t) {
        st.show(t, 'space', HOME, true);
        t.add(() => beams.forEach((b) => (b.on = 0)), 0);
        offline(t, 2);
        online(t, 4.2);
        k.note(t, 6.4, m.atPose(HOME, pts[0].x, pts[0].y, pts[0].z0 + 20), { x: 560, y: 120 }, ['no shared words, still the nearest'], 'green');
      },
      ambient: () =>
        clock.loop(() => {
          if (mode === 'meaning') m.send([[qPt.x, qPt.y, qPt.z0 + 9, 0], [pts[0].x, pts[0].y, pts[0].z0 + 10, 0]], 'green', { speed: 200 });
        }, 2.4),
    },
    {
      title: 'Choosing a model: dimensions, prefixes, Matryoshka',
      body: '<p>Compare models on the MTEB <b>Retrieval</b> column, then confirm on 50–200 of your own labelled queries. Check dimensions (storage), max tokens, languages and price. Asymmetric models need their <b>prefixes</b> or input type.</p><p><b>Matryoshka</b> models put the most information in the first dimensions, so you can keep fewer. For 1M chunks, text-embedding-3-large cut to <b>512 dims</b> keeps Recall@10 at 0.84 (vs 0.86 at 3072) in <b>2.0 GB</b> instead of 12.3 GB. Storage = chunks × dims × 4 bytes.</p>',
      try: () => seg('opt', 'Model', [['0', 'MiniLM 384'], ['1', '3-small 1536'], ['2', '3-large 3072'], ['3', '3-large → 512']], String(opt)),
      onTry() {
        k.ui.seg('opt', (v) => {
          k.finishBuild();
          opt = +v;
          drawOpt(true);
        });
      },
      enter() {
        opt = 3;
      },
      build(t) {
        st.show(t, 'models', P_MODELS);
        t.add(() => {
          opt = 2;
          drawOpt(false);
        }, 0.05);
        t.add(() => {
          opt = 3;
          drawOpt(true);
        }, 2.6);
        k.note(t, 3.6, m.atPose(P_MODELS, -330 + DW(512), 140, 14), { x: 420, y: 600 }, ['the first 512 dims stand on their own'], 'green');
      },
    },
    {
      title: 'Cosine, dot product and Euclidean distance',
      body: '<p>Two arrows from the same origin. <b>Cosine</b> asks if they point the same way, <b>dot product</b> adds how long they are, <b>Euclidean</b> measures the gap between their tips.</p><p>b = [6, 8] is a = [3, 4] made twice as long: cosine calls them identical, yet Euclidean says c = [4, 3] is closer. <b>Normalise</b> to unit length and all three agree, since ‖a − b‖² = 2 − 2·cos. Use the metric the model was trained for, and the same one in your index.</p>',
      try: () => toggle('norm', 'Normalise to unit length', norm) + seg('metric', 'Metric', [['cos', 'Cosine'], ['dot', 'Dot'], ['l2', 'Euclidean']], metric),
      onTry() {
        k.ui.toggle('norm', (on) => {
          k.finishBuild();
          norm = on;
          drawSim(true);
        });
        k.ui.seg('metric', (v) => {
          k.finishBuild();
          metric = v as typeof metric;
          drawSim(false);
        });
      },
      enter() {
        norm = false;
        metric = 'cos';
      },
      build(t) {
        st.show(t, 'sim', P_SIM);
        t.add(() => drawSim(true), 1.2);
        t.add(() => {
          metric = 'l2';
          drawSim(false);
        }, 3.2);
        t.add(() => {
          metric = 'cos';
          drawSim(false);
        }, 5.2);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      tags.length = 0;
      mode = 'meaning';
      opt = 3;
      norm = false;
      metric = 'cos';
    },
  };
}

const script: TopicScript = {
  marks: ['Meaning as coordinates', 'Choosing a model', 'Similarity metrics'],
  label:
    'A 3D model of embeddings, one station per section on a plinth: FAQ entries and a query embedded as points in a space of meaning, four embedding models as storage towers with a Matryoshka dimension strip, and three vectors as arrows compared by cosine, dot product and Euclidean distance',
  titleBlock: { title: 'EMBEDDINGS · THE MEANING MAP', drawing: 'DRAWING E.01 · GENAI.LEARN', scale: '3 OF 1536 AXES SHOWN · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
