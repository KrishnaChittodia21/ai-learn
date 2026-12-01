// Multi-Agent Systems playground: "The crew", one station per Learn section on one plinth.
// 1 the support-triage line (router → parallel specialists → code gate → judge loop) for the five workflow patterns;
// 2 one lead and four subagents re-forming as single agent, supervisor, handoff and hierarchy, with context towers;
// 3 an orchestrated report run: plan, a 12-worker Send fan-out, a concat reducer, checkpoints and a budget gauge;
// 4 a round table of agents for one call, self-consistency, debate and thresholded consensus, with error towers;
// 5 an incident blackboard in four sections, specialist agents and a read-only verifier;
// 6 a coding crew's 120 failed traces stacked into MAST's three categories, and the structural fixes.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Tag, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_TEAM: Pose = { az: -0.22, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_ORCH: Pose = { az: -0.12, el: 0.66, zoom: 0.84, fx: 0, fy: 0 };
const P_DEB: Pose = { az: -0.18, el: 0.56, zoom: 0.86, fx: 0, fy: 0 };
const P_BOARD: Pose = { az: -0.1, el: 0.7, zoom: 0.84, fx: 0, fy: 0 };
const P_MAST: Pose = { az: -0.2, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE CREW · ONE STATION PER SECTION' });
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

  /* ================= 1 · agentic workflows ================= */
  const cust = m.box({ x: -480, y: 40, w: 56, d: 56, h: 30, look: 'person', label: 'CUSTOMER', labelAt: 'front', spec: '“I was charged twice for order #8812 and the app crashes on checkout.”' });
  const router = m.prism({ x: -290, y: 40, base: hex(50), h: 30, tone: 'mag', look: 'none', label: 'ROUTER', sub: 'SMALL MODEL · ~300 MS', labelAt: 'front', spec: 'ROUTING: a small model (~150 tokens, ~300 ms) returns {"intents": ["billing", "bug"]}.' });
  const billing = m.box({ x: -70, y: -110, w: 120, d: 70, h: 34, tone: 'amber', look: 'none', label: 'BILLING', sub: 'DRAFTS A REFUND REPLY', spec: 'BILLING SPECIALIST: drafts the refund reply (1.8 s).' });
  const bug = m.box({ x: -70, y: 180, w: 120, d: 70, h: 34, tone: 'blue', look: 'none', label: 'BUG', sub: 'EXTRACTS A CRASH REPORT', labelAt: 'front', spec: 'BUG SPECIALIST: extracts a crash report (2.1 s).' });
  const gate = m.box({ x: 120, y: 90, w: 16, d: 150, h: 44, tone: 'green', glass: 0.45, shadow: false, look: 'none', label: 'GATE', sub: 'CODE, NOT A MODEL', spec: 'GATE: code checks the draft has an order id matching /#\\d{4,}/ and no refund over the order total ($42.00).' });
  const judge = m.box({ x: 330, y: 90, w: 90, d: 80, h: 36, tone: 'mag', look: 'robot', label: 'JUDGE', sub: 'EVALUATOR · CAP 3', spec: 'EVALUATOR-OPTIMIZER: the judge scores the merged reply against criteria; rewrite until it passes or the cap (3) is hit.' });
  const orch = m.box({ x: 160, y: -220, w: 100, d: 60, h: 26, tone: 'cyan', look: 'none', label: 'ORCHESTRATOR', sub: 'PLANS AT RUNTIME', spec: 'ORCHESTRATOR-WORKERS: an LLM plans subtasks at runtime, fans out to workers, synthesises. For when subtasks are unknown in advance.' });
  const workers = [0, 1, 2].map((i) => m.box({ x: 330 + i * 70, y: -230, w: 44, d: 44, h: 18, tone: 'cyan', look: 'none', spec: 'A WORKER: how many there are is decided by the orchestrator at runtime.' }));
  const evalRing = m.trace([[120, 90], [120, 210], [330, 210], [330, 90]], { dashed: true });
  const patC = card(k, m, { x: -340, y: -260, w: 400, h: 92, spec: 'THE PATTERN in play: its mechanics and when to use it.' });
  const patL = rows(k, patC.g, -184, 28, 3, 22);
  patL[0].classList.add('pg-note-k');
  st.add('flow', [cust, router, billing, bug, gate, judge, orch, ...workers], [patC], [evalRing]);
  type Pat = 'chain' | 'route' | 'par' | 'orch' | 'eval';
  const PATS: Record<Pat, [string, string, string]> = {
    chain: ['PROMPT CHAINING', 'Step N’s output is step N+1’s input,', 'with programmatic gates in between.'],
    route: ['ROUTING', 'A cheap classifier picks one specialist.', 'Use when inputs fall into distinct classes.'],
    par: ['PARALLELISATION', 'Sectioning: independent subtasks at once.', 'Voting: the same task N times, aggregated.'],
    orch: ['ORCHESTRATOR-WORKERS', 'An LLM plans subtasks at runtime,', 'fans out to workers and synthesises.'],
    eval: ['EVALUATOR-OPTIMIZER', 'A generator drafts, an evaluator scores,', 'loop until pass or the cap.'],
  };
  let pat: Pat = 'route';
  let par = true;
  function showPat(p: Pat) {
    pat = p;
    lines(patL, PATS[p], 'mag');
    const lit: Record<Pat, Prism[]> = { chain: [billing, gate, judge], route: [router], par: [billing, bug], orch: [orch, ...workers], eval: [judge] };
    [router, billing, bug, gate, judge, orch, ...workers].forEach((o) => clock.to(o, { lift: lit[p].includes(o) ? 10 : 0, duration: 0.3 }));
  }
  function runPat(t: gsap.core.Timeline, at: number, p: Pat) {
    t.add(() => {
      unpin();
      showPat(p);
    }, at);
    if (p === 'route') {
      t.add(() => {
        route([cust, router], 'amber', 600, () => land(router, 'mag'));
        k.readout('ROUTER', '~150 TOKENS · ~300 MS', 'INTENTS: BILLING + BUG');
      }, at + 0.1);
      t.add(() => {
        route([router, billing], 'amber', 600);
        route([router, bug], 'blue', 600);
      }, at + 1.2);
    } else if (p === 'par') {
      t.add(() => {
        const wall = par ? '2.1 S' : '3.9 S';
        k.readout(par ? 'SECTIONING · WALL TIME' : 'SEQUENTIAL · WALL TIME', wall, par ? 'MAX(1.8 S, 2.1 S) INSTEAD OF 3.9 S' : '1.8 S + 2.1 S, ONE AFTER THE OTHER', par ? 'green' : 'amber');
        route([router, billing, gate], 'amber', par ? 420 : 520);
        if (par) route([router, bug, gate], 'blue', 400);
      }, at + 0.1);
      if (!par) t.add(() => route([router, bug, gate], 'blue', 520), at + 1.9);
    } else if (p === 'chain') {
      t.add(() => {
        route([billing, gate], 'amber', 560, () => land(gate, 'green', 12));
        k.readout('GATE', 'PASSES', 'ORDER ID #8812 FOUND · REFUND ≤ $42.00', 'green');
      }, at + 0.1);
      t.add(() => route([gate, judge], 'green', 560), at + 1.1);
    } else if (p === 'orch') {
      t.add(() => {
        k.readout('ORCHESTRATOR-WORKERS', 'SUBTASKS PLANNED AT RUNTIME', 'E.G. WHICH FILES TO EDIT');
        workers.forEach((w) => route([orch, w], 'cyan', 520));
      }, at + 0.1);
      t.add(() => workers.forEach((w) => route([w, orch], 'green', 520, () => land(orch, 'green', 6))), at + 1.2);
    } else {
      t.add(() => {
        m.drawTrace(clock.timeline(), 0, true, evalRing);
        pin(judge.x - 90, judge.y + 150, 0, 'TONE 3/5 · “TOO TERSE”', 'amber');
        k.readout('JUDGE · ROUND 1', '3 / 5', 'REWRITE', 'amber');
        route([judge, [330, 210, 7], [120, 210, 7], gate, judge], 'mag', 520);
      }, at + 0.1);
      t.add(() => {
        unpin();
        pin(judge.x - 90, judge.y + 150, 0, 'TONE 5/5 · STOP (CAP 3)', 'green');
        land(judge, 'green', 14);
        k.readout('JUDGE · ROUND 2', '5 / 5', 'LOOP STOPS · CAP = 3', 'green');
      }, at + 2.2);
    }
  }
  function runTicket(t: gsap.core.Timeline, at: number) {
    runPat(t, at, 'route');
    runPat(t, at + 2.4, 'par');
    runPat(t, at + 5.2, 'chain');
    runPat(t, at + 7, 'eval');
    t.add(() => {
      route([judge, cust], 'green', 520, () => land(cust, 'green', 14));
      k.readout('TOTAL', '5 LLM CALLS · ~6K TOKENS', 'EVERY STEP UNIT-TESTABLE', 'green');
    }, at + 9.6);
  }

  /* ================= 2 · supervisor, handoff, hierarchy ================= */
  const SX = [-60, 110, 280, 450];
  const lead = m.box({ x: -330, y: 60, w: 70, d: 70, h: 36, tone: 'mag', look: 'robot', label: 'LEAD', spec: 'THE LEAD AGENT: writes task specs, calls subagents, keeps its own context small.' });
  const subs = SX.map((x, i) => m.box({ x, y: -150, w: 60, d: 60, h: 30, tone: 'cyan', look: 'robot', label: `SUBAGENT ${i + 1}`, spec: `SUBAGENT ${i + 1}: “pricing, funding, last 3 launches; return ≤ 400 words with URLs”. Its own context window.` }));
  const leadCtx = m.prism({ x: -190, y: 60, base: cyl(26), h: 12 * 0.6, tone: 'mag', look: 'none', label: '12K', labelAt: 'front', spec: 'THE LEAD’S CONTEXT stays at ~12K tokens: it only reads condensed results.' });
  const soloCtx = m.prism({ x: -190, y: 60, base: cyl(30), h: 180 * 0.6, tone: 'rose', glass: 0.6, look: 'none', label: '180K', sub: 'ONE CONTEXT', spec: 'SINGLE AGENT: reads 40 pages sequentially; context hits 180K tokens and early findings get lost in the middle.' });
  const subCtx = SX.map((x) => m.prism({ x, y: -20, base: cyl(22), h: 60 * 0.6, tone: 'cyan', glass: 0.6, look: 'none', label: '60K', labelAt: 'front', spec: 'EACH SUBAGENT burns ~60K tokens in its own window but returns ~500 tokens.' }));
  const leads2 = [25, 365].map((x, i) => m.box({ x, y: -30, z0: 0, w: 56, d: 56, h: 26, tone: 'blue', look: 'robot', label: `TEAM LEAD ${i + 1}`, labelAt: 'front', spec: 'HIERARCHICAL: supervisors of supervisors. Scales to many tools and domains; latency and cost multiply.' }));
  const team = card(k, m, { x: 230, y: 230, w: 500, h: 92 });
  const teamL = rows(k, team.g, -234, 28, 3, 22);
  teamL[0].classList.add('pg-note-k');
  st.add('team', [lead, ...subs, leadCtx, soloCtx, ...subCtx, ...leads2], [team]);
  type Topo = 'single' | 'super' | 'handoff' | 'hier';
  let topo: Topo = 'super';
  function form(p: Topo, animate: boolean) {
    topo = p;
    const sw = (on: boolean, ...ps: Prism[]) => (animate ? m.toggle(on, ...ps) : m.set(on, ...ps));
    sw(p === 'single', soloCtx);
    sw(p === 'super', leadCtx, ...subCtx);
    sw(p !== 'single', ...subs);
    sw(p === 'hier', ...leads2);
    const T: Record<Topo, [string, string, string, Color]> = {
      single: ['SINGLE AGENT · ~180K TOKENS · 14 MIN', 'Reads 40 pages one after another;', 'early findings get lost in the middle.', 'rose'],
      super: ['SUPERVISOR · ~270K TOKENS · ~4 MIN', '4 × 60K + 30K lead: 1.5× the tokens', 'for 3.5× the speed and better coverage.', 'green'],
      handoff: ['HANDOFF / SWARM', 'The active agent calls transfer_to_x;', 'the user then talks to x. Lower latency.', 'amber'],
      hier: ['HIERARCHICAL', 'Supervisors of supervisors (team leads).', 'Deep call trees: latency and cost multiply.', 'blue'],
    };
    lines(teamL, T[p].slice(0, 3) as string[], T[p][3]);
    k.readout(
      p === 'single' ? 'ONE CONTEXT WINDOW' : p === 'super' ? 'LEAD CONTEXT' : 'WHO DECIDES NEXT',
      p === 'single' ? '180K TOKENS' : p === 'super' ? '~12K TOKENS' : p === 'handoff' ? 'THE ACTIVE AGENT' : 'TEAM LEADS',
      p === 'super' ? 'EACH SUBAGENT ~60K IN ITS OWN WINDOW, RETURNS ~500' : p === 'single' ? 'WALL TIME 14 MIN' : '',
      T[p][3],
    );
  }
  function runTeam(t: gsap.core.Timeline, at: number) {
    if (topo === 'single')
      t.add(() => {
        route([lead, soloCtx], 'rose', 300, () => land(soloCtx, 'rose', 16));
      }, at + 0.3);
    else if (topo === 'super') {
      t.add(() => subs.forEach((s) => route([lead, s], 'amber', 560)), at + 0.3);
      t.add(() => subs.forEach((s, i) => route([s, subCtx[i], s], 'cyan', 380)), at + 1.5);
      t.add(() => subs.forEach((s) => route([s, lead], 'green', 560, () => land(lead, 'green', 6))), at + 2.6);
    } else if (topo === 'handoff') {
      t.add(() => route([lead, subs[0]], 'amber', 560, () => pin(subs[0].x, subs[0].y, 80, 'transfer_to_x', 'amber')), at + 0.3);
      t.add(() => route([subs[0], subs[1]], 'amber', 560), at + 1.7);
    } else {
      t.add(() => leads2.forEach((l) => route([lead, l], 'amber', 560)), at + 0.3);
      t.add(() => subs.forEach((s, i) => route([leads2[i < 2 ? 0 : 1], s], 'blue', 560)), at + 1.4);
      t.add(() => subs.forEach((s, i) => route([s, leads2[i < 2 ? 0 : 1], lead], 'green', 560)), at + 2.6);
    }
  }

  /* ================= 3 · orchestration ================= */
  const plan = m.box({ x: -440, y: -40, w: 100, d: 80, h: 32, tone: 'mag', look: 'none', label: 'PLAN', sub: '12 SUB-QUESTIONS', spec: 'PLAN NODE: produces 12 sub-questions.' });
  const W12 = Array.from({ length: 12 }, (_, i) => m.box({ x: -230 + (i % 4) * 80, y: -120 + Math.floor(i / 4) * 110, w: 48, d: 48, h: 20, tone: 'grey', look: 'none', spec: `WORKER ${i + 1}: one of 12 launched by Send in one superstep; appends { q, answer, tokens } to findings.` }));
  const fBase = m.box({ x: 180, y: -10, w: 80, d: 80, h: 6, tone: 'cyan', look: 'none', label: 'FINDINGS', sub: 'CONCAT REDUCER', labelAt: 'front', spec: 'FINDINGS: a concat reducer merges every worker’s output.' });
  const slabs = W12.map((_, i) => m.box({ x: 180, y: -10, z0: 7 + i * 6, w: 70, d: 70, h: 5, tone: 'cyan', shadow: false, look: 'none' }));
  const budget = m.box({ x: 380, y: -150, w: 50, d: 50, h: 212 * 0.5, tone: 'amber', look: 'none', label: '212K', sub: 'TOKENS USED', labelAt: 'front', spec: 'THE BUDGET GUARD reads tokensUsed against the 250K cap.' });
  const cap = m.box({ x: 380, y: -150, z0: 125, w: 90, d: 90, h: 2, tone: 'rose', glass: 0.25, shadow: false, look: 'none', label: '250K CAP', labelAt: 'side', spec: 'THE CAP: 250K tokens. Over it, the router jumps straight to synthesis with partial findings.' });
  const synth = m.box({ x: 420, y: 110, w: 110, d: 80, h: 30, tone: 'green', look: 'none', label: 'SYNTHESISE', labelAt: 'front', spec: 'SYNTHESISE: writes the report from the findings.' });
  const ckpt = m.prism({ x: -440, y: 170, base: cyl(40), h: 30, tone: 'blue', look: 'db', label: 'CHECKPOINTS', sub: 'thread_id rpt-42', labelAt: 'front', spec: 'CHECKPOINTER: state saved after each superstep under thread_id rpt-42 (a durable one, such as Postgres).' });
  st.add('orch', [plan, ...W12, fBase, ...slabs, budget, cap, synth, ckpt]);
  let durable = true;
  let over = false;
  function runOrch(t: gsap.core.Timeline, at: number, crash: boolean) {
    const done = new Set<number>();
    const finish = (i: number) => {
      done.add(i);
      m.tone(W12[i], 'green');
      route([W12[i], slabs[i]], 'cyan', 600, () => m.toggle(true, slabs[i]));
    };
    t.add(() => {
      unpin();
      W12.forEach((w) => m.tone(w, 'grey'));
      m.set(false, ...slabs);
      m.setLabel(budget, over ? 'OVER CAP' : '212K', 'TOKENS USED');
      budget.H = (over ? 260 : 212) * 0.5;
      clock.to(budget, { h: budget.H, duration: 0.4 });
      k.readout('SEND', '12 WORKERS · 1 SUPERSTEP', 'THE GRAPH WAITS FOR ALL, THEN REDUCERS MERGE');
      W12.forEach((w) => route([plan, w], 'amber', 640));
    }, at);
    const n = over ? 9 : 12;
    let tt = at + 1.4;
    for (let i = 0; i < n; i++) {
      if (crash && i === 6) {
        t.add(() => {
          W12.forEach((w) => land(w, 'rose', 4));
          pin(-110, -10, 70, durable ? 'POD REDEPLOYED · RESUME FROM CHECKPOINT' : 'POD REDEPLOYED · RESTART FROM SCRATCH', durable ? 'green' : 'rose');
          if (!durable) {
            W12.forEach((w) => m.tone(w, 'grey'));
            m.set(false, ...slabs);
            done.clear();
          }
          route([ckpt, plan], durable ? 'blue' : 'rose', 560);
          k.readout(durable ? 'invoke(null, { thread_id: rpt-42 })' : 'NO CHECKPOINT', durable ? 'FINISHED WORKERS NOT RE-RUN' : 'ALL 12 AGAIN', durable ? 'RESUME FROM THE LAST CHECKPOINT' : 'REDO EVERY FINISHED WORKER', durable ? 'green' : 'rose');
        }, tt);
        tt += 1.4;
        if (!durable)
          for (let j = 0; j < 6; j++) {
            t.add(() => finish(j), tt);
            tt += 0.3;
          }
      }
      const idx = i;
      if (idx === 8) {
        t.add(() => {
          m.tone(W12[8], 'rose');
          pin(W12[8].x, W12[8].y, 50, '429 · RETRY 1 S → 2 S → 4 S', 'rose');
        }, tt);
        t.add(() => {
          unpin();
          pin(W12[8].x, W12[8].y, 50, 'OK ON TRY 2', 'green');
          finish(8);
        }, tt + 1);
        tt += 1.2;
      } else t.add(() => finish(idx), tt);
      t.add(() => route([W12[idx], ckpt], 'blue', 700), tt + 0.05);
      tt += 0.3;
    }
    t.add(() => {
      route([fBase, budget, synth], over ? 'amber' : 'green', 560, () => land(synth, over ? 'amber' : 'green', 14));
      k.readout(over ? 'OVER THE 250K CAP' : 'tokensUsed 212K ≤ 250K', over ? 'PARTIAL (9/12 SOURCES)' : 'SYNTHESIS ALLOWED', over ? 'JUMP STRAIGHT TO SYNTHESISE WITH PARTIAL FINDINGS' : '12 OF 12 FINDINGS MERGED', over ? 'amber' : 'green');
    }, tt + 0.6);
  }

  /* ================= 4 · debate, voting, consensus ================= */
  const table = m.prism({ x: -230, y: 20, base: cyl(110, 20), h: 8, tone: 'grey', look: 'none', spec: 'THE TABLE: where answers are compared.' });
  const SEATS = [0, 1, 2, 3, 4].map((i) => [-230 + Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / 5) * 170, 20 + Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / 5) * 150] as [number, number]);
  const seats = SEATS.map(([x, y], i) => m.box({ x, y, w: 50, d: 50, h: 26, tone: 'cyan', look: 'robot', spec: `AGENT ${i + 1}.` }));
  const tally = m.prism({ x: -230, y: 20, z0: 8, base: hex(34), h: 24, tone: 'mag', look: 'none', spec: 'THE TALLY: a majority vote, a judge, or a consensus threshold.' });
  const human = m.box({ x: -470, y: 220, w: 50, d: 50, h: 26, look: 'person', label: 'HUMAN', sub: 'REVIEW', labelAt: 'front', spec: 'ESCALATE: below the threshold, the clause goes to a human (9% of contracts).' });
  const ACC: [string, string, number, string][] = [
    ['ONE CALL', '1 CALL', 88, 'one'],
    ['SELF-CONSISTENCY', '5 CALLS', 91, 'sc'],
    ['DEBATE + JUDGE', '7 CALLS', 94, 'debate'],
    ['CONSENSUS ≥ 0.6', '5 CALLS + 9% HUMAN', 99, 'cons'],
  ];
  const errT = ACC.map(([name, calls, acc], i) => m.box({ x: 150 + i * 120, y: -60, w: 70, d: 70, h: (100 - acc) * 8, tone: 'rose', look: 'none', label: `${acc}%`, sub: name, labelAt: i % 2 ? 'below' : 'top', spec: `${name}: ${calls} per contract, ${acc}% accurate${i === 3 ? ' on auto-accepted clauses' : ''} on a 400-contract labelled set. Tower height = wrong answers.` }));
  const debC = card(k, m, { x: 330, y: 220, w: 470, h: 70 });
  const debL = rows(k, debC.g, -219, 28, 2, 22);
  debL[0].classList.add('pg-note-k');
  st.add('debate', [table, ...seats, tally, human, ...errT], [debC]);
  type Meth = 'one' | 'sc' | 'debate' | 'cons';
  let meth: Meth = 'debate';
  function seat(p: Meth, animate: boolean) {
    meth = p;
    const n = p === 'one' ? 1 : p === 'debate' ? 3 : 5;
    seats.forEach((s, i) => {
      if (animate) m.toggle(i < n, s);
      else m.set(i < n, s);
      m.tone(s, p === 'debate' && i === 2 ? 'amber' : 'cyan');
    });
    if (animate) m.toggle(p === 'cons', human);
    else m.set(p === 'cons', human);
    const i = ACC.findIndex((a) => a[3] === p);
    errT.forEach((o, j) => m.tone(o, j === i ? 'green' : 'rose'));
    const L: Record<Meth, [string, string]> = {
      one: ['ONE CALL · 88%', 'One expert, with its blind spots.'],
      sc: ['SELF-CONSISTENCY · N = 5 · 91%', 'One model sampled 5 times; the samples share its biases.'],
      debate: ['DEBATE · 3 AGENTS (2 MODELS) · 2 ROUNDS · 94%', 'Each reads the others and revises; a judge decides.'],
      cons: ['CONSENSUS ≥ 0.6 · 99% ON AUTO-ACCEPTED', 'Below the threshold: “not sure” → a human (9%).'],
    };
    lines(debL, L[p], 'green');
    k.readout('WRONG ANSWERS = TOWER HEIGHT', `${ACC[i][2]}% ACCURATE`, `${ACC[i][1]} PER CONTRACT · 400 CONTRACTS`, 'green');
  }
  function runDebate(t: gsap.core.Timeline, at: number) {
    const n = meth === 'one' ? 1 : meth === 'debate' ? 3 : 5;
    t.add(() => seats.slice(0, n).forEach((s) => route([s, tally], 'cyan', 480)), at + 0.3);
    if (meth === 'debate')
      [0, 1].forEach((r) =>
        t.add(() => {
          pin(-230, 20, 80, `ROUND ${r + 1}: READ THE OTHERS, REVISE`, 'amber');
          seats.slice(0, 3).forEach((s, i) => route([s, seats[(i + 1) % 3]], 'amber', 520));
        }, at + 1.1 + r * 1.2),
      );
    t.add(() => {
      unpin();
      land(tally, 'mag', 14);
      if (meth === 'cons') route([tally, human], 'amber', 520, () => land(human, 'amber', 10));
      const i = ACC.findIndex((a) => a[3] === meth);
      route([tally, errT[i]], 'green', 620, () => land(errT[i], 'green', 12));
    }, at + (meth === 'debate' ? 3.6 : 1.4));
  }

  /* ================= 5 · blackboard ================= */
  const SECT: [string, number, number, Color][] = [
    ['SIGNALS', -200, -80, 'blue'],
    ['HYPOTHESES', 130, -80, 'mag'],
    ['CHECKS', -200, 80, 'green'],
    ['REPORT', 130, 80, 'amber'],
  ];
  const sects = SECT.map(([name, x, y, c]) => m.box({ x, y, w: 260, d: 130, h: 6, tone: c, glass: 0.5, look: 'none', label: name, labelAt: y < 0 ? 'top' : 'front', spec: `THE BOARD’S ${name} SECTION: shared, structured state.` }));
  const AG: [string, number, number, string][] = [
    ['METRICS', -470, -170, 'Posts “p99 latency 4.1 s from 10:02”, source: dashboard link.'],
    ['LOGS', -470, 0, 'Posts “connection pool exhausted, 10:01:57”.'],
    ['TRACES', -470, 170, 'Posts trace findings to signals.'],
    ['REASONER', 360, -200, 'Reads signals; proposes causes in hypotheses.'],
    ['VERIFIER', 360, 200, 'Read-only on the board: re-queries the sources and posts pass / fail to checks.'],
  ];
  const agents = AG.map(([name, x, y, spec], i) => m.box({ x, y, w: 54, d: 54, h: 28, tone: i === 4 ? 'green' : i === 3 ? 'mag' : 'blue', look: 'robot', label: name, spec: `${name} AGENT: ${spec}` }));
  const extra = [m.box({ x: 360, y: 0, w: 40, d: 40, h: 20, tone: 'grey', look: 'robot', spec: 'ONE OF THE SEVEN AGENTS.' }), m.box({ x: 470, y: 0, w: 40, d: 40, h: 20, tone: 'grey', look: 'robot', spec: 'ONE OF THE SEVEN AGENTS.' })];
  const ctxs = [...AG.map(([, x, y]) => [x + 60, y] as [number, number]), [360 + 48, 0] as [number, number], [470 + 48, 0] as [number, number]].map(([x, y]) => m.prism({ x, y, base: cyl(14, 10), h: 6, tone: 'cyan', glass: 0.6, look: 'none', shadow: false, spec: 'THIS AGENT’S CONTEXT: about 6K tokens on the board, 40K+ in a group chat.' }));
  st.add('board', [...sects, ...agents, ...extra, ...ctxs]);
  let chat = false;
  let verifier = true;
  function drawCtx(animate: boolean) {
    ctxs.forEach((c) => (animate ? clock.to(c, { h: chat ? 60 : 6, H: chat ? 60 : 6, duration: 0.6, ease: 'power3.out' }) : Object.assign(c, { H: chat ? 60 : 6, h: c.alpha > 0.5 ? (chat ? 60 : 6) : 0 })));
    k.readout(chat ? 'GROUP CHAT · EVERYONE READS EVERYTHING' : 'BLACKBOARD · SUBSCRIBED SECTIONS ONLY', chat ? '40K+ TOKENS EACH' : '~6K TOKENS EACH', '7 AGENTS', chat ? 'rose' : 'green');
  }
  function runBoard(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      m.toggle(verifier, agents[4]);
      route([agents[0], sects[0]], 'blue', 520, () => pin(-200, -110, 30, 'p99 4.1 s from 10:02', 'blue'));
    }, at);
    t.add(() => route([agents[1], sects[0]], 'blue', 520, () => pin(-200, -50, 30, 'pool exhausted 10:01:57', 'blue')), at + 0.8);
    t.add(() => route([sects[0], agents[3]], 'blue', 520), at + 2);
    t.add(() => route([agents[3], sects[1]], 'mag', 520, () => pin(130, -110, 30, 'H1 pool exhaustion after deploy 4812', 'mag')), at + 3);
    t.add(() => route([agents[3], sects[1]], 'mag', 520, () => pin(130, -50, 30, 'H2 cites a missing log line', 'rose')), at + 3.6);
    if (verifier) {
      t.add(() => route([sects[1], agents[4]], 'green', 520), at + 4.8);
      t.add(() => route([agents[4], sects[2]], 'green', 520, () => pin(-200, 100, 10, 'H1 ✓ · H2 ✗', 'green')), at + 5.8);
      t.add(() => {
        route([sects[2], sects[3]], 'green', 520, () => pin(130, 100, 10, 'REPORT: H1 ONLY', 'green'));
        k.readout('VERIFIED', 'ONLY H1 REACHES THE REPORT', 'PROVENANCE · APPEND-ONLY · READ-ONLY VERIFIER', 'green');
      }, at + 6.8);
    } else
      t.add(() => {
        route([sects[1], sects[3]], 'rose', 520, () => pin(130, 100, 10, 'REPORT: H1 + H2', 'rose'));
        k.readout('POISONED', 'H2 TREATED AS FACT', 'NO ONE RE-CHECKS AGAINST THE SOURCES', 'rose');
      }, at + 4.8);
  }

  /* ================= 6 · MAST ================= */
  const CREW = ['PLANNER', 'CODER', 'TESTER', 'REVIEWER'];
  const crew = CREW.map((n, i) => m.box({ x: -400 + i * 190, y: -190, w: 54, d: 54, h: 28, tone: 'cyan', look: 'robot', label: n, spec: `${n}: one of the coding crew.` }));
  const harness = m.box({ x: 400, y: -150, w: 120, d: 90, h: 34, tone: 'blue', look: 'server', label: 'HARNESS', sub: 'CODE', spec: 'THE HARNESS: plain code around the agents.' });
  const runner = m.box({ x: -210, y: -110, w: 40, d: 40, h: 16, tone: 'amber', look: 'none', label: 'TEST RUNNER', labelAt: 'side', spec: 'THE TEST RUNNER tool. Before: in the coder’s tool list. After: run by the harness, which decides “done”.' });
  const CATS: [string, Color, [string, number][]][] = [
    ['SPECIFICATION', 'amber', [['Unaware of termination: reviewer kept requesting style changes', 26], ['Disobeyed role: coder also “tested” and reported pass', 18]]],
    ['MISALIGNMENT', 'mag', [['Ignored other agent’s input: coder skipped the tester’s failing case', 21]]],
    ['VERIFICATION', 'rose', [['No or incomplete verification: tests never actually run', 31], ['Premature termination', 24]]],
  ];
  const stacks: Prism[][] = CATS.map(([, c, ms], ci) => {
    let z = 0;
    return ms.map(([what, n], j) => {
      const o = m.box({ x: -400 + ci * 210, y: 150, z0: z, w: 90, d: 90, h: n * 2, tone: c, look: 'none', label: j === ms.length - 1 ? CATS[ci][0] : undefined, sub: j === ms.length - 1 ? `${ms.reduce((a, b) => a + b[1], 0)} TRACES` : undefined, shadow: j === 0, spec: `${what}: ${n} traces.` });
      z += n * 2 + 1;
      return o;
    });
  });
  const mastC = card(k, m, { x: 310, y: 170, w: 450, h: 116 });
  const mastL = rows(k, mastC.g, -209, 28, 4, 22);
  mastL[0].classList.add('pg-note-k');
  st.add('mast', [...crew, harness, runner, ...stacks.flat()], [mastC]);
  let cat = 2;
  let fixed = false;
  const FIX = [
    ['Role contracts: what each agent does and does not do;', 'reviewer gets a 2-round cap and a checklist.'],
    ['Typed hand-offs; keep the original goal in every', 'agent’s context; clarify-or-proceed rule.'],
    ['The harness runs the test suite and decides “done”;', 'the coder no longer has the test runner.'],
  ];
  function showCat(i: number) {
    cat = i;
    const [name, c, ms] = CATS[i];
    stacks.forEach((s, j) => s.forEach((o) => clock.to(o, { lift: j === i ? 14 : 0, duration: 0.3 })));
    lines(mastL, [`${name} · ${ms.reduce((a, b) => a + b[1], 0)} OF 120 FAILED TRACES`, ...FIX[i]], c);
  }
  function applyFix(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      clock.to(runner, { x: fixed ? 400 : -210, y: fixed ? -50 : -110, duration: 0.9, ease: 'power3.inOut' });
      if (fixed) {
        pin(crew[3].x, crew[3].y, 80, '2-ROUND CAP + CHECKLIST', 'green');
        route([harness, runner], 'green', 500);
        k.readout('NEXT 300 RUNS', '38% FEWER FAILURES', 'REMAINING FAILURES: MOSTLY HARD TASKS, NOT COORDINATION', 'green');
      } else {
        route([crew[1], runner, crew[1]], 'rose', 500);
        k.readout('MAST · 14 MODES · 3 CATEGORIES', '120 FAILED TRACES', 'LABEL, COUNT BY CATEGORY, FIX THE BIGGEST BUCKET', 'rose');
      }
    }, at);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Agentic workflows: your code fixes the order, the LLM thinks inside each step',
      body: '<p>An agentic workflow is an <b>assembly line</b>, not a free-roaming worker. Five composable patterns: <b>prompt chaining</b> (with programmatic gates), <b>routing</b>, <b>parallelisation</b> (sectioning or voting), <b>orchestrator-workers</b> and <b>evaluator-optimizer</b>.</p><p>Here a support ticket meets four of them: a small router finds two intents, two specialists run at once (2.1 s instead of 3.9 s), a code gate checks the draft, and a judge loops (3/5 → 5/5, cap 3). Total: 5 LLM calls, ~6K tokens, every step unit-testable.</p>',
      try: () =>
        seg('pat', 'Pattern', [['chain', 'Chain'], ['route', 'Route'], ['par', 'Parallel'], ['orch', 'Orchestrator'], ['eval', 'Evaluator']], pat) + toggle('par', 'Run the specialists in parallel', par) + `<div class="pg-row">${button('run', 'Run the ticket', 'primary')}</div>`,
      onTry() {
        k.ui.seg('pat', (v) => {
          k.finishBuild();
          m.clear();
          k.rerun('flow', (t) => runPat(t, 0, v as Pat));
        });
        k.ui.toggle('par', (on) => {
          k.finishBuild();
          par = on;
          m.clear();
          k.ui.mark('pat', 'par');
          k.rerun('flow', (t) => runPat(t, 0, 'par'));
        });
        k.ui.click('run', () => {
          k.finishBuild();
          m.clear();
          k.rerun('flow', (t) => runTicket(t, 0));
        });
      },
      enter() {
        pat = 'route';
        par = true;
      },
      build(t) {
        st.show(t, 'flow', HOME, true);
        t.add(() => m.tag(cust.x, cust.y, 70, '“Charged twice for #8812, and the app crashes”', 'amber'), 1.4);
        runTicket(t, 1.8);
      },
    },
    {
      title: 'Multi-agent systems: context isolation and parallelism',
      body: '<p>A team of specialists, each with its own prompt, tools and <b>its own context window</b>. The win is not more intelligence; it is <b>context isolation and parallelism</b>.</p><p>Due diligence on 4 competitors: one agent reads 40 pages and its context hits 180K tokens (14 minutes). A <b>supervisor</b> with 4 subagents: each burns ~60K in its own window but returns ~500 tokens, the lead stays at ~12K, and it takes ~4 minutes: 1.5× the tokens for 3.5× the speed. <b>Handoff</b> transfers control; <b>hierarchical</b> nests supervisors. Coupled tasks belong to one agent.</p>',
      try: () => seg('topo', 'Topology', [['single', 'Single agent'], ['super', 'Supervisor'], ['handoff', 'Handoff'], ['hier', 'Hierarchical']], topo),
      onTry() {
        k.ui.seg('topo', (v) => {
          k.finishBuild();
          m.clear();
          unpin();
          form(v as Topo, true);
          k.rerun('team', (t) => runTeam(t, 0.4));
        });
      },
      enter() {
        topo = 'super';
      },
      build(t) {
        st.show(t, 'team', P_TEAM);
        t.add(() => form('super', false), 0.05);
        runTeam(t, 1.8);
      },
    },
    {
      title: 'Orchestration: state, fan-out, checkpoints and budgets',
      body: '<p>Orchestration is the <b>air-traffic control</b> around your agents: typed shared state with <b>reducers</b>, explicit transitions, <b>fan-out / fan-in</b>, <b>checkpoints</b>, budgets and a failure policy.</p><p>A report over 12 sources: <code>Send</code> launches 12 workers in one superstep; each appends to <code>findings</code> through a concat reducer. Worker 9 hits a 429 and succeeds on try 2 (backoff 1 s → 2 s → 4 s). A redeploy resumes from the checkpoint under <code>thread_id rpt-42</code>. The budget guard reads 212K against a 250K cap.</p>',
      try: () => toggle('dur', 'Durable checkpointer', durable) + toggle('over', 'Tokens over the 250K cap', over) + `<div class="pg-row">${button('run', 'Run')}${button('crash', 'Run and redeploy mid-run', 'danger')}</div>`,
      onTry() {
        const go = (crash: boolean) => {
          k.finishBuild();
          m.clear();
          k.rerun('orch', (t) => runOrch(t, 0, crash));
        };
        k.ui.toggle('dur', (on) => {
          durable = on;
          go(true);
        });
        k.ui.toggle('over', (on) => {
          over = on;
          go(false);
        });
        k.ui.click('run', () => go(false));
        k.ui.click('crash', () => go(true));
      },
      enter() {
        durable = true;
        over = false;
      },
      build(t) {
        st.show(t, 'orch', P_ORCH);
        runOrch(t, 1.6, false);
      },
    },
    {
      title: 'Debate, voting and consensus: when several answers beat one',
      body: '<p>Ask one expert and you get their blind spots. <b>Self-consistency</b> samples one model N times and takes the majority. <b>Debate</b> has N agents read each other for R rounds, then vote or let a judge decide (about N × R calls). <b>Consensus</b> groups equivalent answers, weights them and accepts only above a threshold, otherwise <b>escalates</b>.</p><p>On 400 contracts (illustrative): one call 88%, self-consistency N = 5 91%, debate 94%, consensus ≥ 0.6 99% on what it auto-accepts, with 9% sent to humans. Diversity beats headcount; agreement is evidence, not proof.</p>',
      try: () => seg('meth', 'Method', [['one', 'One call'], ['sc', 'Self-consistency'], ['debate', 'Debate'], ['cons', 'Consensus ≥ 0.6']], meth),
      onTry() {
        k.ui.seg('meth', (v) => {
          k.finishBuild();
          m.clear();
          unpin();
          seat(v as Meth, true);
          k.rerun('debate', (t) => runDebate(t, 0.5));
        });
      },
      enter() {
        meth = 'debate';
      },
      build(t) {
        st.show(t, 'debate', P_DEB);
        t.add(() => seat('debate', false), 0.05);
        runDebate(t, 1.8);
      },
    },
    {
      title: 'Shared state: a blackboard instead of a group chat',
      body: '<p>A hospital ward <b>whiteboard</b>: specialists don’t message each other; each reads the board and adds what they know. A <b>blackboard</b> = shared structured state + specialist knowledge sources + control. Agents read only the sections they subscribe to.</p><p>The risk is <b>poisoning</b>: one hallucinated entry becomes everyone’s fact. Defences: provenance, append-only entries, versioned writes and a <b>read-only verifier</b>. Here seven agents analyse an outage, each holding about 6K tokens instead of 40K+ in a group chat; only verified hypotheses reach the report.</p>',
      try: () => seg('ctx', 'Shared state', [['board', 'Blackboard'], ['chat', 'Group chat']], chat ? 'chat' : 'board') + toggle('ver', 'Read-only verifier', verifier) + `<div class="pg-row">${button('run', 'Replay the incident', 'primary')}</div>`,
      onTry() {
        k.ui.seg('ctx', (v) => {
          k.finishBuild();
          chat = v === 'chat';
          drawCtx(true);
        });
        const go = () => {
          k.finishBuild();
          m.clear();
          k.rerun('board', (t) => runBoard(t, 0));
        };
        k.ui.toggle('ver', (on) => {
          verifier = on;
          go();
        });
        k.ui.click('run', go);
      },
      enter() {
        chat = false;
        verifier = true;
      },
      build(t) {
        st.show(t, 'board', P_BOARD);
        t.add(() => drawCtx(false), 1.4);
        runBoard(t, 1.8);
      },
    },
    {
      title: 'Why multi-agent systems fail: MAST',
      body: '<p>Multi-agent systems fail like human teams: unclear briefs, miscommunication, nobody checking the work. <b>MAST</b> groups <b>14 failure modes</b> into <b>3 categories</b>: specification and system design, inter-agent misalignment, and task verification and termination.</p><p>A coding crew’s 120 failed traces, labelled with MAST. Prompt tweaks help only partly; <b>structural fixes</b> matter more: the harness runs the tests and decides “done”, the reviewer gets a 2-round cap and a checklist, the coder loses the test runner. The next 300 runs failed 38% less often.</p>',
      try: () => seg('cat', 'Category', [['0', 'Specification'], ['1', 'Misalignment'], ['2', 'Verification']], String(cat)) + toggle('fix', 'Apply the structural fixes', fixed),
      onTry() {
        k.ui.seg('cat', (v) => {
          k.finishBuild();
          showCat(+v);
        });
        k.ui.toggle('fix', (on) => {
          k.finishBuild();
          fixed = on;
          m.clear();
          k.rerun('mast', (t) => applyFix(t, 0));
        });
      },
      enter() {
        cat = 2;
        fixed = false;
      },
      build(t) {
        st.show(t, 'mast', P_MAST);
        t.add(() => {
          runner.x = -210;
          runner.y = -110;
        }, 0.05);
        [0, 1, 2].forEach((i) => t.add(() => showCat(i), 1.6 + i * 1.1));
        applyFix(t, 1.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      tags.length = 0;
      pat = 'route';
      par = true;
      topo = 'super';
      durable = true;
      over = false;
      meth = 'debate';
      chat = false;
      verifier = true;
      cat = 2;
      fixed = false;
      runner.x = -210;
      runner.y = -110;
      ctxs.forEach((c) => (c.H = 6));
      budget.H = 106;
    },
  };
}

const script: TopicScript = {
  marks: ['Workflows', 'Topologies', 'Orchestration', 'Debate', 'Blackboard', 'MAST'],
  label:
    'A 3D model of multi-agent systems, one station per section on a plinth: a support-triage line showing five workflow patterns, a lead and four subagents in four topologies with context towers, a 12-worker fan-out with checkpoints and a budget gauge, a round table of agents with error towers, an incident blackboard with a verifier, and a coding crew’s failures stacked into MAST categories',
  titleBlock: { title: 'MULTI-AGENT · THE CREW', drawing: 'DRAWING M.01 · GENAI.LEARN', scale: '1 FIGURE = 1 AGENT · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
