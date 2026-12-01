// LlamaIndex playground: "The librarian's desk", one station per Learn section on one plinth.
// 1 38 policy PDFs cut into ~520 nodes, filed in a VectorStoreIndex, and a query engine vs a chat engine that condenses
// the follow-up “And contractors?”; 2 a nightly IngestionPipeline line (parsers → extractors → embedding → Qdrant) with a
// docstore ledger that re-processes only what changed; 3 a corrective-RAG Workflow whose steps fire on typed events,
// with a RetryEvent loop bounded by ctx.store, beside a FunctionAgent with QueryEngineTools.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Tag, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_ING: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_WF: Pose = { az: -0.18, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE LIBRARIAN’S DESK · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => (Array.isArray(s) ? s : R(s))), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const tags: Tag[] = [];
  const pin = (x: number, y: number, z: number, s: string, c?: Color) => tags.push(m.tag(x, y, z, s, c));
  const unpin = () => tags.splice(0).forEach((t) => m.untag(t));
  /** raise a tower to a new height now (grows or shrinks) */
  const grow = (o: Prism, h: number) => {
    o.H = h;
    m.toggle(true, o);
    if (o.h > h) clock.to(o, { h, duration: 0.6, ease: 'power3.out' });
  };

  /* ================= 1 · documents, nodes, index, query and chat engines ================= */
  const docs = m.box({ x: -460, y: -170, w: 64, d: 56, h: 30, look: 'doc', label: 'DOCUMENTS', sub: '38 POLICY PDFS', spec: 'DOCUMENTS: 38 policy PDFs (≈ 420K tokens), each with metadata and a stable doc_id.' });
  const splitter = m.box({ x: -270, y: -170, w: 120, d: 70, h: 26, tone: 'blue', look: 'none', label: 'SPLITTER', sub: '1,024 TOK · 200 OVERLAP', spec: 'THE DEFAULT SENTENCE SPLITTER: 1,024-token chunks with 200 overlap (Settings.chunk_size / chunk_overlap).' });
  const nodesP = m.plane({ x: -60, y: -170, kind: 'floor', spec: '~520 TextNodes: chunks with metadata and relationships (source doc, prev / next).' });
  for (let i = 0; i < 520; i++) k.mk('rect', { x: (i % 26) * 7 - 91, y: Math.floor(i / 26) * 5.5 - 55, width: 5, height: 3.6, fill: 'var(--blue)', opacity: 0.6 }, nodesP.g);
  txt(k, nodesP.g, -91, 72, '~520 NODES', 'pg-lbl-s').style.fontSize = '15px';
  const index = m.prism({ x: 180, y: -170, base: cyl(56), h: 50, tone: 'cyan', look: 'db', label: 'VECTORSTOREINDEX', sub: 'text-embedding-3-small', spec: 'VectorStoreIndex: embeds the nodes. 420K × 1.2 (overlap) ≈ 504K tokens × $0.02/1M ≈ $0.01 (illustrative price).' });
  const user = m.box({ x: -470, y: 130, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE USER asks, then follows up.' });
  const condense = m.prism({ x: -280, y: 130, base: hex(44), h: 28, tone: 'mag', look: 'none', label: 'CONDENSE', sub: 'CHAT MEMORY', labelAt: 'front', spec: 'CHAT ENGINE (condense_plus_context): query engine + memory; it rewrites a follow-up into a standalone question.' });
  const TX = [-60, 20, 100];
  const towers = TX.map((x) => m.box({ x, y: 140, w: 60, d: 60, h: 10, tone: 'cyan', look: 'none', labelAt: 'below', spec: 'A RETRIEVED NODE and its similarity score (as_retriever(similarity_top_k)).' }));
  const synth = m.box({ x: 340, y: 120, w: 110, d: 84, h: 38, tone: 'mag', look: 'robot', label: 'SYNTHESISER', sub: 'compact · 1 LLM CALL', spec: 'RESPONSE SYNTHESISER: compact (default) packs chunks into few LLM calls; refine makes one call per chunk; tree_summarize builds a hierarchy; no_text only retrieves.' });
  const idxT = m.trace([[-460, -110], [180, -110]], { dashed: true });
  st.add('core', [docs, splitter, index, user, condense, ...towers, synth], [nodesP], [idxT]);
  type Q = 'q' | 'fq' | 'fc';
  let q: Q = 'fc';
  const QS: Record<Q, [string, [number, string][], Color, string, string]> = {
    q: ['“How many weeks of parental leave do employees get?”', [[0.83, ''], [0.79, ''], [0.62, '']], 'green', '“16 weeks paid”', 'source_nodes → Leave-Policy-2026.pdf p.4'],
    fq: ['“And contractors?” → QUERY ENGINE (STATELESS)', [[0.58, 'BEST']], 'rose', 'GENERIC “CONTRACTOR” CHUNKS', 'ANSWERS OFF-TOPIC'],
    fc: ['“…do contractors get?” (CONDENSED)', [[0.81, 'p.12']], 'green', '“Contractors are not eligible for paid parental leave.”', 'Contractor-Handbook.pdf p.12'],
  };
  function ask(t: gsap.core.Timeline, at: number, which: Q) {
    const [ques, hits, c, ans, src] = QS[which];
    t.add(() => {
      unpin();
      q = which;
      towers.forEach((o) => {
        m.setLabel(o, '', '');
        m.tone(o, 'cyan');
      });
      m.tone(condense, which === 'fc' ? 'mag' : 'grey');
      pin(user.x, user.y, 80, ques, 'amber');
      if (which === 'fc') route([user, condense, index], 'amber', 600, () => land(index, 'cyan'));
      else route([user, index], 'amber', 600, () => land(index, 'cyan'));
      k.readout(which === 'q' ? 'QUERY ENGINE' : which === 'fq' ? 'QUERY ENGINE · NO MEMORY' : 'CHAT ENGINE · condense_plus_context', 'RETRIEVE', which === 'fc' ? 'THE FOLLOW-UP IS REWRITTEN INTO A STANDALONE QUESTION' : 'RETRIEVER + RESPONSE SYNTHESISER');
    }, at);
    t.add(() => {
      towers.forEach((o, i) => {
        const h = hits[i];
        if (!h) return m.toggle(false, o);
        grow(o, h[0] * 110);
        m.setLabel(o, h[0].toFixed(2), h[1]);
        m.tone(o, c === 'rose' ? 'amber' : 'cyan');
        route([index, o], 'cyan', 640);
      });
    }, at + 1.4);
    t.add(() => {
      towers.forEach((o, i) => hits[i] && route([o, synth], c, 600));
      k.readout('SYNTHESISE · compact', '1 LLM CALL', 'response + source_nodes', c);
    }, at + 2.6);
    t.add(() => {
      route([synth, user], c, 520, () => land(user, c, 12));
      pin(synth.x, synth.y, 90, ans, c);
      k.readout(which === 'fq' ? 'BEST SCORE 0.58' : 'ANSWER WITH CITATION', which === 'fq' ? 'OFF-TOPIC' : 'GROUNDED', src, c);
    }, at + 3.6);
  }

  /* ================= 2 · ingestion pipeline ================= */
  const STN: [string, string, number][] = [
    ['MARKDOWN', 'NODE PARSER', -310],
    ['SPLITTER', '512 / 64', -170],
    ['TITLE', 'EXTRACTOR', -30],
    ['QUESTIONS', '×3 · EXTRACTOR', 110],
    ['EMBED', 'OpenAIEmbedding', 250],
  ];
  const pile = m.box({ x: -470, y: -110, w: 64, d: 56, h: 30, look: 'doc', label: 'DOCS', sub: '5,000 MD PAGES', spec: 'NIGHTLY DOCS SYNC: 5,000 Markdown pages, ~6 nodes each = 30,000 nodes.' });
  const stn = STN.map(([n, s, x], i) =>
    m.box({ x, y: -110, w: 100, d: 70, h: 26 + (i % 2) * 6, tone: i < 2 ? 'blue' : i < 4 ? 'mag' : 'cyan', look: 'none', label: n, sub: s, labelAt: i % 2 ? 'front' : 'top', spec: `TRANSFORMATION ${i + 1} of the IngestionPipeline: ${n.toLowerCase()} (${s}).` }),
  );
  const qdrant = m.prism({ x: 430, y: -110, base: cyl(52), h: 46, tone: 'cyan', look: 'db', label: 'QDRANT', sub: 'VECTORS', spec: 'THE VECTOR DB: in production open it with VectorStoreIndex.from_vector_store.' });
  const ledger = m.prism({ x: -330, y: 150, base: cyl(50), h: 40, tone: 'amber', look: 'db', label: 'DOCSTORE', sub: 'REDIS · HASHES', labelAt: 'front', spec: 'THE LEDGER: a persisted docstore with docstore_strategy UPSERTS_AND_DELETE compares document hashes, so tomorrow only what changed runs.' });
  const belt = m.trace([[-470, -110], [430, -110]]);
  const diffT = m.trace([[-330, 150], [430, 150], [430, -110]], { dashed: true, color: 'rose' });
  st.add('ing', [pile, ...stn, qdrant, ledger], [], [belt, diffT]);
  let night2 = false;
  let qa = true;
  function ingest(t: gsap.core.Timeline, at: number, n2 = night2) {
    t.add(() => {
      unpin();
      m.toggle(qa, stn[3]);
      route([pile, ledger], 'amber', 600, () => land(ledger, 'amber'));
      k.readout(n2 ? 'NIGHT 2 · COMPARE HASHES' : 'FIRST RUN', n2 ? '120 EDITED · 15 DELETED' : '30,000 NODES', n2 ? 'ONLY CHANGED DOCS ARE RE-PROCESSED' : 'EVERY DOCUMENT GOES DOWN THE LINE', 'amber');
    }, at);
    const stops = [pile, ...stn.filter((_, i) => qa || i !== 3), qdrant];
    const n = n2 ? 2 : 7;
    for (let i = 0; i < n; i++) t.add(() => route(stops, i % 2 ? 'blue' : 'cyan', 700, () => land(qdrant, 'cyan', 6)), at + 1.2 + i * 0.35);
    if (n2)
      t.add(() => {
        m.drawTrace(clock.timeline(), 0, true, diffT);
        route([ledger, [430, 150, 7, 0], qdrant], 'rose', 600, () => land(qdrant, 'rose', 14));
        pin(qdrant.x, qdrant.y, 80, '15 DELETED DOCS’ NODES REMOVED', 'rose');
      }, at + 2.4);
    t.add(
      () => {
        if (n2) k.readout('NIGHT 2 · ≈ 720 NODES', '~1.5 MIN', 'DOWN FROM ~50 MIN · UPSERTS_AND_DELETE', 'green');
        else k.readout('FIRST RUN · 30,000 NODES', '~50 MIN', 'EXTRACTORS ≈ 18M TOKENS ≈ $2.70 (ILLUSTRATIVE $0.15/1M)', 'amber');
      },
      at + 1.2 + n * 0.35 + 2,
    );
    t.add(() => pin(stn[3].x, 40, 0, qa ? 'recall@5 0.86' : 'recall@5 0.78', qa ? 'green' : 'amber'), at + 1.2 + n * 0.35 + 3);
  }

  /* ================= 3 · Workflows and agents ================= */
  const wUser = m.box({ x: -470, y: -150, w: 56, d: 56, h: 30, look: 'person', label: 'USER', spec: '“Can I expense a home-office chair?”' });
  const STEP: [string, string, number][] = [
    ['RETRIEVE', 'Start → Retrieved', -260],
    ['ANSWER', 'Retrieved → Answer', 0],
    ['CHECK', 'Answer → Stop | Retry', 260],
  ];
  const steps = STEP.map(([n, s, x]) => m.box({ x, y: -150, w: 120, d: 76, h: 32, tone: 'blue', look: 'none', label: n, sub: s, spec: `@step ${n.toLowerCase()}: accepts one event type and returns another (${s}). A union return type makes a branch.` }));
  const out = m.prism({ x: 460, y: -150, base: hex(34), h: 16, tone: 'green', look: 'none', label: 'StopEvent', spec: 'StopEvent(result=…) ends the run.' });
  const ctxS = m.box({ x: 460, y: 10, w: 90, d: 70, h: 26, tone: 'amber', look: 'none', label: 'ctx.store', sub: 'attempts = 0', labelAt: 'front', spec: 'Context: per-run state. await ctx.store.get("attempts", default=0) / set, used to bound retries.' });
  const retryT = m.trace([[260, -150], [260, -50], [-260, -50], [-260, -150]], { dashed: true, color: 'rose' });
  const fa = m.box({ x: -330, y: 170, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'FUNCTIONAGENT', labelAt: 'front', spec: 'FunctionAgent(tools=[...], llm=..., system_prompt=...) runs a tool-calling loop; Context(agent) keeps conversation memory.' });
  const TOOLS: [string, number, boolean][] = [
    ['hr_policies', -90, true],
    ['it_policies', 90, true],
    ['create_ticket', 260, false],
  ];
  const aTools = TOOLS.map(([n, x, qe]) =>
    qe
      ? m.prism({ x, y: 170, base: cyl(40), h: 34, tone: 'cyan', look: 'db', label: n, sub: 'QueryEngineTool', labelAt: 'front', spec: `QueryEngineTool over the ${n} index: an index becomes an agent tool.` })
      : m.box({ x, y: 170, w: 110, d: 60, h: 24, tone: 'green', look: 'none', label: n, sub: 'PLAIN FUNCTION', labelAt: 'front', spec: 'A PLAIN PYTHON FUNCTION becomes a tool via its docstring and type hints.' }),
  );
  st.add('wf', [wUser, ...steps, out, ctxS, fa, ...aTools], [], [retryT]);
  let mode3: 'wf' | 'agent' = 'wf';
  function runWf(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.setLabel(ctxS, 'ctx.store', 'attempts = 0');
      steps.forEach((o) => m.tone(o, 'blue'));
      route([wUser, steps[0]], 'amber', 600, () => land(steps[0], 'amber'));
      k.readout('StartEvent', 'ATTEMPT 1', 'STEPS FIRE ON THE EVENT TYPE THEY ACCEPT', 'amber');
    }, at);
    t.add(() => {
      pin(steps[0].x, -85, 0, 'travel-policy.pdf · best 0.61', 'amber');
      route([steps[0], steps[1]], 'cyan', 600);
    }, at + 1.2);
    t.add(() => route([steps[1], steps[2]], 'mag', 600), at + 2.2);
    t.add(() => {
      m.tone(steps[2], 'rose');
      land(steps[2], 'rose', 14);
      route([steps[2], ctxS], 'amber', 600, () => m.setLabel(ctxS, 'ctx.store', 'attempts = 1'));
      k.readout('GROUNDEDNESS CHECK FAILS', 'RetryEvent', 'stream_events(): “Refining search…”', 'rose');
    }, at + 3.2);
    t.add(() => {
      unpin();
      m.drawTrace(clock.timeline(), 0, true, retryT);
      route([steps[2], [260, -50, 7, 0], [-260, -50, 7, 0], steps[0]], 'rose', 560);
      pin(steps[0].x, -85, 0, '“home office equipment reimbursement policy”', 'rose');
    }, at + 4.2);
    t.add(() => {
      unpin();
      m.tone(steps[2], 'blue');
      pin(steps[0].x, -85, 0, 'equipment-policy.pdf p.3 · 0.86', 'green');
      route([steps[0], steps[1], steps[2]], 'cyan', 600);
    }, at + 6.2);
    t.add(() => {
      m.tone(steps[2], 'green');
      route([steps[2], out], 'green', 600, () => land(out, 'green', 14));
      k.readout('StopEvent · PASSED', '4.1 S', '2 RETRIEVALS · 3 LLM CALLS', 'green');
    }, at + 7.6);
  }
  function runAgent(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      pin(fa.x, fa.y, 90, '“My laptop is broken and I’m on leave, who pays?”', 'amber');
      k.readout('FunctionAgent', 'TOOL-CALLING LOOP', 'QueryEngineTools for hr_policies and it_policies + create_ticket', 'mag');
    }, at);
    t.add(() => {
      route([fa, aTools[0]], 'cyan', 560, () => route([aTools[0], fa], 'cyan', 560));
      route([fa, aTools[1]], 'cyan', 560, () => route([aTools[1], fa], 'cyan', 560));
      k.readout('CALLS BOTH QUERY TOOLS', 'hr_policies + it_policies', 'AN INDEX IS JUST ANOTHER TOOL', 'cyan');
    }, at + 1.2);
    t.add(() => {
      route([fa, aTools[2]], 'green', 560, () => land(aTools[2], 'green', 12));
      k.readout('THEN OFFERS', 'create_ticket', 'PLAIN PYTHON FUNCTIONS BECOME TOOLS', 'green');
    }, at + 3.6);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Documents become nodes, nodes become an index, an engine answers',
      body: '<p>LlamaIndex is a librarian: it cuts documents into index cards (<b>nodes</b>), files them in a catalogue (an <b>index</b>), and gives you a reference desk. <code>Settings</code> holds the defaults (llm, embed_model, chunk_size). A <b>query engine</b> = retriever + response synthesiser, stateless and one-shot; a <b>chat engine</b> adds memory, and <code>condense_plus_context</code> rewrites follow-ups.</p><p>38 policy PDFs → ~520 nodes. “Parental leave?” → top-3 at 0.83, 0.79, 0.62 → 1 LLM call → “16 weeks paid”. Then “And contractors?”: the query engine’s best is 0.58; the chat engine condenses it and hits 0.81.</p>',
      try: () => seg('q', 'Question', [['q', 'Parental leave?'], ['fq', 'Follow-up · query engine'], ['fc', 'Follow-up · chat engine']], q),
      onTry() {
        k.ui.seg('q', (v) => {
          k.finishBuild();
          m.clear();
          unpin();
          k.rerun('core', (t) => ask(t, 0, v as Q));
        });
      },
      enter() {
        q = 'fc';
      },
      build(t) {
        st.show(t, 'core', HOME, true);
        m.drawTrace(t, 1.4, true, idxT);
        t.add(() => route([docs, splitter, index], 'blue', 520, () => land(index, 'cyan', 14)), 1.8);
        ask(t, 3.4, 'q');
        ask(t, 8.2, 'fc');
      },
    },
    {
      title: 'An ingestion pipeline with a ledger only re-processes what changed',
      body: '<p>Ingestion is a factory line: an <code>IngestionPipeline</code> runs ordered transformations (node parsers → metadata extractors → embedding). A persisted <b>docstore</b> + stable doc ids + a <code>docstore_strategy</code> make it incremental: <code>UPSERTS_AND_DELETE</code> re-processes changed hashes and deletes vanished documents.</p><p>Nightly sync of 5,000 pages (30,000 nodes): the first run takes ~50 min. Night 2, 120 pages edited and 15 deleted: ≈ 720 nodes re-processed, ~1.5 min. “Questions this chunk answers” metadata lifted recall@5 from 0.78 to 0.86.</p>',
      try: () => seg('run', 'Run', [['first', 'First run'], ['night2', 'Night 2']], night2 ? 'night2' : 'first') + toggle('qa', 'QuestionsAnsweredExtractor', qa),
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          unpin();
          k.rerun('ing', (t) => ingest(t, 0));
        };
        k.ui.seg('run', (v) => {
          night2 = v === 'night2';
          go();
        });
        k.ui.toggle('qa', (on) => {
          qa = on;
          go();
        });
      },
      enter() {
        night2 = false;
        qa = true;
      },
      build(t) {
        st.show(t, 'ing', P_ING);
        m.drawTrace(t, 1.2, true, belt);
        ingest(t, 1.6);
        ingest(t, 9, true);
      },
    },
    {
      title: 'Workflows: steps fire on typed events; agents turn indexes into tools',
      body: '<p>A Workflow is a relay race: each <code>@step</code> starts only when it receives the event type it accepts and emits another, so the graph emerges from type annotations. <code>StartEvent</code> begins, <code>StopEvent</code> ends, <code>ctx.store</code> holds per-run state that bounds retries, and <code>stream_events()</code> shows progress.</p><p>Corrective RAG on “Can I expense a home-office chair?”: attempt 1 hits travel-policy (0.61) and fails the check; a <code>RetryEvent</code> rewrites the query; attempt 2 hits equipment-policy p.3 (0.86). 2 retrievals, 3 LLM calls, 4.1 s. Pick LlamaIndex for the data layer, LangGraph for checkpointed control flow.</p>',
      try: () => seg('m3', 'Run', [['wf', 'Corrective Workflow'], ['agent', 'FunctionAgent']], mode3) + `<div class="pg-row">${button('go', 'Run again', 'primary')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          unpin();
          k.rerun('wf', (t) => (mode3 === 'wf' ? runWf(t, 0) : runAgent(t, 0)));
        };
        k.ui.seg('m3', (v) => {
          mode3 = v as typeof mode3;
          go();
        });
        k.ui.click('go', go);
      },
      enter() {
        mode3 = 'wf';
      },
      build(t) {
        st.show(t, 'wf', P_WF);
        runWf(t, 1.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      tags.length = 0;
      q = 'fc';
      night2 = false;
      qa = true;
      mode3 = 'wf';
    },
  };
}

const script: TopicScript = {
  marks: ['Index & engines', 'Ingestion', 'Workflows'],
  label:
    'A 3D model of LlamaIndex on a plinth: policy documents split into nodes and filed in a vector index, answered by a query engine or a chat engine that condenses follow-ups; an ingestion line of parsers, extractors and an embedder with a docstore ledger feeding Qdrant; and an event-driven corrective workflow with a retry loop beside a function agent and its tools',
  titleBlock: { title: 'LLAMAINDEX · THE LIBRARIAN’S DESK', drawing: 'DRAWING L.03 · GENAI.LEARN', scale: '1 PACKET = 1 EVENT · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
