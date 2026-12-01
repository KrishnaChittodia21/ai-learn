// Planning & Decomposition playground: "The planning table", one station per Learn section on one plinth.
// 1 a planner draws a ReWOO plan once, code validates it, and four #E search steps run as a DAG (or one after another,
// or as a ReAct loop), with a re-planner that wakes only on a trigger; 2 an orchestrator splits a competitive brief into
// six subtasks, workers return validated JSON (t2 is rejected and only t2 retried), and the critical path sets the time.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import { hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.62, zoom: 0.84, fx: 0, fy: -10 };
const P_TREE: Pose = { az: -0.2, el: 0.6, zoom: 0.84, fx: 0, fy: 10 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE PLANNING TABLE · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const setH = (o: Prism, H: number, d = 0.7) => {
    o.H = H;
    clock.to(o, { h: H, duration: d, ease: 'power3.inOut' });
  };

  /* ================= 1 · plan and execute ================= */
  const user = m.box({ x: -480, y: -40, w: 56, d: 56, h: 30, look: 'person', label: 'GOAL', labelAt: 'front', spec: 'THE GOAL: “Which is bigger: the population of the capital of Australia or of the capital of Canada?”' });
  const planner = m.box({ x: -320, y: -160, w: 90, d: 80, h: 44, tone: 'mag', look: 'robot', label: 'PLANNER', sub: 'STRONG MODEL · ONCE', spec: 'PLANNER: one call to a strong model turns the goal into steps (tool, arguments, dependencies). Here ~180 output tokens.' });
  const valid = m.prism({ x: -160, y: -40, base: hex(44), h: 30, tone: 'amber', look: 'none', label: 'VALIDATOR', sub: 'CODE, NOT AN LLM', labelAt: 'front', spec: 'VALIDATOR (code): rejects unknown tools, dangling dependencies, cycles or too many steps, before a single step runs.' });
  const replan = m.box({ x: -320, y: 160, w: 90, d: 70, h: 26, tone: 'rose', look: 'none', label: 'RE-PLANNER', sub: 'ONLY ON A TRIGGER', labelAt: 'front', spec: 'RE-PLANNER: called only on a trigger (a step fails after retries, an empty or contradicting observation, a budget threshold, a changed goal). It keeps completed steps and rewrites only the rest.' });
  const E: [string, string, string, number, number][] = [
    ['#E1', 'capital of Australia', '“Canberra”', 30, -170],
    ['#E2', 'capital of Canada', '“Ottawa”', 30, 90],
    ['#E3', 'population of #E1', '~470,000', 230, -170],
    ['#E4', 'population of #E2', '~1.1 million', 230, 90],
  ];
  const ev = E.map(([n, q, , x, y]) => m.box({ x, y, w: 100, d: 70, h: 24, tone: 'cyan', look: 'none', label: n, sub: q.toUpperCase(), spec: `${n} = Search[${q}]` }));
  const solver = m.box({ x: 430, y: -40, w: 100, d: 80, h: 36, tone: 'green', look: 'none', label: 'SOLVER', sub: 'PLAN + EVIDENCE', spec: 'SOLVER: one call with the plan + evidence (~900 tokens) → the answer.' });
  const tokens = m.box({ x: 430, y: 200, w: 60, d: 60, h: 25, tone: 'amber', look: 'none', label: '~2.5K', sub: 'INPUT TOKENS', labelAt: 'side', spec: 'INPUT TOKENS: ~2.5K for ReWOO vs ~9K for a ReAct agent re-reading a growing transcript over 5 calls.' });
  const dag = [m.trace([[80, -170], [180, -170]]), m.trace([[80, 90], [180, 90]]), m.trace([[280, -170], [380, -170], [380, -40]]), m.trace([[280, 90], [380, 90], [380, -40]])];
  st.add('plan', [user, planner, valid, replan, ...ev, solver, tokens], [], dag);
  let mode: 'rewoo' | 'seq' | 'react' = 'rewoo';
  const S = 1.2; // seconds per search
  function search(t: gsap.core.Timeline, at: number, i: number, from: Prism) {
    t.add(() => route([from, ev[i]], 'cyan', 520), at);
    t.add(() => {
      m.setLabel(ev[i], E[i][0], E[i][2]);
      m.tone(ev[i], 'green');
      land(ev[i], 'green', 8);
    }, at + S);
  }
  function runPlan(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      ev.forEach((o, i) => {
        m.setLabel(o, E[i][0], E[i][1].toUpperCase());
        m.tone(o, 'cyan');
      });
      m.tone(replan, 'rose');
      setH(tokens, 25, 0.3);
      m.setLabel(tokens, '~2.5K', 'INPUT TOKENS');
    }, at);
    if (mode === 'react') {
      t.add(() => k.readout('REACT · 1 LLM CALL PER STEP', '5 LLM CALLS', 'EACH RE-READS A GROWING TRANSCRIPT'), at);
      [0, 1, 2, 3].forEach((i) => {
        t.add(() => route([user, planner, ev[i], planner], 'mag', 700), at + 0.2 + i * 1.8);
        t.add(() => {
          m.setLabel(ev[i], E[i][0], E[i][2]);
          m.tone(ev[i], 'green');
        }, at + 1.4 + i * 1.8);
      });
      t.add(() => {
        route([planner, solver], 'mag', 520);
        setH(tokens, 90);
        m.setLabel(tokens, '~9K', 'INPUT TOKENS');
        k.readout('REACT · 5 LLM CALLS', '~9K INPUT TOKENS', 'VS ~2.5K FOR REWOO', 'amber');
      }, at + 7.6);
      return;
    }
    t.add(() => {
      k.readout('PLAN ONCE', '~180 OUTPUT TOKENS', '#E1–#E4 WITH EVIDENCE VARIABLES');
      route([user, planner, valid], 'mag', 600, () => land(valid, 'amber', 10));
    }, at + 0.1);
    const go = at + 1.6;
    if (mode === 'rewoo') {
      t.add(() => k.readout('EXECUTE AS A DAG', 'E1 ∥ E2, THEN E3 ∥ E4', '1.2 S PER SEARCH'), go);
      search(t, go, 0, valid);
      search(t, go, 1, valid);
      search(t, go + S, 2, ev[0]);
      search(t, go + S, 3, ev[1]);
    } else {
      t.add(() => k.readout('EXECUTE ONE BY ONE', 'E1 → E2 → E3 → E4', '1.2 S PER SEARCH'), go);
      [0, 1, 2, 3].forEach((i) => search(t, go + i * S, i, i === 0 ? valid : ev[i - 1]));
    }
    const end = go + (mode === 'rewoo' ? 2 : 4) * S;
    t.add(() => {
      route([ev[2], solver], 'green', 520);
      route([ev[3], solver], 'green', 480, () => land(solver, 'green', 14));
      m.tag(solver.x - 30, solver.y + 130, 10, 'OTTAWA (~1.1M) > CANBERRA (~0.47M)', 'green');
      k.readout('WALL CLOCK', mode === 'rewoo' ? '2.4 S' : '4.8 S', mode === 'rewoo' ? 'INSTEAD OF 4.8 S SEQUENTIAL' : 'VS 2.4 S AS A DAG', mode === 'rewoo' ? 'green' : 'amber');
    }, end + 0.1);
  }
  function trigger() {
    land(ev[3], 'rose', 14);
    m.tone(ev[3], 'rose');
    m.tone(replan, 'amber');
    route([ev[3], replan], 'rose', 520, () => {
      land(replan, 'amber', 12);
      route([replan, ev[3]], 'amber', 520);
    });
    k.readout('TRIGGER · A STEP FAILED AFTER RETRIES', 'RE-PLAN THE REST', 'COMPLETED RESULTS KEPT · CAP STEPS, RE-PLANS, TOKENS, TIME', 'rose');
  }

  /* ================= 2 · task decomposition ================= */
  const orch = m.box({ x: -330, y: -235, w: 90, d: 90, h: 70, tone: 'mag', look: 'none', label: 'ORCHESTRATOR', sub: '1 CALL · ~600 TOKENS', spec: 'ORCHESTRATOR (1 call, ~600 output tokens) decides the subtasks at runtime and emits them with their dependencies.' });
  const T: [string, string, string, number, number, number][] = [
    // id, label, spec, x, y, seconds
    ['t1', 'RESEARCH A', 'research(A pricing), no deps: ~8 s with 3 searches', -440, -20, 8],
    ['t2', 'RESEARCH B', 'research(B pricing), no deps: ~8 s with 3 searches', -300, -20, 8],
    ['t3', 'RESEARCH C', 'research(C pricing), no deps: ~8 s with 3 searches', -160, -20, 8],
    ['t4', 'TABLE', 'table(compare t1, t2, t3), deps t1, t2, t3: 3 s', 130, -20, 3],
    ['t5', 'RISKS', 'risks(t4), dep t4: 4 s', 280, -160, 4],
    ['t6', 'WRITE BRIEF', 'write_brief(t4, t5): 6 s', 440, -20, 6],
  ];
  const tasks = T.map(([id, n, s, x, y, sec], i) => m.box({ x, y, w: 92, d: 70, h: 16 + sec * 2.5, tone: i < 3 ? 'cyan' : 'blue', look: 'none', label: id, sub: n, spec: `${id}: ${s}.` }));
  const zod = m.prism({ x: -10, y: -20, base: hex(40), h: 28, tone: 'amber', look: 'none', label: 'VALIDATOR', sub: 'ZOD JSON', labelAt: 'front', spec: 'EACH WORKER returns zod-validated JSON like {vendor, plans: [{name, usdPerSeat}], sources: [url]}. No sources → rejected.' });
  const edges = [m.trace([[-330, -235], [-330, -110], [-440, -110], [-440, -20]]), m.trace([[-330, -110], [-160, -110], [-160, -20]]), m.trace([[-440, -20], [440, -20]]), m.trace([[130, -20], [130, -160], [440, -160], [440, -20]])];
  const gC = card(k, m, { x: -190, y: 210, w: 460, h: 110, spec: 'LATENCY follows the critical path of the dependency graph, not the subtask count.' });
  const gH = txt(k, gC.g, -215, 26, '', 'pg-lbl');
  const gBars = k.mk('g', {}, gC.g);
  st.add('tree', [orch, ...tasks, zod], [gC], edges);
  let par = true;
  let t2bad = true;
  const PX = 9; // px per second on the chart
  function drawGantt() {
    gBars.replaceChildren();
    const bar = (x0: number, w: number, row: number, c: Color, lbl: string) => {
      const r = k.mk('rect', { x: -215 + x0 * PX, y: 40 + row * 15, width: w * PX - 2, height: 13, rx: 3 }, gBars);
      r.style.fill = `var(--${c})`;
      r.style.fillOpacity = '0.55';
      if (lbl) txt(k, gBars, -215 + x0 * PX + 4, 51 + row * 15, lbl, 'pg-ring-l');
    };
    if (par) {
      [0, 1, 2].forEach((r) => bar(0, 8, r, 'cyan', `t${r + 1}`));
      bar(8, 3, 3, 'blue', 't4');
      bar(11, 4, 3, 'blue', 't5');
      bar(15, 6, 3, 'blue', 't6');
      gH.textContent = 'CRITICAL PATH · ~21 S';
    } else {
      bar(0, 45, 1, 'amber', '');
      gH.textContent = 'ONE AFTER ANOTHER · ~45 S';
    }
  }
  function runTree(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      tasks.forEach((o, i) => m.tone(o, i < 3 ? 'cyan' : 'blue'));
      drawGantt();
      k.readout('DECOMPOSE', '6 SUBTASKS · 1 LEVEL', '“A competitive brief on our 3 rivals’ pricing + risks”');
    }, at);
    // fan out: in parallel, or one after another
    [0, 1, 2].forEach((i) => t.add(() => route([orch, tasks[i]], 'mag', 560), at + 0.3 + (par ? 0 : i * 1.2)));
    const back = at + (par ? 1.6 : 4);
    [0, 1, 2].forEach((i) =>
      t.add(() => {
        const bad = t2bad && i === 1;
        route([tasks[i], zod], bad ? 'rose' : 'cyan', 560, () => {
          if (!bad) return;
          land(zod, 'rose', 14);
          m.tone(tasks[1], 'rose');
          k.readout('VALIDATOR REJECTS t2', 'RETRY t2 ONLY', 'NOT THE WHOLE BRIEF', 'rose');
        });
      }, back + i * 0.15),
    );
    let at2 = back + 1.4;
    if (t2bad) {
      t.add(() => route([zod, tasks[1], zod], 'amber', 560), at2);
      t.add(() => m.tone(tasks[1], 'green'), at2 + 1.2);
      at2 += 1.8;
    }
    t.add(() => route([zod, tasks[3]], 'blue', 560), at2);
    t.add(() => route([tasks[3], tasks[4]], 'blue', 560), at2 + 0.8);
    t.add(() => route([tasks[4], tasks[5]], 'blue', 560, () => land(tasks[5], 'green', 16)), at2 + 1.6);
    t.add(
      () => k.readout('WALL CLOCK', par ? '~21 S' : '~45 S', par ? 'VS ~45 S SEQUENTIAL · OVERHEAD < ~15% OF TOKENS' : 'VS ~21 S ON THE CRITICAL PATH', par ? 'green' : 'amber'),
      at2 + 2.6,
    );
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Plan once, validate in code, execute, re-plan only on a trigger',
      body: '<p>ReAct decides each footstep; plan-and-execute draws the route first. A <b>planner</b> (strong model, one call) writes the steps, a <b>validator</b> (code) rejects bad plans, an <b>executor</b> runs the steps, and a <b>re-planner</b> wakes only on a trigger and rewrites only the remaining steps.</p><p><b>ReWOO</b> writes evidence variables (<code>#E3 = Search[population of #E1]</code>) and a solver answers from plan + evidence. E1 and E2 run in parallel, E3 and E4 after them: <b>2.4 s</b> instead of 4.8 s, and ~2.5K input tokens vs ~9K for ReAct’s 5 calls.</p>',
      try: () => seg('mode', 'Execute as', [['rewoo', 'ReWOO DAG'], ['seq', 'Sequential'], ['react', 'ReAct']], mode) + `<div class="pg-row">${button('run', 'Run', 'primary')}${button('fail', 'Fail a step', 'danger')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          k.rerun('plan', (t) => runPlan(t, 0));
        };
        k.ui.seg('mode', (v) => {
          mode = v as typeof mode;
          go();
        });
        k.ui.click('run', go);
        k.ui.click('fail', () => {
          k.finishBuild();
          trigger();
        });
      },
      enter() {
        mode = 'rewoo';
        tokens.H = 25;
      },
      build(t) {
        st.show(t, 'plan', HOME, true);
        m.drawTrace(t, 1.6, true, ...dag);
        t.add(() => m.tag(-380, 60, 70, '“Australia’s capital or Canada’s: which is bigger?”', 'amber'), 1.8);
        runPlan(t, 2.2);
      },
    },
    {
      title: 'Decompose into checkable subtasks; the critical path sets the time',
      body: '<p>Decomposition is a tech lead splitting an epic into tickets. Strategies go from a <b>fixed chain</b> (you decide, in code) through <b>least-to-most</b> and <b>hierarchical</b> splits to <b>orchestrator-worker</b> (the LLM decides at runtime). A good subtask has one responsibility, explicit inputs, a <b>checkable output</b> and a budget.</p><p>The orchestrator emits t1–t3 (no deps), t4 (needs t1–t3), t5 (needs t4), t6. Workers return validated JSON: t2 has no sources, so only t2 is retried. Latency follows the <b>critical path</b>: ~21 s instead of ~37 s.</p>',
      try: () => seg('par', 'Run t1–t3', [['par', 'In parallel'], ['seq', 'One after another']], par ? 'par' : 'seq') + toggle('bad', 't2 returns no sources', t2bad) + `<div class="pg-row">${button('run', 'Run', 'primary')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          k.rerun('tree', (t) => runTree(t, 0));
        };
        k.ui.seg('par', (v) => {
          par = v === 'par';
          go();
        });
        k.ui.toggle('bad', (on) => {
          t2bad = on;
          go();
        });
        k.ui.click('run', go);
      },
      enter() {
        par = true;
        t2bad = true;
      },
      build(t) {
        st.show(t, 'tree', P_TREE);
        m.drawTrace(t, 1.2, true, ...edges);
        runTree(t, 1.8);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      mode = 'rewoo';
      par = true;
      t2bad = true;
    },
  };
}

const script: TopicScript = {
  marks: ['Plan and execute', 'Decomposition'],
  label:
    'A 3D model of planning and decomposition on a plinth: a planner, a code validator, four ReWOO evidence steps run as a dependency graph into a solver, and a re-planner for triggers; then an orchestrator fanning a brief out to six subtasks, a JSON validator that rejects one, and a chart of the critical path',
  titleBlock: { title: 'PLANNING · THE PLANNING TABLE', drawing: 'DRAWING P.01 · GENAI.LEARN', scale: '1 PACKET = 1 STEP · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
