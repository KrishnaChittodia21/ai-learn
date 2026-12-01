// Agent Fundamentals playground: "The agent loop", one station per Learn section on one plinth.
// 1 perceive → reason → act → observe as four stations on a ring the request circles until the model answers or code
// stops it; 2 the architecture: the model proposes, a runtime with guardrails disposes, eight tools by risk, memory,
// a trace, and a human for approvals; 3 ReAct's Thought → Action → Observation, with each call's input growing.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, slider } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.62, zoom: 0.84, fx: 0, fy: -10 };
const P_ARCH: Pose = { az: -0.2, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_REACT: Pose = { az: -0.12, el: 0.6, zoom: 0.86, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE AGENT LOOP · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  /** a log card's lines: show the last `n` entries */
  const logTo = (els: SVGTextElement[], log: [string, Color | ''][]) =>
    els.forEach((e, i) => {
      const row = log.slice(-els.length)[i];
      e.textContent = row ? row[0] : '';
      e.style.fill = row?.[1] ? `var(--${row[1]})` : '';
    });

  /* ================= 1 · perceive / reason / act / observe ================= */
  const user = m.box({ x: -480, y: 0, w: 56, d: 56, h: 30, look: 'person', label: 'CUSTOMER', labelAt: 'front', spec: 'THE GOAL: “Order A-1029 arrived broken. Refund if eligible.”' });
  const perceive = m.prism({ x: -260, y: -140, base: cyl(50), h: 34, tone: 'blue', look: 'db', label: 'PERCEIVE', sub: 'GOAL + HISTORY + OBSERVATIONS', spec: 'PERCEIVE: the context holds the goal, the conversation and every previous observation.' });
  const reason = m.box({ x: 120, y: -140, w: 110, d: 90, h: 42, tone: 'mag', look: 'robot', label: 'REASON', sub: 'THE LLM PICKS THE NEXT ACTION', spec: 'REASON: the model decides the next action, or that it is finished.' });
  const act = m.box({ x: 120, y: 130, w: 130, d: 80, h: 30, tone: 'amber', look: 'none', label: 'ACT', sub: 'THE RUNTIME RUNS THE TOOL', labelDx: -40, spec: 'ACT: the runtime executes the chosen tool (search, SQL, HTTP, code).' });
  const observe = m.box({ x: -260, y: 130, w: 130, d: 80, h: 22, tone: 'green', look: 'none', label: 'OBSERVE', sub: 'RESULT APPENDED', labelAt: 'front', spec: 'OBSERVE: the tool result is appended to the context and the loop repeats.' });
  const ring = m.trace([[-260, -140], [120, -140], [120, 130], [-260, 130], [-260, -140]]);
  const TOOLS = ['get_order', 'get_refund_policy', 'issue_refund'];
  const tools = TOOLS.map((s, i) => m.box({ x: 360, y: -220 + i * 85, w: 150, d: 56, h: 18, look: 'none', label: s, labelAt: 'side', spec: `TOOL ${s}(): plain code the runtime runs for the model.` }));
  const logC = card(k, m, { x: 420, y: 250, w: 420, h: 150, spec: 'THE RUN, one row per step: what the model chose and what came back.' });
  txt(k, logC.g, -196, 26, 'STEP · ACT → OBSERVE', 'pg-lbl');
  const logL = rows(k, logC.g, -196, 54, 5, 22);
  st.add('loop', [user, perceive, reason, act, observe, ...tools], [logC], [ring]);
  let mode: 'agent' | 'workflow' = 'agent';
  let maxSteps = 6;
  const STEPS: [string, string, number][] = [
    ['get_order("A-1029")', 'delivered 2026-09-20, $84.50', 0],
    ['get_refund_policy()', '30-day window', 1],
    ['issue_refund("A-1029", 84.50)', 'refund R-77 created', 2],
  ];
  function runLoop(t: gsap.core.Timeline, at: number) {
    const log: [string, Color | ''][] = [];
    const say = (s: string, c: Color | '' = '') => {
      log.push([s, c]);
      logTo(logL, log);
    };
    t.add(() => {
      logTo(logL, []);
      tools.forEach((o) => m.tone(o, ''));
      route([user, perceive], 'amber', 640);
    }, at);
    let tt = at + 0.8;
    if (mode === 'workflow') {
      // your code picks the path: one model call, fixed order
      t.add(() => {
        k.readout('WORKFLOW · YOUR CODE PICKS THE PATH', '1 MODEL CALL', '≈ 1.5 S END TO END');
        say('code: get_order → policy check → refund', 'blue');
        route([perceive, tools[0], tools[1], tools[2], user], 'blue', 520, () => land(user, 'green', 12));
      }, tt);
      t.add(() => say('breaks the moment a request goes off-script', 'amber'), tt + 3);
      return t;
    }
    const steps = Math.min(maxSteps, 4);
    for (let i = 0; i < steps; i++) {
      const s = STEPS[i];
      t.add(() => k.readout('AGENT · STEP', `${i + 1} / ${maxSteps}`, 'THE MODEL PICKS THE PATH; CODE OWNS THE STOP'), tt);
      if (!s) {
        // step 4: the model replies with no tool call, which ends the loop
        t.add(() => {
          route([perceive, reason, user], 'green', 560, () => land(user, 'green', 14));
          say('4  done → final reply (no tool call)', 'green');
        }, tt);
        t.add(() => k.readout('4 MODEL CALLS · 3 TOOL CALLS', '≈ 6 S', '≈ 9K INPUT TOKENS CUMULATIVE', 'green'), tt + 1.6);
        tt += 1.8;
        break;
      }
      t.add(() => route([perceive, reason, act, tools[s[2]]], 'cyan', 640), tt);
      t.add(() => {
        m.tone(tools[s[2]], 'amber');
        say(`${i + 1}  ${s[0]}`);
      }, tt + 1.4);
      t.add(() => route([tools[s[2]], observe, perceive], 'green', 640), tt + 1.6);
      t.add(() => {
        say(`   ← ${s[1]}`, 'green');
        m.tone(tools[s[2]], '');
      }, tt + 2.6);
      tt += 2.9;
    }
    if (maxSteps < 4)
      t.add(() => {
        say(`■ budget of ${maxSteps} step${maxSteps > 1 ? 's' : ''} spent: code stops the loop`, 'amber');
        k.readout('STOP CONDITION', `${maxSteps} / ${maxSteps} STEPS`, 'OWNED BY CODE, NOT THE MODEL', 'amber');
      }, tt);
    return t;
  }

  /* ================= 2 · architecture ================= */
  const model = m.box({ x: -330, y: -150, w: 110, d: 90, h: 42, tone: 'mag', look: 'robot', label: 'MODEL', sub: 'PROPOSES', spec: 'THE MODEL only emits requests: which tool, with which arguments.' });
  const runtime = m.box({ x: -70, y: 0, w: 170, d: 120, h: 50, tone: 'blue', look: 'server', label: 'RUNTIME', sub: 'DISPOSES', spec: 'THE RUNTIME runs the loop and owns state, budgets and retries. Deterministic code decides whether and how a request runs.' });
  const guard = m.prism({ x: 160, y: -10, base: hex(46), h: 34, tone: 'amber', look: 'none', label: 'GUARDRAILS', sub: 'SCHEMA · PERMISSION · BUDGET', spec: 'BEFORE EVERY CALL: schema validation, a permission check and a budget check. Policy in code is a guarantee; in the prompt it is a suggestion.' });
  const memory = m.prism({ x: -330, y: 140, base: cyl(46), h: 36, tone: 'cyan', look: 'db', label: 'MEMORY', sub: 'CONTEXT NOW · STORE LATER', spec: 'MEMORY: the context window now, a store for later.' });
  const KINDS: [string, Color][] = [
    ['get_customer', 'cyan'],
    ['get_invoices', 'cyan'],
    ['read', 'cyan'],
    ['read', 'cyan'],
    ['cancel_subscription', 'amber'],
    ['write', 'amber'],
    ['write', 'amber'],
    ['issue_refund', 'rose'],
  ];
  const tl8 = KINDS.map(([n, c], i) => m.box({ x: 330 + (i % 4) * 58, y: -190 + Math.floor(i / 4) * 80, w: 46, d: 46, h: 20 + (c === 'rose' ? 14 : c === 'amber' ? 7 : 0), tone: c, look: 'none', spec: `TOOL ${n === 'read' || n === 'write' ? `(${n})` : `${n}()`}: ${c === 'cyan' ? 'read, runs automatically' : c === 'amber' ? 'write, allowed and logged' : 'destructive, checked against the $200 refund limit'}.` }));
  const human = m.box({ x: 420, y: 170, w: 56, d: 56, h: 30, look: 'person', label: 'HUMAN', sub: 'APPROVES', labelAt: 'front', spec: 'A HUMAN approves what the policy says a model may not do alone.' });
  const traceC = card(k, m, { x: 60, y: 270, w: 520, h: 120, spec: 'OBSERVABILITY: every step traced with tokens, cost and latency, so a failure can be replayed.' });
  txt(k, traceC.g, -244, 26, 'TRACE', 'pg-lbl');
  const trL = rows(k, traceC.g, -244, 52, 4, 21);
  st.add('arch', [model, runtime, guard, memory, ...tl8, human], [traceC]);
  let amount = 249;
  function runArch(t: gsap.core.Timeline, at: number) {
    const log: [string, Color | ''][] = [];
    const say = (s: string, c: Color | '' = '') => {
      log.push([s, c]);
      logTo(trL, log);
    };
    const call = (when: number, tool: Prism, line: string, c: Color) => {
      t.add(() => route([model, runtime, guard, tool], c, 680), when);
      t.add(() => {
        say(line, c === 'cyan' ? '' : c);
        land(tool, c, 6);
      }, when + 1.3);
    };
    t.add(() => {
      logTo(trL, []);
      k.readout('STABLE PREFIX', '3.8K TOKENS', 'SYSTEM 1.2K + TOOL DEFINITIONS 2.6K, CACHED');
    }, at);
    call(at + 0.2, tl8[0], 'get_customer → ok (read, auto-run)', 'cyan');
    call(at + 1.4, tl8[1], 'get_invoices → ok (read)', 'cyan');
    call(at + 2.6, tl8[4], 'cancel_subscription → allowed, logged (write)', 'amber');
    const over = amount > 200;
    t.add(() => route([model, runtime, guard], over ? 'rose' : 'green', 680), at + 3.8);
    t.add(() => {
      if (over) {
        land(guard, 'rose', 14);
        route([guard, human], 'amber', 520);
        say(`issue_refund(${amount}) → over $200: PAUSED for approval`, 'rose');
        m.tag(model.x, model.y, 90, 'OBSERVATION: PENDING_APPROVAL ap-311', 'amber');
        k.readout('ISSUE_REFUND', `$${amount} > $200`, 'DESTRUCTIVE + OVER THE LIMIT → A HUMAN CONFIRMS', 'rose');
      } else {
        route([guard, tl8[7]], 'green', 640);
        say(`issue_refund(${amount}) → within the $200 limit: runs`, 'green');
        k.readout('ISSUE_REFUND', `$${amount} ≤ $200`, 'THE EXECUTOR’S RULE ALLOWS IT', 'green');
      }
    }, at + 4.9);
    return t;
  }

  /* ================= 3 · ReAct ================= */
  const thought = m.box({ x: -300, y: -130, w: 140, d: 90, h: 34, tone: 'blue', look: 'none', label: 'THOUGHT', sub: 'TEXT / THINKING BLOCK', spec: 'THOUGHT: free-text reasoning about what is known and what to do next. It carries the plan.' });
  const action = m.box({ x: 60, y: -130, w: 140, d: 90, h: 34, tone: 'amber', look: 'none', label: 'ACTION', sub: 'TOOL_USE BLOCK', spec: 'ACTION: a tool call with arguments (a tool_use block; stop_reason “tool_use”).' });
  const obs = m.box({ x: -120, y: 120, w: 150, d: 90, h: 34, tone: 'green', look: 'none', label: 'OBSERVATION', sub: 'TOOL_RESULT · NEXT USER TURN', labelAt: 'front', spec: 'OBSERVATION: the tool result, fed back into the context. One tool_result per tool_use id; failures marked is_error.' });
  const tri = m.trace([[-300, -130], [60, -130], [-120, 120], [-300, -130]]);
  const CALLS = [1.4, 2.1, 2.9];
  const ctx = CALLS.map((kTok, i) => m.box({ x: 310 + i * 80, y: 120, w: 60, d: 60, h: kTok * 34, tone: 'cyan', look: 'none', label: `${kTok}K`, sub: `CALL ${i + 1}`, labelAt: 'top', spec: `CALL ${i + 1}: ${kTok}K input tokens. Each call re-reads the context, which grows by one tool_use and one result.` }));
  const reactC = card(k, m, { x: 400, y: -190, w: 510, h: 120, spec: 'THE TRACE for “Is order A-1029 eligible for a refund, and how much?” (today is 2026-10-05).' });
  const rcL = rows(k, reactC.g, -239, 30, 4, 24);
  st.add('react', [thought, action, obs, ...ctx], [reactC], [tri]);
  const REACT: [string, string, string][] = [
    ['I need delivery date and total.', 'get_order({orderId: "A-1029"})', 'delivered 2026-09-20, totalUsd 84.50'],
    ['I need the refund window.', 'get_refund_policy({})', 'windowDays 30, damaged items full refund'],
    ['15 days since delivery ≤ 30 → eligible for $84.50.', '', ''],
  ];
  let cot = false;
  let rStep = 0;
  function reactStep(t: gsap.core.Timeline, at: number, i: number) {
    const [th, ac, ob] = REACT[i];
    t.add(() => {
      clock.to(ctx[i], { lift: 0, duration: 0.2 });
      m.toggle(true, ctx[i]);
      rcL[0].textContent = `Thought ${i + 1}: ${th}`;
      rcL[1].textContent = ac ? `Action: ${ac}` : 'Final answer.';
      rcL[2].textContent = ob ? `Obs: ${ob}` : '';
      rcL[3].textContent = ac ? '' : 'Grounded in two observations.';
      rcL[3].style.fill = 'var(--green)';
      [1, 2, 3].forEach((r) => (rcL[r].style.opacity = '0'));
      rcL[1].style.opacity = '1';
      land(thought, 'blue', 8);
      k.readout(`CALL ${i + 1} · INPUT`, `${CALLS[i]}K TOKENS`, `${CALLS.slice(0, i + 1).reduce((a, b) => a + b, 0).toFixed(1)}K SO FAR`);
    }, at);
    if (!ac) {
      t.add(() => {
        rcL[3].style.opacity = '1';
        land(thought, 'green', 16);
        k.readout('3 CALLS · INPUT', '6.4K TOKENS', 'VS 1.4K FOR ONE UNGROUNDED GUESS', 'green');
      }, at + 0.8);
      return;
    }
    t.add(() => route([thought, action], 'amber', 560), at + 0.5);
    t.add(() => (rcL[2].style.opacity = '1'), at + 1.4);
    t.add(() => route([action, obs, thought], 'green', 560, () => land(thought, 'blue', 8)), at + 1.5);
  }
  function runReact(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.set(false, ...ctx);
      rcL.forEach((e) => (e.textContent = ''));
    }, at);
    if (cot) {
      t.add(() => {
        m.toggle(true, ctx[0]);
        rcL[0].textContent = 'Thoughts only, no actions (chain-of-thought):';
        rcL[1].textContent = 'reasons over what it memorised, guesses the date';
        rcL[2].textContent = 'risks a wrong refund';
        rcL[1].style.opacity = rcL[2].style.opacity = '1';
        rcL[2].style.fill = 'var(--rose)';
        land(thought, 'rose', 14);
        k.readout('1 CALL · INPUT', '1.4K TOKENS', 'UNGROUNDED', 'rose');
      }, at + 0.3);
      return;
    }
    rcL[2].style.fill = '';
    REACT.forEach((_, i) => reactStep(t, at + 0.3 + i * 3, i));
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'An agent is an LLM in a perceive → reason → act → observe loop',
      body: '<p>A chatbot answers; an <b>agent acts</b>. Each turn of the loop: <b>perceive</b> (the context holds the goal and every observation), <b>reason</b> (the model picks the next action or finishes), <b>act</b> (the runtime runs the tool), <b>observe</b> (the result is appended).</p><p>The loop ends when the model replies without a tool call, or when <b>code</b> hits a stop condition: steps, tokens, cost or time. In a <b>workflow</b> your code picks the path; in an <b>agent</b> the model does. Use the least autonomy that solves the task.</p>',
      try: () => seg('mode', 'Who picks the path', [['agent', 'Agent: the model'], ['workflow', 'Workflow: your code']], mode) + slider('steps', 'Max steps', 1, 6, maxSteps, '') + `<div class="pg-row">${button('run', 'Run', 'primary')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          k.rerun('loop', (t) => runLoop(t, 0));
        };
        k.ui.seg('mode', (v) => {
          mode = v as typeof mode;
          go();
        });
        k.ui.bind('steps', '', (v) => {
          k.finishBuild();
          maxSteps = v;
        });
        k.ui.click('run', go);
      },
      enter() {
        mode = 'agent';
        maxSteps = 6;
      },
      build(t) {
        st.show(t, 'loop', HOME, true);
        m.drawTrace(t, 1.4, true, ring);
        m.tube(t, 2, true, ring);
        t.add(() => m.tag(user.x, user.y, 70, '“A-1029 arrived broken. Refund if eligible.”', 'amber'), 1.6);
        runLoop(t, 2.2);
      },
    },
    {
      title: 'The model proposes, the runtime disposes',
      body: '<p>Around the loop sits the architecture: the <b>model</b> (reasons, picks the action), <b>tools</b> (the action space), <b>memory</b>, the <b>runtime</b> (loop, state, budgets, retries), <b>guardrails</b> and <b>observability</b>. The model only emits requests; deterministic code decides whether and how they run.</p><p>Put policy in code: every call passes schema, permission and budget checks first. Here 8 tools (4 read, 3 write, 1 destructive) and a rule in the executor: no refund over <b>$200</b> without a human.</p>',
      try: () => slider('amt', 'Refund amount', 50, 400, amount, '') + `<div class="pg-row">${button('run', 'Run the request', 'primary')}</div>` + hint('“Cancel my subscription and refund last month.”'),
      onTry() {
        k.ui.bind(
          'amt',
          '',
          (v) => {
            k.finishBuild();
            amount = v;
          },
          (v) => `$${v}`,
        );
        k.ui.click('run', () => {
          k.finishBuild();
          m.clear();
          k.rerun('arch', (t) => runArch(t, 0));
        });
      },
      enter() {
        amount = 249;
      },
      build(t) {
        st.show(t, 'arch', P_ARCH);
        t.add(() => {
          m.tag(330 + 87, -190, 70, '4 READ · 3 WRITE · 1 DESTRUCTIVE');
        }, 1.4);
        runArch(t, 1.8);
      },
    },
    {
      title: 'ReAct: Thought, Action, Observation, repeated',
      body: '<p><b>ReAct</b> interleaves reasoning with acting, like a detective who thinks aloud, checks, then reasons about what they found: <b>Thought</b> (what is known, what next), <b>Action</b> (a tool call), <b>Observation</b> (the result, fed back).</p><p>Thoughts alone reason only over what the model memorised and hallucinate on facts; actions without thoughts lose the goal. With native tool calling: text = thought, <code>tool_use</code> = action, <code>tool_result</code> = observation. Each call re-reads a growing context: 1.4K, 2.1K, 2.9K = <b>6.4K</b> input tokens. Always bound the loop.</p>',
      try: () => seg('cot', 'Mode', [['react', 'ReAct'], ['cot', 'Thoughts only']], cot ? 'cot' : 'react') + `<div class="pg-row">${button('step', 'Next step', 'primary')}</div>`,
      onTry() {
        k.ui.seg('cot', (v) => {
          k.finishBuild();
          cot = v === 'cot';
          rStep = 0;
          m.clear();
          k.rerun('react', (t) => runReact(t, 0));
        });
        k.ui.click('step', () => {
          k.finishBuild();
          if (cot) return;
          if (rStep === 0) {
            m.set(false, ...ctx);
            rcL.forEach((e) => (e.textContent = ''));
          }
          k.rerun('react', (t) => reactStep(t, 0, rStep));
          rStep = (rStep + 1) % REACT.length;
        });
      },
      enter() {
        cot = false;
        rStep = 0;
      },
      build(t) {
        st.show(t, 'react', P_REACT);
        m.drawTrace(t, 1.2, true, tri);
        t.add(() => m.tag(-120, -130, 170, '“Is A-1029 eligible for a refund, and how much?”', 'amber'), 1.4);
        runReact(t, 1.8);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      mode = 'agent';
      maxSteps = 6;
      amount = 249;
      cot = false;
      rStep = 0;
    },
  };
}

const script: TopicScript = {
  marks: ['The loop', 'Architecture', 'ReAct'],
  label:
    'A 3D model of an LLM agent, one station per section on a plinth: perceive, reason, act and observe stations on a ring with three tools; the architecture with model, runtime, guardrails, memory, eight tools and a human approver; and ReAct’s thought, action and observation blocks with each call’s growing input',
  titleBlock: { title: 'AGENTS · THE LOOP', drawing: 'DRAWING A.01 · GENAI.LEARN', scale: '1 LAP = 1 STEP · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
