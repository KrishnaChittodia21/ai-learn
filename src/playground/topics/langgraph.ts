// LangGraph playground: "The state-graph workshop", one station per Learn section on one plinth.
// 1 ticket triage START → classify → extract → reply → END, the log channel stacking with or without a concat reducer;
// 2 the agent ↔ tools loop behind a toolsCondition light, 25 superstep pads and a capped vs runaway weather API;
// 3 thread job-981 checkpointing every node into Postgres, an OOM kill during draft and a time-travel fork at search;
// 4 a 6.1 s run streamed to a chat UI (custom / updates / messages) against a single invoke();
// 5 an email agent paused by interrupt(), a reviewer who approves, edits or rejects, and Command({ resume });
// 6 a 40-page contract split into 8 sections and fanned out with Send, a summaries reducer and a risk subgraph;
// 7 two threads with their own checkpoints sharing one Store cabinet, namespaced per user (or leaking).
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Tag, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_LOOP: Pose = { az: -0.2, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_CK: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_STR: Pose = { az: -0.1, el: 0.66, zoom: 0.84, fx: 0, fy: 0 };
const P_HITL: Pose = { az: -0.18, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_SEND: Pose = { az: -0.22, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_MEM: Pose = { az: -0.14, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE STATE-GRAPH WORKSHOP · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => (Array.isArray(s) ? s : R(s))), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const tags: Tag[] = [];
  const pin = (x: number, y: number, z: number, s: string, c?: Color) => tags.push(m.tag(x, y, z, s, c));
  const unpin = () => tags.splice(0).forEach((t) => m.untag(t));

  /* ================= 1 · StateGraph, reducers, nodes, edges ================= */
  const start = m.prism({ x: -470, y: -110, base: hex(30), h: 14, tone: 'grey', look: 'none', label: 'START', spec: 'START: addEdge(START, "classify"). The input state is { ticket, log: [] }.' });
  const NODES1: [string, string, string][] = [
    ['CLASSIFY', 'category: billing', 'classify → { category: "billing", log: ["classify"] }: a partial update, never the whole state.'],
    ['EXTRACT', 'orderId: 5512', 'extract → { orderId: "5512", log: ["extract"] }: a deterministic step, no LLM needed.'],
    ['REPLY', 'answer', 'reply → { answer: "Refund for duplicate charge on 5512 opened.", log: ["reply"] }.'],
  ];
  const n1 = NODES1.map(([n, s, spec], i) => m.box({ x: -270 + i * 210, y: -110, w: 120, d: 80, h: 34, tone: 'blue', look: 'none', label: n, sub: s, spec }));
  const end1 = m.prism({ x: 400, y: -110, base: hex(30), h: 14, tone: 'grey', look: 'none', label: 'END', spec: 'END: addEdge("reply", END). compile() validates the graph before invoke() or stream().' });
  const ticket = m.box({ x: -470, y: 130, w: 64, d: 56, h: 30, look: 'doc', label: 'TICKET', sub: '“CHARGED TWICE FOR ORDER 5512”', labelAt: 'front', spec: 'INPUT STATE: { ticket: "I was charged twice for order 5512", log: [] }.' });
  const pad = m.box({ x: 180, y: 140, w: 110, d: 74, h: 4, tone: 'amber', look: 'none', label: 'LOG CHANNEL', labelAt: 'front', spec: 'THE log KEY: several nodes append to it, so it needs a reducer (current, update) => current.concat(update).' });
  const logT = [0, 1, 2].map((i) => m.box({ x: 180, y: 140, z0: 4 + i * 18, w: 110, d: 74, h: 14, tone: 'amber', look: 'none', label: NODES1[i][0].toLowerCase(), labelAt: 'side', shadow: false, spec: `log entry "${NODES1[i][0].toLowerCase()}".` }));
  const t1 = m.trace([[-470, -110], [400, -110]]);
  st.add('fund', [start, ...n1, end1, ticket, pad, ...logT], [], [t1]);
  let reducer = true;
  function runTriage(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.toggle(false, ...logT);
      k.readout('SUPERSTEP 0', 'START', reducer ? 'log: concat reducer' : 'log: NO REDUCER (LAST WRITE WINS)');
      route([ticket, start], 'amber', 600);
    }, at);
    n1.forEach((o, i) =>
      t.add(() => {
        route([i ? n1[i - 1] : start, o], 'blue', 600, () => {
          land(o, 'blue');
          if (reducer) m.toggle(true, logT[i]);
          else {
            logT.forEach((l, j) => j && m.toggle(false, l));
            m.setLabel(logT[0], NODES1[i][0].toLowerCase());
            m.toggle(true, logT[0]);
          }
          const log = reducer ? NODES1.slice(0, i + 1).map((x) => `'${x[0].toLowerCase()}'`) : [`'${NODES1[i][0].toLowerCase()}'`];
          k.readout(`SUPERSTEP ${i + 1} · ${NODES1[i][0]}`, `log = [${log.join(', ')}]`, NODES1[i][1].toUpperCase(), reducer ? 'amber' : i ? 'rose' : 'amber');
        });
      }, at + 0.7 + i * 1.3),
    );
    t.add(() => {
      route([n1[2], end1], 'green', 600, () => land(end1, reducer ? 'green' : 'rose', 12));
      if (reducer) k.readout('FINAL STATE', "log = ['classify', 'extract', 'reply']", "category = 'billing' · orderId = '5512'", 'green');
      else k.readout('FINAL STATE · NO ERROR', "log = ['reply']", 'EACH NODE SILENTLY OVERWROTE THE LAST: NO AUDIT TRAIL', 'rose');
    }, at + 4.8);
  }

  /* ================= 2 · conditional edges and cycles ================= */
  const agent = m.box({ x: -330, y: -60, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'AGENT', sub: 'MODEL + TOOL CALLS', spec: 'AGENT NODE: the model returns an AI message, maybe with tool_calls.' });
  const light = m.prism({ x: -100, y: -60, base: hex(40), h: 30, tone: 'amber', look: 'none', label: 'toolsCondition', sub: 'ROUTE(STATE)', spec: 'addConditionalEdges("agent", toolsCondition, ["tools", END]): "tools" if there are tool calls, else END.' });
  const tools = m.box({ x: 140, y: -170, w: 130, d: 80, h: 32, tone: 'cyan', look: 'none', label: 'TOOLNODE', sub: 'RUNS CALLS IN PARALLEL', spec: 'ToolNode runs every tool_calls entry of the last AI message in parallel and appends one ToolMessage per call. addEdge("tools", "agent") closes the cycle.' });
  const end2 = m.prism({ x: 140, y: 60, base: hex(32), h: 14, tone: 'green', look: 'none', label: 'END', labelAt: 'front', spec: 'END: no tool calls left, the answer goes out.' });
  const PX = (i: number) => 300 + (i % 5) * 42;
  const PY = (i: number) => -40 + Math.floor(i / 5) * 42;
  const pads = Array.from({ length: 25 }, (_, i) => m.box({ x: PX(i), y: PY(i), w: 34, d: 34, h: 6, tone: 'grey', look: 'none', shadow: false, spec: `SUPERSTEP ${i + 1} of the default recursionLimit of 25.` }));
  const limitLbl = m.box({ x: 384, y: 210, w: 2, d: 2, h: 1, look: 'none', shadow: false, label: 'recursionLimit = 25', sub: 'TOP-LEVEL CONFIG KEY', labelAt: 'front', spec: 'recursionLimit defaults to 25 supersteps; exceeding it throws GraphRecursionError. A circuit breaker, not a budget.' });
  const loopT = m.trace([[-330, -60], [-100, -60], [140, -170], [-330, -170], [-330, -60]], { dashed: true });
  st.add('loop', [agent, light, tools, end2, ...pads, limitLbl], [], [loopT]);
  let api: 'up' | 'down' = 'up';
  let capped = false;
  function lightPad(i: number, c: Color) {
    m.tone(pads[i], c);
    clock.fromTo(pads[i], { lift: 12 }, { lift: 0, duration: 0.4 });
  }
  function runLoop(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      pads.forEach((p) => m.tone(p, 'grey'));
      m.tone(light, 'amber');
      pin(-330, 110, 10, '“Compare today’s weather in Paris and Rome.”', 'amber');
    }, at);
    if (api === 'up') {
      t.add(() => {
        lightPad(0, 'mag');
        route([agent, light], 'mag', 600, () => land(light, 'amber'));
        k.readout('SUPERSTEP 1 · AGENT', '2 TOOL CALLS', "weather({city:'Paris'}) · weather({city:'Rome'}) → 'tools'", 'mag');
      }, at + 0.6);
      t.add(() => {
        lightPad(1, 'cyan');
        route([light, tools], 'cyan', 560);
        route([light, [tools.x + 40, tools.y + 20, tools.H + 5, 1]], 'cyan', 560);
        k.readout('SUPERSTEP 2 · TOOLS', '~300 MS', 'BOTH CALLS CONCURRENTLY, NOT ~600 MS · 2 ToolMessages', 'cyan');
      }, at + 1.8);
      t.add(() => route([tools, agent], 'cyan', 560), at + 2.9);
      t.add(() => {
        lightPad(2, 'mag');
        m.tone(light, 'green');
        route([agent, light, end2], 'green', 560, () => land(end2, 'green', 14));
        k.readout('SUPERSTEP 3 · AGENT', 'NO TOOL CALLS → END', '3 OF 25 SUPERSTEPS USED', 'green');
      }, at + 3.9);
      t.add(() => pin(end2.x, end2.y, 60, '“Paris 14 °C rain, Rome 22 °C sun.”', 'green'), at + 5);
      return;
    }
    // the API is down: each round = agent + tools = 2 supersteps
    const rounds = capped ? 3 : 12;
    for (let r = 0; r < rounds; r++) {
      const a = at + 0.6 + r * 0.75;
      t.add(() => {
        lightPad(2 * r, 'mag');
        route([agent, light, tools], 'rose', 900);
        k.readout(`ROUND ${r + 1} · SUPERSTEPS ${2 * r + 1}–${2 * r + 2}`, 'TOOL ERROR → RETRY', capped ? `toolRounds ${r + 1} / 3` : 'THE MODEL RETRIES THE TOOL FOREVER', 'rose');
      }, a);
      t.add(() => {
        lightPad(2 * r + 1, 'rose');
        route([tools, agent], 'rose', 900);
      }, a + 0.38);
    }
    const e = at + 0.6 + rounds * 0.75;
    if (capped)
      t.add(() => {
        lightPad(6, 'mag');
        m.tone(light, 'green');
        route([agent, light, end2], 'green', 560, () => land(end2, 'green', 14));
        pin(end2.x, end2.y, 60, '“The weather service is unavailable, please try later.”', 'green');
        k.readout('toolRounds CAPPED AT 3', 'GRACEFUL END', 'ROUTED TO END AFTER 3 ROUNDS', 'green');
      }, e);
    else
      t.add(() => {
        lightPad(24, 'rose');
        m.tone(light, 'rose');
        land(agent, 'rose', 18);
        pin(agent.x, agent.y, 90, 'GraphRecursionError', 'rose');
        k.readout('25 SUPERSTEPS', 'GraphRecursionError', '≈ 12 LLM CALLS, ~$0.25 AT ILLUSTRATIVE PRICES', 'rose');
      }, e);
  }

  /* ================= 3 · persistence and checkpointers ================= */
  const STEPS3 = ['PLAN', 'SEARCH', 'READ', 'DRAFT', 'REVIEW'];
  const CX = (i: number) => -300 + i * 175;
  const n3 = STEPS3.map((s, i) => m.box({ x: CX(i), y: -170, w: 110, d: 70, h: 30, tone: 'blue', look: 'none', label: s, spec: `NODE ${s.toLowerCase()} on thread job-981.` }));
  const pg = m.box({ x: 50, y: -10, w: 900, d: 90, h: 8, tone: 'cyan', glass: 0.5, look: 'none', label: 'POSTGRES · THREAD job-981', labelAt: 'front', spec: 'PostgresSaver: compile({ checkpointer }) and every call passes { configurable: { thread_id: "job-981" } }. A checkpoint after every superstep.' });
  const cks = STEPS3.map((s, i) => m.prism({ x: CX(i), y: -10, z0: 8, base: cyl(22, 12), h: 18, tone: 'cyan', look: 'none', shadow: false, spec: `CHECKPOINT after ${s.toLowerCase()}: values, next, config, tasks, metadata.` }));
  const pod = m.box({ x: -470, y: -170, w: 80, d: 70, h: 40, tone: 'blue', look: 'server', label: 'WORKER POD', spec: 'THE WORKER: OOM-killed while draft runs, then restarted. It calls invoke(null, { configurable: { thread_id: "job-981" } }).' });
  const fork = STEPS3.slice(1).map((s, i) => m.box({ x: CX(i + 1), y: 170, w: 100, d: 64, h: 26, tone: 'green', look: 'none', label: s, labelAt: 'front', spec: `FORKED BRANCH: ${s.toLowerCase()} re-runs after updateState(snap.config, { query: "EU AI Act fines 2026" }).` }));
  const forkT = m.trace([[CX(1), -10], [CX(1), 170], [CX(4), 170]], { dashed: true, color: 'green' });
  st.add('ck', [...n3, pg, ...cks, pod, ...fork], [], [forkT]);
  function runCrash(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.toggle(false, ...cks, ...fork);
      n3.forEach((o) => m.tone(o, 'blue'));
      m.tone(pod, 'blue');
      k.readout('THREAD job-981', 'NIGHTLY RESEARCH JOB', 'plan → search → read → draft → review');
    }, at);
    [0, 1, 2].forEach((i) =>
      t.add(() => {
        route([i ? n3[i - 1] : pod, n3[i]], 'blue', 620, () => {
          land(n3[i], 'blue');
          m.toggle(true, cks[i]);
          route([n3[i], cks[i]], 'cyan', 700);
        });
      }, at + 0.5 + i * 1),
    );
    t.add(() => {
      route([n3[2], n3[3]], 'blue', 620, () => {
        m.tone(n3[3], 'rose');
        m.tone(pod, 'rose');
        land(n3[3], 'rose', 18);
        land(pod, 'rose', 14);
        k.readout('OOM-KILLED', 'WHILE draft RUNS', 'CHECKPOINTS FOR plan, search, read ARE IN POSTGRES', 'rose');
      });
    }, at + 3.5);
    t.add(() => {
      m.tone(pod, 'blue');
      m.tone(n3[3], 'blue');
      route([cks[2], pod], 'cyan', 560);
      pin(pod.x, pod.y, 70, "getState().next = ['draft']", 'cyan');
      k.readout('invoke(null, { thread_id })', "next = ['draft']", 'RESUME FROM THE LAST CHECKPOINT', 'cyan');
    }, at + 5);
    [3, 4].forEach((i, j) =>
      t.add(() => {
        route([j ? n3[3] : pod, n3[i]], 'green', 620, () => {
          land(n3[i], 'green');
          m.toggle(true, cks[i]);
        });
      }, at + 6.2 + j * 1.1),
    );
    t.add(() => k.readout('ONLY draft AND review RAN', 'SAVED 3 LLM CALLS', '~40 S, ~$0.12 · MAKE SIDE-EFFECTING NODES IDEMPOTENT', 'green'), at + 7.8);
  }
  function runFork(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.set(true, ...cks);
      n3.forEach((o) => m.tone(o, 'blue'));
      m.tone(pod, 'blue');
      m.toggle(false, ...fork);
      m.tone(n3[1], 'amber');
      pin(n3[0].x, n3[0].y, 110, 'query: “EU AI Act fines”', 'amber');
      k.readout('THE REPORT USED 2024 DATA', 'FIND THE SNAPSHOT', "getStateHistory: newest first · next = ['search']", 'amber');
    }, at);
    t.add(() => {
      land(cks[1], 'green', 14);
      pin(CX(1), 170, 60, 'updateState(snap.config, { query: “EU AI Act fines 2026” })', 'green');
      m.drawTrace(clock.timeline(), 0, true, forkT);
      k.readout('updateState → A NEW CHECKPOINT', 'FORK', 'THE ORIGINAL HISTORY IS UNTOUCHED', 'green');
    }, at + 1.4);
    fork.forEach((o, i) =>
      t.add(() => {
        m.toggle(true, o);
        route([i ? fork[i - 1] : cks[1], o], 'green', 620, () => land(o, 'green'));
      }, at + 2.6 + i * 0.9),
    );
    t.add(() => k.readout('invoke(null, forkConfig)', 'A NEW BRANCH', 'search → … → review · THE OLD BRANCH STAYS FOR COMPARISON', 'green'), at + 6.4);
  }

  /* ================= 4 · streaming ================= */
  const S4: [string, number][] = [
    ['RETRIEVE', -380],
    ['ANALYSE', -160],
    ['ANSWER', 60],
  ];
  const n4 = S4.map(([s, x]) => m.box({ x, y: -150, w: 120, d: 80, h: 32, tone: 'blue', look: 'none', label: s, spec: `NODE ${s.toLowerCase()} of the 3-node graph retrieve → analyse → answer.` }));
  const ui = m.box({ x: 380, y: -100, w: 90, d: 60, h: 40, look: 'pc', label: 'CHAT UI', sub: 'SSE OR WEBSOCKET', spec: 'THE CLIENT: chunks are forwarded over SSE or WebSocket; close the stream when the client disconnects.' });
  const TX = (s: number) => -420 + s * 130;
  const tl4 = m.plane({ x: 0, y: 170, kind: 'floor', spec: 'THE RUN: total 6.1 s whichever way you call it.' });
  k.mk('path', { class: 'pg-ink-thin', d: `M${TX(0)},0 H${TX(6.1)}` }, tl4.g);
  const EV: [number, string, string, number][] = [
    [0.12, '120 ms', 'custom', 1],
    [1.4, '1.4 s', 'updates', -1],
    [1.5, '1.5 s', 'custom', 1],
    [3.9, '3.9 s', 'updates', -1],
    [4.5, '4.5 s', 'messages', 1],
    [6.1, '6.1 s', 'done', 1],
  ];
  EV.forEach(([s, l, , side]) => {
    k.mk('path', { class: 'pg-ink-thin', d: `M${TX(s)},-6 V6` }, tl4.g);
    txt(k, tl4.g, TX(s), side > 0 ? 28 : -14, l, 'pg-ring-l', 'middle').style.fontSize = '14px';
  });
  const now4 = m.prism({ x: TX(0), y: 170, base: cyl(9, 10), h: 16, tone: 'amber', look: 'none', shadow: false, spec: 'NOW on the 6.1 s run.', depthBias: 20 });
  st.add('str', [...n4, ui, now4], [tl4]);
  let mode4: 'invoke' | 'stream' = 'stream';
  function runStream(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      now4.x = TX(0);
      clock.to(now4, { x: TX(6.1), duration: 6.1, ease: 'none' });
      k.readout(mode4 === 'invoke' ? 'invoke()' : "streamMode: ['custom', 'updates', 'messages']", '…', 'Q: “SUMMARISE OUR Q3 CHURN DRIVERS”');
    }, at);
    t.add(() => route([n4[0], n4[1]], 'blue', 400), at + 1.4);
    t.add(() => route([n4[1], n4[2]], 'blue', 600), at + 3.9);
    if (mode4 === 'invoke') {
      t.add(() => {
        pin(ui.x, ui.y, 100, 'spinner…', 'amber');
        k.readout('invoke()', 'SPINNER', 'THE USER STARES AT A SPINNER FOR 6.1 S', 'amber');
      }, at + 0.3);
      t.add(() => {
        route([n4[2], ui], 'green', 700, () => land(ui, 'green', 14));
        k.readout('invoke() · 6.1 S', 'FIRST SIGN OF LIFE 6.1 S', 'THE WHOLE LETTER AT ONCE', 'amber');
      }, at + 6.1);
      return;
    }
    const send = (from: Prism, c: Color, s: string, sub: string) => {
      route([from, ui], c, 900, () => land(ui, c, 6));
      k.readout(s, sub, 'TOTAL LATENCY AND COST UNCHANGED', c);
    };
    t.add(() => send(n4[0], 'amber', '120 MS · custom', '“Searching 3 data sources”'), at + 0.12);
    t.add(() => send(n4[0], 'cyan', '1.4 S · updates', 'retrieve DONE (42 ROWS)'), at + 1.4);
    t.add(() => send(n4[1], 'amber', '1.5 S · custom', '“Analysing 42 rows”'), at + 1.5);
    t.add(() => send(n4[1], 'cyan', '3.9 S · updates', 'analyse DONE'), at + 3.9);
    for (let i = 0; i < 8; i++) t.add(() => route([n4[2], ui], 'green', 1000), at + 4.5 + i * 0.2);
    t.add(() => k.readout("4.5 S · messages (langgraph_node === 'answer')", 'FIRST TOKEN', 'TOKENS FILTERED BY metadata.langgraph_node', 'green'), at + 4.5);
    t.add(() => k.readout('6.1 S · DONE', 'FIRST SIGN OF LIFE ~120 MS', 'FIRST ANSWER WORD AT 4.5 S, SAME TOTAL LATENCY AND COST', 'green'), at + 6.1);
  }

  /* ================= 5 · interrupt() and Command({ resume }) ================= */
  const mail = m.box({ x: -450, y: -60, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'EMAIL AGENT', sub: 'PROPOSES send_email', spec: 'THE AGENT proposes send_email({ to: "cfo@acme.com", subject: "Q3 numbers", body: "…" }).' });
  const review = m.box({ x: -210, y: -60, w: 20, d: 150, h: 60, tone: 'amber', glass: 0.5, shadow: false, look: 'none', label: 'REVIEW', sub: 'interrupt({ toolCalls })', spec: 'THE REVIEW NODE calls interrupt({ toolCalls }). It needs a checkpointer and a thread_id; on resume the node re-runs from its first line.' });
  const ck5 = m.prism({ x: -210, y: 170, base: cyl(46), h: 36, tone: 'cyan', look: 'db', label: 'CHECKPOINT', sub: 'THREAD mail-311', labelAt: 'front', spec: 'THE CHECKPOINT is in Postgres; the HTTP request ends. The caller sees __interrupt__[0].value.toolCalls.' });
  const person = m.box({ x: 60, y: 170, w: 56, d: 56, h: 30, look: 'person', label: 'REVIEWER', sub: 'TWO HOURS LATER', labelAt: 'front', spec: 'THE REVIEWER approves, edits the arguments, or rejects with a reason.' });
  const toolN = m.box({ x: 60, y: -60, w: 120, d: 80, h: 30, tone: 'cyan', look: 'none', label: 'TOOLNODE', sub: 'send_email', spec: 'ToolNode runs the (possibly edited) tool call.' });
  const cfo = m.box({ x: 380, y: -170, w: 110, d: 60, h: 24, tone: 'grey', look: 'none', label: 'cfo@acme.com', spec: 'THE ORIGINAL RECIPIENT.' });
  const fin = m.box({ x: 380, y: 40, w: 110, d: 60, h: 24, tone: 'grey', look: 'none', label: 'finance-team@acme.com', labelAt: 'front', spec: 'THE EDITED RECIPIENT: the AI message is replaced (same id, edited args).' });
  const t5 = m.trace([[-450, -60], [60, -60]]);
  st.add('hitl', [mail, review, ck5, person, toolN, cfo, fin], [], [t5]);
  let dec: 'approve' | 'edit' | 'reject' = 'edit';
  function runHitl(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.tone(review, 'amber');
      [cfo, fin].forEach((o) => m.tone(o, 'grey'));
      route([mail, review], 'mag', 600, () => land(review, 'amber', 12));
      k.readout('PROPOSED', 'send_email', "to: 'cfo@acme.com' · subject: 'Q3 numbers'", 'mag');
    }, at);
    t.add(() => {
      route([review, ck5], 'amber', 560, () => land(ck5, 'cyan'));
      pin(review.x, review.y, 90, "__interrupt__[0]…args.to = 'cfo@acme.com'", 'amber');
      k.readout('interrupt() · PAUSED', 'CHECKPOINT SAVED', 'THE HTTP REQUEST ENDS; NOTHING RUNS WHILE WE WAIT', 'amber');
    }, at + 1.1);
    t.add(() => route([ck5, person], 'cyan', 560), at + 2.3);
    t.add(() => {
      unpin();
      const c: Color = dec === 'reject' ? 'rose' : dec === 'edit' ? 'amber' : 'green';
      m.tone(review, c);
      route([person, review], c, 560, () => land(review, c, 14));
      k.readout('Command({ resume: decision })', dec.toUpperCase(), 'review RE-RUNS FROM ITS FIRST LINE; interrupt() NOW RETURNS THE DECISION', c);
    }, at + 3.5);
    t.add(() => {
      if (dec === 'reject') {
        route([review, mail], 'rose', 560, () => land(mail, 'rose'));
        pin(mail.x, mail.y, 90, 'ToolMessage: “Do not share Q3 before earnings”', 'rose');
        k.readout('REJECT → goto agent', 'NOT SENT', '“Understood, I won’t send it.”', 'rose');
        return;
      }
      const to = dec === 'edit' ? fin : cfo;
      route([review, toolN, to], 'green', 560, () => {
        m.tone(to, 'green');
        land(to, 'green', 14);
      });
      k.readout(dec === 'edit' ? 'EDIT → SAME MESSAGE ID, NEW ARGS' : 'APPROVE → goto tools UNCHANGED', dec === 'edit' ? 'finance-team@acme.com' : 'cfo@acme.com', 'ToolNode SENDS THE EMAIL', 'green');
    }, at + 4.7);
  }

  /* ================= 6 · subgraphs and Send ================= */
  const split = m.box({ x: -430, y: 0, w: 90, d: 90, h: 34, tone: 'blue', look: 'doc', label: 'SPLIT', sub: '40 PAGES → 8 SECTIONS', spec: 'split produces 8 sections; the conditional edge returns 8 Send("summarise", { section }) objects.' });
  const WY = (i: number) => -210 + i * 60;
  const workers6 = Array.from({ length: 8 }, (_, i) => m.box({ x: -60, y: WY(i), w: 60, d: 44, h: 22, tone: 'cyan', look: 'none', label: `§${i + 1}`, labelAt: 'side', spec: `WORKER summarise(section ${i + 1}): it sees only its payload, not the full state.` }));
  const combine = m.box({ x: 230, y: -60, w: 110, d: 90, h: 36, tone: 'green', look: 'none', label: 'COMBINE', sub: 'summaries: concat', spec: 'combine runs once after all workers; summaries uses a concat reducer, so it sees all 8 entries (in task order, not finish order).' });
  const sub6 = m.box({ x: 280, y: 170, w: 170, d: 110, h: 40, tone: 'mag', glass: 0.3, look: 'none', label: 'RISK SUBGRAPH', sub: 'PRIVATE messages', labelAt: 'front', spec: 'THE CLAUSE-RISK CHECKER: its own compiled graph with private messages, invoked inside assessRisk with { text }.' });
  const subIn = [0, 1].map((i) => m.prism({ x: 250 + i * 60, y: 170, base: cyl(14, 10), h: 20, tone: 'mag', look: 'none', shadow: false, spec: 'A NODE inside the subgraph.' }));
  st.add('send', [split, ...workers6, combine, sub6, ...subIn]);
  let par6 = true;
  let red6 = true;
  function runSend(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      workers6.forEach((w) => m.tone(w, 'cyan'));
      m.tone(combine, 'green');
      k.readout(par6 ? '8 × Send("summarise", { section })' : 'SEQUENTIAL', par6 ? 'ONE SUPERSTEP' : '8 × ~3 S', 'CONTRACT REVIEW, 40 PAGES');
    }, at);
    const step = par6 ? 0 : 0.55;
    workers6.forEach((w, i) =>
      t.add(() => {
        route([split, w], 'cyan', 700, () => {
          land(w, 'cyan', 6);
          m.tone(w, 'green');
          route([w, combine], red6 ? 'green' : 'rose', 700);
        });
        if (!par6) k.readout('SEQUENTIAL', `SECTION ${i + 1} / 8`, '8 × ~3 S = 24 S');
      }, at + 0.5 + i * step),
    );
    t.add(
      () => {
        if (!red6) {
          m.tone(combine, 'rose');
          land(combine, 'rose', 20);
          pin(combine.x, combine.y, 70, 'InvalidUpdateError', 'rose');
          k.readout('summaries: NO REDUCER', 'InvalidUpdateError', '8 NODES WROTE ONE LAST-WRITE-WINS KEY IN ONE SUPERSTEP', 'rose');
          return;
        }
        land(combine, 'green', 16);
        k.readout(par6 ? 'SEND · ~3.5 S + COMBINE ~2 S' : 'SEQUENTIAL', par6 ? '≈ 5.5 S' : '24 S', 'SAME TOKEN COST · ALL 8 SUMMARIES MERGED BY THE REDUCER', 'green');
      },
      at + 0.5 + 7 * step + 1.5,
    );
  }
  function runSub(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      route([combine, sub6], 'mag', 560, () => {
        subIn.forEach((o) => land(o, 'mag', 8));
        route([subIn[0], subIn[1]], 'mag', 400);
      });
      k.readout('assessRisk → subgraph.invoke({ text })', 'DIFFERENT SCHEMA', 'THE CHILD KEEPS ITS OWN PRIVATE messages', 'mag');
    }, at);
    t.add(() => {
      route([sub6, combine], 'green', 560);
      pin(combine.x, combine.y, 70, '{ riskScore: 0.72 }', 'green');
      k.readout('THE PARENT STORES ONLY', '{ riskScore: 0.72 }', 'A SUBGRAPH INHERITS THE PARENT’S CHECKPOINTER', 'green');
    }, at + 1.8);
  }

  /* ================= 7 · Store, long-term memory, production ================= */
  const th1 = m.box({ x: -400, y: -170, w: 110, d: 70, h: 28, tone: 'blue', look: 'none', label: 'THREAD t-101', sub: 'MONDAY', spec: 'THREAD t-101: “I went vegetarian last month.” Its checkpointer holds this conversation only.' });
  const th2 = m.box({ x: -400, y: 130, w: 110, d: 70, h: 28, tone: 'blue', look: 'none', label: 'THREAD t-188', sub: 'NEXT MONDAY', labelAt: 'front', spec: 'THREAD t-188: “Plan 3 dinners.” A new thread: its checkpointer is empty.' });
  const plan = m.box({ x: -130, y: 130, w: 100, d: 70, h: 32, tone: 'mag', look: 'robot', label: 'PLAN', labelAt: 'front', spec: 'THE plan NODE calls search(namespace) and adds what it finds to the system prompt.' });
  const remember = m.box({ x: -130, y: -170, w: 100, d: 70, h: 28, tone: 'mag', look: 'none', label: 'REMEMBER', spec: 'THE remember NODE writes put(["user-7", "prefs"], "diet", { value: "vegetarian", since: "2026-09" }).' });
  const d7 = m.box({ x: 200, y: -20, z0: 0, w: 150, d: 100, h: 36, tone: 'amber', look: 'none', label: "['user-7', 'prefs']", labelAt: 'side', spec: 'NAMESPACE ["user-7", "prefs"]: user-7’s drawer in the Store.' });
  const d9 = m.box({ x: 200, y: -20, z0: 40, w: 150, d: 100, h: 36, tone: 'grey', look: 'none', label: "['user-9', 'prefs']", labelAt: 'side', spec: 'NAMESPACE ["user-9", "prefs"]: user-9’s drawer, empty.' });
  const u9 = m.box({ x: -400, y: -20, w: 56, d: 56, h: 30, look: 'person', label: 'USER-9', labelAt: 'side', spec: 'ANOTHER USER, searching their own namespace.' });
  st.add('mem', [th1, th2, plan, remember, d7, d9, u9]);
  let user7 = true;
  let scoped = true;
  function runMem(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.setLabel(d7, scoped ? "['user-7', 'prefs']" : "['prefs']");
      m.toggle(scoped, d9);
      m.tone(d7, 'amber');
      route([th1, remember, d7], 'amber', 600, () => land(d7, 'amber', 12));
      k.readout('MONDAY · THREAD t-101', 'put(…, "diet")', `${scoped ? "['user-7', 'prefs']" : "['prefs']"} → { value: 'vegetarian' }`, 'amber');
    }, at);
    t.add(() => {
      const from = user7 ? th2 : u9;
      const drawer = scoped && !user7 ? d9 : d7;
      route([from, plan, drawer], 'cyan', 600, () => {
        const hit = user7 || !scoped;
        route([drawer, plan], hit ? (user7 ? 'green' : 'rose') : 'cyan', 600, () => land(plan, hit ? (user7 ? 'green' : 'rose') : 'cyan', 12));
        if (user7) {
          pin(plan.x, plan.y, 70, 'mushroom risotto · chickpea curry · veggie tacos', 'green');
          k.readout('NEW THREAD t-188 · CHECKPOINTER EMPTY', 'search → 1 ITEM', 'SYSTEM PROMPT GAINS “Diet: vegetarian”', 'green');
        } else if (scoped) k.readout("USER-9 · ['user-9', 'prefs']", 'NOTHING', 'NOTHING FROM USER-7: ISOLATED BY NAMESPACE', 'cyan');
        else {
          pin(plan.x, plan.y, 70, 'Diet: vegetarian (user-7’s!)', 'rose');
          k.readout("NAMESPACE ['prefs'] · NO USER ID", 'LEAKED', 'THE MOST COMMON STORE BUG', 'rose');
        }
      });
    }, at + 2);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'One shared state flows through nodes and edges',
      body: '<p>A chain is a straight pipe; an agent loop is a <code>while</code> hidden in a function. LangGraph makes the flowchart explicit: <b>nodes</b> are functions, <b>edges</b> are arrows, and one shared <b>state</b> flows through them. Each node returns a <b>partial</b> update; a <b>reducer</b> <code>(current, update) =&gt; next</code> decides how it merges. No reducer = last write wins. You must <code>compile()</code> before <code>invoke()</code>.</p><p>Ticket triage, 3 nodes: with a concat reducer the log ends as <code>[classify, extract, reply]</code>. Without it: <code>[reply]</code>, and nothing errors.</p>',
      try: () => toggle('red', 'log has a concat reducer', reducer) + `<div class="pg-row">${button('run', 'Run the graph', 'primary')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          k.rerun('fund', (t) => runTriage(t, 0));
        };
        k.ui.toggle('red', (on) => {
          reducer = on;
          go();
        });
        k.ui.click('run', go);
      },
      enter() {
        reducer = true;
      },
      build(t) {
        st.show(t, 'fund', HOME, true);
        m.drawTrace(t, 1.4, true, t1);
        runTriage(t, 1.8);
      },
    },
    {
      title: 'Conditional edges route; an edge back makes the agent loop',
      body: '<p>A conditional edge is a traffic light: after a node runs, <code>route(state)</code> names the next node (or <code>END</code>). Point an edge back and you have the agent ↔ tools loop. <code>ToolNode</code> runs every tool call in parallel; <code>toolsCondition</code> says “tools” or END.</p><p>Paris vs Rome: 3 supersteps. If the weather API is down, the model retries forever: each round costs 2 supersteps, so <code>recursionLimit</code> (default <b>25</b>) throws <code>GraphRecursionError</code> after ~12 rounds. A <code>toolRounds</code> counter capped at 3 ends gracefully instead.</p>',
      try: () =>
        seg('api', 'Weather API', [['up', 'API up'], ['down', 'API down']], api) + toggle('cap', 'Cap toolRounds at 3 in state', capped) + `<div class="pg-row">${button('run', 'Ask again', 'primary')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          unpin();
          k.rerun('loop', (t) => runLoop(t, 0));
        };
        k.ui.seg('api', (v) => {
          api = v as typeof api;
          go();
        });
        k.ui.toggle('cap', (on) => {
          capped = on;
          go();
        });
        k.ui.click('run', go);
      },
      enter() {
        api = 'up';
        capped = false;
      },
      build(t) {
        st.show(t, 'loop', P_LOOP);
        m.drawTrace(t, 1.2, true, loopT);
        runLoop(t, 1.6);
      },
    },
    {
      title: 'A checkpoint after every superstep: resume, replay, fork',
      body: '<p>A checkpointer is a save-game system: after every superstep it writes a snapshot for the <b>thread</b>. <code>getState</code> shows <code>next</code>; <code>invoke(null, config)</code> resumes after a crash; <code>updateState</code> writes a <b>new</b> checkpoint (a fork) and never rewrites history. <code>PostgresSaver</code> + <code>setup()</code> for production.</p><p>Thread <code>job-981</code>: the pod is OOM-killed during <code>draft</code>; on restart only draft and review run, saving 3 LLM calls (~40 s, ~$0.12). Then the report used 2024 data, so fork at <code>search</code> with a new query.</p>',
      try: () => seg('ck', 'Scenario', [['crash', 'OOM-kill during draft'], ['fork', 'Time travel: fork at search']], 'fork'),
      onTry() {
        k.ui.seg('ck', (v) => {
          k.finishBuild();
          m.clear();
          unpin();
          k.rerun('ck', (t) => (v === 'crash' ? runCrash(t, 0) : runFork(t, 0)));
        });
      },
      build(t) {
        st.show(t, 'ck', P_CK);
        runCrash(t, 1.6);
        runFork(t, 10.4);
      },
    },
    {
      title: 'Stream the run instead of waiting for the whole letter',
      body: '<p><code>invoke()</code> waits for the whole letter; <code>stream()</code> reads it as it is written. <b>values</b> = full state, <b>updates</b> = per-node deltas, <b>messages</b> = LLM tokens, <b>custom</b> = your own events via <code>config.writer</code>. Several modes yield <code>[mode, chunk]</code>; filter tokens with <code>metadata.langgraph_node</code>.</p><p>“Summarise our Q3 churn drivers” takes 6.1 s either way. Streamed, the first sign of life is at ~120 ms and the first answer word at 4.5 s, with zero change in total latency or cost.</p>',
      try: () => seg('mode', 'Call', [['invoke', 'invoke()'], ['stream', 'stream()']], mode4),
      onTry() {
        k.ui.seg('mode', (v) => {
          k.finishBuild();
          m.clear();
          unpin();
          mode4 = v as typeof mode4;
          k.rerun('str', (t) => runStream(t, 0));
        });
      },
      enter() {
        mode4 = 'stream';
      },
      build(t) {
        st.show(t, 'str', P_STR);
        runStream(t, 1.6);
      },
    },
    {
      title: 'interrupt() pauses inside a node; Command({ resume }) answers',
      body: '<p><code>interrupt(payload)</code> is a pause button inside a node: the graph saves its place (it needs a checkpointer and a <code>thread_id</code>), hands the payload to your app under <code>__interrupt__</code>, and waits. <code>Command({ resume: value })</code> makes <code>value</code> the return of <code>interrupt()</code>, and the node <b>re-runs from its first line</b>.</p><p>Approve: go to tools unchanged. Edit: replace the AI message (same id) with the edited call. Reject: a ToolMessage with the reason goes back to the agent.</p>',
      try: () => seg('dec', 'Reviewer', [['approve', 'Approve'], ['edit', 'Edit recipient'], ['reject', 'Reject']], dec),
      onTry() {
        k.ui.seg('dec', (v) => {
          k.finishBuild();
          m.clear();
          unpin();
          dec = v as typeof dec;
          k.rerun('hitl', (t) => runHitl(t, 0));
        });
      },
      enter() {
        dec = 'edit';
      },
      build(t) {
        st.show(t, 'hitl', P_HITL);
        m.drawTrace(t, 1.2, true, t5);
        runHitl(t, 1.6);
      },
    },
    {
      title: 'Send fans out map-reduce workers; subgraphs package teams',
      body: '<p><code>Send</code> is a dispatcher handing each worker its own envelope: each worker sees <b>only its payload</b>, all run in the <b>same superstep</b>, and their writes merge through the key’s <b>reducer</b> (without one: <code>InvalidUpdateError</code>). A plain edge to <code>combine</code> runs it once.</p><p>A 40-page contract, 8 sections: sequential 8 × ~3 s = 24 s; with Send ≈ 3.5 s + 2 s combine ≈ 5.5 s, same token cost. The clause-risk checker is a <b>subgraph</b> with private <code>messages</code>; the parent stores only <code>{ riskScore: 0.72 }</code>.</p>',
      try: () =>
        seg('par', 'Fan-out', [['seq', 'Sequential'], ['send', 'Send']], par6 ? 'send' : 'seq') +
        toggle('red6', 'summaries has a concat reducer', red6) +
        `<div class="pg-row">${button('sub', 'Assess risk (subgraph)')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          unpin();
          k.rerun('send', (t) => runSend(t, 0));
        };
        k.ui.seg('par', (v) => {
          par6 = v === 'send';
          go();
        });
        k.ui.toggle('red6', (on) => {
          red6 = on;
          go();
        });
        k.ui.click('sub', () => {
          k.finishBuild();
          m.clear();
          k.rerun('send', (t) => runSub(t, 0));
        });
      },
      enter() {
        par6 = true;
        red6 = true;
      },
      build(t) {
        st.show(t, 'send', P_SEND);
        runSend(t, 1.6);
        runSub(t, 4.8);
      },
    },
    {
      title: 'The checkpointer is a notepad; the Store is a filing cabinet',
      body: '<p>The checkpointer holds <b>one thread</b>, written automatically every superstep. The <b>Store</b> survives across all of a user’s threads, written explicitly by your nodes: <code>put</code>, <code>get</code>, <code>search</code> under a <b>namespace</b>. Namespace keys by the user id.</p><p>Thread t-101 stores “vegetarian”; a week later, new thread t-188 finds it with <code>search([\'user-7\', \'prefs\'])</code>. A namespace without the user id leaks it to everyone. In production: LangSmith tracing, 42 unit tests with a fake model in 3 s for $0, 15 nightly evals for ~$0.40; <code>MemorySaver</code> is dev-only.</p>',
      try: () => seg('who', 'Next Monday', [['7', 'user-7 plans dinners'], ['9', 'user-9 searches']], user7 ? '7' : '9') + toggle('ns', 'Namespace includes the user id', scoped),
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          unpin();
          k.rerun('mem', (t) => runMem(t, 0));
        };
        k.ui.seg('who', (v) => {
          user7 = v === '7';
          go();
        });
        k.ui.toggle('ns', (on) => {
          scoped = on;
          go();
        });
      },
      enter() {
        user7 = true;
        scoped = true;
      },
      build(t) {
        st.show(t, 'mem', P_MEM);
        runMem(t, 1.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      tags.length = 0;
      reducer = true;
      api = 'up';
      capped = false;
      mode4 = 'stream';
      dec = 'edit';
      par6 = true;
      red6 = true;
      user7 = true;
      scoped = true;
    },
  };
}

const script: TopicScript = {
  marks: ['State graph', 'Loops', 'Checkpoints', 'Streaming', 'interrupt()', 'Send', 'Store'],
  label:
    'A 3D model of LangGraph on a plinth: a triage graph whose log channel stacks through a reducer, an agent and tools loop with 25 superstep pads, checkpoints in Postgres with a crash and a fork, a streamed run to a chat UI, an interrupt gate with a reviewer, a Send fan-out to eight workers with a subgraph, and a Store cabinet shared across threads',
  titleBlock: { title: 'LANGGRAPH · THE STATE-GRAPH WORKSHOP', drawing: 'DRAWING L.02 · GENAI.LEARN', scale: '1 PACKET = 1 UPDATE · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
