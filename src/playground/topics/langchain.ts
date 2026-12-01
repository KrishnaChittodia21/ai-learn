// LangChain playground: "The adapter", one station per Learn section on one plinth.
// 1 a universal chat-model socket between your code and two provider plugs, beside the v1 package stack;
// 2 a prompt template rendering four message tiles, a model and a parser filling a typed row, with a reject bin;
// 3 LCEL bricks: RunnablePassthrough.assign with two parallel branches, retry and fallback, and batch lanes;
// 4 the createAgent loop: model, two tools, a human-in-the-loop gate, a checkpointer and call-limit middleware;
// 5 the RAG assembly line: pages → splitter → chunks → embeddings → store → retriever → numbered towers → model;
// 6 LangSmith: span bars of a traced run, a dataset feeding evaluate(), score towers, a CI gate and a cache.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Tag, type Tone, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_TPL: Pose = { az: -0.2, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_LCEL: Pose = { az: -0.12, el: 0.64, zoom: 0.84, fx: 0, fy: 0 };
const P_AGENT: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_RAG: Pose = { az: -0.1, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_LS: Pose = { az: -0.18, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE ADAPTER · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => (Array.isArray(s) ? s : R(s))), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const lines = (els: SVGTextElement[], ls: string[], c?: Color) =>
    els.forEach((e, i) => {
      e.textContent = ls[i] ?? '';
      e.style.fill = i === 0 && c ? `var(--${c})` : '';
    });
  const tags: Tag[] = [];
  const pin = (x: number, y: number, z: number, s: string, c?: Color) => tags.push(m.tag(x, y, z, s, c));
  const unpin = () => tags.splice(0).forEach((t) => m.untag(t));

  /* ================= 1 · packages, chat models, initChatModel ================= */
  const PKG: [string, string, Tone][] = [
    ['TEXTSPLITTERS · COMMUNITY · CLASSIC', 'splitters, loaders and legacy chains', 'grey'],
    ['PROVIDER PACKAGES', '@langchain/openai, @langchain/anthropic, …: chat models and embeddings', 'cyan'],
    ['@langchain/core', 'messages, prompts, runnables, output parsers, base interfaces', 'blue'],
    ['langchain', 'createAgent, initChatModel, tool, middleware', 'mag'],
  ];
  const pkgs = PKG.map(([n, spec, c], i) => m.box({ x: -430, y: -150, z0: i * 17, w: 150, d: 110, h: 14, tone: c, shadow: i === 0, look: 'none', label: n, labelAt: 'side', spec: `${n}: ${spec}.` }));
  const app = m.box({ x: -330, y: 140, w: 90, d: 70, h: 30, tone: 'grey', look: 'server', label: 'YOUR CODE', sub: 'model.invoke(messages)', labelAt: 'front', spec: 'YOUR CODE calls the same methods whichever model is plugged in.' });
  const socket = m.prism({ x: -20, y: 40, base: hex(64), h: 40, tone: 'mag', look: 'none', label: 'CHAT MODEL', sub: 'ONE SOCKET', spec: 'EVERY CHAT MODEL exposes invoke, stream, batch, bindTools and withStructuredOutput.' });
  const PROV: [string, string, number][] = [
    ['OPENAI', 'gpt-5-mini', -170],
    ['ANTHROPIC', 'claude-sonnet-5-5', 90],
  ];
  const provs = PROV.map(([n, sub, y]) => m.box({ x: 320, y, w: 120, d: 80, h: 34, tone: 'grey', look: 'server', label: n, sub, spec: `${n} ${sub}: its own request, tool-call and streaming formats, hidden behind the same socket.` }));
  const cords = PROV.map(([, , y]) => m.trace([[-20, 40], [150, 40], [150, y], [260, y]]));
  const envC = card(k, m, { x: 230, y: 250, w: 480, h: 70, spec: 'CONFIGURATION, not code: initChatModel builds the model from a provider:model string.' });
  const envL = rows(k, envC.g, -224, 28, 2, 22);
  envL[0].classList.add('pg-note-k');
  st.add('adapter', [...pkgs, app, socket, ...provs], [envC], cords);
  let prov = 0;
  function plug(i: number) {
    prov = i;
    provs.forEach((p, j) => {
      m.tone(p, j === i ? 'green' : 'grey');
      clock.to(p, { lift: j === i ? 8 : 0, duration: 0.3 });
    });
    const tl = clock.timeline();
    m.tube(tl, 0, false, cords[1 - i]);
    m.tube(tl, 0, true, cords[i]);
    lines(envL, [`LLM_MODEL=${i ? 'anthropic:claude-sonnet-5-5' : 'openai:gpt-5-mini'}`, 'initChatModel(process.env.LLM_MODEL): a config change'], 'green');
  }
  function invoke(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      route([app, socket, provs[prov]], 'amber', 560, () => land(provs[prov], 'green', 10));
    }, at);
    t.add(() => {
      route([provs[prov], socket, app], 'green', 560, () => land(app, 'green', 12));
      pin(app.x, app.y, 80, 'AIMessage · usage 1214 in · 31 out', 'green');
      k.readout('usage_metadata', '1,245 TOKENS', '1214 × $3/1M + 31 × $15/1M ≈ $0.0041 · SAME SHAPE FOR EVERY PROVIDER', 'green');
    }, at + 1.8);
  }

  /* ================= 2 · templates and parsers ================= */
  const tplC = card(k, m, { x: -290, y: -190, w: 500, h: 120, spec: 'ChatPromptTemplate.fromMessages: {product} and {today} are partial-filled at startup; history is a MessagesPlaceholder.' });
  txt(k, tplC.g, -234, 28, 'TEMPLATE', 'pg-lbl');
  const tplL = rows(k, tplC.g, -234, 54, 3, 22);
  const msgs = ['SYSTEM', 'HISTORY 1', 'HISTORY 2', 'HUMAN'].map((n, i) => m.box({ x: -300, y: 120, z0: i * 13, w: 130, d: 90, h: 11, tone: i === 0 ? 'blue' : i === 3 ? 'amber' : 'cyan', shadow: i === 0, look: 'none', label: i === 3 ? '4 MESSAGES' : undefined, spec: `RENDERED MESSAGE: ${n.toLowerCase()}.` }));
  const tModel = m.box({ x: -40, y: 60, w: 80, d: 80, h: 36, tone: 'mag', look: 'robot', label: 'MODEL', labelAt: 'front', spec: 'THE MODEL replies.' });
  const parser = m.box({ x: 180, y: 60, w: 120, d: 80, h: 28, tone: 'green', look: 'none', label: 'PARSER', sub: 'withStructuredOutput(Triage)', spec: 'THE CLERK: turns the reply into a typed object, validated by the zod schema.' });
  const CELLS: [string, string][] = [
    ['billing', 'category: enum(billing | bug | howto)'],
    ['high', 'priority: enum(low | medium | high)'],
    ['7781', 'orderId: string | null'],
  ];
  const cells = CELLS.map(([v, spec], i) => m.box({ x: 230 + i * 110, y: 220, w: 90, d: 50, h: 14, tone: 'green', look: 'none', label: v, labelAt: 'front', spec: spec }));
  const rejectBin = m.prism({ x: 420, y: -110, base: cyl(40), h: 3.8 * 20, tone: 'rose', glass: 0.7, look: 'none', label: '3.8%', sub: 'FAILED TO PARSE', spec: 'PARSE FAILURES out of 10K tickets.' });
  st.add('tpl', [...msgs, tModel, parser, ...cells, rejectBin], [tplC]);
  let structured = true;
  function parse(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      lines(tplL, ['system: You triage tickets for {product}. Today is {today}.', 'MessagesPlaceholder("history")', 'human: {ticket}']);
      m.set(false, ...cells);
      const v = structured ? 0.1 : 3.8;
      rejectBin.H = v * 20;
      clock.to(rejectBin, { h: v * 20, duration: 0.5 });
      m.setLabel(rejectBin, `${v}%`, structured ? 'FAILED: TRUNCATED' : 'FAILED TO PARSE');
      msgs.forEach((o, i) => route([[-300, -190, 40, 0], o], 'blue', 600, i === 3 ? () => land(o, 'amber', 8) : undefined));
    }, at);
    t.add(() => route([msgs[3], tModel, parser], 'amber', 560), at + 1.4);
    t.add(() => {
      if (structured) {
        cells.forEach((c) => route([parser, c], 'green', 600, () => m.toggle(true, c)));
        k.readout('withStructuredOutput(zod)', '0.1% FAIL', '10K TICKETS · ALL FROM TRUNCATED OUTPUTS, CAUGHT WITH includeRaw', 'green');
      } else {
        route([parser, rejectBin], 'rose', 560, () => land(rejectBin, 'rose', 14));
        pin(parser.x, parser.y, 70, 'JSON.parse: code fences, trailing commentary', 'rose');
        k.readout('JSON.parse ON FREE TEXT', '3.8% FAIL', 'OF 10K TICKETS', 'rose');
      }
    }, at + 2.8);
  }

  /* ================= 3 · LCEL and runnables ================= */
  const inB = m.box({ x: -450, y: 0, w: 90, d: 80, h: 22, tone: 'blue', look: 'none', label: 'INPUT', sub: '{ id, text }', labelAt: 'front', spec: 'THE INPUT: { id: "T-91", text: "Le paiement a échoué deux fois" }.' });
  const triB = m.box({ x: -200, y: -130, w: 110, d: 70, h: 22, tone: 'amber', look: 'none', label: 'triageChain', labelAt: 'front', spec: 'BRANCH: triageChain → { category: billing, priority: high }.' });
  const langB = m.box({ x: -200, y: 130, w: 110, d: 70, h: 22, tone: 'cyan', look: 'none', label: 'detectLang', labelAt: 'front', spec: 'BRANCH: detectLang → "fr".' });
  const passB = m.box({ x: -200, y: 0, w: 110, d: 50, h: 8, tone: 'grey', look: 'none', label: 'PASSTHROUGH', labelAt: 'front', spec: 'RunnablePassthrough.assign keeps the input object and adds computed keys.' });
  const backup = m.box({ x: -200, y: -250, w: 110, d: 50, h: 16, tone: 'grey', look: 'none', label: 'OTHER PROVIDER', labelAt: 'side', spec: '.withFallbacks([sameChainOnOtherProvider]): a different runnable, tried when the primary throws.' });
  const OUTK: [string, Color][] = [
    ['id', 'blue'],
    ['text', 'blue'],
    ['triage', 'amber'],
    ['lang', 'cyan'],
  ];
  const outS = OUTK.map(([n, c], i) => m.box({ x: 50, y: 0, z0: i * 12, w: 100, d: 80, h: 10, tone: c, shadow: i === 0, look: 'none', label: i === 3 ? 'OUTPUT' : undefined, sub: i === 3 ? 'id · text · triage · lang' : undefined, spec: `OUTPUT KEY ${n}${i < 2 ? ': kept from the input' : ': added by a parallel branch'}.` }));
  const routeB = m.box({ x: 230, y: 0, w: 90, d: 70, h: 20, tone: 'mag', look: 'none', label: '.pipe(route)', labelAt: 'front', spec: 'THEN .pipe(route): the output of one runnable feeds the next.' });
  const lanes = Array.from({ length: 8 }, (_, i) => m.box({ x: 440, y: -210 + i * 60, w: 90, d: 36, h: 8, tone: 'grey', look: 'none', spec: `BATCH SLOT ${i + 1} of maxConcurrency.` }));
  const laneHead = m.box({ x: 440, y: -260, w: 90, d: 20, h: 2, tone: 'grey', shadow: false, look: 'none', label: 'BATCH SLOTS', spec: '.batch(tickets, { maxConcurrency }): 400 tickets, ~2.5 s each.' });
  st.add('lcel', [inB, triB, langB, passB, backup, ...outS, routeB, ...lanes, laneHead]);
  let conc = 8;
  let ev: 'ok' | 'retry' | 'fall' = 'ok';
  function slots(c: number) {
    conc = c;
    lanes.forEach((l, i) => m.tone(l, i < c ? 'green' : 'grey'));
    const s = (400 / c) * 2.5;
    k.readout(`maxConcurrency ${c}`, s >= 120 ? `≈ ${Math.round(s / 60)} MIN` : `≈ ${Math.round(s)} S`, `400 / ${c} × 2.5 S${c === 8 ? ' · UNDER A 600 RPM LIMIT' : ''}`, c === 8 ? 'green' : c === 1 ? 'rose' : undefined);
  }
  function chain(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.set(false, ...outS.slice(2));
      route([inB, passB, outS[1]], 'blue', 520);
      route([inB, ev === 'fall' ? backup : triB], 'amber', 520);
      route([inB, langB], 'cyan', 520);
    }, at);
    if (ev === 'retry')
      t.add(() => {
        land(triB, 'rose', 12);
        pin(triB.x, triB.y, 60, '529 OVERLOADED → .withRetry({ stopAfterAttempt: 3 })', 'rose');
        route([triB, triB], 'amber', 300);
      }, at + 1.2);
    if (ev === 'fall') t.add(() => pin(backup.x, backup.y, 50, '.withFallbacks: PRIMARY OUTAGE', 'amber'), at + 1);
    const go = at + (ev === 'retry' ? 2.2 : 1.3);
    t.add(() => {
      route([ev === 'fall' ? backup : triB, outS[3]], 'amber', 560, () => m.toggle(true, outS[2]));
      route([langB, outS[3]], 'cyan', 560, () => m.toggle(true, outS[3]));
    }, go);
    t.add(() => {
      route([outS[3], routeB], 'mag', 520, () => land(routeB, 'green', 10));
      const R3: Record<typeof ev, [string, string, string]> = {
        ok: ['RunnablePassthrough.assign', 'ORIGINAL KEYS SURVIVE', 'TWO NEW KEYS FROM BRANCHES RUNNING IN PARALLEL'],
        retry: ['.withRetry · SAME RUNNABLE AGAIN', '11 TRANSIENT 529s ABSORBED', 'OVER THE 400-TICKET RUN'],
        fall: ['.withFallbacks · A DIFFERENT RUNNABLE', '37 TICKETS TO THE BACKUP', 'DURING A 6-MINUTE PRIMARY OUTAGE'],
      };
      k.readout(...R3[ev], 'green');
    }, go + 1.4);
  }

  /* ================= 4 · tools and agents ================= */
  const aUser = m.box({ x: -480, y: 60, w: 54, d: 54, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: '“Order 7781 was charged twice, refund one charge.”' });
  const aModel = m.box({ x: -220, y: 60, w: 90, d: 80, h: 38, tone: 'mag', look: 'robot', label: 'createAgent', sub: 'MODEL → TOOLS → MODEL', labelAt: 'front', spec: 'createAgent({ model, tools, systemPrompt, middleware, checkpointer }): the v1 agent loop on LangGraph.' });
  const tGet = m.box({ x: 120, y: -150, w: 120, d: 60, h: 20, tone: 'cyan', look: 'none', label: 'get_order', sub: 'READ-ONLY', spec: 'TOOL get_order({ id }): tool(fn, { name, description, schema }); the zod schema validates arguments first.' });
  const tRef = m.box({ x: 150, y: 150, w: 120, d: 60, h: 20, tone: 'rose', look: 'none', label: 'issue_refund', sub: 'MONEY MOVES', labelAt: 'front', spec: 'TOOL issue_refund({ orderId, amount }): money moves.' });
  const hitl = m.box({ x: -10, y: 150, w: 14, d: 120, h: 40, tone: 'amber', glass: 0.45, shadow: false, look: 'none', label: 'HITL', spec: 'humanInTheLoopMiddleware({ interruptOn }): pauses before issue_refund for approve / edit / reject. Needs a checkpointer.' });
  const ckp = m.prism({ x: -220, y: -170, base: cyl(40), h: 28, tone: 'blue', look: 'db', label: 'CHECKPOINTER', sub: 'SAME thread_id', spec: 'THE CHECKPOINTER: the run resumes on the same thread_id with new Command({ resume }).' });
  const office = m.box({ x: 420, y: 150, w: 54, d: 54, h: 30, look: 'person', label: 'BACK OFFICE', labelAt: 'front', spec: 'A back-office agent approves or rejects the pending call.' });
  const mwC = card(k, m, { x: 400, y: -40, w: 300, h: 100, spec: 'MIDDLEWARE customises the loop without writing a graph.' });
  const mwL = rows(k, mwC.g, -134, 28, 4, 21);
  mwL[0].classList.add('pg-note-k');
  st.add('agent', [aUser, aModel, tGet, tRef, hitl, ckp, office], [mwC]);
  let decision: 'approve' | 'reject' = 'approve';
  let limit = true;
  function refund(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      lines(mwL, ['MIDDLEWARE', 'humanInTheLoop · summarization', 'modelFallback · toolCallLimit', 'toolRetry · pii · createMiddleware']);
      route([aUser, aModel], 'amber', 560);
    }, at);
    t.add(() => route([aModel, tGet, aModel], 'cyan', 560, () => pin(tGet.x, tGet.y, 50, '{ total: 49.90, charges: 2 }', 'cyan')), at + 1);
    t.add(() => {
      route([aModel, hitl], 'amber', 560, () => land(hitl, 'amber', 14));
      route([hitl, ckp], 'blue', 520);
      k.readout('result.__interrupt__', 'PAUSED', 'issue_refund({ orderId: 7781, amount: 49.90 }) WAITS FOR A DECISION', 'amber');
    }, at + 3);
    t.add(() => route([hitl, office, hitl], 'amber', 520), at + 4.2);
    t.add(() => {
      unpin();
      if (decision === 'approve') {
        route([ckp, hitl, tRef, aModel, aUser], 'green', 560, () => land(aUser, 'green', 14));
        pin(aUser.x + 60, aUser.y + 110, 0, '“Refunded €49.90, 3–5 business days.”', 'green');
        k.readout('Command({ resume: approve })', 'TOOL RUNS', 'SAME thread_id, RESUMED FROM THE CHECKPOINT', 'green');
      } else {
        route([ckp, hitl, aModel], 'rose', 560, () => land(hitl, 'rose', 12));
        k.readout('Command({ resume: reject })', 'TOOL NOT RUN', 'issue_refund NEVER EXECUTES', 'rose');
      }
    }, at + 5.6);
  }
  function confused(t: gsap.core.Timeline, at: number) {
    const n = limit ? 6 : 25;
    t.add(() => {
      unpin();
      lines(mwL, limit ? ['toolCallLimitMiddleware', '({ runLimit: 6 })', 'stops a confused loop at 6 calls', ''] : ['NO CALL LIMIT', 'a confused loop burns', '~25 model calls', ''], limit ? 'green' : 'rose');
    }, at);
    for (let i = 0; i < n; i++) t.add(() => route([aModel, tGet, aModel], limit ? 'cyan' : 'rose', 900), at + 0.2 + i * (limit ? 0.5 : 0.22));
    t.add(
      () => {
        land(aModel, limit ? 'green' : 'rose', 16);
        k.readout(limit ? 'toolCallLimit · runLimit 6' : 'NO LIMIT', limit ? 'STOPPED AT 6 CALLS' : '~25 MODEL CALLS', limit ? 'INSTEAD OF BURNING ~25 MODEL CALLS' : '', limit ? 'green' : 'rose');
      },
      at + 0.6 + n * (limit ? 0.5 : 0.22),
    );
  }

  /* ================= 5 · retrievers and RAG chains ================= */
  const pages = m.box({ x: -480, y: -170, w: 60, d: 50, h: 30, look: 'doc', label: 'HR PAGES', sub: '120', spec: 'LOAD: 120 HR pages → Document { pageContent, metadata }.' });
  const split = m.box({ x: -300, y: -170, w: 110, d: 70, h: 24, tone: 'blue', look: 'none', label: 'SPLITTER', sub: '1000 / 150 OVERLAP', spec: 'RecursiveCharacterTextSplitter({ chunkSize: 1000, chunkOverlap: 150 }).' });
  const chunks = m.plane({ x: -110, y: -170, kind: 'floor', spec: 'SPLIT: 860 chunks.' });
  for (let i = 0; i < 60; i++) k.mk('rect', { x: (i % 10) * 13 - 66, y: Math.floor(i / 10) * 13 - 40, width: 10, height: 10, fill: 'var(--cyan)', opacity: 0.55 }, chunks.g);
  txt(k, chunks.g, -66, 52, '860 CHUNKS', 'pg-lbl-s').style.fontSize = '15px';
  const emb = m.box({ x: 90, y: -170, w: 110, d: 80, h: 34, tone: 'blue', look: 'none', label: 'EMBEDDINGS', sub: '~215K TOKENS ≈ $0.004', spec: 'EMBED with text-embedding-3-small: ~860 × 250 tokens ≈ 215K tokens × $0.02/1M ≈ $0.004 (illustrative).' });
  const vstore = m.prism({ x: 290, y: -170, base: cyl(48), h: 42, tone: 'cyan', look: 'db', label: 'VECTOR STORE', spec: 'STORE: MemoryVectorStore for tests; PGVectorStore, Qdrant, etc. for production.' });
  const retr = m.box({ x: 460, y: -60, w: 100, d: 70, h: 22, tone: 'amber', look: 'none', label: 'asRetriever', sub: 'k = 4', labelAt: 'front', spec: 'vectorStore.asRetriever({ k: 4, filter: { version: "2026" } }): a Runnable string → Document[].' });
  const HITS: [string, number, string][] = [
    ['0.84', 0.84, 'remote-policy.pdf p.2: “up to 3 remote days per week with manager approval”.'],
    ['0.82', 0.82, 'a 2024 chunk saying “2 days”.'],
    ['0.71', 0.71, 'benefits.pdf p.7.'],
    ['', 0.4, 'a weaker chunk.'],
    ['', 0.35, 'a weaker chunk.'],
  ];
  const hits = HITS.map(([l, s, spec], i) => m.box({ x: -420 + i * 100, y: 130, w: 60, d: 60, h: s * 110, tone: 'cyan', look: 'none', label: l || undefined, sub: i === 1 ? 'VERSION 2024' : undefined, spec: `SCORE ${l || 'lower'}: ${spec}` }));
  const rModel = m.box({ x: 150, y: 130, w: 80, d: 80, h: 36, tone: 'mag', look: 'robot', label: 'MODEL', labelAt: 'front', spec: 'THE MODEL answers only from the numbered context, as { answer, citations: number[] }.' });
  const valid = m.box({ x: 340, y: 150, w: 100, d: 70, h: 22, tone: 'green', look: 'none', label: 'VALIDATOR', sub: 'CITED [n] ∈ [1]–[4]?', labelAt: 'front', spec: 'VALIDATE: every cited number must exist in the retrieved set; map [1] back to its source.' });
  const line = m.trace([[-480, -100], [400, -100]], { dashed: true });
  st.add('rag', [pages, split, emb, vstore, retr, ...hits, rModel, valid], [chunks], [line]);
  let filt = true;
  function ask(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.toggle(!filt, hits[1]);
      hits.forEach((h, i) => m.tone(h, i === (filt ? 0 : 1) ? 'green' : 'cyan'));
      route([retr, vstore], 'amber', 600);
    }, at);
    const top4 = filt ? [0, 2, 3, 4] : [0, 1, 2, 3];
    t.add(() => top4.forEach((i) => route([vstore, hits[i]], 'cyan', 640)), at + 1.1);
    t.add(() => top4.forEach((i) => route([hits[i], rModel], 'cyan', 640)), at + 2.4);
    t.add(() => {
      route([rModel, valid], filt ? 'green' : 'rose', 560, () => land(valid, filt ? 'green' : 'rose', 12));
      pin(rModel.x, rModel.y, 90, filt ? '“Up to 3 remote days per week” [1]' : '“2 days” · cites the 2024 chunk', filt ? 'green' : 'rose');
      k.readout(filt ? 'filter { version: "2026" }' : 'NO VERSION FILTER', filt ? '[1] → remote-policy.pdf p.2' : '2024 CHUNK CITED', filt ? 'CITATION IN RANGE AND CURRENT' : 'IT SCORED 0.82 AND OUTRANKED BENEFITS (0.71)', filt ? 'green' : 'rose');
    }, at + 3.6);
  }
  function ingest(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      route([pages, split], 'blue', 560);
      k.readout('INGEST', '120 PAGES → 860 CHUNKS', 'LOAD → SPLIT → EMBED → STORE');
    }, at);
    t.add(() => route([[-110, -170, 8, 0], emb, vstore], 'blue', 560, () => land(vstore, 'cyan', 12)), at + 1);
  }

  /* ================= 6 · LangSmith and production ================= */
  const SP: [string, number, number, Tone, string][] = [
    ['RUN · p95 6.4 S', 0, 400, 'grey', 'THE ROOT SPAN: the whole chain at p95, 6.4 s (p50 1.9 s).'],
    ['RETRIEVAL 18%', 0, 72, 'cyan', 'RETRIEVAL: 18% of p95 time.'],
    ['MODEL CALL 71%', 72, 284, 'mag', 'THE MODEL CALL: 71% of p95 time.'],
  ];
  const spans = SP.map(([l, x0, w, c, spec], i) => m.box({ x: -480 + x0 + w / 2, y: -210 + i * 70, w, d: 34, h: 10, tone: c, look: 'none', label: l, labelAt: 'side', spec }));
  const ds = m.prism({ x: -380, y: 140, base: cyl(44), h: 34, tone: 'blue', look: 'db', label: 'DATASET', sub: '150 EXAMPLES', labelAt: 'front', spec: 'A DATASET of real inputs and expected outputs.' });
  const evalB = m.box({ x: -150, y: 140, w: 110, d: 70, h: 24, tone: 'amber', look: 'none', label: 'evaluate()', sub: 'IN CI', labelAt: 'front', spec: 'evaluate(target, { data, evaluators, experimentPrefix }) from langsmith/evaluation.' });
  const scoreT = ['correctness', 'cites_valid'].map((n, i) => m.box({ x: 60 + i * 110, y: 140, w: 70, d: 70, h: 100, tone: 'green', look: 'none', label: n, spec: `${n.toUpperCase()}: an evaluator score per experiment.` }));
  const lsGate = m.box({ x: 300, y: 150, w: 14, d: 130, h: 44, tone: 'green', glass: 0.45, shadow: false, look: 'none', label: 'CI', spec: 'CI compares experiments side by side before shipping a prompt or model change.' });
  const cache = m.prism({ x: 280, y: -180, base: cyl(40), h: 26, tone: 'cyan', look: 'db', label: 'REDIS CACHE', sub: 'EXACT MATCH', spec: 'A REDIS EXACT-MATCH CACHE for the FAQ classifier (temperature 0): cache only deterministic calls.' });
  const lsModel = m.box({ x: 470, y: -150, w: 70, d: 70, h: 32, tone: 'mag', look: 'robot', label: 'MODEL', labelAt: 'front', spec: 'THE MODEL, called only on a cache miss.' });
  st.add('ls', [...spans, ds, evalB, ...scoreT, lsGate, cache, lsModel]);
  type Exp = 'main' | 'pr' | 'revert';
  let exp: Exp = 'pr';
  let cached = true;
  const EXP: Record<Exp, [number, number, string]> = { main: [0.91, 0.98, 'BEFORE THE PR'], pr: [0.84, 0.93, 'PR: PACKAGE UPGRADE + PROMPT'], revert: [0.9, 0.98, 'REVERT THE “CITE [n]” LINE'] };
  function scores(e: Exp, animate: boolean) {
    exp = e;
    const [c, v, name] = EXP[e];
    [c, v].forEach((s, i) => {
      const o = scoreT[i];
      o.H = s * 110;
      if (animate) clock.to(o, { h: o.H, duration: 0.6, ease: 'power3.out' });
      else if (o.alpha > 0.5) o.h = o.H;
      m.setLabel(o, s.toFixed(2), i ? 'cites_valid' : 'correctness');
      m.tone(o, e === 'pr' ? 'rose' : 'green');
    });
    m.tone(lsGate, e === 'pr' ? 'rose' : 'green');
    k.readout(name, `${c.toFixed(2)} · ${v.toFixed(2)}`, e === 'pr' ? 'TRACE DIFF: “CITE [n]” MOVED BELOW THE CONTEXT; LONG CONTEXTS STOPPED CITING' : 'CORRECTNESS · CITES_VALID', e === 'pr' ? 'rose' : 'green');
  }
  function runEval(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      route([ds, evalB], 'blue', 560);
    }, at);
    t.add(() => scoreT.forEach((o) => route([evalB, o], 'amber', 560)), at + 1);
    t.add(() => {
      scores(exp, true);
      route([scoreT[1], lsGate], exp === 'pr' ? 'rose' : 'green', 560, () => land(lsGate, exp === 'pr' ? 'rose' : 'green', 12));
    }, at + 2.2);
  }
  function calls(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      pin(cache.x, cache.y + 80, 0, cached ? '34% HITS · ~$410 / MONTH SAVED' : 'NO CACHE · EVERY CALL PAYS', cached ? 'green' : 'amber');
    }, at);
    for (let i = 0; i < 6; i++) {
      const hit = cached && (i === 1 || i === 4);
      t.add(() => (hit ? route([[120, -260, 7, 0], cache, [120, -260, 7, 1]], 'green', 620) : route([[120, -260, 7, 0], cache, lsModel], 'cyan', 620)), at + 0.3 + i * 0.45);
    }
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'LangChain fundamentals: one socket for every model',
      body: '<p>LangChain is a universal <b>travel adapter</b>: each provider has its own plug shape (request format, tool calls, streaming), and LangChain gives every model the same socket. <code>langchain</code> holds agents and middleware, <code>@langchain/core</code> the primitives, provider packages the models.</p><p>Every chat model exposes <code>invoke</code>, <code>stream</code>, <code>batch</code>, <code>bindTools</code> and <code>withStructuredOutput</code>. <code>initChatModel("provider:model")</code> turns the vendor into configuration. The reply is an <code>AIMessage</code> with <code>usage_metadata</code> in one shape for every provider. Use the raw SDK for one simple call.</p>',
      try: () => seg('prov', 'LLM_MODEL', [['0', 'openai:gpt-5-mini'], ['1', 'anthropic:claude-sonnet-5-5']], String(prov)),
      onTry() {
        k.ui.seg('prov', (v) => {
          k.finishBuild();
          m.clear();
          plug(+v);
          k.rerun('adapter', (t) => invoke(t, 0.3));
        });
      },
      enter() {
        prov = 0;
      },
      build(t) {
        st.show(t, 'adapter', HOME, true);
        m.drawTrace(t, 1.2, true, ...cords);
        t.add(() => plug(0), 1.6);
        invoke(t, 2);
        t.add(() => {
          m.clear();
          plug(1);
        }, 5.4);
        invoke(t, 5.8);
      },
    },
    {
      title: 'Prompt templates and output parsers: typed in, typed out',
      body: '<p>A prompt template is a <b>form letter with blanks</b>; an output parser is the <b>clerk</b> who reads the reply and fills a database row. <code>ChatPromptTemplate.fromMessages</code> fills <code>{var}</code> placeholders, <code>MessagesPlaceholder</code> inserts arrays of messages, <code>partial()</code> pre-fills constants.</p><p>Ticket triage renders 4 messages (system, 2 history, human). <code>withStructuredOutput(Triage)</code> returns <code>{ billing, high, "7781" }</code>. Running <code>JSON.parse</code> on free text failed on 3.8% of 10K tickets; structured output, 0.1%.</p>',
      try: () => seg('parse', 'Parsing', [['json', 'JSON.parse on free text'], ['struct', 'withStructuredOutput']], structured ? 'struct' : 'json'),
      onTry() {
        k.ui.seg('parse', (v) => {
          k.finishBuild();
          m.clear();
          structured = v === 'struct';
          k.rerun('tpl', (t) => parse(t, 0));
        });
      },
      enter() {
        structured = true;
      },
      build(t) {
        st.show(t, 'tpl', P_TPL);
        t.add(() => (structured = false), 0.05);
        parse(t, 1.6);
        t.add(() => {
          structured = true;
          m.clear();
        }, 5.6);
        parse(t, 5.8);
      },
    },
    {
      title: 'LCEL and runnables: bricks with the same studs',
      body: '<p>Every building block is a <b>Runnable</b> with <code>invoke</code>, <code>batch</code> and <code>stream</code>, so prompts, models, parsers and your functions snap together with <code>.pipe()</code>. <code>RunnableParallel</code> fans out; <code>RunnablePassthrough.assign</code> keeps the input and adds keys.</p><p>Enriching 400 tickets: two branches add <code>triage</code> and <code>lang</code> in parallel. <code>.withRetry</code> absorbed 11 transient 529s; <code>.withFallbacks</code> sent 37 tickets to a backup during a 6-minute outage; <code>.batch</code> with <code>maxConcurrency: 8</code> took ~125 s instead of ~17 minutes.</p>',
      try: () => seg('ev', 'Run', [['ok', 'Normal'], ['retry', '529 overloaded'], ['fall', 'Primary outage']], ev) + slider('conc', 'maxConcurrency', 1, 8, conc, ''),
      onTry() {
        k.ui.seg('ev', (v) => {
          k.finishBuild();
          m.clear();
          ev = v as typeof ev;
          k.rerun('lcel', (t) => chain(t, 0));
        });
        k.ui.bind('conc', '', (v) => {
          k.finishBuild();
          slots(v);
        });
      },
      enter() {
        conc = 8;
        ev = 'ok';
      },
      build(t) {
        st.show(t, 'lcel', P_LCEL);
        chain(t, 1.6);
        t.add(() => slots(8), 5);
      },
    },
    {
      title: 'Tools and agents: createAgent and middleware',
      body: '<p>A <b>tool</b> is a function with a label the model can read: <code>tool(fn, { name, description, schema })</code>. With <code>bindTools</code> the model proposes calls and you run them; <code>createAgent</code> runs the whole model → tools → model loop, with persistence per <code>thread_id</code>.</p><p><b>Middleware</b> customises the loop: human-in-the-loop, summarisation, fallbacks, call limits. A refund assistant reads the order, then <code>issue_refund</code> <b>interrupts</b> for approval and resumes on the same thread. <code>toolCallLimitMiddleware({ runLimit: 6 })</code> stops a confused loop at 6 calls instead of ~25.</p>',
      try: () => seg('dec', 'Back-office decision', [['approve', 'Approve'], ['reject', 'Reject']], decision) + toggle('lim', 'toolCallLimit (runLimit 6)', limit) + `<div class="pg-row">${button('loop', 'Confused loop')}</div>`,
      onTry() {
        k.ui.seg('dec', (v) => {
          k.finishBuild();
          m.clear();
          decision = v as typeof decision;
          k.rerun('agent', (t) => refund(t, 0));
        });
        const go = () => {
          k.finishBuild();
          m.clear();
          k.rerun('agent', (t) => confused(t, 0));
        };
        k.ui.toggle('lim', (on) => {
          limit = on;
          go();
        });
        k.ui.click('loop', go);
      },
      enter() {
        decision = 'approve';
        limit = true;
      },
      build(t) {
        st.show(t, 'agent', P_AGENT);
        t.add(() => m.tag(aUser.x, aUser.y, 80, '“Order 7781 was charged twice”', 'amber'), 1.4);
        refund(t, 1.8);
      },
    },
    {
      title: 'Retrievers and RAG chains: an assembly line with citations',
      body: '<p><b>Load</b> files, <b>split</b> them into passages, <b>embed</b> each passage, <b>store</b> the vectors; at question time <b>retrieve</b> the closest passages and answer only from them. <code>asRetriever</code> turns a store into a Runnable <code>string → Document[]</code>.</p><p>A handbook bot: 120 pages → 860 chunks (~$0.004 to embed). “How many remote days per week?” retrieves k = 4 with <code>filter { version: "2026" }</code>; the model answers “up to 3” citing [1], and the validator checks [1] is in range. Without the filter, a 2024 chunk saying “2 days” scored 0.82 and was cited.</p>',
      try: () => toggle('filt', 'filter { version: "2026" }', filt) + `<div class="pg-row">${button('ask', 'Ask', 'primary')}${button('ing', 'Re-ingest')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          k.rerun('rag', (t) => ask(t, 0));
        };
        k.ui.toggle('filt', (on) => {
          filt = on;
          go();
        });
        k.ui.click('ask', go);
        k.ui.click('ing', () => {
          k.finishBuild();
          m.clear();
          k.rerun('rag', (t) => ingest(t, 0));
        });
      },
      enter() {
        filt = true;
      },
      build(t) {
        st.show(t, 'rag', P_RAG);
        m.drawTrace(t, 1.2, true, line);
        ingest(t, 1.6);
        t.add(() => m.tag(retr.x - 40, retr.y + 110, 0, '“How many remote days per week?”', 'amber'), 3.6);
        ask(t, 4);
      },
    },
    {
      title: 'LangSmith and production: the flight recorder',
      body: '<p>A LangChain app without tracing is a black box made of black boxes. <code>LANGSMITH_TRACING=true</code> turns every runnable, model call and tool call into a nested <b>span</b>: here p50 1.9 s, p95 6.4 s, 71% of it the model call and 18% retrieval.</p><p>A <b>dataset</b> + <code>evaluate()</code> in CI caught a regression: one PR upgraded a package and a prompt; correctness fell 0.91 → 0.84 and cites_valid 0.98 → 0.93. Reverting one line restored 0.90 / 0.98. An exact-match cache on a temperature-0 classifier hit 34% of calls (~$410/month). Pin versions; own your prompts.</p>',
      try: () => seg('exp', 'Experiment', [['main', 'Before'], ['pr', 'The PR'], ['revert', 'Revert the line']], exp) + toggle('cache', 'Redis exact-match cache', cached),
      onTry() {
        k.ui.seg('exp', (v) => {
          k.finishBuild();
          m.clear();
          exp = v as Exp;
          k.rerun('ls', (t) => runEval(t, 0));
        });
        k.ui.toggle('cache', (on) => {
          k.finishBuild();
          m.clear();
          cached = on;
          k.rerun('ls', (t) => calls(t, 0));
        });
      },
      enter() {
        exp = 'pr';
        cached = true;
      },
      build(t) {
        st.show(t, 'ls', P_LS);
        t.add(() => scores('main', false), 0.05);
        runEval(t, 1.8);
        calls(t, 4.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      tags.length = 0;
      prov = 0;
      structured = true;
      conc = 8;
      ev = 'ok';
      decision = 'approve';
      limit = true;
      filt = true;
      exp = 'pr';
      cached = true;
      rejectBin.H = 76;
      scoreT.forEach((o) => (o.H = 100));
    },
  };
}

const script: TopicScript = {
  marks: ['Fundamentals', 'Templates', 'LCEL', 'Agents', 'RAG chains', 'LangSmith'],
  label:
    'A 3D model of LangChain, one station per section on a plinth: a universal chat-model socket with two provider plugs and the package stack, a prompt template rendering messages into a typed row, LCEL bricks with parallel branches and batch slots, the createAgent loop with a human-in-the-loop gate, a RAG assembly line with numbered retrieval towers, and LangSmith spans, eval score towers and a cache',
  titleBlock: { title: 'LANGCHAIN · THE ADAPTER', drawing: 'DRAWING L.01 · GENAI.LEARN', scale: '1 BRICK = 1 RUNNABLE · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
