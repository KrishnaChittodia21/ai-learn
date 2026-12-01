// Agent Memory & Tools playground: "The memory house", one station per Learn section on one plinth.
// 1 a stateless agent reads from episodic, semantic and procedural stores into working memory, acts, then writes;
// 2 sixty turns of history poured into a context tower under a 12K budget (full, window or summary buffer); 3 three
// memories as stacked recency / importance / relevance towers, plus the write path; 4 a field of 140 tools, named,
// namespaced, then retrieved; 5 MemGPT's context window as RAM over recall and archival stores; 6 sleep-time compute
// moving memory work off the hot path; 7 a Voyager-style skill library that grows behind a write gate.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_SHORT: Pose = { az: -0.2, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };
const P_LONG: Pose = { az: -0.14, el: 0.56, zoom: 0.86, fx: 0, fy: 0 };
const P_TOOLS: Pose = { az: -0.18, el: 0.66, zoom: 0.84, fx: 0, fy: 0 };
const P_VC: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_SLEEP: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_SKILL: Pose = { az: -0.2, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE MEMORY HOUSE · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const setH = (o: Prism, H: number, d = 0.7) => {
    o.H = H;
    clock.to(o, { h: H, duration: d, ease: 'power3.inOut' });
  };
  const floorText = (x: number, y: number, s: string, size = 15) => {
    const pl = m.plane({ x, y, kind: 'floor' });
    txt(k, pl.g, 0, 0, s, 'pg-ring-l').style.fontSize = `${size}px`;
    return pl;
  };

  /* ================= 1 · four kinds of memory ================= */
  const user = m.box({ x: -470, y: 150, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE REQUEST: “Add retries to the payment client like last time.”' });
  const agent = m.box({ x: -60, y: -60, w: 90, d: 80, h: 44, tone: 'mag', look: 'robot', label: 'AGENT', sub: 'THE LLM IS STATELESS', spec: 'AN LLM IS STATELESS: every call starts from zero. Memory is whatever your code puts back into the prompt.' });
  const working = m.box({ x: -60, y: 150, w: 150, d: 100, h: 26, tone: 'blue', look: 'none', label: 'WORKING', sub: 'THE CONTEXT WINDOW', labelAt: 'front', spec: 'WORKING MEMORY: the current task state in the context window (the open payment.ts, 1.8K tokens, + the request).' });
  const episodic = m.box({ x: -380, y: -190, w: 150, d: 60, h: 30, tone: 'cyan', look: 'queue', label: 'EPISODIC', sub: 'WHAT HAPPENED', spec: 'EPISODIC: past experiences, in an event log or vector store. Hit (similarity 0.82): “2026-09-12: added exponential backoff with jitter to orders.ts using p-retry, 3 attempts, user approved.”' });
  const semantic = m.prism({ x: 300, y: -190, base: cyl(50), h: 36, tone: 'green', look: 'db', label: 'SEMANTIC', sub: 'FACTS · PREFERENCES', spec: 'SEMANTIC: facts and preferences in a KV / vector / graph store. Hits: “repo uses pnpm”, “user dislikes new dependencies unless already installed”.' });
  const procedural = m.box({ x: 340, y: 130, w: 120, d: 80, h: 30, tone: 'amber', look: 'none', label: 'PROCEDURAL', sub: 'HOW TO ACT · VERSIONED', labelAt: 'front', spec: 'PROCEDURAL: system prompt, tools, code, skills. Rule: “run pnpm test after edits”. It changes behaviour for everyone, so version and review it.' });
  st.add('kinds', [user, agent, working, episodic, semantic, procedural]);
  let replay = false;
  function drawWorking() {
    setH(working, replay ? 160 : 26);
    m.setLabel(working, replay ? 'WORKING · 40K' : 'WORKING · 2.6K', replay ? 'REPLAYING SEPTEMBER’S HISTORY' : 'ASSEMBLED FROM MEMORY');
    m.tone(working, replay ? 'rose' : 'blue');
    k.readout('ASSEMBLED PROMPT', replay ? '40K TOKENS' : '2.6K TOKENS', replay ? 'THE WHOLE HISTORY, EVERY CALL' : 'INSTEAD OF REPLAYING A 40K-TOKEN HISTORY', replay ? 'rose' : 'green');
  }
  function runKinds(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.tag(user.x, user.y, 70, '“Add retries … like last time”', 'amber');
      route([user, working], 'amber', 560);
      k.readout('READ', 'RETRIEVE INTO WORKING MEMORY', 'EPISODIC · SEMANTIC · PROCEDURAL');
    }, at);
    t.add(() => {
      route([episodic, working], 'cyan', 520);
      m.tag(episodic.x, episodic.y, 140, 'EPISODE · SIMILARITY 0.82', 'cyan');
    }, at + 0.9);
    t.add(() => {
      route([semantic, working], 'green', 480);
      m.tag(semantic.x, semantic.y, 150, 'REPO USES PNPM', 'green');
    }, at + 1.4);
    t.add(() => route([procedural, working], 'amber', 480), at + 1.9);
    t.add(drawWorking, at + 2.8);
    t.add(() => {
      route([working, agent], 'mag', 520);
      k.readout('ACT', 'REUSES P-RETRY', 'ALREADY INSTALLED · RUNS PNPM TEST');
    }, at + 3.8);
    t.add(() => {
      route([agent, episodic], 'mag', 480, () => land(episodic, 'cyan', 12));
      k.readout('WRITE', 'A NEW EPISODE', '“added retries to payment.ts, same pattern”', 'green');
    }, at + 5);
  }

  /* ================= 2 · short-term memory ================= */
  const GROUPS = 12; // 60 turns as 12 groups of 5
  const turns = Array.from({ length: GROUPS }, (_, i) => m.box({ x: -470 + i * 62, y: 170, w: 46, d: 46, h: 16, tone: i === 0 ? 'amber' : 'cyan', look: 'none', spec: `TURNS ${i * 5 + 1}–${i * 5 + 5}${i === 0 ? ': the user gave order #A-77812 in turn 4' : ''}.` }));
  const turnsTxt = floorText(-490, 258, 'TURNS 1–60 · 48K TOKENS OF HISTORY');
  const TK = 4; // tower units per 1K tokens
  const tower = m.box({ x: 330, y: -60, w: 110, d: 110, h: 48 * TK, tone: 'cyan', look: 'none', glass: 0.55, label: 'HISTORY SENT', sub: '48K', labelAt: 'front', spec: 'THE HISTORY RESENT ON EVERY CALL. You pay for every input token on every step.' });
  const summ = m.box({ x: 330, y: -60, w: 110, d: 110, h: 6, tone: 'amber', look: 'none', shadow: false, spec: 'ROLLING SUMMARY of turns 1–50 (≈600 tokens): “Order A-77812, damaged blender, wants refund not replacement, already sent photos”.' });
  const cap = m.box({ x: 330, y: -60, z0: 12 * TK, w: 170, d: 170, h: 1.5, tone: 'rose', look: 'none', glass: 0.3, shadow: false, label: '12K BUDGET', labelAt: 'side', labelDx: 10, depthBias: 40, spec: 'THE HISTORY BUDGET: 12K tokens. Budget history in tokens, not turns.' });
  const shortAgent = m.box({ x: 60, y: -90, w: 70, d: 60, h: 34, tone: 'mag', look: 'robot', label: 'SUPPORT AGENT', sub: '8 MODEL CALLS / TURN', spec: 'A SUPPORT AGENT after 60 turns: 8 model calls per turn, each resending the history.' });
  st.add('short', [...turns, tower, summ, cap, shortAgent], [turnsTxt]);
  let strat: 'full' | 'window' | 'summary' = 'summary';
  function drawStrat() {
    const kept = strat === 'full' ? GROUPS : 2;
    turns.forEach((o, i) => {
      const on = i >= GROUPS - kept;
      m.tone(o, on ? 'cyan' : strat === 'summary' && i < 10 ? 'amber' : 'grey');
      clock.to(o, { lift: on ? 10 : 0, duration: 0.3 });
    });
    const kTok = strat === 'full' ? 48 : 7.5;
    clock.to(summ, { h: strat === 'summary' ? 6 : 0, duration: 0.4 });
    summ.H = strat === 'summary' ? 6 : 0.01;
    clock.to(tower, { z0: strat === 'summary' ? 6 : 0, duration: 0.5 });
    setH(tower, kTok * TK);
    m.tone(tower, strat === 'full' ? 'rose' : 'cyan');
    m.setLabel(tower, 'HISTORY SENT', strat === 'full' ? '48K · OVER BUDGET' : strat === 'window' ? '7.5K · LAST 10 TURNS' : '7.5K + ~600 SUMMARY');
    if (strat === 'full') k.readout('FULL BUFFER', '48K TOKENS / CALL', '$0.144 PER CALL AT $3 / 1M', 'rose');
    else if (strat === 'window') k.readout('WINDOW · LAST 10 TURNS', '7.5K · FITS', 'BUT FORGETS ORDER #A-77812 FROM TURN 4', 'amber');
    else k.readout('SUMMARY BUFFER', '8.1K TOKENS / CALL', '~$0.024 · ~5.9× CHEAPER · ORDER ID KEPT', 'green');
  }
  function pour(t: gsap.core.Timeline, at: number) {
    const kept = strat === 'full' ? GROUPS : 2;
    turns.forEach((o, i) => {
      if (i >= GROUPS - kept) t.add(() => route([o, tower], 'cyan', 700), at + (i - (GROUPS - kept)) * 0.12);
      else if (strat === 'summary') t.add(() => route([o, summ], 'amber', 700), at + i * 0.08);
    });
    if (strat === 'window') t.add(() => m.tag(turns[0].x, turns[0].y, 60, '#A-77812 DROPPED', 'rose'), at + 0.4);
    t.add(drawStrat, at + 1.6);
  }

  /* ================= 3 · long-term memory ================= */
  const MEMS: [string, string, number, number, number, number, string][] = [
    // id, text, hours ago, importance, cosine, recency, short name
    ['A', 'Vegetarian, allergic to peanuts', 720, 9, 0.62, 0.027, 'PEANUT ALLERGY'],
    ['B', 'Had pizza for lunch today', 4, 2, 0.71, 0.98, 'PIZZA FOR LUNCH'],
    ['C', 'Prefers quiet places, Indiranagar', 200, 6, 0.69, 0.367, 'QUIET PLACES'],
  ];
  const U = 70; // tower units per score point
  const MX = [-230, -10, 210];
  const segs = MEMS.map(([id, text, hrs, imp, cos, rec], i) => {
    const x = MX[i];
    const rp = m.box({ x, y: 120, w: 80, d: 80, h: Math.max(1.5, rec * U), labelAt: 'front', tone: 'cyan', look: 'none', spec: `${id} · RECENCY 0.995^${hrs} = ${rec.toFixed(3)}` });
    const ip = m.box({ x, y: 120, z0: rec * U, w: 80, d: 80, h: (imp / 10) * U, tone: 'amber', look: 'none', shadow: false, spec: `${id} · IMPORTANCE ${imp}/10 = ${(imp / 10).toFixed(1)}`, depthBias: 1 });
    const cp = m.box({ x, y: 120, z0: rec * U + (imp / 10) * U, w: 80, d: 80, h: cos * U, tone: 'mag', look: 'none', shadow: false, spec: `${id} “${text}” · RELEVANCE (cosine) ${cos}`, depthBias: 2 });
    m.setLabel(rp, id, MEMS[i][6]);
    return [rp, ip, cp] as const;
  });
  const legend = floorText(-470, 250, 'CYAN RECENCY · AMBER IMPORTANCE · MAGENTA RELEVANCE', 14);
  const WP: [string, string][] = [
    ['EXTRACT', 'EXTRACT atomic facts with a schema-constrained LLM call.'],
    ['REDACT', 'REDACT PII you may not keep (cards, government ids) before embedding.'],
    ['CONSOLIDATE', 'CONSOLIDATE: search near-duplicates (cosine > ~0.85); the LLM picks ADD / UPDATE / DELETE / NOOP.'],
    ['STORE', 'STORE with tenant_id, user_id, created_at, importance, source.'],
  ];
  const wpath = WP.map(([n, s], i) => m.box({ x: -330 + i * 210, y: -220, w: 100, d: 60, h: 20 + (i === 3 ? 10 : 0), tone: i === 1 ? 'rose' : i === 2 ? 'amber' : 'blue', look: i === 3 ? 'db' : 'none', label: n, spec: `WRITE PATH ${i + 1} · ${s}` }));
  st.add('long', [...segs.flat(), ...wpath], [legend]);
  let useImp = true;
  let pin = false;
  function drawScores(animate = true) {
    const d = animate ? 0.6 : 0.01;
    const sc = MEMS.map(([, , , imp, cos, rec]) => rec + (useImp ? imp / 10 : 0) + cos);
    segs.forEach(([, ip, cp], i) => {
      const [, , , imp, , rec] = MEMS[i];
      const ih = useImp ? (imp / 10) * U : 0;
      ip.H = Math.max(0.01, ih);
      clock.to(ip, { h: ih, duration: d });
      clock.to(cp, { z0: rec * U + ih, duration: d });
    });
    const order = [0, 1, 2].sort((a, b) => sc[b] - sc[a]);
    const top = pin ? [0, ...order.filter((i) => i !== 0)] : order;
    segs.forEach(([, , cp], i) => {
      const r = top.indexOf(i) + 1;
      m.setLabel(segs[i][0], `${MEMS[i][0]} · ${sc[i].toFixed(3)}${r === 1 ? ' · #1' : ''}${pin && i === 0 ? ' · PINNED' : ''}`, MEMS[i][6]);
      m.tone(cp, r === 1 ? 'green' : 'mag');
    });
    if (pin) k.readout('PINNED', 'THE ALLERGY IS ALWAYS IN', 'SAFETY-CRITICAL FACTS SKIP THE SCORE', 'green');
    else if (useImp) k.readout('RECENCY + IMPORTANCE + RELEVANCE', 'B 1.890 · C 1.657 · A 1.547', 'IMPORTANCE KEEPS THE ALLERGY NEAR THE TOP');
    else k.readout('RECENCY + RELEVANCE ONLY', `B ${sc[1].toFixed(3)} · C ${sc[2].toFixed(3)} · A ${sc[0].toFixed(3)}`, 'THE LUNCH MEMORY WINS; THE ALLERGY SINKS', 'rose');
  }
  function writeFact() {
    route(wpath, 'blue', 560, () => land(wpath[3], 'green', 12));
    clock.call(1.1, () => m.tag(wpath[2].x, wpath[2].y, 110, 'UPDATE: “moved to Pune” replaces “lives in Delhi”', 'amber'));
    k.readout('WRITE PATH · ASYNC', 'EXTRACT → REDACT → CONSOLIDATE → STORE', 'UPDATE, NOT A CONTRADICTION');
  }

  /* ================= 4 · tool selection ================= */
  const COLS = 14;
  const tools = Array.from({ length: 140 }, (_, i) => m.box({ x: -150 + (i % COLS) * 36, y: -200 + Math.floor(i / COLS) * 36, w: 26, d: 26, h: 8, tone: 'blue', look: 'none', shadow: false, labelAt: i === 9 * 14 + 3 || i === 9 * 14 + 10 ? 'front' : 'top', spec: `TOOL ${i + 1} of 140 across 6 MCP servers.` }));
  const CONF = 9 * COLS + 3; // front row, so their names sit on the open floor
  const DRIVE = 9 * COLS + 10;
  const CORE = [0, 1, 2];
  const RETR = [30, 45, 58, 61, 77, 92, 104, CONF]; // the 8 retrieved for this step; CONF stays down so its name stays on the floor
  const toolAgent = m.box({ x: -440, y: -40, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'ASSISTANT', sub: '200-QUERY EVAL', spec: 'AN INTERNAL ASSISTANT connected to 6 MCP servers exposing 140 tools.' });
  const defs = m.box({ x: -300, y: 170, w: 90, d: 90, h: 45 * 2.2, tone: 'rose', look: 'none', glass: 0.6, label: '45K', sub: 'TOOL TOKENS / STEP', labelAt: 'side', labelDx: 6, spec: 'TOOL DEFINITIONS sent on every call: ~45K tokens for all 140.' });
  const acc = m.box({ x: 430, y: 200, w: 80, d: 80, h: 71, tone: 'amber', look: 'none', label: '71%', sub: 'CORRECT TOOL', spec: 'SELECTION ACCURACY on a 200-query eval of query → expected tool.' });
  const tLbl = floorText(-40, 250, '140 TOOLS · 6 MCP SERVERS', 15);
  st.add('tools', [toolAgent, defs, acc], [tLbl]);
  // the 140 tools rise together (a station raises its parts one by one); other stations still put them away
  st.add('tool-grid', tools);
  const raiseTools = (t: gsap.core.Timeline, at: number) => t.to(tools, { alpha: 1, h: 8, fill: 1, duration: k.reduce() ? 0.01 : 0.5, stagger: k.reduce() ? 0 : 0.004 }, at);
  let lever: 'all' | 'names' | 'retrieve' = 'all';
  function drawTools() {
    const ret = lever === 'retrieve';
    tools.forEach((o, i) => {
      const core = CORE.includes(i);
      const picked = ret && (core || RETR.includes(i));
      const confuse = i === CONF || i === DRIVE;
      m.tone(o, picked ? (core ? 'amber' : 'green') : confuse ? (lever === 'all' ? 'rose' : 'cyan') : ret ? 'grey' : 'blue');
      clock.to(o, { lift: picked && !confuse ? 26 : 0, duration: 0.4 });
    });
    m.setLabel(tools[CONF], lever === 'all' ? 'search' : 'confluence_search');
    m.setLabel(tools[DRIVE], lever === 'all' ? 'search' : 'drive_search');
    if (tools[DRIVE].lt) tools[DRIVE].lt.style.opacity = ret ? '0' : '1';
    const [tok, pct] = ret ? [3.5, 89] : [45, lever === 'names' ? 83 : 71];
    setH(defs, tok * 2.2);
    m.setLabel(defs, `${tok === 45 ? '~45K' : '~3.5K'}`, 'TOOL TOKENS / STEP');
    m.tone(defs, ret ? 'green' : 'rose');
    setH(acc, pct);
    m.setLabel(acc, `${pct}%`, 'CORRECT TOOL');
    if (lever === 'all') k.readout('ALL 140 TOOLS EVERY CALL', '71% CORRECT', 'MOST ERRORS: SEARCH (CONFLUENCE) VS SEARCH (DRIVE)', 'rose');
    else if (lever === 'names') k.readout('NAMESPACED + “USE WHEN / DON’T”', '83% CORRECT', 'NAMING FIXES CONFUSION');
    else k.readout('TOP-8 RETRIEVED + 3 CORE', '89% · ~3.5K TOKENS', 'MEDIAN TTFT ~1.9 S → ~0.7 S', 'green');
  }

  /* ================= 5 · virtual context (MemGPT / Letta) ================= */
  const win = m.box({ x: 40, y: -130, w: 420, d: 150, h: 70, tone: 'blue', look: 'none', glass: 0.18, label: 'CONTEXT WINDOW = RAM', sub: '16K-TOKEN BUDGET', spec: 'THE CONTEXT WINDOW is RAM: 16K tokens here. The agent pages data in and out by calling memory tools.' });
  const BLOCKS: [string, number, string][] = [
    ['human', 1000, 'human (limit 1,000 chars): “Priya, PhD student, prefers APA citations, works on soil microbiomes”'],
    ['persona', 600, 'persona (600 chars): who the agent is'],
    ['task', 1500, 'task (1,500 chars): “Lit review on nitrogen fixation, 14 of 40 papers summarised”'],
  ];
  let bx = -150;
  const blocks = BLOCKS.map(([n, lim, s]) => {
    const w = lim / 11;
    const o = m.box({ x: bx + w / 2, y: -175, w, d: 40, h: 12, tone: 'amber', look: 'none', shadow: false, label: n, spec: `CORE BLOCK ${s}. The limit forces condensing instead of appending forever.`, depthBias: 20 });
    bx += w + 14;
    return o;
  });
  const msgs = m.box({ x: 40, y: -90, w: 380, d: 40, h: 10, tone: 'cyan', look: 'none', shadow: false, spec: 'MESSAGES in the window. Near the limit the runtime warns the agent; the oldest messages are evicted into a running summary.', depthBias: 20 });
  const recall = m.prism({ x: -220, y: 160, base: cyl(56), h: 40, tone: 'cyan', look: 'db', label: 'RECALL', sub: 'FULL MESSAGE HISTORY', labelAt: 'front', spec: 'RECALL MEMORY: the full message history, including turns that fell out of the window. conversation_search reads it.' });
  const archival = m.prism({ x: 260, y: 160, base: cyl(64), h: 50, tone: 'green', look: 'db', label: 'ARCHIVAL', sub: 'UNBOUNDED · SEARCHABLE', labelAt: 'front', spec: 'ARCHIVAL MEMORY: unbounded facts and documents. archival_memory_insert / archival_memory_search.' });
  const vcAgent = m.box({ x: -440, y: -60, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'RESEARCH ASSISTANT', sub: 'EDITS ITS OWN MEMORY', labelAt: 'front', spec: 'THE MODEL manages memory through tools: flexible, but memory quality now depends on its judgement. Evaluate it.' });
  st.add('vc', [win, ...blocks, msgs, recall, archival, vcAgent]);
  let used = 50;
  let paged = false;
  function drawUsed() {
    const w = 380 * (used / 100);
    msgs.base = [
      [-190, -20],
      [-190 + w, -20],
      [-190 + w, 20],
      [-190, 20],
    ];
    m.tone(msgs, used >= 70 ? 'rose' : 'cyan');
  }
  function setUsed(v: number) {
    used = v;
    drawUsed();
    if (v >= 70 && !paged) {
      paged = true;
      m.tag(win.x, win.y, 110, 'RUNTIME: ~70% OF THE BUDGET', 'rose');
      k.readout('TURN 212 · WARNING', `${v}% OF 16K`, 'SAVE WHAT MATTERS BEFORE EVICTION', 'rose');
      [0, 1, 2].forEach((i) => clock.call(0.4 + i * 0.35, () => route([vcAgent, archival], 'green', 560, () => land(archival, 'green', 8))));
      clock.call(1.6, () => {
        route([vcAgent, blocks[2]], 'amber', 520, () => land(blocks[2], 'amber', 10));
        k.readout('core_memory_replace(task)', '3 × archival_memory_insert', 'THEN THE OLDEST 60 MESSAGES ARE EVICTED', 'amber');
      });
      clock.call(2.8, () => {
        route([msgs, recall], 'cyan', 520);
        used = 56; // ~9K of 16K
        drawUsed();
        k.ui.set('used', 56);
        k.readout('PROMPT PER CALL', '~9K TOKENS', 'INSTEAD OF GROWING TO 120K+', 'green');
      });
    } else if (v < 70) {
      paged = false;
      k.readout('CONTEXT USED', `${v}% OF 16K`, 'CORE BLOCKS ALWAYS VISIBLE');
    }
  }
  function askSmith() {
    m.tag(vcAgent.x, vcAgent.y, 80, '“What did we decide about the 2019 Smith paper?”', 'amber');
    route([vcAgent, recall], 'blue', 520, () => {
      land(recall, 'cyan', 12);
      route([recall, vcAgent], 'green', 520);
      m.tag(recall.x, recall.y, 80, 'TURN 88: “exclude: field trial only”', 'green');
    });
    k.readout('NOT IN THE WINDOW', 'conversation_search("Smith 2019")', 'ANSWERS WITH TURN 88 AS THE SOURCE', 'green');
  }

  /* ================= 6 · sleep-time compute ================= */
  const coach = m.box({ x: -470, y: 160, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'A COACHING APP USER, waiting for each reply.' });
  const primary = m.box({ x: -280, y: 160, w: 80, d: 70, h: 38, tone: 'mag', look: 'robot', label: 'PRIMARY', labelAt: 'front', spec: 'THE PRIMARY AGENT answers the user. Anything it does inline adds latency the user feels.' });
  const CALLS: [string, string][] = [
    ['REPLY', 'REPLY: the one call the user is waiting for.'],
    ['EXTRACT', 'EXTRACT facts from the turn.'],
    ['DEDUPE', 'DEDUPE against existing memories.'],
  ];
  const calls = CALLS.map(([n, s], i) => m.box({ x: -90 + i * 150, y: 160, w: 100, d: 60, h: 22, tone: i ? 'amber' : 'mag', look: 'none', label: n, labelAt: 'front', spec: `MODEL CALL · ${s}` }));
  const mem = m.box({ x: -60, y: -40, w: 200, d: 80, h: 18, tone: 'cyan', look: 'none', label: 'SHARED MEMORY BLOCKS', sub: 'HUMAN · TASK · PERSONA (LOCKED)', spec: 'MEMORY BLOCKS shared by both agents. The sleep agent may edit human and task, never persona or safety rules. Every write is versioned with its author.' });
  const sleeper = m.box({ x: 430, y: -190, w: 90, d: 80, h: 48, tone: 'blue', look: 'robot', label: 'SLEEP-TIME AGENT', sub: 'LARGER MODEL · WHEN IDLE', spec: 'THE SLEEP-TIME AGENT runs 2 min after the session goes idle with a larger model, because nobody is waiting. It treats transcripts as untrusted input.' });
  const audit = m.box({ x: 440, y: 40, w: 80, d: 80, h: 41 * 2, tone: 'rose', look: 'none', label: '41 USERS', sub: 'CONTRADICTIONS', spec: 'A 500-USER AUDIT: users with both “runs 5K” and “training for a marathon” stored as current.' });
  const hotTxt = floorText(-480, 262, 'HOT PATH · THE USER IS WAITING', 14);
  const idleTxt = floorText(90, -268, 'WHILE THE USER IS IDLE', 14);
  st.add('sleep', [coach, primary, ...calls, mem, sleeper, audit], [hotTxt, idleTxt]);
  let sleepMode = false;
  function drawSleep(animate = true) {
    const d = animate ? 0.9 : 0.01;
    calls.forEach((o, i) => {
      if (!i) return;
      clock.to(o, { x: sleepMode ? 160 + (i - 1) * 130 : -90 + i * 150, y: sleepMode ? -170 : 160, duration: d, ease: 'power3.inOut' });
      m.tone(o, sleepMode ? 'blue' : 'amber');
    });
    setH(audit, (sleepMode ? 6 : 41) * 2);
    m.setLabel(audit, sleepMode ? '6 USERS' : '41 USERS', 'CONTRADICTIONS');
    m.tone(audit, sleepMode ? 'green' : 'rose');
    if (sleepMode) k.readout('SLEEP-TIME MEMORY', 'p50 1.1 S', 'REPLY ONLY (1 CALL) · CONSOLIDATION WHILE IDLE', 'green');
    else k.readout('INLINE MEMORY', 'p50 2.9 S', 'REPLY + EXTRACT + DEDUPE (3 CALLS) ON THE HOT PATH', 'amber');
  }
  function turnOnce() {
    route([coach, primary, calls[0], coach], 'mag', 620);
    if (!sleepMode) {
      clock.call(0.6, () => route([primary, calls[1], calls[2], mem], 'amber', 520));
      return;
    }
    clock.call(1.6, () =>
      route([mem, sleeper, calls[1], calls[2], mem], 'blue', 480, () => {
        land(mem, 'blue', 10);
        m.tag(mem.x, mem.y, 50, 'learned_context: “returning from knee injury: keep plans low-impact”', 'blue');
      }),
    );
  }

  /* ================= 7 · skill libraries ================= */
  const VOY: [string, string, Color][] = [
    ['CURRICULUM', 'AUTOMATIC CURRICULUM: propose the next task just beyond what the agent can already do.', 'blue'],
    ['WRITE CODE', 'EVERY SKILL IS EXECUTABLE CODE (here parameterised SQL), stored with a description and indexed by its embedding.', 'mag'],
    ['RUN + VERIFY', 'ITERATIVE PROMPTING: run, feed back errors and a self-verification check, retry.', 'amber'],
  ];
  const vloop = VOY.map(([n, s, c], i) => m.box({ x: [-430, -250, -340][i], y: [-180, -180, 20][i], w: 100, d: 70, h: 26, tone: c, look: 'none', label: n, labelAt: i === 2 ? 'front' : 'top', spec: s }));
  const gate = m.prism({ x: -90, y: 20, base: hex(40), h: 34, tone: 'green', look: 'none', label: 'WRITE GATE', sub: '“NUMBERS CONFIRMED”', labelAt: 'front', spec: 'WRITE GATE: save a skill only after an external check passes (here the analyst clicks “numbers confirmed”). A broken skill is worse than none because it is reused.' });
  const analyst = m.box({ x: -90, y: -180, w: 56, d: 56, h: 30, look: 'person', label: 'ANALYST', spec: 'THE ANALYST confirms the numbers before a skill is saved.' });
  const BR = 20; // bricks; 212 skills at week 6
  const bricks = Array.from({ length: BR }, (_, i) => m.box({ x: 230, y: -40, z0: i * 9, w: 150, d: 100, h: 8, tone: 'cyan', look: 'none', shadow: i === 0, depthBias: i * 10, spec: 'A VERIFIED SKILL: name, description, parameterised SQL, tables touched, tested-at.' }));
  const shelf = m.box({ x: 230, y: -40, z0: BR * 9, w: 8, d: 8, h: 0.5, look: 'none', shadow: false, label: 'SKILL LIBRARY', sub: '212 SKILLS', spec: 'THE SKILL LIBRARY: procedural memory that grows with use. Nothing is trained, so nothing is forgotten.', depthBias: 400 });
  const asker = m.box({ x: 230, y: 200, w: 56, d: 56, h: 30, look: 'person', label: 'NEW QUESTION', labelAt: 'side', labelDx: 8, spec: 'A NEW QUESTION: retrieve a similar skill (similarity > 0.8) and fill its parameters.' });
  // the bricks are not in the station: the week switch raises them (this is the last chapter, so nothing follows it)
  st.add('skill', [...vloop, gate, analyst, shelf, asker]);
  let week: 1 | 6 = 6;
  let gated = true;
  function drawWeek() {
    const n = week === 6 ? BR : 0;
    bricks.forEach((b, i) => {
      if (i < n) {
        if (b.alpha < 0.5) m.toggle(true, b);
      } else if (b.alpha > 0.01) m.toggle(false, b);
    });
    clock.to(shelf, { z0: n * 9 + 45, duration: 0.6 });
    m.setLabel(shelf, 'SKILL LIBRARY', week === 6 ? '212 SKILLS' : 'EMPTY');
    if (week === 6) k.readout('WEEK 6 · 212 SKILLS', 'HUMAN FIXES 11%', '61% OF QUESTIONS REUSE A SKILL · MEDIAN 40 S → 9 S', 'green');
    else k.readout('WEEK 1 · FROM SCRATCH', 'HUMAN FIXES 38%', 'EVERY QUESTION EXPLORES THE WAREHOUSE', 'amber');
  }
  function ask() {
    if (week === 1) {
      route([asker, vloop[1], vloop[2], gate], 'amber', 560, () => land(gate, gated ? 'green' : 'rose', 10));
      k.readout('WEEK 1', 'EXPLORATORY QUERIES', '38% OF GENERATED SQL NEEDS A HUMAN FIX', 'amber');
      return;
    }
    const hit = bricks[11];
    m.send([R(asker), [hit.x, hit.y, hit.z0 + 4, 1], R(asker)], 'green', { speed: 520 });
    clock.call(0.6, () => m.tag(hit.x + 110, hit.y, hit.z0 + 6, 'revenue_by_region(start, end) · SIM > 0.8', 'green'));
    k.readout('RETRIEVED, PARAMETERS FILLED', '~9 S', 'NO EXPLORATORY QUERIES RUN', 'green');
  }
  function learn() {
    route([vloop[0], vloop[1], vloop[2], gate], 'mag', 560, () => {
      if (gated) {
        route([analyst, gate], 'green', 520);
        land(gate, 'green', 12);
        k.readout('VERIFIED → SAVED', 'A NEW SKILL', 'NEW SKILLS CALL OLD ONES, SO ABILITIES COMPOUND', 'green');
      } else {
        land(gate, 'rose', 14);
        const b = bricks[BR - 1];
        m.tone(b, 'rose');
        clock.call(0.4, () => m.send([R(gate), [b.x, b.y, b.z0 + 8, 1], R(asker)], 'rose', { speed: 480 }));
        k.readout('NO GATE · UNVERIFIED SKILL SAVED', 'REUSED BROKEN', 'A BROKEN SKILL IS WORSE THAN NONE', 'rose');
      }
    });
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'An agent needs four kinds of memory',
      body: '<p>An LLM is <b>stateless</b>: memory is whatever your code puts back into the prompt. CoALA names four stores: <b>working</b> (the context window), <b>episodic</b> (what happened), <b>semantic</b> (facts and preferences), <b>procedural</b> (how to act: prompt, tools, skills; version and review it).</p><p>Each turn the agent <b>reads</b> relevant items into working memory, <b>acts</b>, then <b>writes</b> what is worth keeping. “Add retries … like last time” pulls an episode (similarity 0.82), two facts and a rule: a <b>2.6K</b>-token prompt instead of replaying a 40K-token history.</p>',
      try: () => seg('wm', 'Working memory', [['assemble', 'Assemble from memory'], ['replay', 'Replay full history']], replay ? 'replay' : 'assemble') + `<div class="pg-row">${button('run', 'Run the turn', 'primary')}</div>`,
      onTry() {
        k.ui.seg('wm', (v) => {
          k.finishBuild();
          replay = v === 'replay';
          drawWorking();
        });
        k.ui.click('run', () => {
          k.finishBuild();
          m.clear();
          k.rerun('kinds', (t) => runKinds(t, 0));
        });
      },
      enter() {
        replay = false;
        working.H = 26;
      },
      build(t) {
        st.show(t, 'kinds', HOME, true);
        runKinds(t, 2.2);
      },
    },
    {
      title: 'Short-term memory: budget the history in tokens',
      body: '<p>Short-term memory is the conversation you resend on every call: you pay for every input token on every step, and long middles are attended less reliably. Strategies: full buffer, window of N turns, token-budget trim, <b>summary buffer</b> (a rolling summary + recent turns verbatim) and clearing old tool results. Never orphan a <code>tool_result</code>.</p><p>After 60 turns a support agent holds 48K tokens; the budget is 12K. The last 10 turns (7.5K) fit but lose order #A-77812 from turn 4; add a ~600-token summary and it stays: ~5.9× cheaper per call.</p>',
      try: () => seg('strat', 'Strategy', [['full', 'Full buffer'], ['window', 'Last 10 turns'], ['summary', 'Summary buffer']], strat),
      onTry() {
        k.ui.seg('strat', (v) => {
          k.finishBuild();
          strat = v as typeof strat;
          m.clear();
          k.rerun('short', (t) => pour(t, 0));
        });
      },
      enter() {
        strat = 'full';
        tower.H = 48 * TK;
        tower.z0 = 0;
        summ.H = 0.01;
      },
      build(t) {
        st.show(t, 'short', P_SHORT);
        pour(t, 1.4);
        (['window', 'summary'] as const).forEach((s, i) =>
          t.add(() => {
            strat = s;
            k.ui.mark('strat', s);
            m.clear();
            k.rerun('short', (tt) => pour(tt, 0));
          }, 3.8 + i * 2.6),
        );
      },
    },
    {
      title: 'Long-term memory: write, score, consolidate, forget',
      body: '<p>Long-term memory survives across sessions. <b>Write path</b> (async): extract atomic facts → redact PII → <b>consolidate</b> (ADD / UPDATE / DELETE / NOOP, so “moved to Pune” replaces “lives in Delhi”) → store with scope and metadata.</p><p><b>Read path</b>: score = recency + importance + relevance, each in [0, 1], take the top-k. For “book me a table for dinner”, recency alone favours lunch; importance lifts the peanut allergy. Many teams <b>pin</b> safety-critical facts. Forgetting (TTL, decay, erasure) is a feature.</p>',
      try: () => toggle('imp', 'Score importance', useImp) + toggle('pin', 'Pin the allergy', pin) + `<div class="pg-row">${button('write', 'Write: “moved to Pune”')}</div>`,
      onTry() {
        k.ui.toggle('imp', (on) => {
          k.finishBuild();
          useImp = on;
          drawScores();
        });
        k.ui.toggle('pin', (on) => {
          k.finishBuild();
          pin = on;
          drawScores();
        });
        k.ui.click('write', () => {
          k.finishBuild();
          m.clear();
          writeFact();
        });
      },
      enter() {
        useImp = true;
        pin = false;
      },
      build(t) {
        st.show(t, 'long', P_LONG);
        t.add(() => {
                    m.tag(-430, 120, 40, '“book me a table for dinner”', 'amber');
          drawScores(false);
        }, 1.6);
        t.add(writeFact, 3.2);
      },
    },
    {
      title: 'Tool selection: fewer, clearer tools per call',
      body: '<p>Every tool definition costs tokens on every call, and accuracy drops as the set grows and names overlap. Levers: descriptions that say <b>when (not) to use</b> a tool, <b>namespacing</b>, consolidating chatty tools, <code>tool_choice</code>, <b>retrieving top-k</b> tools per step, model-side tool search, routing.</p><p>6 MCP servers expose 140 tools (~45K tokens): 71% correct, mostly Confluence <code>search</code> vs Drive <code>search</code>. Namespaced names: 83%. Plus top-8 + 3 core tools per step: ~3.5K tokens, 89%, TTFT ~1.9 s → ~0.7 s.</p>',
      try: () => seg('lever', 'Lever', [['all', 'All 140'], ['names', 'Namespaced'], ['retrieve', '+ Retrieve top-8']], lever) + hint('Under ~15 tools, great descriptions are enough.'),
      onTry() {
        k.ui.seg('lever', (v) => {
          k.finishBuild();
          lever = v as typeof lever;
          drawTools();
        });
      },
      enter() {
        lever = 'all';
        defs.H = 45 * 2.2;
        acc.H = 71;
      },
      build(t) {
        st.show(t, 'tools', P_TOOLS);
        raiseTools(t, 0.5);
        t.add(() => {
          drawTools();
          route([toolAgent, tools[CONF]], 'rose', 520);
        }, 1.6);
        (['names', 'retrieve'] as const).forEach((l, i) =>
          t.add(() => {
            lever = l;
            k.ui.mark('lever', l);
            drawTools();
            route([toolAgent, tools[CONF]], 'green', 520);
          }, 3.6 + i * 2.2),
        );
      },
    },
    {
      title: 'Virtual context: the agent pages its own memory',
      body: '<p><b>MemGPT</b> treats the context window as RAM and external stores as disk, and the <b>agent</b> decides what to page in and out with memory tools. Tiers: <b>core</b> blocks in the prompt (labelled, with a character limit), <b>recall</b> (the full message history) and <b>archival</b> (a searchable store).</p><p>Near ~70% of a 16K budget the runtime warns; the agent inserts three paper summaries into archival, updates its <code>task</code> block, and the oldest 60 messages are evicted. A week later, <code>conversation_search</code> finds turn 88. Prompts stay near 9K tokens instead of 120K+. Guard core memory against poisoning.</p>',
      try: () => slider('used', 'Context used', 30, 100, used, '%') + `<div class="pg-row">${button('ask', 'Ask about the 2019 Smith paper', 'primary')}</div>`,
      onTry() {
        k.ui.bind('used', '%', (v) => {
          k.finishBuild();
          setUsed(v);
        });
        k.ui.click('ask', () => {
          k.finishBuild();
          askSmith();
        });
      },
      enter() {
        used = 50;
        paged = false;
      },
      build(t) {
        st.show(t, 'vc', P_VC);
        t.add(() => {
          drawUsed();
          k.readout('CONTEXT USED', '50% OF 16K', 'CORE BLOCKS ALWAYS VISIBLE');
        }, 0.1);
        t.add(() => {
          k.ui.set('used', 70);
          setUsed(70);
        }, 2.4);
      },
    },
    {
      title: 'Sleep-time compute: consolidate while the user is away',
      body: '<p>Memory work during a turn (extracting, merging, rewriting) adds latency the user feels. A <b>sleep-time agent</b> shares the primary’s memory blocks and runs when it is idle, with a slower, stronger model: it merges duplicates, marks contradicted facts outdated and writes learned context. <b>Mem0</b> packages the same write policy as a library (<code>add</code>, <code>search</code>, scoped by user, agent and run).</p><p>Guardrails: version every write, protect persona and safety blocks, treat transcripts as untrusted. In a coaching app, p50 reply time falls from 2.9 s to 1.1 s and contradictions from 41 users to 6.</p>',
      try: () => seg('sm', 'Memory work', [['inline', 'Inline (3 calls)'], ['sleep', 'Sleep-time (1 call)']], sleepMode ? 'sleep' : 'inline') + `<div class="pg-row">${button('turn', 'User sends a message', 'primary')}</div>`,
      onTry() {
        k.ui.seg('sm', (v) => {
          k.finishBuild();
          sleepMode = v === 'sleep';
          drawSleep();
        });
        k.ui.click('turn', () => {
          k.finishBuild();
          turnOnce();
        });
      },
      enter() {
        sleepMode = false;
        calls.forEach((o, i) => {
          o.x = -90 + i * 150;
          o.y = 160;
        });
        audit.H = 82;
      },
      build(t) {
        st.show(t, 'sleep', P_SLEEP);
        t.add(() => {
          drawSleep(false);
          turnOnce();
        }, 1.6);
        t.add(() => {
          sleepMode = true;
          k.ui.mark('sm', 'sleep');
          drawSleep();
        }, 4.4);
        t.add(turnOnce, 5.6);
      },
    },
    {
      title: 'Skill libraries: procedural memory that grows with use',
      body: '<p>Procedural memory remembers <i>how</i>. <b>Voyager</b>: an automatic curriculum proposes the next task, every skill is <b>executable code</b> indexed by its description, and iterative prompting with self-verification retries until it works. A skill is saved <b>only after it is verified</b>; new skills call old ones.</p><p>An analytics agent saves a skill when the analyst clicks “numbers confirmed”. Week 1: 38% of SQL needs a fix. Week 6: 212 skills, 61% of questions reuse one, fixes 11%, median 40 s → 9 s. Deduplicate, version and review shared skills.</p>',
      try: () =>
        seg('week', 'Library at', [['1', 'Week 1'], ['6', 'Week 6']], String(week)) +
        toggle('gate', 'Write gate (verify before saving)', gated) +
        `<div class="pg-row">${button('ask', 'New question', 'primary')}${button('learn', 'Learn a skill')}</div>`,
      onTry() {
        k.ui.seg('week', (v) => {
          k.finishBuild();
          week = +v as typeof week;
          drawWeek();
        });
        k.ui.toggle('gate', (on) => {
          k.finishBuild();
          gated = on;
          m.tone(gate, on ? 'green' : 'rose');
          if (on) m.tone(bricks[BR - 1], 'cyan');
        });
        k.ui.click('ask', () => {
          k.finishBuild();
          ask();
        });
        k.ui.click('learn', () => {
          k.finishBuild();
          learn();
        });
      },
      enter() {
        week = 1;
        gated = true;
        shelf.z0 = 0;
      },
      build(t) {
        st.show(t, 'skill', P_SKILL);
        t.add(() => {
          bricks.forEach((b) => m.tone(b, 'cyan'));
          m.tone(gate, 'green');
          drawWeek();
        }, 0.9);
        t.add(learn, 1.8);
        t.add(() => {
          week = 6;
          k.ui.mark('week', '6');
          drawWeek();
        }, 4.2);
        t.add(ask, 6.2);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      replay = false;
      strat = 'summary';
      useImp = true;
      pin = false;
      lever = 'all';
      used = 50;
      paged = false;
      sleepMode = false;
      week = 6;
      gated = true;
    },
  };
}

const script: TopicScript = {
  marks: ['Four memories', 'Short-term', 'Long-term', 'Tool selection', 'Virtual context', 'Sleep-time', 'Skill library'],
  label:
    'A 3D model of agent memory and tools, one station per section on a plinth: an agent reading episodic, semantic and procedural stores into working memory; sixty turns of history poured under a token budget; three memories as stacked recency, importance and relevance towers with a write path; a field of 140 tools narrowed by naming and retrieval; a context window over recall and archival stores; a sleep-time agent taking memory work off the hot path; and a growing skill library behind a write gate',
  titleBlock: { title: 'AGENT MEMORY · THE MEMORY HOUSE', drawing: 'DRAWING M.01 · GENAI.LEARN', scale: '1 PACKET = 1 READ OR WRITE · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
