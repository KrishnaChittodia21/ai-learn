// Knowledge Graphs playground: "The graph table", one station per Learn section on one plinth.
// 1 four triples chaining Us ← BoltCo → Factory-17 → Region-X, walked as a 3-hop path vs searched as text chunks;
// 2 50,000 triples loaded into Neo4j one CREATE at a time (duplicate Acmes) or in MERGE batches behind a constraint,
//   then a bounded supplier path query; 3 a press release read by an LLM into a schema form, with an evidence gate;
// 4 four Acme mentions normalised, blocked and scored as towers between a merge and a distinct plate;
// 5 graph retrieval seeded by vectors, expanded from Globex with a degree cap on the Acme hub.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Tag, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_DB: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_EX: Pose = { az: -0.18, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_ER: Pose = { az: -0.1, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };
const P_RET: Pose = { az: -0.16, el: 0.64, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE GRAPH TABLE · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => (Array.isArray(s) ? s : R(s))), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const tags: Tag[] = [];
  const pin = (x: number, y: number, z: number, s: string, c?: Color) => tags.push(m.tag(x, y, z, s, c));
  const unpin = () => tags.splice(0).forEach((t) => m.untag(t));
  const node = (x: number, y: number, label: string, sub: string, spec: string, tone: Color | 'grey' = 'cyan', at: 'top' | 'front' = 'top') =>
    m.prism({ x, y, base: cyl(34, 12), h: 26, tone, look: 'none', label, sub, labelAt: at, spec });
  const edge = (a: Prism, b: Prism, o: { dashed?: boolean; color?: Color } = {}) => m.trace([[a.x, a.y], [b.x, b.y]], o);
  /** a relationship name lying flat on its edge */
  const rel = (x: number, y: number, label: string, spec: string) => m.box({ x, y, w: 26, d: 26, h: 3, tone: 'amber', look: 'none', shadow: false, label, labelAt: 'front', spec });

  /* ================= 1 · triples and schemas ================= */
  const us = node(-420, -80, 'US', 'Organization', 'Us: the company asking the question.');
  const bolt = node(-140, -80, 'BOLTCO', 'Organization', '(BoltCo, SUPPLIES, Us) · (BoltCo, SOURCES_FROM, Factory-17)');
  const fac = node(140, -80, 'FACTORY-17', 'Facility', '(Factory-17, LOCATED_IN, Region-X)');
  const reg = node(420, -80, 'REGION-X', 'status: sanctioned', '(Region-X, HAS_STATUS, sanctioned)', 'rose');
  const rels1 = [rel(-280, -80, 'SUPPLIES', 'BoltCo -SUPPLIES-> Us: subject, predicate, object.'), rel(0, -80, 'SOURCES_FROM', 'BoltCo -SOURCES_FROM-> Factory-17.'), rel(280, -80, 'LOCATED_IN', 'Factory-17 -LOCATED_IN-> Region-X.')];
  const e1 = [edge(us, bolt), edge(bolt, fac), edge(fac, reg)];
  const DOCS1: [string, string, number][] = [
    ['CONTRACT', 'BoltCo · sim 0.81', -200],
    ['REGISTRY', 'Factory-17 → Region-X · sim 0.42', 80],
  ];
  const docs1 = DOCS1.map(([l, s, x]) => m.box({ x, y: 160, w: 60, d: 50, h: 30, look: 'doc', label: l, sub: s, labelAt: 'front', spec: `A SOURCE DOCUMENT: ${s}.` }));
  const doc3 = m.box({ x: 340, y: 160, w: 60, d: 50, h: 30, look: 'doc', spec: 'ANOTHER DOCUMENT holding one more link of the chain: the facts are spread across 3 documents.' });
  const q1 = m.box({ x: -440, y: 160, w: 56, d: 56, h: 30, look: 'person', label: 'ANALYST', labelAt: 'front', spec: '“Which of our suppliers depend on a factory in a sanctioned region?”' });
  st.add('kg', [us, bolt, fac, reg, ...rels1, ...docs1, doc3, q1], [], e1);
  let how1: 'graph' | 'vector' = 'graph';
  function ask1(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      [us, bolt, fac].forEach((o) => m.tone(o, 'cyan'));
      docs1.forEach((d) => m.tone(d, ''));
      pin(q1.x, q1.y, 80, '“Suppliers depending on a factory in a sanctioned region?”', 'amber');
      k.readout(how1 === 'graph' ? 'GRAPH TRAVERSAL' : 'VECTOR RAG', how1 === 'graph' ? 'WALK THE ARROWS' : 'SEARCH THE TEXT', '1,200 CONTRACTS AND REGISTRIES');
    }, at);
    if (how1 === 'graph') {
      [us, bolt, fac, reg].forEach((o, i) =>
        t.add(() => {
          m.tone(o, i === 3 ? 'rose' : 'green');
          land(o, i === 3 ? 'rose' : 'green', 10);
          if (i) route([[us, bolt, fac, reg][i - 1], o], 'green', 600);
        }, at + 0.8 + i * 0.9),
      );
      t.add(() => {
        k.readout('3-HOP PATH · ~20 MS', 'BOLTCO', 'Us ← SUPPLIES ← BoltCo → SOURCES_FROM → Factory-17 → LOCATED_IN → Region-X', 'green');
      }, at + 4.4);
      return;
    }
    t.add(() => {
      route([q1, docs1[0]], 'amber', 600, () => {
        m.tone(docs1[0], 'green');
        land(docs1[0], 'green');
      });
      route([q1, docs1[1]], 'amber', 600, () => m.tone(docs1[1], 'grey'));
      k.readout('CONTRACT 0.81 · REGISTRY 0.42', 'ONE CHUNK RETRIEVED', 'NO SINGLE CHUNK CONTAINS THE CHAIN', 'amber');
    }, at + 0.8);
    t.add(() => {
      unpin();
      pin(q1.x, q1.y, 80, '“No suppliers found.”', 'rose');
      k.readout('VECTOR RAG', 'NO SUPPLIERS FOUND', 'THE FACT CHAIN WAS SPREAD ACROSS 3 DOCUMENTS', 'rose');
    }, at + 2.8);
  }

  /* ================= 2 · graph databases ================= */
  const triples = m.box({ x: -450, y: -120, w: 90, d: 70, h: 34, tone: 'amber', look: 'queue', label: 'TRIPLES', sub: '50,000 EXTRACTED', spec: '50,000 EXTRACTED TRIPLES waiting to be loaded.' });
  const wall = m.box({ x: -260, y: -120, w: 14, d: 150, h: 54, tone: 'green', glass: 0.4, shadow: false, look: 'none', label: 'UNIQUE', sub: 'CONSTRAINT org_id', spec: 'CREATE CONSTRAINT org_id IF NOT EXISTS FOR (o:Organization) REQUIRE o.id IS UNIQUE: it also creates an index, making MERGE fast and duplicate-free.' });
  const neo = m.prism({ x: -60, y: -120, base: cyl(60), h: 54, tone: 'cyan', look: 'db', label: 'NEO4J', sub: '2M EDGES', spec: 'THE GRAPH DATABASE stores the arrows themselves: following a relationship is a pointer hop, not a JOIN.' });
  const DUP = Array.from({ length: 14 }, (_, i) => [150 + (i % 5) * 50 + (Math.floor(i / 5) % 2) * 25, -200 + Math.floor(i / 5) * 55] as const);
  const dups = DUP.map(([x, y]) => m.prism({ x, y, base: cyl(14, 10), h: 14, tone: 'rose', look: 'none', shadow: false, spec: 'A DUPLICATE Organization node: “Acme” created once per mention.' }));
  const dupLbl = m.box({ x: 400, y: -230, w: 2, d: 2, h: 1, look: 'none', shadow: false, label: '3,100 DUPLICATES', labelAt: 'front', spec: 'NAIVE LOAD: 3,100 duplicate Organization nodes.' });
  const C2: [string, string, number][] = [
    ['REGION', 'sanctioned', -450],
    ['FACILITY', '', -290],
    ['S', 'Organization', -130],
    ['', '', 40],
    ['US', "{id:'us'}", 210],
  ];
  const chain = C2.map(([l, s, x], i) => (l ? node(x, 150, l, s, `${l || 'AN ORGANIZATION'} on the query path.`, i === 0 ? 'rose' : 'blue', 'front') : m.prism({ x, y: 150, base: cyl(26, 12), h: 20, tone: 'blue', look: 'none', spec: 'AN INTERMEDIATE SUPPLIER: [:SUPPLIES*1..3] allows up to 3 hops, always bounded.' })));
  const chainT = m.trace([[-450, 150], [210, 150]]);
  st.add('db', [triples, wall, neo, ...dups, dupLbl, ...chain], [], [chainT]);
  let fixed = true;
  function load(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.toggle(fixed, wall);
      m.toggle(false, ...dups, dupLbl);
      k.readout(fixed ? 'UNWIND $rows · MERGE ON id' : 'ONE CREATE PER TRIPLE', fixed ? '10 TRANSACTIONS' : '50,000 ROUND TRIPS', fixed ? 'BATCHES OF 5,000 BEHIND A UNIQUE CONSTRAINT' : 'NO CONSTRAINT', fixed ? 'green' : 'amber');
    }, at);
    const n = fixed ? 10 : 24;
    for (let i = 0; i < n; i++)
      t.add(
        () => {
          if (fixed) m.send([R(triples), R(wall, 8), R(neo)], 'green', { speed: 620, size: 8 });
          else {
            route([triples, neo], 'amber', 900);
            if (i % 2 === 0 && i / 2 < dups.length) m.toggle(true, dups[i / 2]);
          }
        },
        at + 0.6 + i * (fixed ? 0.3 : 0.16),
      );
    t.add(
      () => {
        if (fixed) k.readout('LOADED', '~9 SECONDS', 'ZERO DUPLICATES', 'green');
        else {
          m.toggle(true, dupLbl);
          k.readout('LOADED', '~8 MINUTES', '3,100 DUPLICATE ORGANIZATION NODES', 'rose');
        }
      },
      at + 0.6 + n * (fixed ? 0.3 : 0.16) + 1,
    );
  }
  function query(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.drawTrace(clock.timeline(), 0, true, chainT);
      route([chain[2], chain[3], chain[4]], 'cyan', 560);
      route([chain[2], chain[1], chain[0]], 'rose', 560, () => land(chain[0], 'rose', 12));
      k.readout('MATCH p = (s)-[:SUPPLIES*1..3]->(us)', '2 ROWS · 14 MS', 'ON A 2M-EDGE GRAPH; SQL NEEDED 3 SELF-JOINS + A UNION PER DEPTH', 'cyan');
    }, at);
  }

  /* ================= 3 · entity extraction ================= */
  const pr = card(k, m, { x: -300, y: 190, w: 460, h: 104, spec: 'THE CHUNK (a press release) the LLM reads.' });
  txt(k, pr.g, -214, 26, 'PRESS RELEASE · CHUNK', 'pg-lbl');
  [
    '“Globex, the Berlin-based robotics firm, was',
    'acquired by Acme Corp in March 2024. Globex',
    'CEO Lena Ortiz will join Acme’s board.”',
  ].forEach((s, i) => txt(k, pr.g, -214, 50 + i * 20, s, 'pg-note'));
  const llm3 = m.box({ x: -450, y: -130, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'LLM', sub: 'THE READER', spec: 'THE LLM reads the chunk and fills in the form.' });
  const schema = m.box({ x: -250, y: -130, w: 120, d: 80, h: 30, tone: 'blue', look: 'none', label: 'SCHEMA', sub: 'ENUMS · EVIDENCE · CONF', spec: 'THE FORM: entity and relation types as enums, a required verbatim evidence span and a confidence; structured outputs guarantee parseable JSON.' });
  const gate3 = m.box({ x: -60, y: -130, w: 14, d: 150, h: 54, tone: 'green', glass: 0.4, shadow: false, look: 'none', label: 'EVIDENCE CHECK', sub: 'QUOTE MUST BE IN THE CHUNK', spec: 'GROUND: reject any relation whose evidence quote is not in the chunk (a cheap hallucination filter).' });
  const acme = node(160, -200, 'ACME CORP', 'Organization', 'Acme Corp (Organization).');
  const glob = node(420, -200, 'GLOBEX', 'Organization', 'Globex (Organization).');
  const berl = node(420, 40, 'BERLIN', 'Location', 'Berlin (Location).', 'cyan', 'front');
  const lena = node(160, 40, 'LENA ORTIZ', 'Person', 'Lena Ortiz (Person).', 'cyan', 'front');
  const R3: [Prism, Prism, string, string][] = [
    [acme, glob, 'ACQUIRED', "{date:'2024-03'} · conf 0.97"],
    [glob, berl, 'LOCATED_IN', 'conf 0.93'],
    [lena, glob, 'WORKS_AT', "{role:'CEO'} · conf 0.95"],
    [lena, acme, 'BOARD_MEMBER_OF', 'conf 0.88'],
  ];
  const e3 = R3.map(([a, b]) => edge(a, b, { color: 'green' }));
  const bad = edge(acme, berl, { dashed: true, color: 'rose' });
  st.add('ex', [llm3, schema, gate3, acme, glob, berl, lena], [pr], [...e3, bad]);
  let evid = true;
  function extract(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.drawTrace(clock.timeline(), 0, false, ...e3, bad);
      route([[-300, 190, 60, 1], llm3, schema], 'amber', 560);
      k.readout('CHUNK → LLM + SCHEMA', '4 ENTITIES', 'ACME CORP · GLOBEX · BERLIN · LENA ORTIZ');
    }, at);
    R3.forEach(([a, b, r, s], i) =>
      t.add(() => {
        route([schema, gate3, a], 'green', 640, () => {
          land(a, 'green', 8);
          m.drawTrace(clock.timeline(), 0, true, e3[i]);
        });
        k.readout('RELATION · VERBATIM EVIDENCE', r, `${a.lt?.textContent} → ${b.lt?.textContent} · ${s}`, 'green');
      }, at + 1.4 + i * 1),
    );
    t.add(() => {
      if (evid) {
        route([schema, gate3], 'rose', 560, () => land(gate3, 'rose', 16));
        pin(gate3.x, gate3.y, 80, 'HEADQUARTERED_IN rejected', 'rose');
        k.readout('“Acme’s Berlin headquarters”', 'NOT IN THE CHUNK', 'ACROSS 2,000 CHUNKS THE FILTER REMOVED 6.4%; 81% OF THOSE WERE WRONG', 'rose');
      } else {
        route([schema, gate3, acme], 'rose', 560, () => m.drawTrace(clock.timeline(), 0, true, bad));
        pin(berl.x, berl.y, 70, 'Acme -HEADQUARTERED_IN-> Berlin', 'rose');
        k.readout('NO EVIDENCE CHECK', 'A HALLUCINATED EDGE', 'THE QUOTE IS NOT IN THE CHUNK, BUT IT IS IN THE GRAPH NOW', 'rose');
      }
    }, at + 5.6);
  }

  /* ================= 4 · entity resolution ================= */
  const MEN: [string, string][] = [
    ['Acme Corp', 'us · acme.com'],
    ['ACME Corporation', 'us · acme.com'],
    ['Acme Ltd', 'acme.co.uk'],
    ['Acme Analytics', 'us'],
  ];
  const ments = MEN.map(([l, s], i) => m.box({ x: -460, y: -210 + i * 140, w: 60, d: 50, h: 22, tone: 'blue', look: 'none', label: l, sub: s, labelAt: 'side', spec: `MENTION “${l}” (${s}).` }));
  const norm = m.prism({ x: -190, y: -10, base: hex(44), h: 28, tone: 'mag', look: 'none', label: 'NORMALISE', sub: 'STRIP inc / ltd · LOWERCASE', labelAt: 'front', spec: 'NORMALISE: “acme”, “acme”, “acme”, “acme analytics”.' });
  const block = m.box({ x: -40, y: -30, w: 80, d: 140, h: 6, tone: 'amber', look: 'none', label: 'BLOCK acm · ORG', labelAt: 'front', spec: 'BLOCKING KEY = first 3 chars + type: all four in one block, 6 pairs instead of comparing against all 40K orgs.' });
  const PAIRS: [string, number, number, string][] = [
    ['CORP ↔ CORPORATION', 0.98, 0.98, 'Jaro-Winkler 1.00 / cosine 0.96 → 0.98, same domain acme.com → auto-merge.'],
    ['CORP ↔ LTD', 0.8, 0.95, '1.00 / 0.90 → 0.95, but domains differ (acme.com vs acme.co.uk, −0.15) → 0.80 → grey zone → LLM: “UK subsidiary of Acme Corp” → distinct + SUBSIDIARY_OF.'],
    ['CORP ↔ ANALYTICS', 0.79, 0.79, 'JW 0.86, cosine 0.71 → 0.79 → grey zone → LLM: a different company → distinct.'],
  ];
  const PXs = [100, 210, 320];
  const H4 = 150;
  const bars = PAIRS.map(([l, s, , spec], i) => m.box({ x: PXs[i], y: -30, w: 56, d: 56, h: s * H4, tone: 'cyan', look: 'none', label: s.toFixed(2), sub: l, labelAt: 'below', spec }));
  const plateHi = m.box({ x: 210, y: -30, z0: 0.92 * H4, w: 330, d: 110, h: 2, tone: 'green', glass: 0.2, shadow: false, look: 'none', label: '≥ 0.92 AUTO-MERGE', labelAt: 'side', spec: 'SCORE ≥ 0.92 → auto-merge.' });
  const plateLo = m.box({ x: 210, y: -30, z0: 0.7 * H4, w: 330, d: 110, h: 2, tone: 'rose', glass: 0.2, shadow: false, look: 'none', label: '≤ 0.70 DISTINCT', labelAt: 'side', spec: 'SCORE ≤ 0.70 → distinct. Between the plates: the grey zone, sent to LLM adjudication (or a human for high-stakes data).' });
  const judge = m.box({ x: -250, y: 220, w: 80, d: 70, h: 34, tone: 'mag', look: 'robot', label: 'LLM JUDGE', sub: 'READS BOTH CONTEXTS', labelAt: 'front', spec: 'LLM ADJUDICATION for grey-zone pairs, with both records’ context.' });
  const OUT: [string, string, number][] = [
    ['ACME CORP', '+ 1 ALIAS', 150],
    ['ACME LTD', 'SUBSIDIARY_OF', 310],
    ['ACME ANALYTICS', 'DISTINCT', 470],
  ];
  const canon = OUT.map(([l, s, x]) => node(x, 230, l, s, `CANONICAL ENTITY ${l}.`, 'green', 'front'));
  st.add('er', [...ments, norm, block, ...bars, plateHi, plateLo, judge, ...canon]);
  let attr = true;
  function resolve(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      bars.forEach((b, i) => {
        const s = attr ? PAIRS[i][1] : PAIRS[i][2];
        b.H = s * H4;
        m.toggle(true, b);
        if (b.h > b.H) clock.to(b, { h: b.H, duration: 0.6 });
        m.setLabel(b, s.toFixed(2));
        m.tone(b, 'cyan');
      });
      m.toggle(false, ...canon);
      ments.forEach((o) => route([o, norm], 'blue', 600));
      k.readout('NORMALISE → BLOCK', '6 PAIRS', 'NOT ALL 40K ORGS', 'amber');
    }, at);
    t.add(() => route([norm, block], 'mag', 600, () => land(block, 'amber')), at + 1.2);
    bars.forEach((b, i) =>
      t.add(() => {
        const s = attr ? PAIRS[i][1] : PAIRS[i][2];
        const c: Color = s >= 0.92 ? 'green' : 'amber';
        route([block, b], 'cyan', 640, () => {
          m.tone(b, c);
          land(b, c, 8);
        });
        k.readout(PAIRS[i][0], s.toFixed(2), s >= 0.92 ? 'AUTO-MERGE' : 'GREY ZONE → LLM ADJUDICATION', c);
      }, at + 2.2 + i * 0.9),
    );
    t.add(() => {
      bars.forEach((b, i) => (attr ? PAIRS[i][1] : PAIRS[i][2]) < 0.92 && route([b, judge], 'mag', 600));
    }, at + 5);
    t.add(() => {
      if (attr) {
        m.toggle(true, ...canon);
        canon.forEach((o) => land(o, 'green', 8));
        k.readout('RESULT', '3 CANONICAL NODES', '1 ALIAS · 1 NEW RELATIONSHIP · A REVERSIBLE MERGE LOG', 'green');
      } else {
        m.toggle(true, canon[0], canon[2]);
        m.tone(canon[0], 'rose');
        land(canon[0], 'rose', 16);
        pin(canon[0].x, canon[0].y, 70, 'Acme Ltd merged into Acme Corp', 'rose');
        k.readout('NO DOMAIN RULE · 0.95', 'A WRONG MERGE', 'WRONG MERGES ARE WORSE THAN DUPLICATES', 'rose');
      }
    }, at + 6.4);
  }

  /* ================= 5 · graph-based retrieval ================= */
  const q5 = m.box({ x: -460, y: -180, w: 56, d: 56, h: 30, look: 'person', label: 'USER', spec: '“Which products are affected by the Globex acquisition?”' });
  const eidx = m.prism({ x: -280, y: -180, base: cyl(44), h: 36, tone: 'cyan', look: 'db', label: 'ENTITY INDEX', sub: 'VECTOR SEARCH', spec: 'SEED: vector search over entity embeddings returns Globex (0.91) and Acme (0.74).' });
  const globex = node(-80, -40, 'GLOBEX', 'seed 0.91', 'SEED Globex (0.91): expand from here.', 'green');
  const ACX = 240;
  const ACY = -60;
  const acme5 = m.prism({ x: ACX, y: ACY, base: cyl(34, 12), h: 70, tone: 'amber', look: 'none', label: 'ACME', sub: 'seed 0.74 · DEGREE 1,840', spec: 'A HUB: Acme has degree 1,840, so expansion beyond 1 hop from it is skipped.' });
  const ring = Array.from({ length: 41 }, (_, i) => {
    const a = (i / 41) * Math.PI * 2;
    return m.prism({ x: ACX + Math.cos(a) * 120, y: ACY + Math.sin(a) * 90, base: cyl(7, 8), h: 10, tone: 'grey', look: 'none', shadow: false, spec: 'ONE OF ACME’S 41 PRODUCTS (PRODUCES).' });
  });
  const outer = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2 + 0.1;
    return m.prism({ x: ACX + Math.cos(a) * 190, y: ACY + Math.sin(a) * 140, base: cyl(6, 8), h: 8, tone: 'rose', look: 'none', shadow: false, spec: 'BEYOND 1 HOP FROM THE HUB: noise from over-expansion.' });
  });
  const prods = [node(-300, 120, 'ROBOARM X2', 'PRODUCES', 'Globex -PRODUCES-> RoboArm X2.', 'blue', 'front'), node(-120, 170, 'VISIONKIT', 'PRODUCES', 'Globex -PRODUCES-> VisionKit.', 'blue', 'front')];
  const press = m.box({ x: 100, y: 200, w: 60, d: 50, h: 30, look: 'doc', label: 'PRESS-0412', sub: 'CHUNK 0.88', labelAt: 'front', spec: 'THE PRESS RELEASE CHUNK (score 0.88).' });
  const llm5 = m.box({ x: 450, y: 200, w: 90, d: 80, h: 38, tone: 'mag', look: 'robot', label: 'LLM', sub: 'CITES SOURCES', labelAt: 'front', spec: 'GENERATE from serialised facts with provenance, plus the best source chunks.' });
  const e5 = [edge(globex, acme5, { color: 'amber' }), edge(globex, prods[0]), edge(globex, prods[1])];
  st.add('ret', [q5, eidx, globex, acme5, ...ring, ...outer, ...prods, press, llm5], [], e5);
  let how5: 'graph' | 'vector' = 'graph';
  let capOn = true;
  function retrieve(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.toggle(false, ...outer);
      ring.forEach((o) => m.tone(o, 'grey'));
      prods.forEach((o) => m.tone(o, 'blue'));
      route([q5, eidx], 'amber', 600, () => land(eidx, 'cyan'));
      k.readout(how5 === 'graph' ? 'SEED · EXPAND · RANK · SERIALISE' : 'VECTOR-ONLY RAG', how5 === 'graph' ? 'SEED' : 'TOP-12 CHUNKS', how5 === 'graph' ? 'GLOBEX 0.91 · ACME 0.74' : '~6,000 TOKENS OF CONTEXT');
    }, at);
    if (how5 === 'vector') {
      t.add(() => route([eidx, press, llm5], 'cyan', 600, () => land(llm5, 'amber')), at + 1.2);
      t.add(() => {
        pin(llm5.x, llm5.y, 80, 'Lists none of the products', 'rose');
        k.readout('VECTOR-ONLY', 'NO PRODUCTS', 'THEY WERE ONLY IN THE PRODUCT CATALOGUE', 'rose');
      }, at + 2.6);
      return;
    }
    t.add(() => {
      route([eidx, globex], 'green', 600, () => land(globex, 'green'));
      route([eidx, acme5], 'amber', 600, () => land(acme5, 'amber'));
    }, at + 1.2);
    t.add(() => {
      m.drawTrace(clock.timeline(), 0, true, ...e5);
      prods.forEach((p) => route([globex, p], 'green', 600, () => m.tone(p, 'green')));
      ring.forEach((o, i) => clock.call(i * 0.02, () => m.tone(o, 'amber')));
      k.readout('EXPAND 1 HOP', 'ACQUIRED_BY · PRODUCES', 'FROM ACME: PRODUCES → 41 PRODUCTS', 'amber');
    }, at + 2.4);
    t.add(() => {
      if (capOn) {
        k.readout('DEGREE CAP ON THE HUB', 'SKIPPED', 'BEYOND 1 HOP FROM ACME (DEGREE 1,840)', 'amber');
      } else {
        m.toggle(true, ...outer);
        k.readout('NO DEGREE CAP', 'OVER-EXPANSION', 'THE HUB FLOODS THE CONTEXT WITH NOISE', 'rose');
      }
    }, at + 3.6);
    t.add(() => {
      prods.forEach((p) => route([p, llm5], 'green', 600));
      route([press, llm5], 'green', 600, () => land(llm5, 'green', 14));
      if (capOn) k.readout('RANK → 6 FACTS + 2 CHUNKS', '~900 TOKENS', 'VS ~6,000 FOR TOP-12 VECTOR CHUNKS', 'green');
    }, at + 4.8);
    t.add(() => pin(llm5.x, llm5.y, 80, '“RoboArm X2 and VisionKit … [press-0412]”', 'green'), at + 6);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Triples link into a graph you can walk',
      body: '<p>A knowledge graph is a mind map a computer can query: dots are <b>things</b>, arrows are <b>named relationships</b>. The atom is a <b>triple</b> (subject, predicate, object); the <b>schema</b> says which are legal (Person -WORKS_AT-&gt; Organization). Vectors find similar text; graphs answer <b>structural</b> questions: multi-hop chains, counts, explainable paths. Keep provenance on every edge.</p><p>“Which suppliers depend on a factory in a sanctioned region?” is a 3-hop walk answered in ~20 ms with the path as evidence. Vector RAG found the BoltCo contract (0.81) but not the registry entry (0.42), and said “no suppliers found”.</p>',
      try: () => seg('how1', 'Answer by', [['graph', 'Graph traversal'], ['vector', 'Vector RAG']], how1),
      onTry() {
        k.ui.seg('how1', (v) => {
          k.finishBuild();
          m.clear();
          unpin();
          how1 = v as typeof how1;
          k.rerun('kg', (t) => ask1(t, 0));
        });
      },
      enter() {
        how1 = 'graph';
      },
      build(t) {
        st.show(t, 'kg', HOME, true);
        m.drawTrace(t, 1.4, true, ...e1);
        ask1(t, 2);
      },
    },
    {
      title: 'A graph database stores the arrows: MERGE on a constrained key',
      body: '<p>In a graph database following a relationship is a pointer hop, not a JOIN, so cost depends on the neighbourhood you touch. In Cypher, <code>MERGE</code> on a <b>constrained key</b> and <code>SET</code> the rest; batch writes with <code>UNWIND $rows</code>; bound every variable-length path; always pass parameters.</p><p>Loading 50,000 triples one <code>CREATE</code> at a time: 50,000 round trips (~8 minutes) and 3,100 duplicate Organization nodes. With a unique constraint and batches of 5,000: 10 transactions, ~9 seconds, zero duplicates. The 3-hop supplier query returns 2 rows in 14 ms on a 2M-edge graph.</p>',
      try: () => seg('load', 'Load', [['naive', 'One CREATE per triple'], ['fixed', 'Constraint + UNWIND MERGE']], fixed ? 'fixed' : 'naive') + `<div class="pg-row">${button('q', 'Run the supplier query', 'primary')}</div>`,
      onTry() {
        k.ui.seg('load', (v) => {
          k.finishBuild();
          m.clear();
          unpin();
          fixed = v === 'fixed';
          k.rerun('db', (t) => load(t, 0));
        });
        k.ui.click('q', () => {
          k.finishBuild();
          m.clear();
          k.rerun('db', (t) => query(t, 0));
        });
      },
      enter() {
        fixed = true;
      },
      build(t) {
        st.show(t, 'db', P_DB);
        t.add(() => {
          fixed = false;
        }, 0.1);
        load(t, 1.6);
        t.add(() => {
          fixed = true;
          load(clock.timeline(), 0);
        }, 7.2);
        query(t, 12);
      },
    },
    {
      title: 'Extraction: the LLM reads, the schema is the form it must fill in',
      body: '<p>Extraction turns sentences into triples. <b>Constrain</b> the output with a schema (entity and relation types as enums, a confidence, a required evidence span), <b>ground</b> it (the evidence must be a verbatim quote from the chunk), validate against the graph schema and attach provenance. Extraction yields <b>mentions</b>; resolution yields entities.</p><p>The press release gives 4 entities and 4 relations (conf 0.97, 0.93, 0.95, 0.88). A draft also produced Acme -HEADQUARTERED_IN-&gt; Berlin from “Acme’s Berlin headquarters”, a quote not in the chunk: rejected. Across 2,000 chunks the filter removed 6.4% of relations, 81% of them wrong.</p>',
      try: () => toggle('ev', 'Evidence must be quoted from the chunk', evid) + `<div class="pg-row">${button('go', 'Extract again', 'primary')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          unpin();
          k.rerun('ex', (t) => extract(t, 0));
        };
        k.ui.toggle('ev', (on) => {
          evid = on;
          go();
        });
        k.ui.click('go', go);
      },
      enter() {
        evid = true;
      },
      build(t) {
        st.show(t, 'ex', P_EX);
        extract(t, 1.6);
      },
    },
    {
      title: 'Entity resolution: normalise, block, score, then decide',
      body: '<p>Are two mentions the same real-world thing? <b>Normalise</b> (strip legal suffixes), <b>block</b> on a cheap key so you only compare likely pairs, <b>score</b> with several signals (Jaro-Winkler, embedding cosine, attribute agreement), then decide with thresholds: ≥ 0.92 auto-merge, ≤ 0.70 distinct, the grey zone goes to <b>LLM adjudication</b>. Cluster, keep aliases and a reversible merge log.</p><p>Four Acme mentions, one block, 6 pairs. Acme Corp ↔ Acme Ltd scores 0.95 on names alone, but the domains differ (−0.15 → 0.80) and the LLM finds a UK subsidiary. Result: 3 canonical nodes, 1 alias, 1 new relationship. Wrong merges are worse than duplicates.</p>',
      try: () => toggle('attr', 'Attribute rule: domains must agree', attr) + `<div class="pg-row">${button('go', 'Resolve again', 'primary')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          unpin();
          k.rerun('er', (t) => resolve(t, 0));
        };
        k.ui.toggle('attr', (on) => {
          attr = on;
          go();
        });
        k.ui.click('go', go);
      },
      enter() {
        attr = true;
      },
      build(t) {
        st.show(t, 'er', P_ER);
        resolve(t, 1.6);
      },
    },
    {
      title: 'Graph retrieval: seed with vectors, expand a bounded walk, rank',
      body: '<p>Vector search finds the right neighbourhood; graph traversal walks the streets from there. <b>Seed</b> entities, <b>expand</b> 1–2 hops on relevant relation types with <b>degree caps</b> and a node budget, <b>rank</b>, <b>serialise</b> facts with provenance, generate with citations. Text2Cypher needs read-only execution, <code>LIMIT</code>, timeouts and validation. Keep vector-only as the fallback.</p><p>“Which products are affected by the Globex acquisition?” Seeds Globex (0.91) and Acme (0.74); Acme is a hub (degree 1,840), so nothing beyond 1 hop from it. 6 facts + 2 chunks ≈ 900 tokens vs ~6,000 for top-12 chunks, which listed none of the products.</p>',
      try: () => seg('how5', 'Retrieval', [['graph', 'Seed + expand'], ['vector', 'Vector-only']], how5) + toggle('cap', 'Degree cap on hubs', capOn),
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          unpin();
          k.rerun('ret', (t) => retrieve(t, 0));
        };
        k.ui.seg('how5', (v) => {
          how5 = v as typeof how5;
          go();
        });
        k.ui.toggle('cap', (on) => {
          capOn = on;
          go();
        });
      },
      enter() {
        how5 = 'graph';
        capOn = true;
      },
      build(t) {
        st.show(t, 'ret', P_RET);
        retrieve(t, 1.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      tags.length = 0;
      how1 = 'graph';
      fixed = true;
      evid = true;
      attr = true;
      how5 = 'graph';
      capOn = true;
    },
  };
}

const script: TopicScript = {
  marks: ['Triples', 'Graph DB', 'Extraction', 'Resolution', 'Retrieval'],
  label:
    'A 3D model of knowledge graphs on a plinth: a supplier chain of triples walked as a path versus searched as documents; triples loaded into Neo4j with and without a unique constraint; a press release extracted through a schema and an evidence gate; four company mentions scored as towers between merge and distinct thresholds; and graph retrieval seeded by vectors and expanded with a degree cap on a hub',
  titleBlock: { title: 'KNOWLEDGE GRAPHS · THE GRAPH TABLE', drawing: 'DRAWING K.01 · GENAI.LEARN', scale: '1 CYLINDER = 1 ENTITY · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
