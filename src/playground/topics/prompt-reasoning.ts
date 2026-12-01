// Prompting for Reasoning playground: "Room to think", one station per Learn section on one plinth.
// 1 chain-of-thought as a staircase of worked steps (240 × 0.85 → − 12 → × 1.08) inside a <thinking> shell, beside an
// accuracy tower for direct / zero-shot / few-shot / reasoning-model prompts; 2 self-consistency: five sampled paths
// fan out and their answers stack as votes, with abstain and adaptive stopping; 3 decomposition: step-back's
// principle, least-to-most's chain of sub-answers, and parallel sub-questions; 4 a prompt chain as an assembly line
// with a code gate, one retry and a human queue; 5 ReAct with a runtime that writes the observations, a stop sequence
// and a prompt that grows every call; 6 self-critique with a verifier, a tree of thoughts, and PAL's sandbox.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Tone, type Trace, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_SC: Pose = { az: -0.2, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_DEC: Pose = { az: -0.12, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_CHAIN: Pose = { az: -0.16, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_REACT: Pose = { az: -0.1, el: 0.58, zoom: 0.84, fx: 0, fy: -10 };
const P_TREE: Pose = { az: -0.14, el: 0.66, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'ROOM TO THINK · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => (Array.isArray(s) ? s : R(s))), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const tags: ReturnType<typeof m.tag>[] = [];
  const untagAll = () => tags.splice(0).forEach((t) => m.untag(t));
  const tagOn = (x: number, y: number, z: number, s: string, c?: Color) => tags.push(m.tag(x, y, z, s, c));
  const show = (on: boolean, animate: boolean, ...ps: Prism[]) => (animate ? m.toggle(on, ...ps) : m.set(on, ...ps));
  const setH = (o: Prism, h: number, animate = true) => {
    o.H = h;
    clock.to(o, { h, duration: animate ? 0.6 : 0.01, ease: 'power3.inOut' });
  };

  /* ================= 1 · chain-of-thought ================= */
  const order = m.box({ x: -470, y: 40, w: 64, d: 56, h: 30, look: 'doc', label: '$240 ORDER', sub: '15% OFF · $12 FEE · 8% TAX', labelAt: 'front', spec: 'THE TASK: refund amount. Order $240, 15% loyalty discount, then a $12 restocking fee, then 8% tax on the result. 50 test orders.' });
  const STEP: [string, string][] = [
    ['= 204', '240 × 0.85'],
    ['= 192', '204 − 12'],
    ['= 207.36', '192 × 1.08'],
  ];
  const stairs = STEP.map(([v, op], i) => m.box({ x: -260 + i * 140, y: 30, w: 110, d: 90, h: 30 + i * 30, tone: 'cyan', look: 'none', label: v, sub: op, spec: `REASONING STEP ${i + 1}: ${op} ${v}. Each output token is a little computation; the answer is conditioned on this work.` }));
  const think = m.box({ x: -120, y: 30, w: 440, d: 130, h: 104, tone: 'blue', look: 'none', glass: 0.12, shadow: false, label: '<THINKING>', labelAt: 'below', spec: 'SEPARATE THINKING FROM THE ANSWER: reasoning in <thinking>, the result in <answer>. Strip <thinking> before display; keep it in logs.' });
  const answer = m.box({ x: 190, y: 30, w: 100, d: 90, h: 100, tone: 'green', look: 'none', label: '<ANSWER>', sub: '207.36', spec: 'THE ANSWER: code extracts only this. A missing <answer> is a detectable failure, not a silent one.' });
  const EXS = [0, 1, 2].map((i) => m.box({ x: -400 + i * 90, y: -180, w: 70, d: 50, h: 16, tone: 'amber', look: 'none', label: i === 1 ? '3 WORKED EXAMPLES' : undefined, spec: 'FEW-SHOT COT: a worked example whose output shows the steps in order.' }));
  const ACC: Record<string, [number, string, string, Color]> = {
    direct: [64, 'DIRECT · “AMOUNT ONLY”', 'TYPICAL ERROR: $240 × 0.85 × 1.08 − 12 = $208.32', 'rose'],
    zero: [88, 'ZERO-SHOT COT', '“REASON STEP BY STEP IN <THINKING>” · ~90 OUTPUT TOKENS', 'amber'],
    few: [96, 'FEW-SHOT COT · 3 WORKED EXAMPLES', 'EVERY OUTPUT PARSES', 'green'],
    rm: [98, 'REASONING MODEL · EFFORT MEDIUM', 'SCRIPT REMOVED · VISIBLE: <ANSWER>207.36</ANSWER>', 'green'],
  };
  const acc = m.box({ x: 420, y: -60, w: 80, d: 80, h: 64 * 1.6, tone: 'rose', look: 'none', label: '64%', sub: 'CORRECT · 50 ORDERS', spec: 'ACCURACY on 50 test orders for this prompt.' });
  st.add('cot', [order, ...stairs, answer, acc]);
  st.add('cot-x', [think, ...EXS]);
  let cot: keyof typeof ACC = 'zero';
  function drawCot(animate: boolean) {
    const [pct, key, sub, c] = ACC[cot];
    const direct = cot === 'direct';
    show(!direct, animate, ...stairs);
    show(!direct, animate, think);
    show(cot === 'few', animate, ...EXS);
    stairs.forEach((o) => m.tone(o, cot === 'rm' ? 'grey' : 'cyan'));
    m.setLabel(think, cot === 'rm' ? 'THINKING TOKENS (NOT RETURNED)' : '<THINKING>');
    m.setLabel(answer, '<ANSWER>', direct ? '208.32' : '207.36');
    m.tone(answer, direct ? 'rose' : 'green');
    setH(acc, pct * 1.6, animate);
    m.tone(acc, c);
    m.setLabel(acc, `${pct}%`, 'CORRECT · 50 ORDERS');
    k.readout(key, `${pct}% CORRECT`, sub, c);
  }
  function runCot(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      const path: Prism[] = cot === 'direct' ? [order, answer] : [order, ...stairs, answer];
      if (cot === 'few') EXS.forEach((o) => route([o, stairs[0]], 'amber', 600));
      route(path, cot === 'direct' ? 'rose' : 'cyan', 460, () => land(answer, cot === 'direct' ? 'rose' : 'green', 12));
    }, at);
  }

  /* ================= 2 · self-consistency ================= */
  const claim = m.box({ x: -470, y: 0, w: 64, d: 56, h: 30, look: 'doc', label: 'EXPENSE CLAIM', sub: '400 LABELLED', labelAt: 'front', spec: 'THE EXPENSE-CLAIM CHECKER: one CoT prompt that ends in a strict label, APPROVE | REJECT | NEEDS_RECEIPT | UNSURE.' });
  const PY = [-200, -100, 0, 100, 200];
  const samples = PY.map((y, i) => m.prism({ x: -200, y, base: cyl(26, 12), h: 26, tone: 'blue', look: 'none', label: `#${i + 1}`, labelAt: 'side', spec: `SAMPLE ${i + 1}: an independent call with sampling on, so the reasoning paths differ. Parse and normalise its answer.` }));
  const paths = PY.map((y) => m.trace([[-440, 0], [-320, 0], [-320, y], [-228, y]]));
  const LBL: [string, Tone][] = [['APPROVE', 'green'], ['REJECT', 'rose'], ['NEEDS_RECEIPT', 'amber'], ['UNSURE', 'grey']];
  const vc = (t: Tone): Color => (t === 'grey' || !t ? 'amber' : t);
  const VX = [20, 150, 280, 410];
  const votes = LBL.map(([n, c], i) => [...Array(5)].map((_, j) => m.box({ x: VX[i], y: -140, z0: j * 22, w: 60, d: 60, h: 20, tone: c, look: 'none', shadow: j === 0, spec: `A VOTE for ${n}.` })));
  const vbase = LBL.map(([n], i) => m.box({ x: VX[i], y: -140, w: 80, d: 80, h: 2, tone: 'grey', look: 'none', shadow: false, label: n, labelAt: 'below', spec: `VOTES for ${n}, counted in code.` }));
  const human = m.box({ x: 260, y: 150, w: 56, d: 56, h: 30, look: 'person', label: 'HUMAN', sub: 'DECIDES TIES', labelAt: 'front', spec: 'ABSTAIN: on a tie, a weak majority (under 3 of 5) or when UNSURE wins, a human decides.' });
  st.add('sc', [claim, ...samples, ...vbase, human], [], paths);
  st.add('sc-x', votes.flat());
  type Setup = 'one' | 'vote' | 'abstain' | 'adaptive';
  let setupSel: Setup = 'abstain';
  let ambiguous = true;
  const SETUP: Record<Setup, [string, string, string]> = {
    one: ['1 CALL', '86% ACCURACY', '0% TO A HUMAN · 1× (~$0.0035 PER CLAIM)'],
    vote: ['5 CALLS · MAJORITY VOTE', '92% ACCURACY', '0% TO A HUMAN · 5× COST'],
    abstain: ['5 CALLS · VOTE + ABSTAIN', '97% OF AUTO-DECIDED', '7% TO A HUMAN · 5× COST'],
    adaptive: ['ADAPTIVE · STOP AFTER 3 IF UNANIMOUS', '96% OF AUTO-DECIDED', '7% TO A HUMAN · ~3.4× COST'],
  };
  function runVote(t: gsap.core.Timeline, at: number) {
    // the ambiguous claim's split is the section's: 2 APPROVE / 2 REJECT / 1 UNSURE; the clear one is unanimous
    const split = ambiguous ? [0, 1, 0, 1, 3] : [0, 0, 0, 0, 0];
    const n = setupSel === 'one' ? 1 : setupSel === 'adaptive' && !ambiguous ? 3 : 5;
    t.add(() => {
      untagAll();
      votes.flat().forEach((o) => m.set(false, o));
      samples.forEach((o, i) => m.tone(o, i < n ? 'blue' : 'grey'));
      m.tone(human, '');
      k.readout(...SETUP[setupSel]);
    }, at);
    const count = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const lab = split[i];
      const j = count[lab]++;
      t.add(() => route([claim, ...m.run(paths[i]).slice(1), R(samples[i])], 'amber', 640), at + 0.2 + i * 0.12);
      t.add(() => {
        m.tone(samples[i], LBL[lab][1]);
        route([samples[i], votes[lab][j]], vc(LBL[lab][1]), 600, () => {
          m.toggle(true, votes[lab][j]);
          land(votes[lab][j], vc(LBL[lab][1]), 6);
        });
      }, at + 1.6 + i * 0.25);
    }
    t.add(() => {
      const abstains = (setupSel === 'abstain' || setupSel === 'adaptive') && ambiguous;
      if (abstains) {
        route([vbase[0], human], 'amber', 520, () => land(human, 'amber', 14));
        m.tone(human, 'amber');
        k.readout('SPLIT 2 / 2 / 1 → ABSTAIN', 'A HUMAN DECIDES', 'GENUINELY AMBIGUOUS: VOTING MORE WON’T FIX IT', 'amber');
      } else if (ambiguous && n === 5) tagOn(VX[0] + 60, -140, 80, 'A 2 / 2 / 1 TIE: VOTING MORE WON’T FIX IT', 'rose');
      else if (!ambiguous && n === 3) tagOn(VX[0], -140, 100, 'FIRST 3 AGREE → STOP EARLY', 'green');
      else if (n === 5) tagOn(VX[0], -140, 140, '5–0', 'green');
    }, at + 3.4);
  }

  /* ================= 3 · decomposition ================= */
  const dq = m.box({ x: -470, y: 0, w: 64, d: 56, h: 30, look: 'doc', label: 'QUESTION', labelAt: 'front', spec: 'THE ORIGINAL QUESTION stays visible in every sub-prompt, so steps do not drift off-goal.' });
  const dAns = m.box({ x: 430, y: 0, w: 110, d: 90, h: 36, tone: 'green', look: 'none', label: 'ANSWER', labelAt: 'front', spec: 'THE FINAL ANSWER, citing which sub-answer each claim came from.' });
  const principle = m.box({ x: -60, y: -170, w: 260, d: 80, h: 70, tone: 'mag', look: 'none', label: 'PV = nRT', sub: 'SO P ∝ T / V', spec: 'STEP-BACK: “What general principle governs this?” → the ideal gas law. Then answer the original question with it.' });
  const L2M: [string, string][] = [
    ['4 S', 'Q1 · ONE TRIP'],
    ['900', 'Q2 · SECONDS IN 15 MIN'],
    ['225', 'Q3 · 900 / 4 TRIPS'],
  ];
  const ladder = L2M.map(([v, q], i) => m.box({ x: -250 + i * 190, y: 60, w: 120, d: 70, h: 24 + i * 22, tone: 'cyan', look: 'none', label: v, sub: q, spec: `LEAST-TO-MOST, ${q}: its prompt includes every earlier Q/A pair.` }));
  const subs = [0, 1, 2].map((i) => m.box({ x: -100, y: -130 + i * 130, w: 120, d: 70, h: 24, tone: 'blue', look: 'none', label: i === 0 ? 'SUB-QUESTIONS' : undefined, sub: i === 0 ? 'INDEPENDENT · IN PARALLEL' : undefined, spec: 'SUB-QUESTION: independent of the others, so all run in parallel.' }));
  const synth = m.prism({ x: 170, y: 0, base: hex(50), h: 36, tone: 'mag', look: 'none', label: 'SYNTHESIS', labelAt: 'below', spec: 'SYNTHESIS: a prompt combines the sub-answers and cites which one each claim came from.' });
  st.add('dec', [dq, dAns]);
  st.add('dec-x', [principle, ...ladder, ...subs, synth]);
  type Pat = 'direct' | 'step' | 'l2m' | 'sub';
  let pat: Pat = 'step';
  function drawDec(animate: boolean) {
    show(pat === 'step', animate, principle);
    show(pat === 'l2m', animate, ...ladder);
    show(pat === 'sub', animate, ...subs, synth);
    untagAll();
    const wrong = pat === 'direct';
    m.tone(dAns, wrong ? 'rose' : 'green');
    m.setLabel(dAns, pat === 'direct' ? '“DOUBLES”' : pat === 'step' ? 'P₁ / 4' : pat === 'l2m' ? '225 TRIPS' : 'ANSWER');
    if (pat === 'direct') k.readout('DIRECT COT · THE GAS QUESTION', '“DOUBLES” (WRONG)', 'TEMPERATURE UP → PRESSURE UP: THE WRONG RULE', 'rose');
    else if (pat === 'step') k.readout('STEP-BACK · PRINCIPLE FIRST', 'P₂ = P₁ × 2 / 8 = P₁ / 4', 'UP TO +7 MMLU PHYSICS · +11 CHEMISTRY · +27 TIMEQA (PALM-2L)', 'green');
    else if (pat === 'l2m') k.readout('LEAST-TO-MOST · ANSWERS FED FORWARD', '900 / 4 = 225 TRIPS', 'A WRONG A1 WOULD POISON A2 AND A3', 'cyan');
    else k.readout('SUB-QUESTIONS · PARALLEL', 'SPLIT → ANSWER EACH → SYNTHESISE', 'VALIDATE AND CAP THE DECOMPOSITION (3–6 PARTS)', 'blue');
  }
  function runDec(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      if (pat === 'direct') {
        route([dq, dAns], 'rose', 420, () => land(dAns, 'rose', 12));
      } else if (pat === 'step') {
        route([dq, principle, dAns], 'mag', 480, () => land(dAns, 'green', 12));
      } else if (pat === 'l2m') {
        route([dq, ...ladder, dAns], 'cyan', 420, () => land(dAns, 'green', 12));
        ladder.forEach((o, i) => {
          if (i) clock.call(0.6 + i * 0.5, () => route([ladder[i - 1], o], 'green', 520));
        });
      } else {
        subs.forEach((o) => route([dq, o, synth], 'blue', 520));
        clock.call(2, () => route([synth, dAns], 'mag', 520, () => land(dAns, 'green', 12)));
      }
    }, at);
  }

  /* ================= 4 · prompt chaining ================= */
  const inbox = m.box({ x: -480, y: 0, w: 64, d: 56, h: 30, look: 'doc', label: 'INVOICE EMAILS', sub: '1,000 / DAY', labelAt: 'front', spec: 'THE JOB: turn 1,000 invoice emails a day into approval notes.' });
  const extract = m.box({ x: -280, y: 0, w: 120, d: 80, h: 30, tone: 'blue', look: 'none', label: 'EXTRACT', sub: 'SMALLER MODEL → JSON', spec: 'STEP 1, EXTRACT: one job, a JSON contract out. It runs on a smaller, cheaper model.' });
  const gate = m.prism({ x: -60, y: 0, base: hex(52), h: 40, tone: 'amber', look: 'none', label: 'GATE (CODE)', sub: 'PARSE · SCHEMA · Σ ITEMS = TOTAL', spec: 'THE GATE, in code: does it parse, match the schema, and do the line items sum to the total? Never pass invalid data forward.' });
  const write = m.box({ x: 160, y: 0, w: 120, d: 80, h: 30, tone: 'mag', look: 'none', label: 'WRITE', sub: 'SEES THE JSON ONLY', spec: 'STEP 2, WRITE: sees the validated data, not the raw email, so injected text has less room to steer it.' });
  const note = m.box({ x: 380, y: 0, w: 64, d: 56, h: 30, look: 'doc', label: 'APPROVAL NOTE', labelAt: 'front', spec: 'THE APPROVAL NOTE.' });
  const queue = m.box({ x: -60, y: 190, w: 56, d: 56, h: 30, look: 'person', label: 'HUMAN QUEUE', sub: 'BOTH ATTEMPTS ATTACHED', labelAt: 'front', spec: 'ON A SECOND FAILURE: stop and send the item to a human with both attempts.' });
  const big = m.box({ x: -420, y: -200, w: 110, d: 90, h: 34, tone: 'grey', look: 'robot', label: 'ONE BIG PROMPT', sub: '“READ THIS EMAIL AND WRITE AN APPROVAL NOTE”', spec: 'ONE BIG PROMPT: 88% of notes correct, and the errors are invisible (wrong totals written confidently).' });
  const belt = m.trace([[-440, 0], [380, 0]]);
  const retry = m.trace([[-60, -50], [-60, -70], [-280, -70], [-280, -40]], { dashed: true, color: 'amber' });
  const toHuman = m.trace([[-60, 50], [-60, 160]], { dashed: true, color: 'rose' });
  st.add('chain', [inbox, extract, gate, write, note, queue, big], [], [belt, retry, toHuman]);
  let chained = true;
  function drawChain() {
    [extract, write].forEach((o) => m.tone(o, chained ? (o === extract ? 'blue' : 'mag') : 'grey'));
    m.tone(gate, chained ? 'amber' : 'grey');
    m.tone(big, chained ? 'grey' : 'rose');
    m.tube(clock.timeline(), 0, chained, belt);
    if (chained) k.readout('CHAIN · EXTRACT → GATE → WRITE', 'NOTES FOR 98% · 99.6% CORRECT', '94% PASS FIRST TIME · 4% AFTER ONE RETRY · 2% TO A HUMAN · ~2.06 CALLS', 'green');
    else k.readout('ONE BIG PROMPT', '88% OF NOTES CORRECT', 'ERRORS INVISIBLE: WRONG TOTALS, WRITTEN CONFIDENTLY', 'rose');
  }
  function oneEmail(kind: 'pass' | 'retry' | 'human') {
    if (!chained) {
      route([inbox, big, note], 'cyan', 520, () => land(note, 'cyan', 6));
      return;
    }
    route([inbox, extract, gate], 'blue', 560, () => {
      if (kind === 'pass') route([gate, write, note], 'green', 560, () => land(note, 'green', 6));
      else {
        land(gate, 'rose', 10);
        route([gate, ...m.run(retry).slice(1, -1), extract, gate], 'amber', 520, () => {
          if (kind === 'retry') route([gate, write, note], 'green', 560, () => land(note, 'green', 6));
          else route([gate, queue], 'rose', 520, () => land(queue, 'rose', 10));
        });
      }
    });
  }
  const pickKind = () => {
    const r = Math.random();
    return r < 0.94 ? 'pass' : r < 0.98 ? 'retry' : 'human';
  };

  /* ================= 5 · ReAct ================= */
  const rm = m.box({ x: -330, y: -90, w: 110, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'MODEL', sub: 'WRITES THOUGHT + ACTION', spec: 'THE MODEL writes Thought and Action. Generation is cut at the stop sequence “Observation:”.' });
  const runtime = m.box({ x: -40, y: -90, w: 150, d: 100, h: 34, tone: 'blue', look: 'server', label: 'RUNTIME (CODE)', sub: 'WRITES THE OBSERVATION', spec: 'YOUR RUNTIME parses the Action, validates the tool name and input, runs it, and appends “Observation: …”. It also owns the stop conditions.' });
  const stopPlate = m.box({ x: -185, y: -90, w: 6, d: 120, h: 60, tone: 'amber', look: 'none', glass: 0.35, shadow: false, label: 'STOP: “OBSERVATION:”', labelAt: 'below', spec: 'THE STOP SEQUENCE “Observation:” ends generation; otherwise the model happily invents the tool result.' });
  const search = m.box({ x: 250, y: -230, w: 120, d: 70, h: 26, tone: 'cyan', look: 'none', label: 'SEARCH', spec: 'TOOL search[query]: name, purpose, when to use it, input format, what it returns.' });
  const calc = m.box({ x: 250, y: -80, w: 120, d: 70, h: 26, tone: 'cyan', look: 'none', label: 'CALCULATOR', spec: 'TOOL calculator[expression].' });
  const growth = m.prism({ x: -330, y: 150, base: cyl(46), h: 35, tone: 'amber', look: 'none', label: '~350 TOKENS', sub: 'PROMPT · CALL 1', labelAt: 'side', spec: 'THE PROMPT GROWS: every call re-reads the whole trace, from ~350 to ~620 tokens.' });
  const traceC = card(k, m, { x: 250, y: 250, w: 460, h: 128, spec: 'THE TRACE: “How many years passed between the first crewed Moon landing and the first iPhone release?”' });
  txt(k, traceC.g, -214, 26, 'TRACE', 'pg-lbl');
  const trL = rows(k, traceC.g, -214, 52, 4, 22);
  st.add('react', [rm, runtime, stopPlate, search, calc, growth], [traceC]);
  const RX: [string, string, Prism | null][] = [
    ['I need the Moon landing year.', 'search[first crewed Moon landing year] → Apollo 11, 20 July 1969', search],
    ['Now the iPhone release year.', 'search[first iPhone release date] → 29 June 2007', search],
    ['Subtract; use the calculator.', 'calculator[2007 - 1969] → 38', calc],
    ['I have the answer.', 'Final Answer: 38 years.', null],
  ];
  let rStep = 0;
  let maxSteps = 4;
  let stopSeq = true;
  function reactStep(i: number) {
    untagAll();
    if (i >= maxSteps) {
      k.readout('STOPPED BY CODE', `MAX ${maxSteps} STEP${maxSteps > 1 ? 'S' : ''}`, 'RETURN AN HONEST “COULD NOT COMPLETE”, NOT THE LAST THOUGHT', 'amber');
      trL[3].textContent = '■ max steps reached: could not complete';
      trL[3].style.fill = 'var(--amber)';
      land(runtime, 'amber', 14);
      return false;
    }
    const [, act, tool] = RX[i];
    const h = (350 + 90 * i) / 10; // ~350 → ~620 tokens over 4 calls; only the ends are labelled
    growth.H = h;
    clock.to(growth, { h, duration: 0.5 });
    m.setLabel(growth, i === 3 ? '~620 TOKENS' : i === 0 ? '~350 TOKENS' : '', `PROMPT · CALL ${i + 1}`);
    trL.forEach((e, j) => {
      const row = RX[Math.max(0, i - 3) + j];
      e.textContent = j <= i && row ? `${Math.max(0, i - 3) + j + 1}. ${row[2] ? row[1].split(' → ')[0] : row[1]}` : '';
      e.style.fill = j === i ? 'var(--pen)' : 'var(--pen-2)';
    });
    if (!tool) {
      route([growth, rm], 'amber', 560, () => land(rm, 'green', 14));
      k.readout('FINAL ANSWER · STOP', '38 YEARS', '4 LLM CALLS · 3 TOOL CALLS', 'green');
      return true;
    }
    route([growth, rm], 'amber', 600, () => {
      if (!stopSeq) {
        route([rm, growth], 'rose', 520, () => land(growth, 'rose', 12));
        tagOn(rm.x, rm.y, 90, 'NO STOP SEQUENCE: IT INVENTS THE OBSERVATION', 'rose');
        k.readout('NO STOP SEQUENCE', 'INVENTED RESULT', 'THE MODEL WROTE ITS OWN “OBSERVATION:”', 'rose');
        return;
      }
      land(stopPlate, 'amber', 8);
      route([rm, runtime, tool], 'cyan', 600, () => {
        land(tool, 'cyan', 8);
        route([tool, runtime, growth], 'green', 600, () => land(growth, 'green', 8));
        tagOn(tool.x, tool.y, 60, `OBSERVATION: ${act.split(' → ')[1]}`, 'green');
      });
      k.readout(`CALL ${i + 1} · ACTION`, act.split(' → ')[0], 'THE RUNTIME RUNS IT AND APPENDS THE OBSERVATION');
    });
    return true;
  }

  /* ================= 6 · self-critique, ToT, PAL ================= */
  // critique loop (left)
  const draft = m.box({ x: -430, y: -120, w: 100, d: 70, h: 26, tone: 'blue', look: 'none', label: 'DRAFT', spec: 'SELF-CRITIQUE: generate a draft, ask for specific feedback, revise. Fixed max rounds; keep the best version so far.' });
  const verifier = m.prism({ x: -430, y: 80, base: hex(44), h: 34, tone: 'green', look: 'none', label: 'VERIFIER', sub: 'TESTS · COMPILER · SCHEMA', labelAt: 'below', spec: 'AN EXTERNAL VERIFIER grounds the critique: unit tests, a compiler, code execution, a schema validator, retrieved sources, a policy checker.' });
  const loopT = m.trace([[-400, -80], [-400, 50]], { color: 'green' });
  // tree of thoughts (middle): branching 3, depth 3, beam 2
  const TY = [210, 100, -10, -120];
  const root = m.prism({ x: -60, y: TY[0], base: cyl(18, 12), h: 16, tone: 'mag', look: 'none', label: 'PROBLEM', labelAt: 'below', spec: 'TREE OF THOUGHTS: partial solutions are nodes. Generate k candidates, evaluate each, keep the best b (beam).' });
  type Node = { o: Prism; keep: boolean; e: Trace; lvl: number };
  const nodes: Node[] = [];
  const lvl1 = [-160, -60, 40].map((x, i) => ({ x, keep: i !== 2 }));
  const addNode = (x: number, y: number, px: number, py: number, keep: boolean, lvl: number) => {
    const o = m.prism({ x, y, base: cyl(16, 12), h: 16, tone: keep ? 'green' : 'grey', look: 'none', shadow: false, spec: keep ? `A KEPT THOUGHT (level ${lvl}): among the best 2.` : `A PRUNED THOUGHT (level ${lvl}): evaluated, dropped.` });
    const e = m.trace([[px, py], [x, y]], { color: keep ? 'green' : undefined });
    nodes.push({ o, keep, e, lvl });
    return o;
  };
  lvl1.forEach((a) => addNode(a.x, TY[1], -60, TY[0], a.keep, 1));
  const kept1 = lvl1.filter((a) => a.keep);
  const lvl2 = kept1.flatMap((p, pi) => [-1, 0, 1].map((d) => ({ x: p.x + d * 38 + (pi ? 30 : -30), px: p.x, keep: (pi === 0 && d === 1) || (pi === 1 && d === -1) })));
  lvl2.forEach((a) => addNode(a.x, TY[2], a.px, TY[1], a.keep, 2));
  const kept2 = lvl2.filter((a) => a.keep);
  kept2.forEach((p, pi) => [-1, 0, 1].forEach((d) => addNode(p.x + d * 38 + (pi ? 24 : -24), TY[3], p.x, TY[2], pi === 0 && d === 0, 3)));
  // PAL (right)
  const codeC = card(k, m, { x: 330, y: -150, w: 330, h: 64, spec: 'PAL: the model writes a short program; reasoning stays in names and comments, arithmetic runs exactly.' });
  txt(k, codeC.g, -150, 26, 'unit = 7 / 3; total = 20 * unit * 0.9', 'pg-note');
  txt(k, codeC.g, -150, 48, 'print(round(total, 2))', 'pg-note');
  const sandbox = m.box({ x: 330, y: 20, w: 140, d: 110, h: 50, tone: 'cyan', look: 'none', glass: 0.3, label: 'SANDBOX', sub: 'NO NETWORK · NO SECRETS · LIMITS', labelAt: 'below', spec: 'RUN MODEL CODE ONLY IN A SANDBOX: no network, no secrets, CPU / memory / time limits, an allow-list of modules.' });
  const out = m.box({ x: 330, y: 20, w: 60, d: 50, h: 22, tone: 'green', look: 'none', shadow: false, label: '42.0', labelAt: 'top', spec: 'THE INTERPRETER PRINTS 42.0, exact. CoT in text drifted to $42.02.' });
  st.add('tot', [draft, verifier, root, sandbox, out], [codeC], [loopT]);
  st.add('tot-x', nodes.map((n) => n.o));
  type Tech = 'critique' | 'tot' | 'pal';
  let tech: Tech = 'tot';
  let ext = true;
  function drawTech() {
    untagAll();
    const on = (t: Tech) => tech === t;
    m.tone(draft, on('critique') ? 'blue' : 'grey');
    m.tone(verifier, on('critique') && ext ? 'green' : 'grey');
    m.tone(root, on('tot') ? 'mag' : 'grey');
    m.tone(sandbox, on('pal') ? 'cyan' : 'grey');
    m.tone(out, on('pal') ? 'green' : 'grey');
    if (on('critique'))
      k.readout(ext ? 'CRITIQUE + EXTERNAL VERIFIER' : 'SAME MODEL: “ARE YOU SURE?”', ext ? '~20% (SELF-REFINE, 7 TASKS)' : 'CAN FLIP RIGHT → WRONG', ext ? 'STOP AS SOON AS THE VERIFIER PASSES' : 'NO NEW INFORMATION ON REASONING TASKS (HUANG ET AL. 2023)', ext ? 'green' : 'rose');
    else if (on('tot')) k.readout('TREE OF THOUGHTS · BRANCH 3 · DEPTH 3 · BEAM 2', '30 CALLS · 6 ROUNDS', '15 GENERATIONS + 15 EVALUATIONS · VS 1 CALL FOR COT · GAME OF 24 (B = 5): 4% → 74%', 'mag');
    else k.readout('PAL · AN INTERPRETER COMPUTES', '42.0, EXACT', 'COT IN TEXT: $42.02 (ROUNDING DRIFT)', 'green');
  }
  function runTech() {
    drawTech();
    if (tech === 'critique') {
      route([draft, verifier], 'blue', 520, () => {
        if (ext) {
          land(verifier, 'rose', 8);
          route([verifier, draft], 'amber', 520, () => route([draft, verifier], 'blue', 520, () => land(verifier, 'green', 14)));
          tagOn(verifier.x, verifier.y, 70, 'TESTS PASS → STOP', 'green');
        } else {
          route([verifier, draft], 'rose', 520, () => land(draft, 'rose', 12));
          tagOn(draft.x, draft.y, 60, 'RIGHT ANSWER FLIPPED TO WRONG', 'rose');
        }
      });
    } else if (tech === 'tot') {
      nodes.forEach((n) => m.set(false, n.o));
      nodes.forEach((n) => m.drawTrace(clock.timeline(), 0, false, n.e));
      [1, 2, 3].forEach((lvl, r) =>
        clock.call(0.2 + r * 1.2, () => {
          const ns = nodes.filter((n) => n.lvl === lvl);
          ns.forEach((n) => {
            m.toggle(true, n.o);
            m.drawTrace(clock.timeline(), 0, true, n.e);
            m.tone(n.o, 'amber');
          });
          clock.call(0.6, () =>
            ns.forEach((n) => {
              m.tone(n.o, n.keep ? 'green' : 'grey');
              if (n.keep) land(n.o, 'green', 5);
            }),
          );
        }),
      );
    } else {
      m.send([[codeC.origin[0], codeC.origin[1], codeC.origin[2], 0], R(sandbox)], 'cyan', { speed: 400, onDone: () => land(out, 'green', 14) });
    }
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Chain-of-thought: reasoning before the answer',
      body: '<p>Asking for “just the number” on a multi-step problem is long division in your head. Reasoning tokens written <b>before</b> the answer give the model room to work. Three ways: <b>few-shot CoT</b> (2–8 worked examples), <b>zero-shot CoT</b> (“think step by step”) and <b>built-in thinking</b> (effort / reasoning effort).</p><p>Put reasoning in <code>&lt;thinking&gt;</code> and the result in <code>&lt;answer&gt;</code>; parse only the answer, strip and log the reasoning. On a reasoning model drop the “step by step” script: keep the goal, checks and output contract, tune effort. Skip CoT for lookups and extraction.</p>',
      try: () => seg('cot', 'Prompt', [['direct', 'Direct'], ['zero', 'Zero-shot CoT'], ['few', 'Few-shot CoT'], ['rm', 'Reasoning model']], cot) + hint('CoT adds ~90 output tokens per order (~$0.0009 at $10 per 1M output tokens).'),
      onTry() {
        k.ui.seg('cot', (v) => {
          k.finishBuild();
          cot = v as typeof cot;
          m.clear();
          drawCot(true);
          k.rerun('cot', (t) => runCot(t, 0.6));
        });
      },
      enter() {
        cot = 'direct';
      },
      build(t) {
        st.show(t, 'cot', HOME, true);
        t.add(() => drawCot(false), 1.4);
        runCot(t, 1.8);
        t.add(() => {
          cot = 'zero';
          k.ui.mark('cot', 'zero');
          drawCot(true);
        }, 4);
        runCot(t, 4.8);
      },
    },
    {
      title: 'Self-consistency: sample several paths, then vote',
      body: '<p>Ask five careful colleagues independently: right answers agree, mistakes scatter. Call one CoT prompt that ends in a strict label <b>N times</b> with sampling on, parse and normalise each answer, and <b>vote in code</b>.</p><p><b>Abstain</b> on a tie, a weak majority or when UNSURE wins, and log the split: 5–0 and 3–2 deserve different trust. Cost is N×; run in parallel and latency is the slowest sample. <b>Adaptive</b>: stop once the first 3 agree. It only works for exactly comparable answers, and cannot fix an error every sample makes.</p>',
      try: () =>
        seg('setup', 'Setup', [['one', '1 call'], ['vote', '5 · vote'], ['abstain', '5 · vote + abstain'], ['adaptive', 'Adaptive']], setupSel) +
        seg('claim', 'Claim', [['amb', 'Ambiguous claim'], ['clear', 'Clear claim']], ambiguous ? 'amb' : 'clear'),
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          tags.length = 0;
          k.rerun('sc', (t) => runVote(t, 0));
        };
        k.ui.seg('setup', (v) => {
          setupSel = v as Setup;
          go();
        });
        k.ui.seg('claim', (v) => {
          ambiguous = v === 'amb';
          go();
        });
      },
      enter() {
        setupSel = 'abstain';
        ambiguous = true;
      },
      build(t) {
        st.show(t, 'sc', P_SC);
        m.drawTrace(t, 1.2, true, ...paths);
        runVote(t, 1.8);
      },
    },
    {
      title: 'Decomposition: least-to-most, step-back and sub-questions',
      body: '<p>Hard questions are often several easy ones in a trench coat. <b>Step-back</b>: ask for the governing principle first (PV = nRT, so P ∝ T / V), then answer: P₁ / 4, where direct CoT said “doubles”. <b>Least-to-most</b>: list sub-problems simplest first and solve them in order, feeding answers forward (4 s → 900 s → 225 trips). <b>Sub-questions</b>: independent parts in parallel, then a synthesis that cites them.</p><p>Ask for the decomposition as validated JSON, cap it at 3–6 parts, and decompose only when one CoT call fails your eval: errors propagate and calls add up.</p>',
      try: () => seg('pat', 'Pattern', [['direct', 'Direct CoT'], ['step', 'Step-back'], ['l2m', 'Least-to-most'], ['sub', 'Sub-questions']], pat),
      onTry() {
        k.ui.seg('pat', (v) => {
          k.finishBuild();
          pat = v as Pat;
          m.clear();
          tags.length = 0;
          drawDec(true);
          k.rerun('dec', (t) => runDec(t, 0.7));
        });
      },
      enter() {
        pat = 'direct';
      },
      build(t) {
        st.show(t, 'dec', P_DEC);
        t.add(() => drawDec(false), 1.2);
        runDec(t, 1.5);
        t.add(() => {
          pat = 'step';
          k.ui.mark('pat', 'step');
          drawDec(true);
        }, 3.6);
        runDec(t, 4.4);
      },
    },
    {
      title: 'Prompt chaining: small prompts, JSON contracts and gates',
      body: '<p>An assembly line beats one person building a whole car. Each step prompt does <b>one thing</b> (extract → validate → write), hands a <b>JSON contract</b> to the next, and a <b>gate in code</b> checks it: does it parse, match the schema, does a business rule hold?</p><p>On a gate failure, <b>retry once</b> with the exact error; on a second failure, stop and send it to a <b>human</b> with both attempts. Later steps see validated data, not the raw input. Chains add round trips, and errors compound: five steps at 95% each give ~77% end to end.</p>',
      try: () => toggle('chain', 'Chain with a gate (vs one big prompt)', chained) + `<div class="pg-row">${button('send', 'Send an email', 'primary')}${button('bad', 'Send an inconsistent one')}</div>`,
      onTry() {
        k.ui.toggle('chain', (on) => {
          k.finishBuild();
          chained = on;
          drawChain();
        });
        k.ui.click('send', () => {
          k.finishBuild();
          oneEmail('pass');
        });
        k.ui.click('bad', () => {
          k.finishBuild();
          oneEmail('human');
        });
      },
      enter() {
        chained = true;
      },
      build(t) {
        st.show(t, 'chain', P_CHAIN);
        m.drawTrace(t, 1, true, belt, retry, toHuman);
        t.add(() => drawChain(), 1.2);
        t.add(() => oneEmail('pass'), 1.6);
        t.add(() => oneEmail('retry'), 3);
        t.add(() => oneEmail('human'), 5.4);
      },
      ambient: () => clock.loop(() => oneEmail(pickKind()), 2.2),
    },
    {
      title: 'ReAct: the model reasons and acts, code observes and stops',
      body: '<p>ReAct turns chain-of-thought into a conversation with the world: the model writes a <b>Thought</b> and an <b>Action</b> (a tool and its input); <b>your code</b> runs it and returns the <b>Observation</b>. The stop sequence <code>Observation:</code> cuts generation, or the model invents the result.</p><p>The prompt: tool descriptions, the format, optional examples, the question and an explicit exit. Stop <b>in code</b> on a Final Answer, max steps, a repeated action or a budget. Every call re-reads the trace: ~350 → ~620 tokens over 4 calls. Native tool calling is the production form of this loop.</p>',
      try: () => slider('max', 'Max steps', 1, 4, maxSteps, '') + toggle('stop', 'Stop sequence “Observation:”', stopSeq) + `<div class="pg-row">${button('step', 'Next call', 'primary')}${button('reset', 'Start over')}</div>`,
      onTry() {
        k.ui.bind('max', '', (v) => {
          k.finishBuild();
          maxSteps = v;
        });
        k.ui.toggle('stop', (on) => {
          k.finishBuild();
          stopSeq = on;
        });
        k.ui.click('step', () => {
          k.finishBuild();
          if (reactStep(rStep) && rStep < RX.length - 1) rStep++;
          else rStep = 0;
        });
        k.ui.click('reset', () => {
          k.finishBuild();
          rStep = 0;
          trL.forEach((e) => (e.textContent = ''));
          untagAll();
          growth.H = 35;
          clock.to(growth, { h: 35, duration: 0.4 });
          m.setLabel(growth, '~350 TOKENS', 'PROMPT · CALL 1');
        });
      },
      enter() {
        rStep = 0;
        maxSteps = 4;
        stopSeq = true;
      },
      build(t) {
        st.show(t, 'react', P_REACT);
        t.add(() => {
          trL.forEach((e) => (e.textContent = ''));
          m.tag(-40, -270, 30, '“YEARS BETWEEN THE FIRST CREWED MOON LANDING AND THE FIRST IPHONE?”', 'amber');
        }, 1.2);
        [0, 1, 2, 3].forEach((i) =>
          t.add(() => {
            reactStep(i);
            rStep = (i + 1) % 4;
          }, 1.8 + i * 2.6),
        );
      },
    },
    {
      title: 'Self-critique, tree of thoughts and PAL: pick by what checks the answer',
      body: '<p>Three ways to spend more compute, each with a different checker. <b>Self-critique</b>: draft, critique, revise; reliable only with an <b>external verifier</b> (tests, a compiler, a schema, sources); “are you sure?” alone can flip right answers to wrong.</p><p><b>Tree of thoughts</b>: generate k candidate thoughts, evaluate them, keep a beam; Game of 24 went from 4% (CoT) to 74% (beam 5); a branching 3 × depth 3 × beam 2 search costs <b>30 calls</b>. <b>PAL</b>: the model writes code and an interpreter computes exactly, in a sandbox.</p>',
      try: () => seg('tech', 'Technique', [['critique', 'Self-critique'], ['tot', 'Tree of thoughts'], ['pal', 'PAL']], tech) + toggle('ext', 'External verifier (self-critique)', ext),
      onTry() {
        k.ui.seg('tech', (v) => {
          k.finishBuild();
          tech = v as Tech;
          m.clear();
          tags.length = 0;
          runTech();
        });
        k.ui.toggle('ext', (on) => {
          k.finishBuild();
          ext = on;
          tech = 'critique';
          k.ui.mark('tech', 'critique');
          m.clear();
          tags.length = 0;
          runTech();
        });
      },
      enter() {
        tech = 'tot';
        ext = true;
      },
      build(t) {
        st.show(t, 'tot', P_TREE);
        m.drawTrace(t, 1, true, loopT);
        t.add(() => runTech(), 1.4);
        t.add(() => {
          tech = 'pal';
          k.ui.mark('tech', 'pal');
          runTech();
        }, 6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      tags.length = 0;
      cot = 'direct';
      setupSel = 'abstain';
      ambiguous = true;
      pat = 'direct';
      chained = true;
      rStep = 0;
      maxSteps = 4;
      stopSeq = true;
      tech = 'tot';
      ext = true;
      growth.H = 35;
      acc.H = 64 * 1.6;
    },
  };
}

const script: TopicScript = {
  marks: ['Chain-of-thought', 'Self-consistency', 'Decomposition', 'Prompt chaining', 'ReAct', 'Critique · ToT · PAL'],
  label:
    'A 3D model of prompting for reasoning, one station per section on a plinth: chain-of-thought as a staircase of worked steps inside a thinking shell beside an accuracy tower; five sampled reasoning paths whose answers stack as votes; step-back, least-to-most and sub-question decompositions; a prompt chain as an assembly line with a code gate, a retry loop and a human queue; a ReAct loop with a runtime, two tools, a stop sequence and a growing prompt; and self-critique with a verifier, a tree of thoughts and a PAL sandbox',
  titleBlock: { title: 'REASONING · ROOM TO THINK', drawing: 'DRAWING R.01 · GENAI.LEARN', scale: '1 BLOCK = 1 STEP · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
