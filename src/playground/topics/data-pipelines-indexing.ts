// Data Pipelines & Indexing playground: "The catalogue room", one station per Learn section on one plinth.
// 1 an assembly line (change detection → fetch + parse → chunk → enrich → embed → upsert) with a DLQ and the nightly
//   reconciliation that finds what a webhook outage dropped;
// 2 a field of document hashes (most skipped), an old and a new chunk row diffed by hash, and the boundary shift of
//   fixed-size chunking, beside full-rebuild vs incremental token towers;
// 3 lineage from a wrong answer back to its source version, and an alias that flips between index versions;
// 4 blue-green re-embedding: dual-write, a green index filling by backfill, shadow reads, the alias cutover;
// 5 a synthetic-data funnel whose towers shrink filter by filter from 2,400 raw items to ~1,490.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Tone } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.62, zoom: 0.84, fx: 0, fy: -10 };
const P_INC: Pose = { az: -0.12, el: 0.64, zoom: 0.84, fx: 0, fy: 0 };
const P_VER: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_MIG: Pose = { az: -0.1, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_SYN: Pose = { az: -0.18, el: 0.56, zoom: 0.84, fx: 0, fy: 0, cy: 370 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE CATALOGUE ROOM · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const say = (els: SVGTextElement[], lines: string[], c?: Color) => {
    els.forEach((e, i) => (e.textContent = lines[i] ?? ''));
    els[0].style.fill = c ? `var(--${c})` : '';
  };
  const grow = (o: Prism, H: number) => {
    o.H = H;
    if (o.alpha > 0.01) clock.to(o, { h: H, duration: 0.6, ease: 'power2.inOut' });
  };

  /* ================= 1 · the pipeline ================= */
  const PY = -130;
  const src = m.box({ x: -470, y: PY, w: 50, d: 44, h: 30, look: 'doc', label: 'CONFLUENCE', sub: '48,000 PAGES', labelAt: 'front', spec: 'THE SOURCE: a Confluence space of 48,000 pages; ~1,200 page edits and ~40 deletions a day.' });
  const STG: [string, string, Tone, string][] = [
    ['WEBHOOK / CDC', 'CHANGE DETECTION', 'amber', 'CHANGE DETECTION: CDC from databases (Debezium create / update / delete events), webhooks or change APIs from SaaS sources, or scheduled crawls.'],
    ['FETCH + PARSE', '220 MS · 3,400 TOKENS', 'blue', 'FETCH + PARSE to clean text with structure; keep source id, URL, ACL groups, updated_at, language.'],
    ['CHUNK', '7 CHUNKS ≤ 512', 'cyan', 'CHUNK: structure-aware splitting with deterministic, versioned settings.'],
    ['ENRICH', 'OPTIONAL', 'grey', 'ENRICH (optional): contextual headers, summaries, entity tags.'],
    ['EMBED', '1 CALL · 90 MS', 'mag', 'EMBED in batches (e.g. 100–2,000 inputs per call), respecting rate limits, retrying with backoff.'],
  ];
  const stg = STG.map(([n, s, c, spec], i) => m.box({ x: -330 + i * 140, y: PY, w: 80, d: 60, h: i === 3 ? 20 : 30, tone: c, glass: i === 3 ? 0.35 : 1, look: 'none', label: n, sub: s, labelAt: i % 2 ? 'top' : 'front', spec }));
  const vdb = m.prism({ x: 400, y: PY, base: cyl(52), h: 44, tone: 'green', look: 'db', label: 'VECTOR INDEX', sub: 'UPSERT 7 · DELETE 1', labelAt: 'front', spec: 'UPSERT + DELETE: vectors with payload (doc id, chunk hash, ACL, versions); remove chunks no longer present.' });
  const chunks = Array.from({ length: 7 }, (_, i) => m.box({ x: -100 + i * 26, y: PY - 75, w: 18, d: 18, h: 12, tone: 'cyan', look: 'none', shadow: false, spec: `CHUNK ${i + 1} of page 8812 (≤ 512 tokens).` }));
  const dlq = m.box({ x: -190, y: 60, w: 90, d: 50, h: 20, tone: 'rose', look: 'queue', label: 'DLQ', sub: 'PER-STAGE FAILURES', labelAt: 'front', spec: 'EVERY STAGE is an idempotent, retryable queue consumer; what keeps failing lands in the DLQ.' });
  const recon = m.prism({ x: -440, y: 60, base: hex(40), h: 26, tone: 'blue', look: 'none', label: 'RECONCILIATION', sub: 'NIGHTLY 02:00', labelAt: 'front', spec: 'RECONCILIATION: a nightly full listing compares source ids vs index ids to catch missed events.' });
  const plC = card(k, m, { x: 240, y: 235, w: 440, h: 70, spec: 'Freshness SLO: change-to-searchable lag.' });
  const plL = rows(k, plC.g, -204, 28, 2, 22);
  const plT = m.trace([[-470, PY], [400, PY]]);
  const reT = m.trace([[-440, 60], [-440, 180], [400, 180], [400, PY]], { dashed: true });
  st.add('pl', [src, ...stg, vdb, ...chunks, dlq, recon], [plC], [plT, reT]);
  let outage = false;
  let missed = 0;
  function drawPl() {
    m.tone(stg[0], outage ? 'grey' : 'amber');
    say(plL, outage ? ['WEBHOOK OUTAGE', `${missed} events dropped overnight`] : ['p95 change-to-searchable 4.2 min (SLO 15 min)', 'embedding ≈ 4.1M tokens/day ≈ $0.08/day'], outage ? 'rose' : 'green');
  }
  function edit() {
    if (outage) {
      missed = 300;
      route([src, stg[0]], 'rose', 520, () => land(stg[0], 'rose', 10));
      drawPl();
      k.readout('WEBHOOK OUTAGE', '300 EVENTS DROPPED', 'THE INDEX QUIETLY GOES STALE', 'rose');
      return;
    }
    chunks.forEach((c) => m.toggle(false, c));
    route([src, stg[0], stg[1], stg[2]], 'amber', 560, () => {
      chunks.forEach((c, i) => clock.call(i * 0.08, () => m.toggle(true, c)));
      route([stg[2], stg[3], stg[4], vdb], 'mag', 560, () => land(vdb, 'green', 14));
    });
    k.readout('page_updated · PAGE 8812', '7 CHUNKS', 'FETCH 220 MS · EMBED 90 MS · UPSERT 7, DELETE 1', 'amber');
  }
  function reconcile() {
    route([recon, vdb], 'blue', 420, () => {
      land(vdb, 'amber', 14);
      route([recon, stg[1]], 'amber', 520);
      k.readout('02:00 RECONCILIATION', '300 RE-QUEUED', '296 PAGES NEWER THAN INDEXED · 4 DELETED PAGES STILL INDEXED', 'green');
      outage = false;
      missed = 0;
      drawPl();
    });
  }

  /* ================= 2 · incremental indexing ================= */
  const docs = Array.from({ length: 40 }, (_, i) => m.box({ x: -470 + (i % 8) * 38, y: -250 + Math.floor(i / 8) * 36, w: 26, d: 24, h: 14, tone: 'grey', look: 'none', shadow: false, spec: i === 13 ? 'A CHANGED DOCUMENT: its hash differs, so it is chunked again.' : 'UNCHANGED: same hash → skipped (no parse, no embed).' }));
  const docField = m.box({ x: -337, y: -178, w: 320, d: 190, h: 1, tone: 'blue', glass: 0.12, shadow: false, look: 'none', label: '200,000 DOCS', sub: 'DOCUMENT HASHES', labelAt: 'front', spec: 'DOCUMENT HASH = sha256(normalised text + parser / chunker / embed versions). Unchanged → skip entirely.' });
  const CXs = (i: number) => -60 + i * 62;
  const oldC = Array.from({ length: 6 }, (_, i) => m.box({ x: CXs(i), y: -150, w: 44, d: 40, h: 22, tone: 'grey', look: 'none', spec: `OLD CHUNK ${i + 1}: its hash, as stored by the record manager.` }));
  const newC = Array.from({ length: 6 }, (_, i) => m.box({ x: CXs(i), y: -40, w: 44, d: 40, h: 22, tone: 'grey', look: 'none', spec: `NEW CHUNK ${i + 1}: same hash → keep; new hash → embed + upsert.` }));
  const rowO = m.box({ x: CXs(0) - 50, y: -150, w: 4, d: 4, h: 1, shadow: false, look: 'none', label: 'OLD', labelAt: 'front', spec: 'OLD CHUNK SET of the changed doc.' });
  const rowN = m.box({ x: CXs(0) - 50, y: -40, w: 4, d: 4, h: 1, shadow: false, look: 'none', label: 'NEW', labelAt: 'front', spec: 'NEW CHUNK SET after re-chunking.' });
  const recMgr = m.prism({ x: 450, y: -240, base: cyl(42), h: 32, tone: 'cyan', look: 'db', label: 'RECORD MANAGER', sub: 'doc_id · doc_hash · chunk_ids', labelAt: 'front', spec: 'RECORD MANAGER: a small table of what is in the index (like LangChain RecordManager or the LlamaIndex docstore). Chunk ids = doc id + chunk hash.' });
  const TKS = 0.3; // height per million tokens
  const full = m.box({ x: 300, y: 80, w: 70, d: 70, h: 500 * TKS, tone: 'rose', look: 'none', label: '500M TOKENS', sub: 'FULL REBUILD · 9 H', spec: 'FULL REBUILD: 500M tokens embedded per night, 9 h.' });
  const incr = m.box({ x: 430, y: 80, w: 70, d: 70, h: 2, tone: 'green', look: 'none', label: '1.7M', sub: '3 MIN · ~300× LESS', labelAt: 'front', spec: 'INCREMENTAL: 4,050 × ~420 ≈ 1.7M tokens, 3 min.' });
  const inC = card(k, m, { x: -250, y: 235, w: 480, h: 92, spec: 'Nightly sync of 200,000 docs (avg 2,500 tokens, 6 chunks each).' });
  const inL = rows(k, inC.g, -224, 28, 3, 22);
  st.add('inc', [...docs, docField, ...oldC, ...newC, rowO, rowN, recMgr, full, incr], [inC]);
  let chunking: 'heading' | 'fixed' = 'heading';
  let inserted = false;
  function drawInc() {
    docs.forEach((d, i) => m.tone(d, i === 13 ? 'amber' : 'grey'));
    const changed = !inserted ? [] : chunking === 'heading' ? [0] : [0, 1, 2, 3, 4, 5];
    oldC.forEach((o, i) => m.tone(o, changed.includes(i) ? 'rose' : 'grey'));
    newC.forEach((o, i) => m.tone(o, changed.includes(i) ? 'green' : 'grey'));
    if (!inserted) say(inL, ['3,100 DOCS CHANGED (1.55%): THE REST SKIPPED', '18,600 chunks: 4,050 new, 14,550 unchanged', '3,950 stale chunks deleted (tombstones)'], 'green');
    else if (chunking === 'heading') say(inL, ['HEADING-BASED CHUNKING', 'one paragraph inserted: one chunk changes', 'the others keep their hash and their id'], 'green');
    else say(inL, ['FIXED-SIZE CHUNKING', 'every later boundary shifts: all hashes change', '~15,000 chunks changed instead of 4,050'], 'rose');
    k.readout(inserted ? 'PARAGRAPH INSERTED NEAR THE TOP' : 'HASH, THEN DIFF CHUNKS', inserted ? (chunking === 'heading' ? '1 OF 6 RE-EMBEDDED' : '6 OF 6 RE-EMBEDDED') : '~300× LESS', inserted ? 'BOUNDARY SHIFT' : '1.7M VS 500M TOKENS · 3 MIN VS 9 H', inserted && chunking === 'fixed' ? 'rose' : 'green');
  }
  function diff() {
    route([docs[13], recMgr], 'amber', 520, () => {
      oldC.forEach((o, i) => clock.call(i * 0.12, () => land(o, 'blue', 4)));
      newC.forEach((o, i) => clock.call(0.4 + i * 0.12, () => land(o, 'cyan', 4)));
    });
  }

  /* ================= 3 · data versioning ================= */
  const VY = -190;
  const trc = m.box({ x: -450, y: VY, w: 70, d: 50, h: 24, tone: 'rose', look: 'none', label: 'TRACE · 3 JUNE', sub: '“OVERDRAFT FEE £15”', labelAt: 'front', spec: 'THE AUDIT: why did the assistant say the overdraft fee was £15 on 3 June? (It is £12.) The trace records the retrieved chunk ids.' });
  const chk = m.box({ x: -250, y: VY, w: 70, d: 50, h: 24, tone: 'cyan', look: 'none', label: 'CHUNK PAYLOAD', sub: 'doc_id=fees-uk', spec: 'LINEAGE ON THE CHUNK: doc_id=fees-uk, doc_hash=9c1…, source_version=confluence:v41, parser=p2, index=kb_v9.' });
  const man = m.box({ x: -50, y: VY, w: 50, d: 44, h: 30, look: 'doc', label: 'MANIFEST kb_v9', sub: 'SNAPSHOT 2026-05-28', labelAt: 'front', spec: 'INDEX MANIFEST kb_v9: source snapshot 2026-05-28, chunker rec-512-64-v1, embed text-embedding-3-small.' });
  const v41 = m.box({ x: 150, y: VY, w: 50, d: 44, h: 30, look: 'doc', label: 'CONFLUENCE v41', sub: 'MAY · SAYS £15', spec: 'SOURCE VERSION v41 (May): said £15.' });
  const v42 = m.box({ x: 350, y: VY, w: 50, d: 44, h: 30, look: 'doc', label: 'v42 · 1 JUNE', sub: 'SAYS £12', labelAt: 'front', spec: 'SOURCE VERSION v42 (1 June): changed it to £12. Its incremental sync failed into the DLQ and was never replayed.' });
  const vDlq = m.box({ x: 350, y: -60, w: 90, d: 50, h: 18, tone: 'rose', look: 'queue', label: 'DLQ', sub: 'NEVER REPLAYED', labelAt: 'front', spec: 'THE FAILED SYNC for v42 sat in the DLQ. Fix: alert on DLQ age and a freshness SLO for “fee” pages.' });
  const AY = 120;
  const vApp = m.box({ x: -450, y: AY, w: 80, d: 60, h: 34, tone: 'blue', look: 'server', label: 'APP', sub: 'QUERIES kb_current', labelAt: 'front', spec: 'APPLICATIONS query the alias kb_current, never a version directly.' });
  const alias = m.prism({ x: -250, y: AY, base: hex(40), h: 26, tone: 'amber', look: 'none', label: 'kb_current', sub: 'ALIAS', labelAt: 'front', spec: 'THE ALIAS flips atomically after evals pass. Rollback = flip back.' });
  const kb11 = m.prism({ x: 0, y: AY, base: cyl(44), h: 36, tone: 'blue', look: 'db', label: 'kb_v11', labelAt: 'front', spec: 'INDEX VERSION kb_v11: kept for rollback and audits.' });
  const kb12 = m.prism({ x: 200, y: AY, base: cyl(44), h: 36, tone: 'green', look: 'db', label: 'kb_v12', labelAt: 'front', spec: 'INDEX VERSION kb_v12: a new build. A pipeline version change (chunker, embedder) means a new index version.' });
  const evalG = m.prism({ x: 400, y: AY, base: hex(36), h: 24, tone: 'green', look: 'none', label: 'EVAL GATE', sub: 'GOLDEN SET VERSION', labelAt: 'front', spec: 'EVAL DATA: the golden set version used to approve the index is versioned too.' });
  let cur: 'v11' | 'v12' = 'v11';
  const ptr = m.beam(() => [alias.x, alias.y, 30], () => (cur === 'v11' ? [kb11.x, kb11.y, 40] : [kb12.x, kb12.y, 40]), 'amber');
  m.beamStyle(ptr, { dash: 'solid', width: 3 });
  const vT = m.trace([[-450, VY], [350, VY]], { dashed: true });
  const aT = m.trace([[-450, AY], [-250, AY]]);
  st.add('ver', [trc, chk, man, v41, v42, vDlq, vApp, alias, kb11, kb12, evalG], [], [ptr, vT, aT]);
  function lineage() {
    route([trc, chk, man, v41], 'amber', 420, () => {
      land(v41, 'rose', 14);
      route([v42, vDlq], 'rose', 420, () => land(vDlq, 'rose', 12));
      k.readout('ANSWER IN 20 MINUTES', 'v41 SAID £15', 'v42 (£12) FAILED INTO THE DLQ AND WAS NEVER REPLAYED', 'rose');
    });
    k.readout('TRACE → CHUNK → MANIFEST → SOURCE', 'kb_v9', 'source_version=confluence:v41 · parser=p2', 'amber');
  }
  function flip(v: 'v11' | 'v12') {
    cur = v;
    m.tone(kb11, v === 'v11' ? 'blue' : 'grey');
    m.tone(kb12, v === 'v12' ? 'green' : 'grey');
    route([vApp, alias, v === 'v11' ? kb11 : kb12], 'amber', 560);
    if (v === 'v12') route([evalG, kb12], 'green', 420);
    k.readout('kb_current →', `kb_${v}`, v === 'v12' ? 'FLIPPED ATOMICALLY AFTER EVALS PASS' : 'ROLLBACK = FLIP BACK', v === 'v12' ? 'green' : 'amber');
  }

  /* ================= 4 · embedding migration ================= */
  const pipe = m.box({ x: -450, y: -80, w: 90, d: 60, h: 34, tone: 'blue', look: 'server', label: 'PIPELINE', sub: 'EVERY CHANGE', labelAt: 'front', spec: 'THE INGEST PIPELINE: during the migration it writes every change to both blue and green (dual-write).' });
  const blue = m.prism({ x: -150, y: -220, base: cyl(56), h: 50, tone: 'blue', look: 'db', label: 'BLUE', sub: '1536-D · 49 GB', labelAt: 'side', spec: 'BLUE: the old 1536-d index, 49 GB of vectors.' });
  const GH = 50;
  const green = m.prism({ x: -150, y: 80, base: cyl(56), h: GH, tone: 'green', look: 'db', label: 'GREEN', sub: '1024-D · ~32.8 GB', labelAt: 'side', spec: 'GREEN: a new collection, new dims (8M × 1024 × 4 B ≈ 32.8 GB raw + HNSW), tuned HNSW params.' });
  const mAlias = m.prism({ x: 170, y: -80, base: hex(40), h: 26, tone: 'amber', look: 'none', label: 'kb_current', sub: 'ALIAS + QUERY EMBEDDER', labelAt: 'front', spec: 'CUTOVER: flip the alias and the query embedding model at the same time. Query and document embeddings must come from the same model.' });
  const asker = m.box({ x: 420, y: -80, w: 56, d: 56, h: 30, look: 'person', label: 'QUERIES', labelAt: 'front', spec: 'LIVE QUERIES: during the shadow week, run against both and compare.' });
  const migC = card(k, m, { x: 320, y: 225, w: 400, h: 92, spec: 'Corpus: 8M chunks × 350 tokens = 2.8B tokens.' });
  const migH = rows(k, migC.g, -184, 28, 1, 22, 'pg-lbl')[0];
  const migL = rows(k, migC.g, -184, 54, 2, 22);
  const mT = m.trace([[-450, -80], [-300, -80], [-300, -220], [-150, -220]]);
  const mT2 = m.trace([[-300, -80], [-300, 80], [-150, 80]], { dashed: true });
  st.add('mig', [pipe, blue, green, mAlias, asker], [migC], [mT, mT2]);
  const STEPS: [string, string, string, string][] = [
    ['1 · EVALUATE FIRST', 'recall@10 0.81 → 0.88', 'on 500 golden queries, old vs new', 'no gain, no migration'],
    ['2 · CREATE GREEN', 'new collection, 1024-d', 'tuned HNSW params', 'empty for now'],
    ['3 · DUAL-WRITE', 'every change → blue AND green', 'so green never falls behind', 'during the backfill'],
    ['4 · BACKFILL', '2.8B tokens: $56 sync, ~$28 batch', '≈ 15.6 h at a 3M TPM limit', 'reuse chunk text, resumable'],
    ['5 · SHADOW READS', 'overlap@10 58% (different models)', 'green recall 0.88, 10% canary flat', 'compare on labelled sets'],
    ['6 · CUT OVER', 'flip the alias to green', 'and the query embedder with it', 'same model on both sides'],
    ['7 · KEEP BLUE', 'retained 14 days for rollback', 'then deleted', 'dual-write until then'],
  ];
  let mstep = 0;
  let oldQuery = false;
  function drawMig() {
    const [h, a, b, c] = STEPS[mstep];
    migH.textContent = h;
    say(migL, [a, b], mstep === 0 ? 'amber' : 'green');
    k.readout('BLUE-GREEN RE-EMBEDDING', h.split(' · ')[1], c, mstep === 6 ? 'green' : 'amber');
    m.toggle(mstep >= 1, green);
    grow(green, mstep < 3 ? 4 : GH);
    m.toggle(true, blue); // blue is kept for the rollback window
    m.tone(mAlias, mstep >= 5 ? 'green' : 'amber');
  }
  function query() {
    if (oldQuery && mstep >= 5) {
      route([asker, mAlias, green], 'rose', 560, () => land(green, 'rose', 16));
      k.readout('OLD QUERY EMBEDDER, GREEN INDEX', 'DIFFERENT SPACES', 'VECTORS FROM DIFFERENT MODELS CANNOT BE MIXED', 'rose');
      return;
    }
    if (mstep === 4) {
      route([asker, mAlias, blue], 'blue', 560);
      route([asker, mAlias, green], 'green', 560, () => land(green, 'green', 8));
      return;
    }
    route([asker, mAlias, mstep >= 5 ? green : blue], mstep >= 5 ? 'green' : 'blue', 560);
  }
  function mFlow() {
    if (mstep >= 2) route([pipe, blue], 'blue', 520);
    if (mstep >= 2) clock.call(0.2, () => route([pipe, green], 'green', 520));
    if (mstep === 3) {
      green.h = 4;
      clock.to(green, { h: GH, duration: 2.4, ease: 'none' });
      [0, 1, 2, 3].forEach((i) => clock.call(i * 0.5, () => route([blue, green], 'mag', 520)));
    }
    query();
  }

  /* ================= 5 · synthetic data ================= */
  const corpus = m.box({ x: -470, y: -120, w: 50, d: 44, h: 30, look: 'doc', label: '6,000 CHUNKS', sub: 'SAMPLED 1,200', labelAt: 'front', spec: 'STRATIFIED SAMPLE: 1,200 of 6,000 chunks, by 25 topic clusters, not only the first pages.' });
  const gen = m.box({ x: -330, y: -120, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'LLM', sub: '2 QUESTIONS EACH', spec: 'GENERATE with structured output: question, answer, evidence quote, type, difficulty; vary personas and phrasing.' });
  const FS: [string, number, string][] = [
    ['RAW', 0, 'RAW: 1,200 chunks × 2 questions = 2,400 items.'],
    ['SCHEMA', 60, 'SCHEMA + LENGTH CHECKS: −60 malformed, trivial or huge items.'],
    ['EVIDENCE', 210, 'EVIDENCE CHECK: −210 whose quote is not literally in the chunk.'],
    ['JUDGE', 190, 'ANSWERABILITY JUDGE: −190 not answerable from the source.'],
    ['ROUNDTRIP', 150, 'ROUNDTRIP RETRIEVAL: 1,640 pass; of 300 that fail, 150 kept as a labelled “hard” slice after human review, 150 dropped as ambiguous.'],
    ['DEDUPE', 220, 'DEDUPE at cos > 0.92: −220 near-duplicates.'],
    ['OVERLAP', 80, 'LEXICAL-OVERLAP CAP (≥ 70% of tokens copied): −80.'],
  ];
  const SK = 1 / 18; // height per item
  const fx = (i: number) => -190 + i * 104;
  const towers = FS.map(([n, , spec], i) => m.box({ x: fx(i), y: -120, w: 60, d: 60, h: 2400 * SK, tone: i === 6 ? 'green' : 'blue', look: 'none', label: n, sub: '', labelAt: i % 2 ? 'front' : 'top', spec }));
  const hard = m.box({ x: fx(4), y: 20, w: 50, d: 50, h: 150 * SK, tone: 'amber', look: 'none', label: 'HARD SLICE', sub: '150 KEPT', labelAt: 'front', spec: 'THE HARD SLICE: 150 roundtrip failures kept, after human review, as a labelled eval slice.' });
  const syC = card(k, m, { x: -240, y: 230, w: 460, h: 92, spec: 'Keep synthetic and real data labelled separately; validate conclusions on real queries.' });
  const syL = rows(k, syC.g, -214, 28, 3, 22);
  const syT = m.trace([[-470, -120], [fx(6), -120]]);
  st.add('syn', [corpus, gen, ...towers, hard], [syC], [syT]);
  const on = [true, true, true, true, true, true, true];
  const counts = () => {
    let n = 2400;
    return FS.map(([, cut], i) => (n -= on[i] ? cut : 0));
  };
  function drawSyn() {
    const c = counts();
    towers.forEach((o, i) => {
      grow(o, c[i] * SK);
      m.setLabel(o, FS[i][0], c[i].toLocaleString('en-US'));
      if (i > 0 && i < 6) m.tone(o, on[i] ? 'blue' : 'grey');
    });
    m.toggle(on[4], hard);
    const fin = c[6];
    const all = on.every(Boolean);
    say(syL, all ? ['FINAL: ~1,490 ITEMS', 'human spot-check of 150: 93% acceptable', '≈ 5.3M tokens ≈ $3–5 vs 40 hours of manual writing'] : [`${fin.toLocaleString('en-US')} ITEMS WITH A FILTER OFF`, 'the items it would have removed stay in', 'quality comes from the filters'], all ? 'green' : 'rose');
    k.readout('FILTERED DATASET', all ? '~1,490' : fin.toLocaleString('en-US'), all ? 'FROM 2,400 RAW' : 'FILTERS OFF: BAD ITEMS KEPT', all ? 'green' : 'rose');
  }
  function runFunnel() {
    route([corpus, gen, towers[0]], 'mag', 560, () =>
      towers.slice(1).forEach((o, i) =>
        clock.call(i * 0.25, () =>
          route([towers[i], o], 'blue', 520, () => {
            if (on[i + 1] && FS[i + 1][1]) m.burst(o.x, o.y, o.H + 6, 'rose', 6);
          }),
        ),
      ),
    );
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Data pipelines: CDC → parse → chunk → embed → upsert',
      body: '<p>A RAG index is a library catalogue; the pipeline is the librarian who notices new, changed and removed books. Stages: <b>change detection</b> (CDC, webhooks, change APIs, crawls), <b>fetch + parse</b> (keep ids, URL, ACLs, updated_at), <b>chunk</b> (versioned settings), optional <b>enrich</b>, <b>embed</b> in batches, <b>upsert + delete</b>. Every stage idempotent and retryable with queues and a DLQ, ACLs carried to the chunk, a freshness SLO, and a nightly <b>reconciliation</b>.</p><p>Confluence, 48,000 pages. Page 8812 changes: fetch 220 ms → 3,400 tokens → 7 chunks ≤ 512 → one embed call (90 ms) → upsert 7, delete 1. p95 4.2 min (SLO 15). A webhook outage dropped 300 events; at 02:00 reconciliation found 296 newer pages and 4 deleted ones and re-queued all 300.</p>',
      try: () =>
        toggle('out', 'Webhook outage', outage) +
        `<div class="pg-row">${button('edit', 'Edit page 8812', 'primary')}${button('recon', 'Run the 02:00 reconciliation')}</div>`,
      onTry() {
        k.ui.toggle('out', (v) => {
          k.finishBuild();
          outage = v;
          if (!v) missed = 0;
          drawPl();
        });
        k.ui.click('edit', () => {
          k.finishBuild();
          edit();
        });
        k.ui.click('recon', () => {
          k.finishBuild();
          reconcile();
          const box = k.ui.el<HTMLInputElement>('out');
          if (box) box.checked = false;
        });
      },
      enter() {
        outage = false;
        missed = 0;
      },
      build(t) {
        st.show(t, 'pl', HOME, true);
        m.drawTrace(t, 1.4, true, plT, reT);
        t.add(() => {
          drawPl();
          edit();
        }, 2);
      },
    },
    {
      title: 'Incremental indexing: content hashes, chunk diffs and tombstones',
      body: '<p>Don’t repaint the whole house because one window changed. <b>Normalise</b> (strip volatile bits), then <b>hash each document</b> (with the pipeline versions): unchanged → skip. For changed docs, <b>hash each chunk</b> and diff with the stored set: new → embed + upsert, gone → delete (tombstone), both → keep. Chunk ids from content hashes and a <b>record manager</b> make it idempotent. Fixed-size chunking shifts every later boundary; structure-aware chunking keeps most chunks stable.</p><p>200,000 docs nightly: 3,100 changed (1.55%). Their 18,600 chunks: 4,050 new, 14,550 unchanged, 3,950 stale deleted (fixed-size would have changed ~15,000). 1.7M tokens vs 500M: ~300× less, 3 min vs 9 h.</p>',
      try: () => seg('ck', 'Chunking', [['heading', 'Heading-based'], ['fixed', 'Fixed-size']], chunking) + `<div class="pg-row">${button('ins', 'Insert a paragraph near the top', 'primary')}${button('undo', 'Nightly sync')}</div>`,
      onTry() {
        k.ui.seg('ck', (v) => {
          k.finishBuild();
          chunking = v as typeof chunking;
          drawInc();
        });
        k.ui.click('ins', () => {
          k.finishBuild();
          inserted = true;
          drawInc();
          diff();
        });
        k.ui.click('undo', () => {
          k.finishBuild();
          inserted = false;
          drawInc();
          diff();
        });
      },
      enter() {
        chunking = 'heading';
        inserted = false;
      },
      build(t) {
        st.show(t, 'inc', P_INC);
        t.add(() => {
          drawInc();
          diff();
        }, 1.6);
        t.add(() => {
          inserted = true;
          drawInc();
          diff();
        }, 4);
        t.add(() => {
          chunking = 'fixed';
          k.ui.mark('ck', 'fixed');
          drawInc();
        }, 6);
      },
    },
    {
      title: 'Data versioning: manifests, lineage and index aliases',
      body: '<p>When an answer is wrong you need to know what the system knew at that moment and how it was built. Version source data, processing code, embeddings, the index and the eval set together; write a <b>manifest</b> per index build; put <b>lineage</b> on every chunk; serve through an <b>alias</b> (<code>kb_current</code>) that flips atomically from kb_v11 to kb_v12 after evals pass, and flips back to roll back.</p><p>An auditor asks why the assistant said the overdraft fee was £15 on 3 June (it is £12). Trace → chunk payload <code>source_version=confluence:v41, index=kb_v9</code> → manifest (snapshot 2026-05-28) → Confluence: v41 said £15; v42 (1 June) said £12, but its sync failed into the DLQ and was never replayed. Answered in 20 minutes, with evidence.</p>',
      try: () => seg('al', 'kb_current points to', [['v11', 'kb_v11'], ['v12', 'kb_v12']], cur) + `<div class="pg-row">${button('trace', 'Trace the £15 answer', 'primary')}</div>`,
      onTry() {
        k.ui.seg('al', (v) => {
          k.finishBuild();
          flip(v as typeof cur);
        });
        k.ui.click('trace', () => {
          k.finishBuild();
          lineage();
        });
      },
      enter() {
        cur = 'v11';
      },
      build(t) {
        st.show(t, 'ver', P_VER);
        m.drawTrace(t, 1.2, true, vT, aT);
        m.beamOn(t, 1.4, true, ptr);
        t.add(() => flip('v11'), 1.6);
        t.add(lineage, 2.6);
        t.add(() => {
          flip('v12');
          k.ui.mark('al', 'v12');
        }, 6.4);
      },
    },
    {
      title: 'Embedding migration: blue-green re-embedding',
      body: '<p>Changing the embedding model is changing the language of the catalogue: vectors from different models live in <b>different spaces</b> and cannot be mixed. Evaluate first (no gain, no migration); create a <b>green</b> index; <b>dual-write</b> so it never falls behind; <b>backfill</b> resumably (batch APIs ~50% cheaper); verify and run <b>shadow reads</b>; <b>cut over</b> by flipping the alias and the query embedder together; keep blue for a rollback window.</p><p>8M chunks × 350 tokens = 2.8B tokens, 1536-d → 1024-d, recall@10 0.81 → 0.88. $56 sync (~$28 batch); ≈ 15.6 h at 3M TPM; green ≈ 32.8 GB beside blue’s 49 GB. Shadow week: overlap@10 58%, recall 0.88, canary flat. Alias flipped; blue kept 14 days.</p>',
      try: () => toggle('oldq', 'Keep the old query embedder after cutover', oldQuery) + `<div class="pg-row">${button('next', 'Next step', 'primary')}${button('q', 'Send a query')}</div>`,
      onTry() {
        k.ui.toggle('oldq', (v) => {
          k.finishBuild();
          oldQuery = v;
          query();
        });
        k.ui.click('next', () => {
          k.finishBuild();
          mstep = (mstep + 1) % STEPS.length;
          drawMig();
          mFlow();
        });
        k.ui.click('q', () => {
          k.finishBuild();
          query();
        });
      },
      enter() {
        mstep = 0;
        oldQuery = false;
        green.H = 4;
      },
      build(t) {
        st.show(t, 'mig', P_MIG);
        m.drawTrace(t, 1.2, true, mT, mT2);
        [0, 2, 3, 4, 5].forEach((s, i) =>
          t.add(() => {
            mstep = s;
            drawMig();
            mFlow();
          }, 1.8 + i * 1.6),
        );
      },
    },
    {
      title: 'Synthetic data: generate Q&A, then filter hard',
      body: '<p>An LLM can write questions from your documents like a teacher writing an exam, but teachers write bad questions too, so <b>filter hard</b>. Sample chunks stratified by source and topic; generate with structured output (question, answer, verbatim evidence, type, difficulty) and varied personas. Then: schema checks, an <b>evidence check</b>, an <b>answerability judge</b>, <b>roundtrip retrieval</b>, <b>dedupe</b>, a lexical-overlap cap and a human spot-check.</p><p>6,000 chunks → 1,200 sampled (25 clusters) → 2,400 raw. −60 schema, −210 evidence, −190 judge; roundtrip: 1,640 pass, 150 of 300 failures kept as a “hard” slice; −220 dedupe, −80 overlap → ~1,490. Spot-check: 93% acceptable. ≈ $3–5.</p>',
      try: () =>
        toggle('f2', 'Evidence check', on[2]) +
        toggle('f3', 'Answerability judge', on[3]) +
        toggle('f4', 'Roundtrip retrieval', on[4]) +
        toggle('f5', 'Dedupe (cos > 0.92)', on[5]) +
        `<div class="pg-row">${button('run', 'Run the funnel', 'primary')}</div>`,
      onTry() {
        [2, 3, 4, 5].forEach((i) =>
          k.ui.toggle(`f${i}`, (v) => {
            k.finishBuild();
            on[i] = v;
            drawSyn();
          }),
        );
        k.ui.click('run', () => {
          k.finishBuild();
          runFunnel();
        });
      },
      enter() {
        on.fill(true);
        towers.forEach((o) => (o.H = 2400 * SK));
      },
      build(t) {
        st.show(t, 'syn', P_SYN);
        m.drawTrace(t, 1.2, true, syT);
        t.add(() => {
          drawSyn();
          runFunnel();
        }, 1.8);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      outage = false;
      missed = 0;
      chunking = 'heading';
      inserted = false;
      cur = 'v11';
      mstep = 0;
      oldQuery = false;
      on.fill(true);
    },
  };
}

const script: TopicScript = {
  marks: ['Pipelines', 'Incremental', 'Versioning', 'Re-embedding', 'Synthetic data'],
  label:
    'A 3D model of data pipelines and indexing on a plinth: an assembly line from a Confluence source through change detection, parsing, chunking, enrichment and embedding into a vector index, with a DLQ and nightly reconciliation; a field of document hashes and old and new chunk rows diffed by hash beside full-rebuild and incremental token towers; lineage from a wrong answer to its source version and an alias over two index versions; blue and green indexes with dual-write and an alias cutover; and a synthetic-data funnel of shrinking towers',
  titleBlock: { title: 'DATA PIPELINES · THE CATALOGUE ROOM', drawing: 'DRAWING P.01 · GENAI.LEARN', scale: '1 PACKET = 1 EVENT · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
