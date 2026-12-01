// Human-in-the-Loop & State Machines playground: "The approval desk", one station per Learn section on one plinth.
// 1 a refund passes a risk-tier policy: small ones run, large ones interrupt() into a checkpoint until a reviewer
// approves, edits or rejects and Command({ resume }) re-runs the node; 2 a claim moves square by square on a state board,
// the LLM proposes events and the transition table (with a guard) accepts or rejects them; 3 a claim waits a weekend
// in Postgres through two redeploys, an atomic claim stops a double resume, and an SLA timer stands by.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.62, zoom: 0.84, fx: 0, fy: -10 };
const P_SM: Pose = { az: -0.1, el: 0.66, zoom: 0.84, fx: 0, fy: 0 };
const P_DUR: Pose = { az: -0.18, el: 0.6, zoom: 0.84, fx: 0, fy: 10 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE APPROVAL DESK · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · approval gates ================= */
  const agent = m.box({ x: -450, y: -80, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'REFUND AGENT', sub: 'PROPOSES A TOOL CALL', labelAt: 'front', spec: 'THE AGENT proposes issue_refund({ orderId: "A-1932", amount }) for “the blender arrived broken”.' });
  const policy = m.prism({ x: -230, y: -80, base: hex(46), h: 34, tone: 'amber', look: 'none', label: 'RISK TIER', sub: '≤ $50 AUTO-APPROVE', labelAt: 'front', spec: 'GATE BY RISK, not everywhere: refunds ≤ $50 auto-approve; above that, pause. Approving every read-only search trains reviewers to click blindly.' });
  const tool = m.box({ x: 330, y: -80, w: 120, d: 80, h: 32, tone: 'green', look: 'none', label: 'ISSUE_REFUND', sub: 'THE TOOL RUNS', spec: 'THE TOOL: runs only once the gate or a human allows it.' });
  const ckpt = m.prism({ x: -230, y: 150, base: cyl(50), h: 40, tone: 'cyan', look: 'db', label: 'CHECKPOINT', sub: 'SAVED BY interrupt()', labelAt: 'front', spec: 'interrupt(payload) saves a checkpoint and stops the run; the caller sees __interrupt__ = [{ id, value }]. A checkpointer and the same thread_id are mandatory.' });
  const lead = m.box({ x: 50, y: 150, w: 56, d: 56, h: 30, look: 'person', label: 'SUPPORT LEAD', sub: 'APPROVE · EDIT · REJECT', labelAt: 'front', spec: 'THE REVIEWER sees a card and approves, edits the arguments, or rejects.' });
  const audit = m.box({ x: 330, y: 150, w: 110, d: 70, h: 22, tone: 'blue', look: 'queue', label: 'AUDIT LOG', labelAt: 'front', spec: 'AUDIT: proposed vs approved values, reviewer and latency, e.g. { proposed: 249, approved: 219, reviewer: lead-17, latency: 3m 12s }.' });
  const gT = m.trace([[-450, -80], [330, -80]]);
  const iT = m.trace([[-230, -80], [-230, 150], [50, 150], [50, -80]], { dashed: true });
  st.add('gate', [agent, policy, tool, ckpt, lead, audit], [], [gT, iT]);
  let amount = 249;
  let decision: 'approve' | 'edit' | 'reject' = 'edit';
  function propose(t: gsap.core.Timeline, at: number) {
    const small = amount <= 50;
    t.add(() => {
      m.tone(tool, 'green');
      m.tag(agent.x + 90, agent.y, 120, `issue_refund({ orderId: 'A-1932', amount: ${amount} })`, 'amber');
      route([agent, policy], 'mag', 560);
      k.readout('PROPOSED', `$${amount}`, small ? '≤ $50: AUTO-APPROVE' : `$${amount} > $50 → interrupt()`, small ? 'green' : 'amber');
    }, at);
    if (small) {
      t.add(() => route([policy, tool], 'green', 560, () => land(tool, 'green', 12)), at + 1);
      return;
    }
    t.add(() => {
      route([policy, ckpt], 'amber', 520, () => land(ckpt, 'cyan', 10));
      k.readout('PAUSED · __interrupt__', 'CHECKPOINT SAVED', '{ action: issue_refund, reason: amount over $50 }', 'amber');
    }, at + 1);
    t.add(() => route([ckpt, lead], 'cyan', 520), at + 2.1);
    t.add(() => {
      const c: Color = decision === 'reject' ? 'rose' : decision === 'edit' ? 'amber' : 'green';
      const amt = decision === 'edit' && amount === 249 ? 219 : amount;
      k.readout('Command({ resume })', decision.toUpperCase(), 'THE NODE RE-RUNS FROM ITS FIRST LINE; interrupt() RETURNS THE DECISION', c);
      route([lead, policy], c, 520, () => {
        if (decision === 'reject') {
          land(policy, 'rose', 14);
          m.tone(tool, 'grey');
          route([policy, audit], 'rose', 520);
          k.readout('REJECTED', 'NO REFUND', 'THE AUDIT LOG STORES THE DECISION', 'rose');
          return;
        }
        route([policy, tool, audit], 'green', 520, () => land(audit, 'blue', 10));
        k.readout('EXECUTED', `$${amt}`, decision === 'edit' ? 'SHIPPING IS NON-REFUNDABLE · 7% OF GATED REFUNDS WERE EDITED' : 'AS PROPOSED', 'green');
      });
    }, at + 3.4);
  }

  /* ================= 2 · state machines ================= */
  const STATES: [string, Color][] = [
    ['INTAKE', 'blue'],
    ['ASSESSING', 'blue'],
    ['AWAITING_APPROVAL', 'amber'],
    ['PAYING', 'blue'],
    ['DONE', 'green'],
  ];
  const SX = (i: number) => -440 + i * 220;
  const tiles = STATES.map(([n, c], i) => m.box({ x: SX(i), y: 20, w: 120, d: 120, h: 10, tone: c, look: 'none', label: n, labelAt: 'front', spec: `STATE ${n}${i === 4 ? ' (terminal)' : ''}. The agent can only be on one square at a time.` }));
  const pawn = m.prism({ x: SX(0), y: 20, z0: 10, base: cyl(20, 12), h: 34, tone: 'mag', look: 'none', shadow: false, spec: 'CLAIM C-551: the piece on the board.', depthBias: 30 });
  const llm = m.box({ x: -200, y: -210, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'LLM', sub: 'PROPOSES EVENTS', spec: 'THE LLM chooses events; your code decides whether the move is legal.' });
  const table = m.box({ x: 120, y: -210, w: 150, d: 80, h: 30, tone: 'amber', look: 'none', label: 'TRANSITION TABLE', sub: '(STATE, EVENT) → NEXT', spec: 'THE TRANSITION TABLE: anything not in it is rejected and logged as invalid_transition. Guards add conditions: amount > 2000 needs approval; APPROVED only if the approver is not the requester.' });
  const boardT = m.trace([[SX(0), 20], [SX(4), 20]]);
  st.add('sm', [...tiles, pawn, llm, table], [], [boardT]);
  let state = 0;
  let steps = 0;
  let enforce = true;
  const NEXT: Record<string, [number, number, string]> = {
    // event: [from, to, why]
    INFO_COMPLETE: [0, 1, 'policy number and photos present'],
    ESTIMATE_READY: [1, 2, 'estimate $4,800 · guard amount > 2000 → approval'],
    APPROVED: [2, 3, 'by adjuster-9, not the requester'],
    PAID: [3, 4, 'terminal state'],
  };
  const movePawn = (i: number) => clock.to(pawn, { x: SX(i), duration: 0.7, ease: 'power3.inOut' });
  function fire(ev: string) {
    steps++;
    route([llm, table], 'mag', 620);
    clock.call(0.7, () => {
      const rule = NEXT[ev];
      if (ev === 'EXECUTE_PAYOUT' && !enforce) {
        // the free loop just does it
        state = 3;
        movePawn(3);
        m.tone(pawn, 'rose');
        land(tiles[3], 'rose', 16);
        m.tag(SX(3), 20, 70, 'PREMATURE PAYOUT', 'rose');
        k.readout('FREE AGENT LOOP', 'EXECUTE_PAYOUT', 'PAID WITHOUT APPROVAL: PROCESS COMPLIANCE WAS PROMPT-DEPENDENT', 'rose');
        return;
      }
      if (!rule || rule[0] !== state) {
        land(table, 'rose', 14);
        k.readout(`invalid_transition · STEP ${steps} / 25`, `${ev} REJECTED`, ev === 'EXECUTE_PAYOUT' ? '“PAYOUT REQUIRES APPROVAL” · 31 OF 2,400 CLAIMS (1.3%) TRIED THIS' : 'NO SUCH TRANSITION FROM THIS STATE', 'rose');
        return;
      }
      state = rule[1];
      route([table, tiles[state]], 'green', 520, () => land(tiles[state], STATES[state][1], 10));
      movePawn(state);
      k.readout(`${STATES[rule[0]][0]} + ${ev}`, `→ ${STATES[state][0]}`, `${rule[2].toUpperCase()} · ${state === 4 ? 'THE SECTION’S RUN: DONE AFTER 9 STEPS (LIMIT 25)' : 'LIMIT 25 STEPS'}`, state === 4 ? 'green' : undefined);
    });
  }
  function resetClaim() {
    state = 0;
    steps = 0;
    m.tone(pawn, 'mag');
    movePawn(0);
    k.readout('CLAIM C-551', 'INTAKE', 'MAX 25 STEPS · TERMINAL STATE DONE');
  }

  /* ================= 3 · durable workflow ================= */
  const worker = m.box({ x: -330, y: -150, w: 110, d: 80, h: 40, tone: 'blue', look: 'server', label: 'GRAPH WORKER', sub: 'REDEPLOYED TWICE', spec: 'THE WORKER PROCESS: redeployed twice over the weekend. Nothing is lost, because the checkpoint is in Postgres.' });
  const pg = m.prism({ x: -330, y: 90, base: cyl(56), h: 44, tone: 'cyan', look: 'db', label: 'POSTGRES', sub: 'THREAD claim:C-882', labelAt: 'front', spec: 'DURABLE CHECKPOINTER: PostgresSaver.fromConnString(url) + saver.setup() once. Deterministic thread_id = "claim:" + claimId.' });
  const pending = m.box({ x: -80, y: 90, w: 130, d: 70, h: 26, tone: 'amber', look: 'queue', label: 'PENDING APPROVALS', sub: 'slaAt MON 12:00', labelAt: 'front', spec: 'PENDING-APPROVAL INDEX: { threadId, interruptId, payload, createdAt, slaAt } for the reviewer queue.' });
  const api = m.box({ x: 120, y: -150, w: 110, d: 80, h: 34, tone: 'blue', look: 'server', label: 'RESUME API', sub: 'POST /approvals/:threadId', spec: 'RESUME API: validates the reviewer’s role and decision (zod), atomically claims the row, then graph.invoke(new Command({ resume }), config).' });
  const adj = m.box({ x: 120, y: 90, w: 56, d: 56, h: 30, look: 'person', label: 'ADJUSTER-4', labelAt: 'front', spec: 'ADJUSTER-4 approves on Monday 09:12.' });
  const pay = m.box({ x: 380, y: -150, w: 110, d: 80, h: 30, tone: 'green', look: 'none', label: 'PAYMENT API', sub: 'KEY claim:C-882:pay', spec: 'PAYMENT with idempotency key claim:C-882:pay, then DONE.' });
  const sla = m.prism({ x: 380, y: 90, base: hex(40), h: 30, tone: 'rose', look: 'none', label: 'SLA SCHEDULER', sub: 'TIMEOUT → ESCALATE', labelAt: 'front', spec: 'SLA SCHEDULER (cron / BullMQ): resumes overdue threads with { type: "timeout" }, which the graph maps to escalate or reject.' });
  // the weekend, on the floor: 13 units per hour from Friday 17:40
  const HX = (h: number) => -450 + h * 13.5;
  const tl = m.plane({ x: 0, y: 235, kind: 'floor', spec: 'THE WAIT: Friday 17:40 to Monday 09:12, 63.5 hours; compute used while paused: zero.' });
  k.mk('path', { class: 'pg-ink-thin', d: `M${HX(0)},0 H${HX(66.33)}` }, tl.g);
  (
    [
      [0, 'FRI 17:40'],
      [6.33, 'SAT'],
      [30.33, 'SUN'],
      [54.33, 'MON'],
      [63.53, '09:12'],
      [66.33, '12:00'],
    ] as const
  ).forEach(([h, s]) => {
    k.mk('path', { class: 'pg-ink-thin', d: `M${HX(h)},-8 V8` }, tl.g);
    txt(k, tl.g, HX(h) + (s === '12:00' ? 6 : 0), s === '12:00' ? -16 : 30, s === '12:00' ? '12:00 SLA' : s, 'pg-ring-l', s === '12:00' ? 'start' : 'middle').style.fontSize = '14px';
  });
  const now = m.prism({ x: HX(0), y: 235, base: cyl(9, 10), h: 16, tone: 'amber', look: 'none', shadow: false, spec: 'NOW on the weekend timeline.', depthBias: 20 });
  st.add('dur', [worker, pg, pending, api, adj, pay, sla, now], [tl]);
  let resolved = false;
  let noAnswer = false;
  const at = (h: number, d = 1.2) => clock.to(now, { x: HX(h), duration: d, ease: 'power2.inOut' });
  let survives: ReturnType<typeof m.tag> | null = null;
  function redeploy() {
    if (survives) m.untag(survives);
    m.toggle(false, worker);
    clock.call(0.9, () => m.toggle(true, worker));
    clock.call(1.8, () => route([pg, worker], 'cyan', 520));
    survives = m.tag(pg.x, pg.y, 80, 'CHECKPOINT SURVIVES', 'cyan');
    k.readout('REDEPLOY', 'NOTHING LOST', 'THE PAUSED THREAD LIVES IN POSTGRES, NOT IN THE PROCESS', 'cyan');
  }
  function approveTwice() {
    if (noAnswer) return timeout();
    if (survives) m.untag(survives);
    at(63.53);
    route([adj, api], 'green', 560, () => {
      if (!resolved) {
        resolved = true;
        land(api, 'green', 12);
        route([api, pg, worker, pay], 'green', 520, () => {
          land(pay, 'green', 16);
          k.readout('RESUMED → PAYING → DONE', '63.5 H PAUSED', 'COMPUTE USED WHILE PAUSED: ZERO', 'green');
        });
      }
    });
    // the duplicate click, 300 ms later
    clock.call(0.3, () =>
      route([adj, api], 'rose', 560, () => {
        land(api, 'rose', 12);
        k.readout('DUPLICATE CLICK, 300 MS LATER', '0 ROWS → 409', 'THE FIRST CLICK UPDATED 1 ROW AND RESUMED', 'rose');
      }),
    );
    k.readout('MONDAY 09:12 · TWO CLICKS', 'ONE RESUME', 'AN ATOMIC CLAIM BEFORE RESUMING', 'green');
  }
  function timeout() {
    at(66.33);
    clock.call(1.2, () => {
      land(sla, 'rose', 14);
      route([sla, api, pg, worker], 'rose', 520);
      k.readout('MONDAY 12:00 · SLA', '{ type: timeout }', 'THE GRAPH MAPS IT TO ESCALATE OR REJECT', 'rose');
    });
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Approval gates: interrupt(), then Command({ resume })',
      body: '<p>Human-in-the-loop is a “please sign here” step: the agent prepares an action, freezes, and a person <b>approves</b>, <b>edits</b> or <b>rejects</b> it before anything irreversible happens. In LangGraph, <code>interrupt(payload)</code> saves a checkpoint and stops; <code>Command({ resume })</code> re-runs that node <b>from its first line</b>, so nothing before the interrupt may have side effects.</p><p>Gate by <b>risk tier</b>: refunds ≤ $50 run; the $249 blender refund pauses. The lead edits it to $219 (shipping is non-refundable). Over a month 7% of gated refunds were edited.</p>',
      try: () =>
        slider('amt', 'Refund amount', 10, 300, amount, '') +
        seg('dec', 'Reviewer', [['approve', 'Approve'], ['edit', 'Edit to $219'], ['reject', 'Reject']], decision) +
        `<div class="pg-row">${button('run', 'Propose the refund', 'primary')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          k.rerun('gate', (t) => propose(t, 0));
        };
        k.ui.bind(
          'amt',
          '',
          (v) => {
            k.finishBuild();
            amount = v;
          },
          (v) => `$${v}`,
        );
        k.ui.seg('dec', (v) => {
          decision = v as typeof decision;
          go();
        });
        k.ui.click('run', go);
      },
      enter() {
        amount = 249;
        decision = 'edit';
      },
      build(t) {
        st.show(t, 'gate', HOME, true);
        m.drawTrace(t, 1.4, true, gT, iT);
        propose(t, 2);
      },
    },
    {
      title: 'State machines: the LLM proposes events, code decides the move',
      body: '<p>A state machine is a board game: one square at a time, and the rules say where the piece may go next. <b>States</b>, <b>events</b>, a <b>transition table</b> (anything not in it is rejected), <b>guards</b> on transitions, and terminal states plus a <b>max-steps</b> guard so every run ends.</p><p>Claim C-551: INTAKE → ASSESSING → (estimate $4,800, guard amount > 2000) AWAITING_APPROVAL. The LLM emits <code>EXECUTE_PAYOUT</code> there: rejected. APPROVED by adjuster-9 → PAYING → DONE (limit 25 steps). In a month, 31 of 2,400 claims (1.3%) tried an invalid transition, each a premature payout in a free loop.</p>',
      try: () =>
        `<div class="pg-row">${['INFO_COMPLETE', 'ESTIMATE_READY', 'EXECUTE_PAYOUT', 'APPROVED', 'PAID'].map((e) => button(`ev-${e}`, e, e === 'EXECUTE_PAYOUT' ? 'danger' : '')).join('')}</div>` +
        toggle('enf', 'Enforce the transition table', enforce) +
        `<div class="pg-row">${button('reset', 'New claim')}</div>`,
      onTry() {
        ['INFO_COMPLETE', 'ESTIMATE_READY', 'EXECUTE_PAYOUT', 'APPROVED', 'PAID'].forEach((e) =>
          k.ui.click(`ev-${e}`, () => {
            k.finishBuild();
            fire(e);
          }),
        );
        k.ui.toggle('enf', (on) => {
          k.finishBuild();
          enforce = on;
          m.clear();
          resetClaim();
        });
        k.ui.click('reset', () => {
          k.finishBuild();
          m.clear();
          resetClaim();
        });
      },
      enter() {
        enforce = true;
        state = 0;
        steps = 0;
        pawn.x = SX(0);
      },
      build(t) {
        st.show(t, 'sm', P_SM);
        m.drawTrace(t, 1.2, true, boardT);
        t.add(resetClaim, 1.4);
        ['INFO_COMPLETE', 'ESTIMATE_READY', 'EXECUTE_PAYOUT', 'APPROVED', 'PAID'].forEach((e, i) => t.add(() => fire(e), 2.2 + i * 1.9));
      },
    },
    {
      title: 'A durable, approval-gated workflow that survives the weekend',
      body: '<p>The state machine says <i>where</i> approval is required; interrupt + a <b>durable checkpointer</b> makes the wait cheap and crash-safe. Recipe: Postgres checkpoints, deterministic <code>thread_id = claim:&lt;id&gt;</code>, a pending-approvals row with an SLA, a resume API that validates the reviewer, an SLA scheduler that resumes with <code>{ type: timeout }</code>, and an audit log.</p><p>Claim C-882 ($6,100) pauses Friday 17:40; the worker is redeployed twice; adjuster-4 approves Monday 09:12. An atomic <code>UPDATE … WHERE status = pending</code> resumes once; the duplicate click 300 ms later gets 0 rows → 409. Paused 63.5 hours, zero compute.</p>',
      try: () =>
        `<div class="pg-row">${button('redeploy', 'Redeploy the worker')}${button('approve', 'Approve (double click)', 'primary')}</div>` +
        toggle('none', 'Nobody answers before the SLA', noAnswer) +
        hint('Version your graph: paused threads outlive deploys.'),
      onTry() {
        k.ui.click('redeploy', () => {
          k.finishBuild();
          redeploy();
        });
        k.ui.click('approve', () => {
          k.finishBuild();
          m.clear();
          resolved = false;
          approveTwice();
        });
        k.ui.toggle('none', (on) => {
          k.finishBuild();
          noAnswer = on;
          m.clear();
          if (on) timeout();
          else at(0);
        });
      },
      enter() {
        resolved = false;
        noAnswer = false;
        now.x = HX(0);
      },
      build(t) {
        st.show(t, 'dur', P_DUR);
        t.add(() => {
          route([worker, pg], 'cyan', 520);
          route([worker, pending], 'amber', 480);
          k.readout('FRIDAY 17:40 · C-882 · $6,100', 'AWAITING_APPROVAL', 'INTERRUPT · CHECKPOINT · PENDING ROW (slaAt MON 12:00)', 'amber');
        }, 1.6);
        t.add(() => {
          at(30, 1.6);
          redeploy();
        }, 3.2);
        t.add(() => {
          at(54, 1.4);
          redeploy();
        }, 5.6);
        t.add(approveTwice, 8);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      amount = 249;
      decision = 'edit';
      state = 0;
      steps = 0;
      enforce = true;
      resolved = false;
      noAnswer = false;
    },
  };
}

const script: TopicScript = {
  marks: ['Approval gates', 'State machines', 'Durable workflow'],
  label:
    'A 3D model of human-in-the-loop agents on a plinth: a refund agent, a risk-tier gate, a checkpoint, a reviewer and the refund tool; a state board where a claim moves from intake to done while a transition table rejects illegal events; and a durable workflow with a worker, Postgres checkpoints, a pending-approvals row, a resume API, a payment API, an SLA scheduler and a weekend timeline',
  titleBlock: { title: 'HITL · THE APPROVAL DESK', drawing: 'DRAWING H.01 · GENAI.LEARN', scale: '1 PACKET = 1 DECISION · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
