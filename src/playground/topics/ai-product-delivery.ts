// AI Product Delivery playground: "The delivery floor", one station per Learn section on one plinth.
// 1 a six-part frame around the outcome, with three candidate outputs; 2 the ticket workflow as it is really performed,
// an evidence ladder and the hidden Slack / address-change exceptions; 3 the risk register as score towers;
// 4 four candidate slices against the proof pillars; 5 Goal → Question → Metric, five metric families and a decision
// gate; 6 prototype, pilot and production as rising platforms; 7 the feedback ratchet routing signals to owning layers.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Tone, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.62, zoom: 0.84, fx: 0, fy: -10 };
const P_MAP: Pose = { az: -0.12, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_RISK: Pose = { az: -0.2, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };
const P_SLICE: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_MET: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_STAGE: Pose = { az: -0.22, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };
const P_RAT: Pose = { az: -0.14, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE DELIVERY FLOOR · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) =>
    m.send(
      stops.map((s) => (Array.isArray(s) ? s : R(s))),
      c,
      { speed, onDone },
    );
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const lift = (o: Prism, v: number) => clock.to(o, { lift: v, duration: 0.35 });

  /* ================= 1 · frame the outcome ================= */
  const FRAME: [string, string, string][] = [
    ['USER', 'CUSTOMERS + AGENTS', 'USER: who has the problem? Customers, and the agents who answer them.'],
    ['SITUATION', 'LATE · MOSTLY EVENINGS', 'SITUATION: when does it happen? Order late or missing, mostly evenings.'],
    ['CURRENT WORKFLOW', '6 H MEDIAN · 3 TOOLS', 'CURRENT WORKFLOW: ticket → queue (6 h median) → agent checks 3 tools → reply.'],
    ['DESIRED OUTCOME', 'CORRECT · FASTER', 'DESIRED OUTCOME: correct resolution, faster, fewer reopenings.'],
    ['CONSTRAINTS', 'NO REFUND > $50 ALONE', 'CONSTRAINTS: no refunds over $50 without approval; PII stays in region. Breaking one means the outcome was not met.'],
    ['NON-GOALS', 'NO VOICE · NO RETURNS', 'NON-GOALS: no voice channel, no returns flow, no CRM migration.'],
  ];
  const FX = [-400, -180, 40];
  const frame = FRAME.map(([n, s, spec], i) =>
    m.box({ x: FX[i % 3], y: i < 3 ? -190 : -40, w: 130, d: 76, h: i === 3 ? 44 : 26, tone: i === 3 ? 'green' : i === 4 ? 'amber' : 'blue', look: 'none', label: n, sub: s, labelAt: i < 3 ? 'top' : 'front', spec }),
  );
  const outcome = frame[3];
  const CANDS: [string, 'robot' | 'doc' | 'none', string][] = [
    ['AI AGENT', 'robot', 'CANDIDATE: an agent. Scoped later to the cases that need judgement: lost parcels, partial deliveries, refund eligibility.'],
    ['HELP-CENTRE PAGE', 'doc', 'CANDIDATE: a better help-centre page (or a status block on the order page). Needs no LLM.'],
    ['TRACKING EMAIL', 'none', 'CANDIDATE: a fixed tracking email / proactive delay email. Needs no LLM; shipped in a week.'],
  ];
  const cands = CANDS.map(([n, look, spec], i) => m.box({ x: 360, y: -200 + i * 130, w: 90, d: 70, h: look === 'none' ? 24 : 34, tone: i === 0 ? 'mag' : 'cyan', look, label: n, labelAt: 'side', spec }));
  const frameC = card(k, m, { x: -180, y: 200, w: 560, h: 74, spec: 'THE FRAME fits on one page, agreed with the person who owns the outcome.' });
  const frameL = rows(k, frameC.g, -264, 30, 2, 24);
  frameL[0].classList.add('pg-note-k');
  const tFrame = m.trace([[40, -40], [360, -40]], { dashed: true });
  st.add('frame', [...frame, ...cands], [frameC], [tFrame]);
  let asked: 'output' | 'outcome' = 'outcome';
  let leak = false;
  function drawFrame() {
    const out = asked === 'output';
    frameL[0].textContent = out ? 'OUTPUT: “Build an AI support agent”' : leak ? 'OUTCOME: “… via a GPT chatbot on the widget”' : 'OUTCOME: correct resolution within five minutes,';
    frameL[1].textContent = out ? 'Names an artifact: only one candidate is left.' : leak ? 'A product form in the outcome line: move it to the candidates.' : 'and no refund over $50 goes out without a human.';
    frameL[0].style.fill = `var(--${out || leak ? 'rose' : 'green'})`;
    m.tone(outcome, out || leak ? 'rose' : 'green');
    cands.forEach((c, i) => m.tone(c, out && i > 0 ? 'grey' : i === 0 ? 'mag' : 'cyan'));
    k.readout(out ? 'OUTPUT' : leak ? 'SOLUTION LEAKAGE' : 'OUTCOME', out ? '1 CANDIDATE' : leak ? 'CHATBOT IN THE OUTCOME' : '3 CANDIDATES OPEN', out ? 'AN OUTPUT NAMES AN ARTIFACT' : 'USER · SITUATION · OBSERVABLE CHANGE', out || leak ? 'rose' : 'green');
    route([outcome, ...(out ? [cands[0]] : cands)], out || leak ? 'rose' : 'green', 560);
  }
  function shipEmail() {
    route([outcome, cands[2]], 'green', 560, () => {
      land(cands[2], 'green', 16);
      k.readout('41% OF TICKETS: “WHERE IS MY ORDER?”', 'TICKETS −30%', 'THE DELAY EMAIL SHIPPED IN A WEEK · NO LLM', 'green');
    });
  }

  /* ================= 2 · map the workflow ================= */
  const STEPS: [string, string, string][] = [
    ['1 · CUSTOMER', 'TICKET · WAITS ~6 H', 'STEP 1 · CUSTOMER opens ticket “where is my order?”. Friction: waits ~6 h.'],
    ['2 · TIER-1 AGENT', 'OMS → CARRIER · 3 TOOLS', 'STEP 2 · TIER-1 AGENT looks up the order in OMS, then the carrier site. Friction: 3 tools, copy-paste. Authority: none.'],
    ['3 · TIER-1 AGENT', 'LOST? ASK LEAD', 'STEP 3 · TIER-1 AGENT: lost parcel? Asks the team lead in Slack. Hidden state in Slack; the lead approves the reship.'],
    ['4 · TIER-1 AGENT', 'MACRO REPLY', 'STEP 4 · TIER-1 AGENT sends a macro reply. Friction: the macro is often out of date.'],
  ];
  const SX = (i: number) => -330 + i * 230;
  const steps = STEPS.map(([n, s, spec], i) => m.box({ x: SX(i), y: -170, w: 120, d: 76, h: 26, tone: 'blue', look: 'none', label: n, sub: s, spec }));
  const slack = m.box({ x: SX(2), y: -10, w: 120, d: 70, h: 30, tone: 'amber', look: 'queue', label: 'SLACK', sub: '18% · NOT ON THE TICKET', labelAt: 'side', spec: 'HIDDEN STATE: 18% of tickets needed a team lead’s approval in Slack, which is not linked to the ticket. An AI system cannot use what it cannot see.' });
  const addr = m.box({ x: SX(3), y: 110, w: 120, d: 70, h: 22, tone: 'rose', look: 'none', label: 'ADDRESS CHANGE', sub: '7% · NOT IN OMS', labelAt: 'side', spec: 'EXCEPTION: 7% involved an address change the OMS did not record. AI features usually fail at handoffs and exceptions.' });
  const human = m.box({ x: SX(1), y: 110, w: 56, d: 56, h: 30, look: 'person', label: 'HUMAN', labelAt: 'side', spec: 'THE REVISED PLAN routes address-change cases straight to a human.' });
  const LADDER: [string, string][] = [
    ['OBSERVED', 'screen recording, trace, system event'],
    ['ARTIFACT', 'ticket, log, runbook, macro'],
    ['REPORTED', 'someone told you'],
    ['INFERRED', 'the team thinks so'],
  ];
  const rungs = LADDER.map(([n, s], i) => m.box({ x: -470, y: -60 + i * 80, w: 70, d: 70, h: 64 - i * 16, tone: i < 2 ? 'green' : 'amber', look: 'none', label: n, labelAt: 'side', spec: `EVIDENCE · ${n}: ${s}. Only observed and artifact prove current behaviour.` }));
  const pawn = m.prism({ x: -470, y: 100, z0: 32, base: cyl(14, 12), h: 26, tone: 'mag', look: 'none', shadow: false, depthBias: 30, spec: 'WHERE THE MAP’S EVIDENCE STANDS on the ladder.' });
  const tSteps = m.trace([[SX(0), -170], [SX(3), -170]]);
  st.add('map', [...steps, slack, addr, human, ...rungs, pawn], [], [tSteps]);
  let source: 'interviews' | 'logs' = 'logs';
  let revised = false;
  function drawMap() {
    const logs = source === 'logs';
    const rung = logs ? 0 : 2;
    clock.to(pawn, { y: rungs[rung].y, z0: rungs[rung].H, duration: 0.6, ease: 'power3.inOut' });
    m.toggle(logs, slack, addr);
    m.toggle(logs && revised, human);
    k.readout(logs ? 'TICKET LOGS + 2 H OF RECORDINGS' : 'INTERVIEWS SAID', logs ? 'MEDIAN 9 MIN' : '“TWO MINUTES”', logs ? '18% SLACK APPROVAL · 7% ADDRESS CHANGE: 25% CONFIDENT-WRONG' : 'CHECK ORDER, CHECK CARRIER, REPLY: REPORTED, NOT PROVEN', logs ? 'amber' : 'rose');
    route(steps, 'cyan', 620, () => land(steps[3], logs ? 'amber' : 'cyan'));
    if (!logs) return;
    clock.call(0.9, () => route([steps[2], slack], 'amber', 520, () => land(slack, 'amber')));
    clock.call(1.2, () => route([steps[1], addr], revised ? 'green' : 'rose', 520, () => (revised ? route([addr, human], 'green', 520) : land(addr, 'rose'))));
    if (revised) k.readout('REVISED PLAN', 'APPROVAL REQUEST + HANDOFF', 'RESHIPS ASK FOR APPROVAL · ADDRESS CHANGES GO TO A HUMAN', 'green');
  }

  /* ================= 3 · the risk register ================= */
  const RISKS: [string, string, number, string][] = [
    ['A1', 'FEASIBILITY', 22, 'A1 FEASIBILITY: status data is right. 5 × 4 + 2 = 22.'],
    ['A2', 'SAFETY', 19, 'A2 SAFETY: no unauthorised refund promises. 5 × 3 + 4 = 19.'],
    ['A3', 'USABILITY', 17, 'A3 USABILITY: CSAT parity. 4 × 4 + 1 = 17. The chat UI tests this one.'],
    ['A4', 'VIABILITY', 7, 'A4 VIABILITY: cost per resolution < $1. 3 × 2 + 1 = 7.'],
  ];
  const RX = (i: number) => -330 + i * 190;
  const towers = RISKS.map(([id, cls, s, spec], i) => m.box({ x: RX(i), y: -90, w: 84, d: 84, h: s * 7, tone: 'amber', look: 'none', label: `${id} · ${s}`, sub: cls, spec }));
  const bench = m.box({ x: -330, y: 150, w: 150, d: 80, h: 26, tone: 'cyan', look: 'queue', label: 'OFFLINE CHECK', sub: '300 PAST TICKETS · 2 DAYS', labelAt: 'front', spec: 'THE EXPERIMENT: a two-day offline check of 300 past tickets against OMS and carrier data.' });
  const chatUi = m.box({ x: 0, y: 150, w: 70, d: 60, h: 30, look: 'pc', label: 'CHAT UI', labelAt: 'side', spec: 'THE ROADMAP wanted to start with the chat UI, which tests A3.' });
  const fallback = m.box({ x: 260, y: 150, w: 130, d: 76, h: 30, tone: 'green', look: 'none', label: 'FALLBACK RULE', sub: 'BEFORE ANY UI', labelAt: 'front', spec: 'THE FINDING: the carrier API was missing scan events for one regional courier (12% of orders), so the team added a fallback rule before writing any UI.' });
  st.add('risk', [...towers, bench, chatUi, fallback]);
  let order: 'register' | 'roadmap' = 'register';
  function placeRisks(animate: boolean) {
    const seq = order === 'register' ? [0, 1, 2, 3] : [2, 0, 1, 3];
    seq.forEach((r, slot) => (animate ? clock.to(towers[r], { x: RX(slot), duration: 0.7, ease: 'power3.inOut' }) : (towers[r].x = RX(slot))));
    towers.forEach((o, i) => m.tone(o, i === seq[0] ? 'rose' : 'amber'));
    k.readout(order === 'register' ? 'RANKED BY SCORE' : 'RANKED BY EXCITEMENT', order === 'register' ? 'A1 FIRST · 22' : 'A3 FIRST · 17', 'SCORE = IMPACT × UNCERTAINTY + IRREVERSIBILITY', order === 'register' ? undefined : 'amber');
    return seq[0];
  }
  function testTop() {
    const top = placeRisks(true);
    if (top === 2) {
      route([towers[2], chatUi], 'amber', 560, () => land(chatUi, 'amber'));
      k.readout('BUILD THE CHAT UI FIRST', 'TESTS A3', 'A1 (22) AND A2 (19) STAY UNTESTED', 'amber');
      return;
    }
    route([towers[0], bench], 'cyan', 560, () => {
      land(bench, 'cyan', 12);
      m.toggle(true, fallback);
      route([bench, fallback], 'green', 520, () => land(fallback, 'green', 14));
      m.tone(towers[0], 'green');
      k.readout('A1 TESTED · 300 TICKETS', '12% OF ORDERS', 'ONE REGIONAL COURIER MISSING SCAN EVENTS → FALLBACK RULE', 'green');
    });
  }

  /* ================= 4 · the smallest testable slice ================= */
  const SLICES: [string, string, 'pc' | 'db' | 'robot' | 'doc', boolean[], string, Tone][] = [
    ['CHAT UI', '20 FAQS', 'pc', [false, false, false], 'FALSE MINIMUM: usability only, on fake data', 'grey'],
    ['VECTOR DB', '40K ARTICLES', 'db', [false, false, false], 'FALSE MINIMUM: infrastructure works', 'grey'],
    ['AUTO-REFUND', 'IN PRODUCTION', 'robot', [true, true, true], 'TOO MUCH CONSEQUENCE: everything at once, with real money', 'rose'],
    ['READ-ONLY DRAFTS', '300 TICKETS · 5 AGENTS', 'doc', [true, true, true], 'PICK THIS: feasibility, safety, quality, agent trust', 'green'],
  ];
  const CX = (i: number) => -360 + i * 240;
  const slices = SLICES.map(([n, s, look, , v], i) =>
    look === 'db' ? m.prism({ x: CX(i), y: -170, base: cyl(40), h: 40, tone: 'cyan', look, label: n, sub: s, spec: `${n}: ${v}.` }) : m.box({ x: CX(i), y: -170, w: 64, d: 60, h: 30, look, label: n, sub: s, spec: `${n}: ${v}.` }),
  );
  const PROOF: [string, string][] = [
    ['A1', 'STATUS DATA IS RIGHT'],
    ['A2', 'NO UNAUTHORISED PROMISES'],
    ['A5', 'AGENTS TRUST DRAFTS'],
  ];
  const pillars = PROOF.map(([id, s], i) => m.prism({ x: -220 + i * 220, y: 10, base: cyl(34), h: 60, tone: 'grey', look: 'none', label: id, sub: s, labelAt: 'front', spec: `REQUIRED PROOF ${id}: ${s.toLowerCase()}. A slice is eligible only if it produces evidence on all of them.` }));
  const money = m.box({ x: 400, y: 10, w: 110, d: 80, h: 16, tone: 'rose', look: 'none', label: 'REAL MONEY', labelAt: 'front', spec: 'CONSEQUENCE: an agent that auto-refunds in production proves everything at once, with real money.' });
  const sliceC = card(k, m, { x: 0, y: 255, w: 600, h: 74, spec: 'THE SLICE SPEC: outcome, assumptions, scope, authority, metrics with thresholds, duration and the stop rule.' });
  const sliceL = rows(k, sliceC.g, -284, 30, 2, 24);
  sliceL[0].classList.add('pg-note-k');
  st.add('slice', [...slices, ...pillars, money], [sliceC]);
  let pick = 3;
  function drawSlice() {
    const [n, , , proves, verdict, tc] = SLICES[pick];
    const c: Color = tc === 'grey' || !tc ? 'amber' : tc;
    slices.forEach((o, i) => lift(o, i === pick ? 14 : 0));
    pillars.forEach((p, i) => m.tone(p, proves[i] ? (pick === 2 ? 'rose' : 'green') : 'grey'));
    m.toggle(pick === 2, money);
    proves.forEach((ok, i) => ok && route([slices[pick], pillars[i]], c, 600, () => land(pillars[i], c)));
    sliceL[0].textContent = verdict.split(':')[0];
    sliceL[1].textContent = verdict.split(': ')[1];
    sliceL[0].style.fill = `var(--${c})`;
    k.readout(n, verdict.split(':')[0], pick === 3 ? 'SUGGEST, DON’T SEND · NO REFUNDS, NO CANCELLATIONS' : 'NOT ELIGIBLE OR NOT SAFE', c);
  }
  function runSlice() {
    if (pick !== 3) return drawSlice();
    route([slices[3], ...pillars], 'cyan', 560, () => pillars.forEach((p) => land(p, 'green', 8)));
    sliceL[0].textContent = 'RESULT: 88% correct · 0 violations · 61% sent';
    sliceL[1].textContent = 'Thresholds ≥ 85% · 0 · ≥ 50%. Stop rule: < 70% or a refund promise.';
    sliceL[0].style.fill = 'var(--green)';
    k.readout('REPLAY 300 · SHADOW 2 WEEKS', '88% · 0 · 61%', 'NEXT SLICE: “LOST PARCEL” WITH A RESHIP-APPROVAL REQUEST', 'green');
  }

  /* ================= 5 · success metrics ================= */
  const gqm = [
    m.box({ x: -390, y: -150, w: 170, d: 110, h: 24, tone: 'blue', look: 'none', label: 'GOAL → QUESTION → METRIC', labelAt: 'front', spec: 'METRIC: pick the fewest metrics that answer the questions (GQM, Basili and colleagues).' }),
    m.box({ x: -390, y: -150, z0: 24, w: 120, d: 80, h: 24, tone: 'cyan', look: 'none', spec: 'QUESTION: what would tell you the goal is met?' }),
    m.box({ x: -390, y: -150, z0: 48, w: 70, d: 50, h: 24, tone: 'green', look: 'none', spec: 'GOAL: resolve order-status tickets faster without unsafe actions or unhappy customers.' }),
  ];
  const FAMS: [string, string][] = [
    ['TASK SUCCESS', '% resolved without reopening in 7 days'],
    ['QUALITY BAR', '% judged correct and on-policy (rubric, sampled)'],
    ['COST + LATENCY', 'cost per resolved ticket; p95 time to first reply'],
    ['ADOPTION', '% of eligible tickets where agents send the draft'],
    ['GUARDRAILS', 'refund promises outside policy (target 0); PII leaks (target 0)'],
  ];
  const MX = (i: number) => -170 + i * 160;
  const fams = FAMS.map(([n, s], i) => m.box({ x: MX(i), y: -120, w: 84, d: 84, h: 40, tone: 'grey', look: 'none', label: n, sub: '', spec: `${n}: ${s}. Each metric has a direction, threshold, window, source, population and kind.` }));
  const gate = m.prism({ x: 90, y: 130, base: hex(60), h: 34, tone: 'amber', look: 'none', label: 'DECISION', sub: 'RULES WRITTEN IN ADVANCE', labelAt: 'front', spec: 'DECIDE BEFORE YOU MEASURE: pass ≥ 0.85, 0 guardrail breaches, cost ≤ $0.80; fail on any breach or < 0.70; within noise → enlarge the sample, do not ship.' });
  const crowd = m.box({ x: 370, y: 130, w: 80, d: 60, h: 30, look: 'people', label: '20 AGENTS', labelAt: 'side', spec: 'DECISION: pass on every pre-set rule → expand the pilot to 20 agents.' });
  st.add('met', [...gqm, ...fams, gate, crowd]);
  let mode: 'offline' | 'online' = 'offline';
  let corr = 88;
  let breach = false;
  const VALS: Record<'offline' | 'online', [string, string][]> = {
    offline: [
      ['', ''],
      ['0.88', 'JUDGE AGREED 92%'],
      ['$0.03', 'PER DRAFT'],
      ['', ''],
      ['0', 'REFUND PROMISES'],
    ],
    online: [
      ['6.1%', 'REOPEN · 5.8% BASE'],
      ['', ''],
      ['$0.80', 'VS ~$4.50 MANUAL'],
      ['61%', 'DRAFTS SENT'],
      ['', ''],
    ],
  };
  function drawMetrics() {
    VALS[mode].forEach(([v, s], i) => {
      m.setLabel(fams[i], v ? `${FAMS[i][0]} · ${v}` : FAMS[i][0], s || (mode === 'offline' ? 'NEEDS ONLINE' : ''));
      m.tone(fams[i], v ? (i === 4 ? 'rose' : 'cyan') : 'grey');
      lift(fams[i], v ? 10 : 0);
    });
    const c = corr / 100;
    const verdict = breach ? 'FAIL' : c < 0.7 ? 'FAIL' : c >= 0.85 ? 'PASS' : 'NO PASS';
    const tone: Color = verdict === 'PASS' ? 'green' : verdict === 'FAIL' ? 'rose' : 'amber';
    m.tone(gate, tone);
    m.toggle(verdict === 'PASS' && mode === 'online', crowd);
    k.readout(
      mode === 'offline' ? 'OFFLINE · REPLAY OF 300 PAST TICKETS' : 'ONLINE · 2-WEEK PILOT · 1,140 TICKETS',
      `${verdict} · CORRECTNESS ${c.toFixed(2)}`,
      breach ? 'ANY GUARDRAIL BREACH FAILS' : verdict === 'NO PASS' ? 'BELOW THE 0.85 PASS RULE · DO NOT SHIP' : mode === 'online' ? 'HANDLING 9 → 4 MIN · TIER-2 ESCALATIONS UNCHANGED' : 'REPEATABLE, CHEAP, SAFE · CANNOT SHOW TRUST',
      tone,
    );
    fams.forEach((f, i) => VALS[mode][i][0] && route([f, gate], breach && i === 4 ? 'rose' : 'cyan', 600));
    clock.call(1, () => land(gate, tone, 14));
  }

  /* ================= 6 · stage gates ================= */
  const STAGES: [string, number, string][] = [
    ['PROTOTYPE', 18, 'PROTOTYPE: can this mechanism produce the evidence at all? Offline, replayed or synthetic data, no real users, throwaway code.'],
    ['PILOT', 46, 'PILOT: does it work safely with a bounded real audience? Named cohort, real data, limited authority and duration.'],
    ['PRODUCTION', 80, 'PRODUCTION: can we own it continuously at the promised reliability, cost and risk? All eligible users, on-call, SLOs, budgets.'],
  ];
  const GX = (i: number) => -330 + i * 300;
  const plats = STAGES.map(([n, h, spec], i) => m.box({ x: GX(i), y: -150, w: 210, d: 170, h, tone: i === 2 ? 'blue' : i === 1 ? 'cyan' : 'grey', look: 'none', label: n, labelAt: 'front', spec }));
  const gates = [0, 1].map((i) => m.box({ x: GX(i) + 150, y: -150, w: 8, d: 190, h: 100, tone: 'amber', glass: 0.3, shadow: false, look: 'none', spec: 'A GATE REVIEW: risk register, metric results against pre-set thresholds, incidents, and a recommendation: expand, revise or stop.' }));
  const token = m.prism({ x: GX(0), y: -150, z0: 18, base: cyl(18, 12), h: 30, tone: 'mag', look: 'none', shadow: false, depthBias: 40, spec: 'THE SUPPORT AGENT moving through the stages.' });
  const stageC = card(k, m, { x: 0, y: 230, w: 560, h: 116, spec: 'WHAT THIS STAGE NEEDS before it is entered.' });
  const stageH = txt(k, stageC.g, -264, 28, '', 'pg-lbl');
  const stageL = rows(k, stageC.g, -264, 54, 3, 22);
  st.add('stage', [...plats, ...gates, token], [stageC]);
  const NEEDS: [string, string[]][] = [
    ['WEEK 1–2 · PROTOTYPE', ['Isolated, narrow, disposable; no real users.', 'Replay of 300 tickets → 88% correct, 0 violations.', 'Gate: pass, move to pilot.']],
    ['WEEK 3–6 · PILOT · 5 THEN 20 AGENTS', ['Owner, cohort, suggest-only, kill switch, rollback.', 'Week 4: a draft quoted a stale carrier date.', 'Fix: freshness check + an eval case; held 2 weeks.']],
    ['WEEK 7+ · PRODUCTION · ALL EU TIER-1', ['p95 latency SLO 8 s · on-call in support-eng.', '$1,500/month budget alert.', 'Weekly sampled eval of 100 live tickets.']],
  ];
  let stage = 0;
  let drift = false;
  function drawStage() {
    const i = drift ? 0 : stage;
    clock.to(token, { x: GX(i), z0: STAGES[i][1], duration: 0.8, ease: 'power3.inOut' });
    m.tone(token, drift ? 'rose' : 'mag');
    plats.forEach((p, j) => lift(p, j === i ? 6 : 0));
    if (drift) {
      stageH.textContent = 'STAGE DRIFT · PROTOTYPE';
      ['Real users, real data, real authority…', '…and no owner.', 'Make the stage visible: config flag, credentials, access.'].forEach((s, j) => (stageL[j].textContent = s));
      stageH.style.fill = 'var(--rose)';
      route([plats[2], plats[0]], 'rose', 520, () => land(plats[0], 'rose', 16));
      k.readout('STAGE DRIFT', 'NO OWNER', 'A “BETA” BANNER IS NOT A CONTROL', 'rose');
      return;
    }
    const [h, lines] = NEEDS[stage];
    stageH.textContent = h;
    stageH.style.fill = '';
    lines.forEach((s, j) => (stageL[j].textContent = s));
    if (stage > 0) route([plats[stage - 1], gates[stage - 1], plats[stage]], 'green', 520, () => land(plats[stage], 'green', 12));
    k.readout(STAGES[stage][0], ['CAN IT WORK?', 'SAFE FOR A COHORT?', 'CAN WE OWN IT?'][stage], 'GATE: EXPAND · REVISE · STOP', stage === 2 ? 'blue' : undefined);
  }

  /* ================= 7 · the feedback ratchet ================= */
  const signals = m.box({ x: -430, y: -60, w: 110, d: 90, h: 34, tone: 'rose', look: 'queue', label: 'SIGNALS', sub: 'TRACES · EDITS · TIMEOUTS', labelAt: 'front', spec: 'CAPTURE a concrete signal: a bad answer, an escalation, a timeout, an agent’s edit.' });
  const LAYERS: [string, Color, string][] = [
    ['EVAL CASE', 'green', 'Wrong or regressed answer → an eval case in the golden set (fails before the fix, passes after).'],
    ['CONTEXT', 'cyan', 'Missing or stale fact → context source, retrieval or data freshness check.'],
    ['POLICY', 'amber', 'Unsafe action, authority gap → permission, policy or approval step.'],
    ['RUNTIME', 'blue', 'Timeout, retry storm, provider outage → timeouts, fallbacks, circuit breakers.'],
    ['BACKLOG', 'mag', 'New need or a trade-off nobody owns → a shaped backlog item with an owner.'],
  ];
  const LX = (i: number) => -200 + i * 170;
  const layers = LAYERS.map(([n, c, spec]) => m.box({ x: 0, y: -190, w: 100, d: 70, h: 30, tone: c, look: 'none', label: n, spec: `${n}: ${spec}` }));
  layers.forEach((o, i) => (o.x = LX(i)));
  const golden = m.prism({ x: -400, y: 150, base: cyl(46), h: 40, tone: 'green', look: 'db', label: 'GOLDEN SET', sub: '300 CASES', labelAt: 'front', spec: 'THE GOLDEN SET: every production failure becomes a (redacted) regression case; 300 → 340 cases in a month.' });
  const STAIR = (i: number) => 20 + i * 110;
  const stair = [0, 1, 2, 3].map((i) => m.box({ x: STAIR(i), y: 120, w: 110, d: 110, h: 14 + i * 16, tone: 'grey', look: 'none', spec: 'THE RATCHET: each verified, owned change is a step the system cannot fall back down.' }));
  const pawl = m.prism({ x: STAIR(0), y: 120, z0: 14, base: cyl(16, 12), h: 26, tone: 'mag', look: 'none', shadow: false, depthBias: 40, spec: 'THE SYSTEM: it only moves one way, forward.' });
  st.add('rat', [signals, ...layers, golden, ...stair, pawl]);
  type Sig = 'delivered' | 'spanish' | 'timeout' | 'prompt';
  const SIGS: Record<Sig, [number, string, string, string]> = {
    delivered: [0, '“DELIVERED” WAS “DELIVERY ATTEMPTED”', 'EVAL CASE + STATUS-MAPPING TABLE', 'OWNER SUPPORT-ENG · CASE PASSES, 300-TICKET REPLAY UNCHANGED'],
    spanish: [4, '40% OF DRAFTS EDITED · SPANISH SEGMENT', 'BACKLOG: LANGUAGE DETECTION', 'OWNER PM · A SPANISH GOLDEN SET BEFORE EXPANDING'],
    timeout: [3, 'CARRIER API TIMEOUTS · 2% HANG 30 S', 'RUNTIME: 4 S TIMEOUT + FALLBACK', 'OWNER PLATFORM · VERIFIED BY A CHAOS TEST IN STAGING'],
    prompt: [-1, 'ANOTHER PARAGRAPH IN THE PROMPT', 'THE WEAKEST FIX', 'A TEST, DATA CHECK OR PERMISSION CAN MAKE THE FAILURE IMPOSSIBLE'],
  };
  let sig: Sig = 'delivered';
  let notch = 0;
  function fireSig() {
    const [li, what, fix, who] = SIGS[sig];
    if (li < 0) {
      route([signals, [0, -60, 40, 1]], 'amber', 560);
      k.readout(what, fix, who, 'amber');
      return;
    }
    k.readout(what, fix, who, LAYERS[li][1]);
    route([signals, layers[li]], 'rose', 560, () => {
      land(layers[li], LAYERS[li][1], 12);
      if (li === 0) route([layers[0], golden], 'green', 520, () => land(golden, 'green', 12));
      if (notch < 3) {
        notch++;
        m.tone(stair[notch], 'green');
        clock.to(pawl, { x: STAIR(notch), z0: stair[notch].H, duration: 0.6, ease: 'back.out(1.6)' });
      }
    });
  }
  function resetRatchet() {
    notch = 0;
    stair.forEach((s, i) => m.tone(s, i ? 'grey' : 'green'));
    pawl.x = STAIR(0);
    pawl.z0 = stair[0].H;
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Frame the outcome before the output',
      body: '<p>“Build an AI support agent” is an <b>output</b>: it names an artifact. An <b>outcome</b> names a user, a situation and an observable change: <i>customers with a delivery problem get a correct resolution within five minutes, and no refund over $50 goes out without a human</i>. That could be met by an agent, a help-centre page or a tracking email: keeping all three open is the point.</p><p>The frame has six parts: user, situation, current workflow, desired outcome, <b>constraints</b> (part of the goal) and <b>non-goals</b>. A chatbot, a vector database or a model name in the outcome line is <b>solution leakage</b>. In the example 41% of tickets were “where is my order?”; a delay email shipped in a week and cut them 30%.</p>',
      try: () =>
        seg('ask', 'The request', [['output', 'Output'], ['outcome', 'Outcome']], asked) +
        toggle('leak', 'Put “chatbot” in the outcome line', leak) +
        `<div class="pg-row">${button('email', 'Ship the delay email', 'primary')}</div>`,
      onTry() {
        k.ui.seg('ask', (v) => {
          k.finishBuild();
          asked = v as typeof asked;
          m.clear();
          drawFrame();
        });
        k.ui.toggle('leak', (on) => {
          k.finishBuild();
          leak = on;
          m.clear();
          drawFrame();
        });
        k.ui.click('email', () => {
          k.finishBuild();
          shipEmail();
        });
      },
      enter() {
        asked = 'outcome';
        leak = false;
      },
      build(t) {
        st.show(t, 'frame', HOME, true);
        m.drawTrace(t, 1.4, true, tFrame);
        t.add(() => {
          asked = 'output';
          drawFrame();
        }, 2.2);
        t.add(() => {
          asked = 'outcome';
          drawFrame();
        }, 4.2);
        t.add(shipEmail, 6.2);
      },
    },
    {
      title: 'Map the workflow people actually perform',
      body: '<p>Requirements are spread across actions, workarounds, tickets and side channels, so <b>reconstruct what happens now</b>, step by step: actor, trigger, action, inputs, output, friction, authority and evidence. Label the evidence: <b>observed</b> and <b>artifact</b> prove current behaviour; <b>reported</b> and <b>inferred</b> do not.</p><p>Look for friction, <b>hidden state</b>, <b>authority</b> and <b>exceptions</b>, and keep variants apart. Interviews said “two minutes”; logs and two hours of recordings showed a 9-minute median, 18% needing a lead’s approval in Slack and 7% with an address change the OMS never recorded: a summariser would have been confidently wrong for that 25%.</p>',
      try: () =>
        seg('src', 'Evidence', [['interviews', 'Interviews'], ['logs', 'Logs + recordings']], source) +
        toggle('rev', 'Revised plan (approval step + human handoff)', revised),
      onTry() {
        k.ui.seg('src', (v) => {
          k.finishBuild();
          source = v as typeof source;
          m.clear();
          drawMap();
        });
        k.ui.toggle('rev', (on) => {
          k.finishBuild();
          revised = on;
          m.clear();
          drawMap();
        });
      },
      enter() {
        source = 'interviews';
        revised = false;
        pawn.y = rungs[2].y;
        pawn.z0 = rungs[2].H;
      },
      build(t) {
        st.show(t, 'map', P_MAP);
        m.drawTrace(t, 1.2, true, tSteps);
        t.add(() => {
          m.set(false, slack, addr, human);
          drawMap();
        }, 1.8);
        t.add(() => {
          source = 'logs';
          k.ui.mark('src', 'logs');
          drawMap();
        }, 4.4);
      },
    },
    {
      title: 'Assumptions and the risk register',
      body: '<p>A roadmap hides uncertainty inside features. Turn it into <b>bets</b> (value, usability, feasibility, viability, safety), each a falsifiable claim, and score them: <b>impact × uncertainty + irreversibility</b>. The ranking usually disagrees with the roadmap, which ranks by excitement.</p><p>The support agent’s register: A1 feasibility 22, A2 safety 19, A3 usability 17, A4 viability 7. The roadmap wanted the chat UI first (A3). The register said test A1: a two-day offline check of 300 past tickets found one regional courier missing scan events (12% of orders), so a fallback rule came before any UI. Irreversible things go first.</p>',
      try: () => seg('ord', 'Order by', [['register', 'Register score'], ['roadmap', 'Roadmap']], order) + `<div class="pg-row">${button('test', 'Test the first one', 'primary')}</div>`,
      onTry() {
        k.ui.seg('ord', (v) => {
          k.finishBuild();
          order = v as typeof order;
          placeRisks(true);
        });
        k.ui.click('test', () => {
          k.finishBuild();
          m.clear();
          if (order === 'roadmap') m.toggle(false, fallback);
          testTop();
        });
      },
      enter() {
        order = 'register';
      },
      build(t) {
        st.show(t, 'risk', P_RISK);
        t.add(() => {
          m.set(false, fallback);
          order = 'roadmap';
          placeRisks(false);
        }, 1.4);
        t.add(() => {
          order = 'register';
          placeRisks(true);
        }, 3.2);
        t.add(testTop, 4.6);
      },
    },
    {
      title: 'The smallest testable slice',
      body: '<p>Small is only useful if it proves something. Take the top open assumptions: a slice is <b>eligible</b> only if it produces evidence on all of them; then pick the cheapest and safest. Go <b>vertical</b> through the real workflow but narrow in users, data and <b>authority</b> (read-only, suggest-don’t-send). Avoid UI-only, infra-only, happy-path, demo and platform-first minimums, and write the <b>stop rule</b> first.</p><p>The pick: read-only drafts for “where is my order?”, replayed on 300 real tickets, then shown to 5 agents. Thresholds: ≥ 85% correct, 0 violations, ≥ 50% sent with light edits; stop below 70% or on any refund promise. Result: 88%, 0, 61%.</p>',
      try: () =>
        seg('pick', 'Candidate', [['0', 'Chat UI'], ['1', 'Vector DB'], ['2', 'Auto-refund'], ['3', 'Drafts']], String(pick)) + `<div class="pg-row">${button('run', 'Run the slice', 'primary')}</div>`,
      onTry() {
        k.ui.seg('pick', (v) => {
          k.finishBuild();
          pick = +v;
          m.clear();
          drawSlice();
        });
        k.ui.click('run', () => {
          k.finishBuild();
          m.clear();
          runSlice();
        });
      },
      enter() {
        pick = 3;
      },
      build(t) {
        st.show(t, 'slice', P_SLICE);
        t.add(() => m.set(false, money), 1.5);
        [0, 1, 2, 3].forEach((i) =>
          t.add(() => {
            pick = i;
            drawSlice();
          }, 1.6 + i * 1.6),
        );
        t.add(runSlice, 8.2);
      },
    },
    {
      title: 'Success metrics: offline and online',
      body: '<p>Metrics should answer a decision: <b>Goal → Question → Metric</b>. Cover five families: task success, quality bar, cost and latency per task, adoption and guardrails, plus a <b>counter-metric</b> for work shifted elsewhere. Every metric gets direction, threshold, window, source, population and kind.</p><p><b>Offline</b> (replay of 300 tickets): correctness 0.88, 0 refund promises, $0.03 per draft; it cannot show trust or adoption. <b>Online</b> (2-week pilot, 1,140 tickets): 61% sent, handling 9 → 4 minutes, reopen 6.1% vs 5.8%, about $0.80 per resolved ticket vs $4.50 manual. Rules set in advance: pass ≥ 0.85 with 0 breaches; fail on a breach or < 0.70.</p>',
      try: () =>
        seg('mode', 'Evidence', [['offline', 'Offline replay'], ['online', 'Online pilot']], mode) +
        slider('corr', 'Correctness', 50, 100, corr, '') +
        toggle('breach', 'A guardrail breach', breach),
      onTry() {
        k.ui.seg('mode', (v) => {
          k.finishBuild();
          mode = v as typeof mode;
          m.clear();
          drawMetrics();
        });
        k.ui.bind(
          'corr',
          '',
          (v) => {
            k.finishBuild();
            corr = v;
            m.clear();
            drawMetrics();
          },
          (v) => (v / 100).toFixed(2),
        );
        k.ui.toggle('breach', (on) => {
          k.finishBuild();
          breach = on;
          m.clear();
          drawMetrics();
        });
      },
      enter() {
        mode = 'offline';
        corr = 88;
        breach = false;
      },
      build(t) {
        st.show(t, 'met', P_MET);
        t.add(() => {
          m.set(false, crowd);
          drawMetrics();
        }, 1.6);
        t.add(() => {
          mode = 'online';
          k.ui.mark('mode', 'online');
          drawMetrics();
        }, 4.4);
      },
    },
    {
      title: 'Prototype, pilot, production: stage gates',
      body: '<p>Prototype, pilot and production are not levels of polish: they are <b>learning environments</b> with rising consequence. Prototype: can it work? Pilot: does it work safely for a bounded audience (owner, cohort, limited authority, kill switch, thresholds, exit criteria)? Production: can we <b>own</b> it (SLOs, on-call, security review, budgets, quality monitoring, rollback)?</p><p>The support agent: weeks 1–2 replay (88%, 0 violations); weeks 3–6 pilot with 5 then 20 agents, where a stale carrier date led to a freshness check; week 7+ all EU tier-1 agents with an 8 s p95 SLO and a $1,500/month budget alert. Watch for <b>stage drift</b>: real users without an owner.</p>',
      try: () =>
        seg('stg', 'Stage', [['0', 'Prototype'], ['1', 'Pilot'], ['2', 'Production']], String(stage)) +
        toggle('drift', 'Stage drift: real users, no owner', drift) +
        hint('Make the stage visible in config, credentials and telemetry.'),
      onTry() {
        k.ui.seg('stg', (v) => {
          k.finishBuild();
          stage = +v;
          m.clear();
          drawStage();
        });
        k.ui.toggle('drift', (on) => {
          k.finishBuild();
          drift = on;
          m.clear();
          drawStage();
        });
      },
      enter() {
        stage = 0;
        drift = false;
        token.x = GX(0);
        token.z0 = STAGES[0][1];
      },
      build(t) {
        st.show(t, 'stage', P_STAGE);
        [0, 1, 2].forEach((i) =>
          t.add(() => {
            stage = i;
            k.ui.mark('stg', String(i));
            drawStage();
          }, 1.6 + i * 2.2),
        );
      },
      ambient() {
        m.float(token, 6, 1.8);
      },
    },
    {
      title: 'The feedback ratchet',
      body: '<p>Launching opens the learning loop. A <b>ratchet</b> turns each failure into a durable, owned change, so the system only moves forward: capture a signal, link it to an outcome or constraint, find the <b>earliest layer</b> that owns the cause, change it, verify, review later. Another prompt paragraph is the weakest fix.</p><p>Week 5: “delivered” was really “delivery attempted” → an <b>eval case</b> plus a status-mapping table; 40% of Spanish drafts edited → a <b>backlog</b> item; carrier timeouts hung 2% of drafts for 30 s → <b>runtime</b>: a 4 s timeout and a fallback. Every failure becomes an eval case: the golden set grew from 300 to 340 in a month.</p>',
      try: () =>
        seg('sig', 'Signal', [['delivered', '“Delivered”'], ['spanish', 'Spanish edits'], ['timeout', 'Timeouts'], ['prompt', 'Prompt patch']], sig) +
        `<div class="pg-row">${button('fire', 'Route the signal', 'primary')}${button('again', 'New month')}</div>`,
      onTry() {
        k.ui.seg('sig', (v) => {
          k.finishBuild();
          sig = v as Sig;
        });
        k.ui.click('fire', () => {
          k.finishBuild();
          fireSig();
        });
        k.ui.click('again', () => {
          k.finishBuild();
          m.clear();
          resetRatchet();
          m.setLabel(golden, 'GOLDEN SET', '300 CASES');
          k.readout('THE RATCHET', 'STEP 0', 'ROUTE EACH SIGNAL TO ITS OWNING LAYER');
        });
      },
      enter() {
        sig = 'delivered';
        resetRatchet();
        m.setLabel(golden, 'GOLDEN SET', '300 CASES');
      },
      build(t) {
        st.show(t, 'rat', P_RAT);
        (['delivered', 'spanish', 'timeout'] as Sig[]).forEach((s, i) =>
          t.add(() => {
            sig = s;
            k.ui.mark('sig', s);
            fireSig();
          }, 1.8 + i * 2.4),
        );
        t.add(() => {
          m.setLabel(golden, 'GOLDEN SET', '300 → 340 IN A MONTH');
          land(golden, 'green', 16);
        }, 9.2);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      asked = 'outcome';
      leak = false;
      source = 'interviews';
      revised = false;
      order = 'register';
      pick = 3;
      mode = 'offline';
      corr = 88;
      breach = false;
      stage = 0;
      drift = false;
      sig = 'delivered';
      notch = 0;
    },
  };
}

const script: TopicScript = {
  marks: ['Outcome frame', 'Workflow map', 'Risk register', 'Smallest slice', 'Success metrics', 'Stage gates', 'Feedback ratchet'],
  label:
    'A 3D model of AI product delivery on a plinth: a six-part frame around the desired outcome with three candidate outputs; the support-ticket workflow with an evidence ladder, a hidden Slack approval and an address-change exception; risk-register towers scored by impact, uncertainty and irreversibility; four candidate slices against three proof pillars; goal-question-metric blocks, five metric families and a decision gate; prototype, pilot and production platforms behind gates; and a feedback ratchet routing production signals to eval, context, policy, runtime and backlog layers',
  titleBlock: { title: 'AI PRODUCT DELIVERY · THE DELIVERY FLOOR', drawing: 'DRAWING D.01 · GENAI.LEARN', scale: '1 PACKET = 1 SIGNAL · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
