// Structured Outputs & Tools playground: "The request slip", one station per Learn section on one plinth.
// 1 1,000 emails go through the model and two gates (JSON.parse, Zod) under three levels of strictness; a grammar mask
//   rises in front of the model for Structured Outputs; 2 one function-calling round trip across a security boundary:
//   the model only writes the slip, your code parses, validates, authorises and runs get_order; 3 the tool loop: three
//   model turns round a circuit, two parallel get_weather calls timed on the floor, and an iteration cap.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, slider, toggle } from '../engine/controls';
import { hex, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_FN: Pose = { az: -0.2, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_LOOP: Pose = { az: -0.1, el: 0.68, zoom: 0.84, fx: 0, fy: 10 };

function setup(k: Kit) {
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE REQUEST SLIP · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => (Array.isArray(s) ? s : R(s))), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · structured outputs ================= */
  const email = m.box({ x: -470, y: -90, w: 64, d: 56, h: 30, look: 'doc', label: 'EMAILS', sub: '1,000 INPUTS', labelAt: 'front', spec: '“Hi, I’m Priya Shah (priya@acme.io). We’d love a demo next week, about 40 seats.”' });
  const llm = m.box({ x: -300, y: -90, w: 100, d: 84, h: 38, tone: 'mag', look: 'robot', label: 'LLM', labelAt: 'front', spec: 'THE MODEL writes the reply token by token.' });
  const mask = m.box({ x: -175, y: -90, w: 10, d: 150, h: 80, tone: 'cyan', glass: 0.3, shadow: false, look: 'none', label: 'GRAMMAR MASK', spec: 'CONSTRAINED DECODING: the schema is compiled into a grammar (once, then cached); every step masks tokens that would break it.' });
  const parse = m.box({ x: -20, y: -90, w: 110, d: 80, h: 28, tone: 'blue', look: 'none', label: 'JSON.PARSE', labelAt: 'front', spec: 'JSON.PARSE: prose, markdown fences and trailing commentary fail here.' });
  const zod = m.box({ x: 170, y: -90, w: 110, d: 80, h: 28, tone: 'amber', look: 'none', label: 'ZOD', sub: 'BUSINESS RULES', labelAt: 'front', spec: 'ZOD.SAFEPARSE: rules the schema can’t say, e.g. seats > 0 or null.' });
  const typed = m.box({ x: 380, y: -90, w: 100, d: 84, h: 34, tone: 'green', look: 'none', label: 'TYPED OBJECT', labelAt: 'front', spec: '{ name: string, email: string, seats: integer | null, demo_requested: boolean }, strict.' });
  const soC = card(k, m, { x: 60, y: 215, w: 560, h: 124, spec: 'THE OUTPUT at each level of strictness.' });
  const soH = txt(k, soC.g, -264, 28, '', 'pg-lbl');
  const soL = rows(k, soC.g, -264, 56, 3, 22);
  st.add('so', [email, llm, mask, parse, zod, typed], [soC]);
  type Level = 'prompt' | 'json' | 'strict';
  let level: Level = 'strict';
  let rule = true;
  const LV: Record<Level, [string, string[], string, string, Color]> = {
    prompt: ['PROMPT ONLY · “REPLY WITH JSON LIKE {...}”', ['2–4% failed JSON.parse: markdown fences, commentary', 'some replies used "demoRequested", not "demo_requested"', 'guarantee: none'], 'PARSE FAILURES', '2–4%', 'rose'],
    json: ['JSON MODE · response_format: json_object', ['always parses as JSON', 'but any shape: nothing checks the keys', 'guarantee: valid JSON'], 'PARSES AS JSON', 'ANY SHAPE', 'amber'],
    strict: ['STRUCTURED OUTPUTS · json_schema, strict: true', ['{"name":"Priya Shah","email":"priya@acme.io",', ' "seats":40,"demo_requested":true}', '0 parse failures · 0 unknown keys'], 'PARSE FAILURES', '0', 'green'],
  };
  function drawLevel(animate: boolean) {
    const [h, lines, key, val, c] = LV[level];
    if (animate) m.toggle(level === 'strict', mask);
    else m.set(level === 'strict', mask);
    soH.textContent = h;
    soH.style.fill = `var(--${c})`;
    lines.forEach((s, i) => (soL[i].textContent = s));
    const zodNote = level === 'strict' ? (rule ? 'ZOD: 3 EMAILS WITH SEATS 0 SENT FOR RETRY' : 'NO RULE: SEATS 0 IS STORED AS A FACT') : 'JSON MODE = VALID JSON · STRUCTURED = MATCHES THE SCHEMA';
    k.readout(key, val, zodNote, c);
  }
  function batch(t: gsap.core.Timeline, at: number) {
    const lane = (i: number): Way => [parse.x, parse.y - 30 + (i % 3) * 30, 7, 0];
    for (let i = 0; i < 6; i++)
      t.add(() => {
        const bad = level === 'prompt' && i === 2;
        const shape = level !== 'strict' && i === 4;
        const zero = level === 'strict' && i === 4;
        route([email, llm], 'amber', 700, () => {
          if (bad) return route([llm, lane(i), parse], 'rose', 600, () => land(parse, 'rose', 14));
          route([llm, lane(i), parse, zod], shape || (zero && rule) ? 'amber' : 'cyan', 600, () => {
            if (shape) return land(zod, 'amber', 14);
            if (zero && rule) return route([zod, [zod.x, 40, 7, 1], [llm.x, 40, 7, 0], llm], 'amber', 600, () => land(llm, 'amber'));
            route([zod, typed], zero ? 'rose' : 'green', 600, () => land(typed, zero ? 'rose' : 'green', 6));
          });
        });
      }, at + i * 0.45);
  }

  /* ================= 2 · function calling ================= */
  const fUser = m.box({ x: -470, y: 110, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: '“Where is my order A-1042?”' });
  const model = m.box({ x: -280, y: -110, w: 120, d: 96, h: 40, tone: 'mag', look: 'robot', label: 'MODEL', sub: 'NO HANDS', labelAt: 'front', spec: 'THE MODEL never executes anything. It only proposes a call: a name and JSON arguments.' });
  const wall = m.box({ x: -90, y: -10, w: 6, d: 460, h: 90, tone: 'rose', glass: 0.18, shadow: false, look: 'none', label: 'SECURITY BOUNDARY', spec: 'YOUR BOUNDARY: you decide which functions exist and treat every argument as untrusted user input.' });
  const gates = [
    ['JSON.PARSE', 'function.arguments is a JSON string'],
    ['ZOD VALIDATE', 'the arguments match the schema'],
    ['AUTH CHECK', 'as if an untrusted user sent it (it did)'],
  ].map(([n, s], i) => m.box({ x: 20 + i * 150, y: -190, w: 120, d: 70, h: 24, tone: 'blue', look: 'none', label: n, spec: `${n}: ${s}.` }));
  const fn = m.box({ x: 440, y: -40, w: 110, d: 84, h: 40, tone: 'green', look: 'server', label: 'GET_ORDER', sub: '(order_id: string)', spec: 'getOrder("A-1042") → { status: "shipped", eta: "2026-10-17", carrier: "DHL" }' });
  const fnC = card(k, m, { x: 120, y: 235, w: 540, h: 120, spec: 'THE MESSAGES: the assistant message with tool_calls, then one tool message per call id.' });
  const fnL = rows(k, fnC.g, -254, 28, 4, 24);
  st.add('fn', [fUser, model, wall, ...gates, fn], [fnC]);
  let append = true;
  function roundTrip(t: gsap.core.Timeline, at: number) {
    const ok = append;
    t.add(() => {
      fnL.forEach((e) => {
        e.textContent = '';
        e.style.fill = '';
      });
      m.tone(model, 'mag');
      k.readout('MODEL CALLS', '1', 'FINISH_REASON: "TOOL_CALLS"');
      route([fUser, model], 'amber', 600, () => land(model, 'mag'));
    }, at);
    t.add(() => {
      fnL[0].textContent = 'tool_calls[0] = { id: "call_9x", name: "get_order",';
      fnL[1].textContent = '  arguments: "{\\"order_id\\":\\"A-1042\\"}" }';
      route([model, [-90, -190, 30, 1], ...gates, fn], 'cyan', 520, () => land(fn, 'green'));
    }, at + 1.1);
    t.add(() => {
      fnL[2].textContent = ok ? '+ assistant{tool_calls} + tool{tool_call_id: "call_9x"}' : '+ tool{tool_call_id: "call_9x"} only';
      fnL[2].style.fill = `var(--${ok ? 'green' : 'rose'})`;
      k.readout('MODEL CALLS', '2', ok ? 'THE MODEL NOW WRITES THE ANSWER' : 'THE TOOL MESSAGE HAS NO MATCHING CALL', ok ? undefined : 'rose');
      route([fn, [-90, -40, 30, 1], model], 'green', 520, () => {
        if (!ok) {
          m.tone(model, 'rose');
          land(model, 'rose', 18);
          fnL[3].textContent = 'API rejects the request: no matching call.';
          fnL[3].style.fill = 'var(--rose)';
          return;
        }
        route([model, fUser], 'green', 560, () => land(fUser, 'green', 14));
        fnL[3].textContent = '“Your order A-1042 shipped with DHL, arriving 17 October.”';
        fnL[3].style.fill = 'var(--green)';
      });
    }, at + 4.2);
  }

  /* ================= 3 · the tool loop ================= */
  const lModel = m.prism({ x: -260, y: -70, base: hex(62), h: 40, tone: 'mag', look: 'none', label: 'MODEL', sub: 'stop_reason?', spec: 'EVERY TURN the model either asks for tools (stop_reason "tool_use") or answers (stop_reason "end_turn").' });
  const paris = m.box({ x: 120, y: -190, w: 110, d: 64, h: 28, tone: 'cyan', look: 'none', label: 'GET_WEATHER', sub: 'PARIS', labelAt: 'side', spec: 'get_weather({city: "Paris"}) → 14 °C, 300 ms.' });
  const tokyo = m.box({ x: 120, y: -80, w: 110, d: 64, h: 28, tone: 'cyan', look: 'none', label: 'GET_WEATHER', sub: 'TOKYO', labelAt: 'side', spec: 'get_weather({city: "Tokyo"}) → 21 °C, 450 ms.' });
  const conv = m.box({ x: 120, y: 30, w: 110, d: 64, h: 28, tone: 'blue', look: 'none', label: 'CONVERT_TEMP', sub: 'delta_c: 7', labelAt: 'side', spec: 'convert_temp({delta_c: 7}) → 12.6 °F.' });
  const ring = m.trace([[-260, -250], [0, -250], [0, 90], [-260, 90], [-260, -250]], { dashed: true, color: 'mag' });
  const SLOT = 8;
  const slots = Array.from({ length: SLOT }, (_, i) => m.box({ x: -470, y: -150, z0: i * 13, w: 60, d: 60, h: 11, tone: 'grey', look: 'none', shadow: i === 0, label: i === SLOT - 1 ? 'ITERATIONS' : undefined, labelAt: 'side', spec: `ITERATION ${i + 1}: one model call. A hard cap stops a confused model looping forever.` }));
  const MS = 0.5; // floor units per millisecond
  const bars = m.plane({ x: 40, y: 170, kind: 'floor', spec: 'RUN PARALLEL CALLS CONCURRENTLY with Promise.all and return every result in one user message.' });
  const pBar = k.mk('rect', { x: 0, y: 0, width: 300 * MS, height: 26, rx: 4 }, bars.g);
  const tBar = k.mk('rect', { x: 0, y: 40, width: 450 * MS, height: 26, rx: 4 }, bars.g);
  [pBar, tBar].forEach((r) => {
    r.style.fill = 'var(--cyan)';
    r.style.fillOpacity = '0.35';
    r.style.stroke = 'var(--cyan)';
  });
  txt(k, bars.g, -12, 19, 'PARIS 300 MS', 'pg-lbl-s', 'end');
  txt(k, bars.g, -12, 59, 'TOKYO 450 MS', 'pg-lbl-s', 'end');
  const totTx = txt(k, bars.g, 0, 98, '', 'pg-lbl');
  bars.g.querySelectorAll('text').forEach((e) => ((e as SVGTextElement).style.fontSize = '15px'));
  const loopC = card(k, m, { x: -350, y: 240, w: 330, h: 120, spec: 'THREE MODEL CALLS AND THREE TOOL EXECUTIONS, well under a cap of 8 iterations.' });
  const loopL = rows(k, loopC.g, -150, 28, 4, 24);
  st.add('loop', [lModel, paris, tokyo, conv, ...slots], [bars, loopC], [ring]);
  let par = true;
  let capN = 8;
  function drawBars() {
    tBar.setAttribute('x', String(par ? 0 : 300 * MS));
    totTx.setAttribute('x', String((par ? 450 : 750) * MS));
    totTx.setAttribute('text-anchor', 'end');
    totTx.textContent = par ? 'PROMISE.ALL = 450 MS' : 'SEQUENTIAL = 750 MS';
    totTx.style.fill = `var(--${par ? 'green' : 'amber'})`;
  }
  function loop(t: gsap.core.Timeline, at: number) {
    const cap = capN;
    t.add(() => {
      drawBars();
      slots.forEach((s) => m.tone(s, 'grey'));
      loopL.forEach((e) => {
        e.textContent = '';
        e.style.fill = '';
      });
      m.tone(lModel, 'mag');
      k.readout('MAX ITERATIONS', String(cap), 'THIS QUESTION NEEDS 3 MODEL CALLS');
    }, at);
    const TURNS: [string, () => void][] = [
      ['T1 tool_use × 2 · Paris and Tokyo', () => {
        route([lModel, [0, -250, 7, 0], paris], 'cyan', 560, () => land(paris, 'cyan'));
        route([lModel, [0, -250, 7, 0], tokyo], 'cyan', 560, () => land(tokyo, 'cyan'));
      }],
      ['T2 two tool_results → convert_temp(7)', () => route([lModel, [0, 90, 7, 0], conv], 'blue', 560, () => land(conv, 'blue'))],
      ['T3 12.6 °F → end_turn', () => land(lModel, 'green', 18)],
    ];
    TURNS.forEach(([line, go], i) => {
      const when = at + 0.6 + i * 2;
      if (i >= cap) return;
      t.add(() => {
        m.tone(slots[i], i === 2 ? 'green' : 'mag');
        land(slots[i], 'mag', 6);
        loopL[i].textContent = line;
        go();
      }, when);
    });
    t.add(() => {
      if (cap < 3) {
        m.tone(lModel, 'rose');
        loopL[cap].textContent = `cap of ${cap} hit · no answer`;
        loopL[cap].style.fill = 'var(--rose)';
        k.readout('MAX ITERATIONS', String(cap), 'CAP HIT BEFORE THE MODEL STOPPED ASKING', 'rose');
        return;
      }
      loopL[3].textContent = '“Tokyo is 7 °C (12.6 °F) warmer”';
      loopL[3].style.fill = 'var(--green)';
      k.readout('MODEL CALLS', '3', `3 TOOL RUNS · UNDER A CAP OF ${cap}`, 'green');
    }, at + 0.6 + Math.min(cap, 3) * 2);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Structured Outputs: hand the model the form',
      body: '<p>Asking for JSON in plain English is asking a colleague to “fill in the form” without handing them the form. <b>JSON mode</b> guarantees valid JSON in any shape; <b>Structured Outputs</b> (<code>strict: true</code>) guarantees JSON that matches your schema.</p><p>It works by <b>constrained decoding</b>: the schema becomes a grammar and every step masks tokens that would break it. Strict rules: <code>additionalProperties: false</code>, every property required, optional = nullable. Keep business rules in <b>Zod</b>: over 1,000 emails, Zod caught 3 with <code>seats: 0</code> and sent them for retry. Still check refusals and truncation.</p>',
      try: () => seg('level', 'Strictness', [['prompt', 'Prompt only'], ['json', 'JSON mode'], ['strict', 'Structured Outputs']], level) + toggle('rule', 'Zod rule: seats > 0 or null', rule) + `<div class="pg-row">${button('run', 'Run a batch', 'primary')}</div>`,
      onTry() {
        const go = () => {
          m.clear();
          k.rerun('so', (t) => batch(t, 0));
        };
        k.ui.seg('level', (v) => {
          k.finishBuild();
          level = v as Level;
          drawLevel(true);
          go();
        });
        k.ui.toggle('rule', (on) => {
          k.finishBuild();
          rule = on;
          drawLevel(false);
          go();
        });
        k.ui.click('run', () => {
          k.finishBuild();
          go();
        });
      },
      enter() {
        level = 'prompt';
        rule = true;
      },
      build(t) {
        st.show(t, 'so', HOME, true);
        t.add(() => drawLevel(false), 0.05);
        batch(t, 1.8);
        t.add(() => {
          level = 'strict';
          drawLevel(true);
          k.ui.mark('level', 'strict');
        }, 5.4);
        batch(t, 6);
        k.note(t, 6.2, m.atPose(HOME, mask.x, mask.y - 75, 80), { x: 470, y: 120 }, ['invalid tokens masked at every step'], 'cyan');
      },
    },
    {
      title: 'Function calling: the model fills in a request slip',
      body: '<p>The model is a smart receptionist with no hands. You send function definitions (name, description, JSON Schema parameters); it either answers or returns a <b>tool call</b>. <b>Your code</b> parses the arguments (a JSON string), validates them, checks permissions and runs the function, then appends the assistant <code>tool_calls</code> message and a <code>tool</code> message with the result, and calls again.</p><p>“Where is my order A-1042?” takes <b>two model calls</b>. Descriptions are prompts: say what a function does and when to use it.</p>',
      try: () => toggle('append', 'Append the assistant tool_calls message', append) + `<div class="pg-row">${button('ask', 'Ask again', 'primary')}</div>` + hint('Treat the arguments as untrusted user input: validate and authorise.'),
      onTry() {
        const go = () => {
          m.clear();
          k.rerun('fn', (t) => roundTrip(t, 0));
        };
        k.ui.toggle('append', (on) => {
          k.finishBuild();
          append = on;
          go();
        });
        k.ui.click('ask', () => {
          k.finishBuild();
          go();
        });
      },
      enter() {
        append = true;
      },
      build(t) {
        st.show(t, 'fn', P_FN);
        roundTrip(t, 1.6);
        k.note(t, 3.2, m.atPose(P_FN, wall.x, wall.y + 200, 90), { x: 640, y: 130 }, ['the model never crosses this line'], 'rose');
      },
    },
    {
      title: 'Tool calling: a loop of slips, with a cap',
      body: '<p>Your code runs a loop: call the model → if it asked for tools, run them and append the results → call again → stop on <code>end_turn</code> or at a <b>max-iterations</b> cap. Claude returns <code>tool_use</code> blocks; you answer with one user message of <code>tool_result</code> blocks (same ids; failures as <code>is_error</code>).</p><p>“Is it warmer in Paris or Tokyo?” Turn 1 asks for two weather calls at once: run them with <code>Promise.all</code> and it takes <b>450 ms</b>, not 750. Three model calls, three tool runs, well under a cap of 8.</p>',
      try: () => toggle('par', 'Run parallel calls concurrently', par) + slider('cap', 'Max iterations', 1, 8, capN, '') + `<div class="pg-row">${button('go', 'Run the loop', 'primary')}</div>`,
      onTry() {
        const go = () => {
          m.clear();
          k.rerun('loop', (t) => loop(t, 0));
        };
        k.ui.toggle('par', (on) => {
          k.finishBuild();
          par = on;
          drawBars();
        });
        k.ui.bind('cap', '', (v) => {
          k.finishBuild();
          capN = v;
          go();
        });
        k.ui.click('go', () => {
          k.finishBuild();
          go();
        });
      },
      enter() {
        par = true;
        capN = 8;
      },
      build(t) {
        st.show(t, 'loop', P_LOOP);
        m.drawTrace(t, 0.6, true, ring);
        loop(t, 1.4);
        k.note(t, 2.4, m.atPose(P_LOOP, 40, 210, 0), { x: 560, y: 610 }, ['both calls run at once'], 'green');
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      level = 'strict';
      rule = true;
      append = true;
      par = true;
      capN = 8;
    },
  };
}

const script: TopicScript = {
  marks: ['Structured outputs', 'Function calling', 'Tool loop'],
  label:
    'A 3D model of structured outputs and tool calling, one station per section on a plinth: emails passing a grammar mask, JSON.parse and Zod gates, a function-calling round trip across a security boundary, and a tool loop with parallel weather calls timed on the floor and an iteration cap',
  titleBlock: { title: 'TOOLS · THE REQUEST SLIP', drawing: 'DRAWING T.01 · GENAI.LEARN', scale: '1 PACKET = 1 MESSAGE · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
