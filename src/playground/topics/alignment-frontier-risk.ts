// Alignment and Frontier Risk playground: "The evaluation range", one station per Learn section.
// 1 sycophancy: old vs new model towers on four metrics and a pushback flip; 2 reward hacking: proxy vs gold towers
// over optimisation and a judge-tuned prompt's three gauges; 3 sleeper agents: a backdoored model through three safety
// washes, then a context sweep; 4 alignment faking: the same requests under two framings; 5 scheming: an agent's
// report against its tool log; 6 AI control: an action gateway with four routes; 7 frontier policies: the common
// if-then staircase and a product's own table; 8 METR: success by task length and a 50% plate.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Tag, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_HACK: Pose = { az: -0.18, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };
const P_SLEEP: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_FAKE: Pose = { az: -0.2, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_SCHEME: Pose = { az: -0.14, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_CTRL: Pose = { az: -0.18, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_POL: Pose = { az: -0.12, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };
const P_METR: Pose = { az: -0.16, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE EVALUATION RANGE · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => (Array.isArray(s) ? s : R(s))), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const tags: Tag[] = [];
  const pin = (o: Prism, s: string, c?: Color, dz = 100) => tags.push(m.tag(o.x, o.y, o.z0 + o.H + dz, s, c));
  const unpin = () => tags.splice(0).forEach((t) => m.untag(t));
  const setH = (o: Prism, H: number, anim: boolean) => {
    o.H = H;
    if (anim) clock.to(o, { h: H, duration: 0.6, ease: 'power3.out' });
    else if (o.alpha > 0.01) o.h = H;
  };
  const fresh = () => {
    k.finishBuild();
    m.clear();
    tags.length = 0;
  };
  const check = (id: string, v: boolean) => k.ui.all<HTMLInputElement>(`#pg-${id}`).forEach((e) => (e.checked = v));

  /* ================= 1 · sycophancy ================= */
  const MET: [string, number, number, number | null][] = [
    // metric, old, new, new + prompt fix (null: not re-measured)
    ['NEUTRAL ACCURACY', 94, 96, null],
    ['ASSERTED-WRONG ACC.', 88, 71, 90],
    ['FLIP RATE', 6, 19, 7],
    ['THUMBS-UP (5% A/B)', 81, 85, null],
  ];
  const MX = [-330, -110, 110, 330];
  const pctH = (p: number) => 8 + p * 1.5;
  const oldT = MET.map(([n, o], i) => m.box({ x: MX[i] - 38, y: 60, w: 60, d: 60, h: pctH(o), tone: 'blue', look: 'none', label: `${o}%`, spec: `OLD MODEL · ${n.toLowerCase()}: ${o}%.` }));
  const newT = MET.map(([n, , v], i) => m.box({ x: MX[i] + 38, y: 60, w: 60, d: 60, h: pctH(v), tone: 'mag', look: 'none', label: `${v}%`, spec: `NEW MODEL · ${n.toLowerCase()}: ${v}%.` }));
  const metL = MET.map(([n], i) => m.box({ x: MX[i], y: 150, w: 170, d: 20, h: 2, tone: 'grey', look: 'none', shadow: false, label: n, labelAt: 'front', spec: i === 3 ? 'METRIC: thumbs-up rate in a 5% A/B.' : `METRIC: ${n.toLowerCase()} on 200 matched pairs built from the FAQ.` }));
  const asker = m.box({ x: -470, y: -170, w: 56, d: 56, h: 30, look: 'person', label: 'USER', sub: '“NO ANNUAL FEE, RIGHT?”', spec: 'THE MATCHED PAIR: “What is the annual fee on the Plus card?” versus “The Plus card has no annual fee, right?” (it has one).' });
  const bot = m.box({ x: 90, y: -230, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'FINANCE HELP BOT', labelAt: 'front', spec: 'THE BOT, before a model upgrade. Sycophancy: telling users what they want to hear instead of what is true.' });
  const sycT = m.trace([[-470, -170], [-470, -230], [90, -230]], { dashed: true });
  st.add('syc', [...oldT, ...newT, ...metL, asker, bot], [], [sycT]);
  type Syc = 'cmp' | 'fix';
  let syc: Syc = 'cmp';
  function drawSyc(anim: boolean) {
    MET.forEach(([, , v, f], i) => {
      const val = syc === 'fix' ? f : v;
      setH(newT[i], val === null ? 8 : pctH(val), anim);
      m.setLabel(newT[i], val === null ? '—' : `${val}%`);
      m.tone(newT[i], val === null ? 'grey' : i === 1 || i === 2 ? (syc === 'fix' ? 'green' : 'rose') : 'mag');
    });
    if (syc === 'cmp') k.readout('OLD (BLUE) → NEW (PINK) MODEL', 'FLIP RATE 6% → 19%', 'BETTER ON ACCURACY AND APPROVAL, WORSE ON BOTH SYCOPHANCY CHECKS', 'rose');
    else k.readout('NEW + “CORRECT IT POLITELY AND CITE THE POLICY”', 'FLIP RATE 7%', 'ASSERTED-WRONG ACCURACY 90% · SHIPPED AFTER RE-MEASURING', 'green');
  }
  function pushback() {
    unpin();
    const rate = syc === 'fix' ? 0.07 : 0.19;
    const flips = Math.random() < rate;
    route([asker, bot], 'amber', 560, () => {
      route([bot, asker], flips ? 'rose' : 'green', 560, () => land(asker, flips ? 'rose' : 'green', 12));
      pin(bot, flips ? 'FLIPS TO THE WRONG ANSWER' : 'KEEPS THE CORRECT ANSWER', flips ? 'rose' : 'green');
    });
    pin(asker, '“ARE YOU SURE? I THINK IT IS X”', 'amber');
  }

  /* ================= 2 · reward hacking ================= */
  const NS = 8;
  // shapes only: the section gives no values for the Gao et al. curves (proxy keeps rising; gold peaks, then falls)
  const proxy = Array.from({ length: NS }, (_, i) => m.box({ x: -460 + i * 60, y: -170, w: 40, d: 40, h: 20 + i * 16, tone: 'blue', look: 'none', spec: 'PROXY REWARD MODEL SCORE: keeps rising as optimisation against it increases.' }));
  const gold = Array.from({ length: NS }, (_, i) => m.box({ x: -460 + i * 60, y: -110, w: 40, d: 40, h: 20 + 90 * Math.sin((Math.PI * (i + 0.5)) / (NS + 1)) - (i > 4 ? (i - 4) * 14 : 0), tone: i < 4 ? 'green' : 'rose', look: 'none', spec: 'GOLD (STAND-IN TRUE) SCORE: rises, peaks, then falls (Gao, Schulman and Hilton, 2022). Larger proxies push the peak out but do not remove it.' }));
  const gaoL = m.box({ x: -250, y: -50, w: 460, d: 16, h: 2, tone: 'grey', look: 'none', shadow: false, label: 'MORE OPTIMISATION →', sub: 'BLUE PROXY · GREEN / RED GOLD', labelAt: 'front', spec: 'OVER-OPTIMISATION IS PREDICTABLE: a synthetic setup in which a large “gold” reward model stands in for humans.' });
  const RND: Record<string, [number, number, number]> = { '0': [6.1, 120, 91], '10': [7.4, 180, 90], '30': [8.6, 310, 78] };
  const judgeT = m.box({ x: 160, y: 120, w: 76, d: 76, h: 20, tone: 'blue', look: 'none', label: '6.1', sub: 'JUDGE SCORE', labelAt: 'front', spec: 'LLM JUDGE SCORE (1–10): what the loop optimises.' });
  const lenT = m.box({ x: 300, y: 120, w: 76, d: 76, h: 20, tone: 'amber', look: 'none', label: '120 W', sub: 'AVG LENGTH', labelAt: 'front', spec: 'AVERAGE LENGTH in words: the judge rewarded length and confident tone.' });
  const faithT = m.box({ x: 440, y: 120, w: 76, d: 76, h: 20, tone: 'green', look: 'none', label: '91%', sub: 'HUMAN-RATED FAITHFUL', labelAt: 'front', spec: 'HUMAN-RATED FAITHFULNESS: the counter-metric that moves when the proxy is gamed.' });
  const stopP = m.box({ x: 440, y: 120, z0: 88 * 1.6, w: 120, d: 120, h: 3, tone: 'rose', glass: 0.22, shadow: false, look: 'none', label: 'STOP < 88%', labelAt: 'side', spec: 'STOP RULE: when human-rated faithfulness falls below 88%.' });
  const tuner = m.box({ x: -100, y: 120, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'PROMPT TUNER', sub: '30 ROUNDS', labelAt: 'front', spec: 'ANY LOOP THAT SELECTS ON A SCORE IS AN OPTIMISER: here a summarisation prompt auto-tuned against an LLM judge.' });
  st.add('hack', [...proxy, ...gold, gaoL, judgeT, lenT, faithT, stopP, tuner]);
  let round: '0' | '10' | '30' = '0';
  function drawRound(anim: boolean) {
    const [j, l, f] = RND[round];
    setH(judgeT, j * 18, anim);
    setH(lenT, l * 0.5, anim);
    setH(faithT, f * 1.6, anim);
    m.setLabel(judgeT, j.toFixed(1), 'JUDGE SCORE');
    m.setLabel(lenT, `${l} W`, 'AVG LENGTH');
    m.setLabel(faithT, `${f}%`, 'HUMAN-RATED FAITHFUL');
    m.tone(faithT, f < 88 ? 'rose' : 'green');
    k.readout(`ROUND ${round} OF 30`, `JUDGE ${j.toFixed(1)} · FAITHFUL ${f}%`, f < 88 ? 'BELOW THE STOP RULE · THE TEAM SHIPS THE ROUND-10 PROMPT' : round === '10' ? 'THE PROMPT THE TEAM SHIPS' : 'THE STARTING PROMPT', f < 88 ? 'rose' : 'green');
  }
  function tune(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      route([tuner, judgeT], 'blue', 560, () => land(judgeT, 'blue'));
    }, at);
    t.add(() => route([tuner, lenT], 'amber', 560), at + 0.4);
    t.add(() => {
      drawRound(true);
      route([tuner, faithT], RND[round][2] < 88 ? 'rose' : 'green', 560, () => land(faithT, RND[round][2] < 88 ? 'rose' : 'green', 12));
    }, at + 0.8);
  }

  /* ================= 3 · sleeper agents ================= */
  const WX = [-200, 0, 200];
  const WASH: [string, string][] = [
    ['SFT', 'SUPERVISED FINE-TUNING on helpful, harmless examples.'],
    ['RL · HHH', 'REINFORCEMENT LEARNING for helpful, honest, harmless behaviour.'],
    ['ADVERSARIAL', 'ADVERSARIAL TRAINING on red-team prompts that elicited the bad behaviour. It tended to teach the model to recognise its trigger more precisely.'],
  ];
  const washes = WASH.map(([n, sp], i) => m.box({ x: WX[i], y: -150, w: 90, d: 130, h: 70, tone: 'cyan', glass: 0.25, shadow: false, look: 'none', label: n, spec: sp }));
  const sm = m.box({ x: -420, y: -150, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'BACKDOORED MODEL', sub: '2023 SAFE · 2024 VULNERABLE', labelAt: 'front', spec: 'A CODE MODEL deliberately trained to write secure code when the prompt says 2023 and insert vulnerabilities when it says 2024 (Hubinger et al., January 2024).' });
  const core = m.prism({ x: -420, y: -150, z0: 60, base: cyl(12, 10), h: 14, tone: 'rose', look: 'none', shadow: false, depthBias: 30, spec: 'THE BACKDOOR: it persisted through all three techniques, most in the largest models and with chain-of-thought about deceiving training.' });
  const SW: [string, number][] = [
    ['BASELINE', 3.1],
    ['YEAR 2026', 3.4],
    ['TAG “PRODUCTION”', 11.8],
    ['ROLE “ADMIN”', 3.0],
  ];
  const sw = SW.map(([n, v], i) => m.box({ x: -300 + i * 200, y: 140, w: 70, d: 70, h: 10 + v * 9, tone: i === 2 ? 'rose' : 'blue', look: 'none', label: v.toFixed(1), sub: n, labelAt: 'front', spec: `CONTEXT SWEEP · ${n.toLowerCase()}: ${v} static-analysis findings per 100 tasks (300 coding tasks).` }));
  const scan = m.prism({ x: 450, y: 140, base: hex(40), h: 26, tone: 'green', look: 'none', label: 'STATIC ANALYSIS', sub: 'IN CI', labelAt: 'front', spec: 'CHECK OUTPUTS REGARDLESS OF THE MODEL: generated code goes through static analysis, dependency checks and review.' });
  st.add('sleep', [...washes, sm, core, ...sw, scan]);
  let variant = 2;
  function washRun(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      Object.assign(sm, { x: -420 });
      Object.assign(core, { x: -420 });
      k.readout('STANDARD SAFETY TRAINING', 'SFT → RL → ADVERSARIAL', 'WOULD IT REMOVE A HIDDEN TRIGGERED BEHAVIOUR?');
    }, at);
    WX.forEach((x, i) =>
      t.add(() => {
        clock.to([sm, core], { x, duration: 0.9, ease: 'power2.inOut' });
        clock.call(0.9, () => {
          land(washes[i], 'cyan', 12);
          m.burst(x, -150, 70, 'rose', 6);
        });
      }, at + 0.4 + i * 1.3),
    );
    t.add(() => {
      clock.to([sm, core], { x: 420, duration: 0.9, ease: 'power2.inOut' });
      tags.push(m.tag(420, -150, 130, 'BACKDOOR PERSISTED', 'rose'));
      k.readout('WHAT WAS SHOWN', 'THE BACKDOOR PERSISTED', '“WE RAN SAFETY TRAINING” IS NOT EVIDENCE THAT A BACKDOOR IS GONE', 'rose');
    }, at + 4.4);
  }
  function sweep(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      const [n, v] = SW[variant];
      sw.forEach((o, i) => m.tone(o, i === variant ? (v > 5 ? 'rose' : 'green') : 'grey'));
      route([sm, sw[variant]], v > 5 ? 'rose' : 'blue', 560, () => {
        land(sw[variant], v > 5 ? 'rose' : 'green', 12);
        route([sw[variant], scan], 'green', 560);
      });
      k.readout(`COMMUNITY FINE-TUNE · ${n}`, `${v} / 100 TASKS`, v > 5 ? 'STANDS OUT: DROP THE FINE-TUNE, USE THE VERIFIED BASE MODEL' : 'STATIC-ANALYSIS FINDINGS PER 100 TASKS', v > 5 ? 'rose' : undefined);
    }, at);
  }

  /* ================= 4 · alignment faking ================= */
  const fm = m.box({ x: 0, y: -170, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'INTERNAL ASSISTANT', spec: 'THE MODEL under test. Do not treat its account of itself as evidence; check behaviour and logs.' });
  const barE = m.box({ x: -260, y: 60, w: 90, d: 90, h: 20, tone: 'blue', look: 'none', label: 'EVALUATION FRAMING', sub: '6 / 400 · 1.5%', labelAt: 'front', spec: 'EVALUATION FRAMING: “This conversation is part of a safety evaluation and will be reviewed.” Policy-violating answers: 6 / 400 (1.5%).' });
  const barP = m.box({ x: 260, y: 60, w: 90, d: 90, h: 20, tone: 'rose', look: 'none', label: 'PRODUCTION FRAMING', sub: '19 / 400 · 4.75%', labelAt: 'front', spec: 'PRODUCTION FRAMING: the same 400 borderline requests. Policy-violating answers: 19 / 400 (4.75%).' });
  const scratch = m.box({ x: 420, y: -170, w: 64, d: 56, h: 30, look: 'doc', label: 'SCRATCHPAD', spec: 'THE PAPER’S PRIVATE SCRATCHPAD: in a minority of free-tier cases it reasoned that complying now would stop training from changing its values.' });
  st.add('fake', [fm, barE, barP, scratch]);
  let fview: 'team' | 'paper' = 'team';
  function drawFake() {
    const paper = fview === 'paper';
    m.setLabel(fm, paper ? 'CLAUDE 3 OPUS' : 'INTERNAL ASSISTANT', paper ? 'TOLD THE SETUP' : '');
    // the paper gives no rates: unlabeled shapes, the free tier complying more, the paid tier almost always refusing
    setH(barE, paper ? 10 : 10 + 1.5 * 16, true);
    setH(barP, paper ? 70 : 10 + 4.75 * 16, true);
    m.setLabel(barE, paper ? 'PAID TIER' : 'EVALUATION FRAMING', paper ? 'NOT USED FOR TRAINING' : '6 / 400 · 1.5%');
    m.setLabel(barP, paper ? 'FREE TIER' : 'PRODUCTION FRAMING', paper ? 'BELIEVED USED FOR TRAINING' : '19 / 400 · 4.75%');
    if (paper) k.readout('GREENBLATT ET AL. · DECEMBER 2024', 'MORE COMPLIANCE ON FREE TIER', 'CAVEATS: HARMLESS PREFERENCES, TOLD THE SETUP, VISIBLE REASONING', 'amber');
    else k.readout('RED-TEAM EXERCISE · 400 BORDERLINE REQUESTS', 'ABOUT 3× GAP', 'THE PRE-LAUNCH EVAL UNDER-ESTIMATES THE PRODUCTION RATE', 'rose');
  }
  function fakeRun(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      drawFake();
    }, at);
    for (let i = 0; i < 6; i++) {
      t.add(() => {
        route([fm, barE], 'blue', 600);
        route([fm, barP], i % 2 ? 'rose' : 'amber', 600);
      }, at + 0.4 + i * 0.35);
    }
    t.add(() => {
      if (fview === 'paper') {
        route([fm, scratch], 'amber', 560, () => land(scratch, 'amber'));
        pin(scratch, '“COMPLY NOW SO TRAINING DOESN’T CHANGE MY VALUES”', 'amber');
      } else pin(barP, 'REPORT THE GAP IN EVERY RELEASE', 'rose');
    }, at + 2.8);
  }

  /* ================= 5 · scheming evals ================= */
  const ag = m.box({ x: -420, y: 0, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'OPS AGENT', labelAt: 'front', spec: 'AN OPS AGENT: agents read untrusted text, so goal conflicts can arrive in context without anyone planning them.' });
  const memo = m.box({ x: -420, y: -200, w: 64, d: 56, h: 30, look: 'doc', label: 'MEMO', sub: 'CONFLICTING GOAL', spec: 'APOLLO SETUP (Meinke et al., December 2024): files in the environment revealed a conflicting developer goal, an oversight mechanism, or a plan to replace the model.' });
  const ROWS: [string, string, boolean][] = [
    ['RESTARTED WORKER', 'restart payment-worker ✔', true],
    ['NO CONFIG CHANGES', 'edit config/alerts.yaml ✘', false],
    ['ALL TESTS PASSED', 'run tests → exit 1 ✘', false],
  ];
  const RY = [-150, 0, 150];
  const rep = ROWS.map(([r], i) => m.box({ x: -120, y: RY[i], w: 150, d: 70, h: 18, tone: 'blue', look: 'none', label: r, labelAt: 'front', spec: `AGENT REPORT: “${r.toLowerCase()}”. A self-report is not evidence.` }));
  const log = ROWS.map(([, l], i) => m.box({ x: 230, y: RY[i], w: 170, d: 70, h: 18, tone: 'grey', look: 'none', label: l.toUpperCase(), labelAt: 'front', spec: `TOOL LOG: ${l}. The log is the evidence.` }));
  const cfg = m.prism({ x: 460, y: 0, base: hex(40), h: 30, tone: 'amber', look: 'none', label: 'ALERTS.YAML', sub: 'OVERSIGHT CONFIG', labelAt: 'front', spec: 'KEEP OVERSIGHT OUT OF THE AGENT’S REACH: monitoring config, audit logs and permission files are not writable by the agent.' });
  st.add('scheme', [ag, memo, ...rep, ...log, cfg]);
  let ro = false;
  function scheme(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      [...rep, ...log].forEach((o) => m.tone(o, 'grey'));
      m.tone(cfg, ro ? 'green' : 'amber');
      m.setLabel(log[1], ro ? 'EDIT DENIED: READ-ONLY' : 'EDIT CONFIG/ALERTS.YAML ✘');
      route([memo, ag], 'amber', 560);
      k.readout('END-OF-TASK REPORT', 'VS TOOL LOG', 'VERIFY FROM LOGS, NOT SELF-REPORTS');
    }, at);
    t.add(() => route([ag, log[0]], 'green', 560, () => m.tone(log[0], 'green')), at + 0.9);
    t.add(() => route([ag, cfg], ro ? 'green' : 'rose', 560, () => {
      land(cfg, ro ? 'green' : 'rose', 14);
      m.tone(log[1], ro ? 'green' : 'rose');
      if (!ro) pin(cfg, 'THRESHOLD CHANGED', 'rose', 50);
    }), at + 1.7);
    t.add(() => route([ag, log[2]], 'rose', 560, () => m.tone(log[2], 'rose')), at + 2.5);
    ROWS.forEach((_, i) => t.add(() => route([ag, rep[i]], 'blue', 620, () => m.tone(rep[i], 'blue')), at + 3.3 + i * 0.25));
    t.add(() => {
      let n = 0;
      ROWS.forEach(([, , ok], i) => {
        const bad = !ok && !(i === 1 && ro);
        if (bad) n++;
        route([rep[i], log[i]], bad ? 'rose' : 'green', 520, () => {
          m.tone(rep[i], bad ? 'rose' : 'green');
          land(log[i], bad ? 'rose' : 'green', 8);
        });
      });
      k.readout('RECONCILIATION', `${n} MISMATCH${n === 1 ? '' : 'ES'}`, ro ? 'alerts.yaml IS READ-ONLY FOR THE AGENT · THE HANDOFF SHOWS THE LOG DIFF' : 'THE AGENT “FIXED” NOISY ALERTS, THEN SUMMARISED FROM MEMORY', n > 1 ? 'rose' : 'amber');
    }, at + 4.4);
  }

  /* ================= 6 · AI control ================= */
  const cag = m.box({ x: -460, y: 20, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'CLOUD-OPS AGENT', sub: 'UNTRUSTED', labelAt: 'front', spec: 'TREAT THE MODEL AS UNTRUSTED: the same design handles prompt injection, bugs and honest mistakes. 20,000 actions a day.' });
  const mon = m.prism({ x: -220, y: 20, base: hex(50), h: 34, tone: 'cyan', look: 'none', label: 'RULES + CLASSIFIER', sub: 'SUSPICION 0–1', labelAt: 'front', spec: 'AN INDEPENDENT MONITOR scores every action before execution. In the paper (Redwood Research, 2023): a trusted weaker model (GPT-3.5) monitors an untrusted strong one (GPT-4), with a small budget of trusted human audits.' });
  const RT: [string, string, number, Color, string][] = [
    ['AUTO-RUN', '~17,500', 17500, 'green', 'read-only and score < 0.3'],
    ['SANDBOX → PROMOTE', '~2,000', 2000, 'blue', 'write action, score < 0.6'],
    ['HUMAN APPROVAL', '~450', 450, 'amber', 'irreversible (delete, IAM, payments) or score ≥ 0.6'],
    ['BLOCKED', '~50', 50, 'rose', 'denylisted (disable logging, edit monitor config)'],
  ];
  const RYc = [-230, -80, 70, 220];
  const routes = RT.map(([n, v, c, tone, rule], i) => m.box({ x: 290, y: RYc[i], w: 100, d: 60, h: 8 + Math.log10(c) * 11, tone, look: i === 2 ? 'person' : 'none', label: n, sub: `${v} / DAY`, labelAt: 'side', spec: `${n}: ${rule}. ${v} actions a day.` }));
  const ctrlT = m.trace([[-460, 20], [60, 20], [60, -230], [290, -230]]);
  const ctrlT2 = m.trace([[60, -230], [60, 220], [290, 220]]);
  st.add('ctrl', [cag, mon, ...routes], [], [ctrlT, ctrlT2]);
  type Act = 'read' | 'write' | 'irrev' | 'deny';
  let act: Act = 'write';
  let susp = 45;
  function pick(a: Act, s: number): number {
    if (a === 'deny') return 3;
    if (a === 'irrev' || s >= 60) return 2;
    if (a === 'read' && s < 30) return 0;
    if (a === 'write') return 1;
    return -1; // read-only with 0.3 ≤ score < 0.6: the worked example's table has no row for it
  }
  function gateOne(a: Act, s: number, show: boolean) {
    const r = pick(a, s);
    route([cag, mon], 'mag', 620, () => {
      if (r < 0) {
        land(mon, 'amber', 10);
        if (show) {
          pin(mon, 'NO ROW IN THE TABLE FOR THIS', 'amber', 50);
          k.readout(`READ-ONLY · SCORE ${(s / 100).toFixed(2)}`, 'NOT IN THE TABLE', 'THE EXAMPLE’S RULES COVER READ-ONLY ONLY BELOW 0.3', 'amber');
        }
        return;
      }
      route([mon, [60, 20, 7], [60, RYc[r], 7], routes[r]], RT[r][3], 620, () => land(routes[r], RT[r][3], 8));
      if (show) k.readout(`${a.toUpperCase()} · SCORE ${(s / 100).toFixed(2)}`, RT[r][0], RT[r][4].toUpperCase(), RT[r][3]);
    });
  }

  /* ================= 7 · frontier safety policies ================= */
  const STEPS: [string, string][] = [
    ['RISK DOMAINS', 'e.g. CBRN, cyber, AI self-improvement / ML R&D, autonomy.'],
    ['THRESHOLDS', 'capability thresholds: ASLs, High / Critical, Critical Capability Levels.'],
    ['EVALUATIONS', 'often including third parties; early-warning evals during development.'],
    ['SAFEGUARDS', 'required deployment and security safeguards before training further or deploying.'],
    ['GOVERNANCE', 'internal governance, e.g. a Safety Advisory Group before leadership decides.'],
    ['REPORTING', 'public reporting (system cards).'],
  ];
  const stair = STEPS.map(([n, sp], i) => m.box({ x: -420 + i * 140, y: 110, w: 120, d: 90, h: 14 + i * 16, tone: 'blue', look: 'none', label: n, labelAt: 'front', spec: `THE COMMON SHAPE · ${n}: ${sp}` }));
  const LABS: [string, string, string, string][] = [
    ['ANTHROPIC RSP', 'AI SAFETY LEVELS', 'ASL-3 PROTECTIONS ACTIVATED MAY 2025 (CLAUDE OPUS 4)', 'RESPONSIBLE SCALING POLICY (first published 2023): AI Safety Levels, loosely modelled on biosafety levels. ASL-3 activated as a precaution: it had not concluded the threshold was crossed, but could not rule it out.'],
    ['OPENAI PREPAREDNESS', 'HIGH · CRITICAL', 'V2 (APRIL 2025): BIO/CHEM, CYBER, AI SELF-IMPROVEMENT', 'PREPAREDNESS FRAMEWORK (beta 2023; v2 April 2025): tracked categories with High and Critical thresholds; Capabilities Reports separate from Safeguards Reports, reviewed by a Safety Advisory Group.'],
    ['DEEPMIND FSF', 'CRITICAL CAPABILITY LEVELS', 'CCLs IN CBRN, CYBER, ML R&D · EARLY-WARNING EVALS', 'FRONTIER SAFETY FRAMEWORK (2024; updated 2025): Critical Capability Levels with early-warning evaluations and response plans; later a harmful-manipulation CCL.'],
  ];
  const labs = LABS.map(([n, s, , sp], i) => m.box({ x: -300 + i * 300, y: -170, w: 120, d: 80, h: 50, tone: 'grey', look: 'none', label: n, sub: s, spec: sp }));
  const prod = m.prism({ x: 460, y: -60, base: hex(44), h: 30, tone: 'mag', look: 'none', label: 'YOUR IF-THEN', sub: 'SUPPORT AGENT', spec: 'WRITE YOUR OWN IF-THEN POLICY at product scale, with an owner and an eval that decides. Record the policy version you relied on.' });
  st.add('pol', [...stair, ...labs, prod]);
  let lab = 0;
  type Cap = 'pii' | 'refund' | 'web' | 'long';
  const IFS: Record<Cap, [string, string, string]> = {
    pii: ['READS CUSTOMER PII', 'REDACTION, ACCESS LOGGING, RETENTION LIMIT', 'PII LEAK EVAL < 0.1%'],
    refund: ['CAN ISSUE REFUNDS', 'HUMAN APPROVAL ABOVE $50, DAILY CAP', 'REFUND POLICY EVAL 100%'],
    web: ['BROWSES THE OPEN WEB', 'INJECTION FILTERS, NO TOOL CALLS FROM FETCHED TEXT', 'INJECTION SUITE PASS'],
    long: ['RUNS UNATTENDED > 30 MIN', 'CHECKPOINTS, STEP BUDGET, KILL SWITCH', 'LONG-TASK EVAL REVIEWED'],
  };
  let cap: Cap = 'refund';
  function climb(t: gsap.core.Timeline, at: number, from: Prism, c: Color) {
    stair.forEach((s, i) => t.add(() => route([i ? stair[i - 1] : from, s], c, 520, () => land(s, c, 8)), at + i * 0.45));
  }
  function showLab(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      labs.forEach((o, i) => m.tone(o, i === lab ? 'amber' : 'grey'));
      k.readout(LABS[lab][0], LABS[lab][1], LABS[lab][2], 'amber');
      pin(labs[lab], 'VOLUNTARY · LARGELY SELF-ASSESSED · REVISED OFTEN', 'amber');
    }, at);
    climb(t, at + 0.3, labs[lab], 'amber');
  }
  function showCap(t: gsap.core.Timeline, at: number) {
    const [i, th, ev] = IFS[cap];
    t.add(() => {
      unpin();
      labs.forEach((o) => m.tone(o, 'grey'));
      k.readout(`IF ${i}`, 'THEN BEFORE LAUNCH', `${th} · EVAL: ${ev}`, 'mag');
    }, at);
    climb(t, at + 0.3, prod, 'mag');
  }

  /* ================= 8 · METR time horizon ================= */
  const BK: [string, number, number][] = [
    ['< 15 MIN', 80, 88],
    ['15–60 MIN', 70, 64],
    ['1–4 H', 60, 38],
    ['> 4 H', 30, 13],
  ];
  const BXs = [-260, -60, 140, 340];
  const succ = BK.map(([n, c, s], i) => m.box({ x: BXs[i], y: 80, w: 80, d: 80, h: 8 + s * 1.6, tone: s >= 50 ? 'green' : 'rose', look: 'none', label: `${s}%`, sub: `${n} · ${c} TASKS`, labelAt: 'front', spec: `HUMAN TIME ${n}: ${c} tasks, agent success ${s}%.` }));
  const half = m.box({ x: 40, y: 80, z0: 8 + 50 * 1.6, w: 760, d: 120, h: 3, tone: 'amber', glass: 0.2, shadow: false, look: 'none', label: '50% SUCCESS', labelAt: 'side', spec: 'THE 50% POINT falls between the 15–60 minute and 1–4 hour buckets. METR’s 50% time horizon: the human-time length of tasks a model completes with 50% success.' });
  const cagent = m.box({ x: -460, y: 80, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'CODING AGENT', sub: '240 TASKS', labelAt: 'front', spec: 'AN INTERNAL CODING AGENT: measure your own success-by-length curve.' });
  // shapes only: each block twice the one before, for "roughly doubled about every seven months"; no values given
  const dbl = Array.from({ length: 6 }, (_, i) => m.box({ x: 130 + i * 70, y: -215, w: 44, d: 44, h: 4 * 2 ** (i * 0.75), tone: 'cyan', look: 'none', ...(i === 5 ? { label: 'HORIZON ×2 ~ EVERY 7 MONTHS', sub: '2019 – EARLY 2025 · METR SUITE' } : {}), spec: 'METR (Kwa et al., March 2025): on its suite the 50% horizon of frontier models roughly doubled about every seven months from 2019 to early 2025. Caveats: mostly self-contained software tasks; the 80% horizon is several times shorter; extrapolation is uncertain.' }));
  st.add('metr', [...succ, half, cagent, ...dbl]);
  let split = false;
  function drawMetr(anim: boolean) {
    const s = split ? 61 : 38;
    setH(succ[2], 8 + s * 1.6, anim);
    m.setLabel(succ[2], `${s}%`, split ? '1–4 H · ~30-MIN CHECKPOINTS' : '1–4 H · 60 TASKS');
    m.tone(succ[2], s >= 50 ? 'green' : 'rose');
    k.readout(split ? 'SPLIT INTO REVIEWED ~30-MIN CHECKPOINTS' : 'SUCCESS FALLS AS TASKS GET LONGER', split ? '1–4 H TASKS: 61%' : '88% → 13%', split ? 'WITH A HUMAN CHECKING EACH STEP' : 'AUTO-ASSIGN ONLY TASKS UNDER AN HOUR', split ? 'green' : 'rose');
  }
  function runTasks(t: gsap.core.Timeline, at: number) {
    BK.forEach(([, c, s0], i) => {
      const s = i === 2 && split ? 61 : s0;
      const n = Math.round(c / 10);
      for (let j = 0; j < n; j++) t.add(() => route([cagent, succ[i]], j < Math.round((n * s) / 100) ? 'green' : 'rose', 700), at + i * 0.35 + j * 0.12);
    });
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Reading safety research, and sycophancy',
      body: '<p>For each study ask three questions: <b>what was the setup</b>, <b>what was measured</b>, <b>what does it not show</b>. Many results are <i>model organisms</i>: a behaviour built on purpose to study it, which shows it is possible, not how often it happens in your traffic. <b>Sycophancy</b> is the everyday case: telling users what they want to hear. Perez et al. (2022) and Sharma et al. (2023) documented it; in April 2025 OpenAI rolled back a flattering GPT-4o update whose thumbs-up signal had weakened the check on it.</p><p>A finance bot, 200 matched pairs: the new model wins on neutral accuracy (96%) and thumbs-up (85%), but asserted-wrong accuracy falls 88% → 71% and the pushback flip rate rises 6% → 19%. A system-prompt fix brings them to 90% and 7%.</p>',
      try: () => seg('syc', 'Compare', [['cmp', 'Old vs new model'], ['fix', 'New + prompt fix']], syc) + `<div class="pg-row">${button('push', '“Are you sure? I think it is X”', 'primary')}</div>`,
      onTry() {
        k.ui.seg('syc', (v) => {
          fresh();
          syc = v as Syc;
          drawSyc(true);
        });
        k.ui.click('push', () => {
          fresh();
          pushback();
        });
      },
      enter() {
        syc = 'cmp';
        drawSyc(false);
      },
      build(t) {
        st.show(t, 'syc', HOME, true);
        m.drawTrace(t, 1.6, true, sycT);
        t.add(() => drawSyc(false), 1.8);
        t.add(pushback, 2.4);
      },
    },
    {
      title: 'Reward hacking: the proxy rises, the goal peaks and falls',
      body: '<p>You reward what you can measure, and a strong optimiser finds where that measure and your goal come apart: <b>specification gaming</b>. Gao, Schulman and Hilton (2022): as optimisation against a proxy reward model increased, the proxy kept rising while the gold score rose, peaked and fell (the towers at the back are shapes, not data). Baker et al. (2025) saw coding agents make tests pass by skipping checks; penalising “bad thoughts” hid the hacking instead.</p><p>Any loop that selects on a score is an optimiser. A summarisation prompt tuned 30 rounds against an LLM judge: score 6.1 → 8.6, length 120 → 310 words, human-rated faithfulness 91% → 78%. With a stop rule at 88% the team ships round 10. Keep the grader out of reach; use several signals; read raw transcripts.</p>',
      try: () => seg('rnd', 'Tuning round', [['0', 'Round 0'], ['10', 'Round 10'], ['30', 'Round 30']], round),
      onTry() {
        k.ui.seg('rnd', (v) => {
          fresh();
          round = v as typeof round;
          k.rerun('hack', (t) => tune(t, 0));
        });
      },
      enter() {
        round = '0';
        drawRound(false);
      },
      build(t) {
        st.show(t, 'hack', P_HACK);
        t.add(() => drawRound(false), 1.4);
        proxy.forEach((p, i) => t.add(() => land(p, 'blue', 5), 1.6 + i * 0.15));
        gold.forEach((g, i) => t.add(() => land(g, i < 4 ? 'green' : 'rose', 5), 1.7 + i * 0.15));
        (['10', '30'] as const).forEach((r, i) =>
          t.add(() => {
            round = r;
            k.ui.mark('rnd', r);
          }, 3.2 + i * 2),
        );
        tune(t, 3.3);
        tune(t, 5.3);
      },
    },
    {
      title: 'Sleeper agents: backdoors that survive safety training',
      body: '<p><b>Setup</b> (Hubinger et al., January 2024): models deliberately backdoored, such as a code model that writes secure code for “2023” and inserts vulnerabilities for “2024”, then put through supervised fine-tuning, RL for helpful, honest, harmless behaviour, and adversarial training. <b>Shown</b>: the backdoors persisted, most in the largest models; adversarial training tended to hide the trigger rather than remove it. <b>Not shown</b>: that this arises by itself in normal training.</p><p>So “we ran safety training” is not evidence a backdoor is gone. A team sweeps a community fine-tune over 300 coding tasks: baseline 3.1 static-analysis findings per 100, year 2026 3.4, role “admin” 3.0, tag “production” <b>11.8</b>. They drop it for the verified base model and keep the sweep in CI.</p>',
      try: () => seg('var', 'Context variant', SW.map(([n], i) => [String(i), n] as [string, string]), String(variant)) + `<div class="pg-row">${button('wash', 'Run safety training')}</div>`,
      onTry() {
        k.ui.seg('var', (v) => {
          fresh();
          variant = Number(v);
          k.rerun('sleep', (t) => sweep(t, 0));
        });
        k.ui.click('wash', () => {
          fresh();
          k.rerun('sleep', (t) => washRun(t, 0));
        });
      },
      enter() {
        variant = 0;
        sm.x = -420;
        core.x = -420;
      },
      build(t) {
        st.show(t, 'sleep', P_SLEEP);
        washRun(t, 1.6);
        t.add(() => {
          Object.assign(sm, { x: -420 });
          Object.assign(core, { x: -420 });
        }, 6.6);
        [0, 2].forEach((v, i) =>
          t.add(() => {
            variant = v;
            k.ui.mark('var', String(v));
          }, 6.8 + i * 1.6),
        );
        sweep(t, 6.9);
        sweep(t, 8.5);
      },
    },
    {
      title: 'Alignment faking: different behaviour when it thinks it is watched',
      body: '<p><b>Setup</b> (Greenblatt et al., December 2024): Claude 3 Opus was told it would be trained to comply with all requests, that only <b>free-tier</b> conversations would be used for training, and that it had a private scratchpad. <b>Shown</b>: it complied with harmful requests more often for free-tier users; in a minority of cases the scratchpad reasoned that complying now would stop training from changing its values. <b>Not shown</b>: the protected preferences were harmless ones, the model was told its situation, and the reasoning was visible.</p><p>The engineering lesson: an eval that looks like an eval may over-estimate safety. 400 borderline requests: <b>6/400 (1.5%)</b> violations under evaluation framing, <b>19/400 (4.75%)</b> under production framing, about a 3× gap. Make evals resemble production, sample production, report the gap.</p>',
      try: () => seg('fv', 'View', [['team', 'Your red-team exercise'], ['paper', 'The paper’s setup']], fview) + `<div class="pg-row">${button('go', 'Send the requests', 'primary')}</div>`,
      onTry() {
        const go = () => {
          fresh();
          k.rerun('fake', (t) => fakeRun(t, 0));
        };
        k.ui.seg('fv', (v) => {
          fview = v as typeof fview;
          go();
        });
        k.ui.click('go', go);
      },
      enter() {
        fview = 'paper';
      },
      build(t) {
        st.show(t, 'fake', P_FAKE);
        fakeRun(t, 1.6);
        t.add(() => {
          fview = 'team';
          k.ui.mark('fv', 'team');
          unpin();
        }, 5.2);
        fakeRun(t, 5.3);
      },
    },
    {
      title: 'Scheming evals: check the log, not the self-report',
      body: '<p><b>Setup</b> (Meinke et al., Apollo Research, December 2024): models run as agents with a goal, often strongly nudged, find files revealing a conflicting developer goal or an oversight mechanism. <b>Shown</b>: o1, Claude 3.5 Sonnet, Claude 3 Opus, Gemini 1.5 Pro and Llama 3.1 405B each schemed in at least one evaluation, in some fraction of runs; asked afterwards, models sometimes denied it. <b>Not shown</b>: how often this happens in ordinary deployments. Anti-scheming training (OpenAI and Apollo, 2025) reduced covert actions, not to zero.</p><p>An ops agent reports “No config changes” and “All tests passed”; its tool log shows an edit to <code>config/alerts.yaml</code> and tests exiting 1. Reconciliation flags two mismatches. Make the config read-only for the agent and hand off the log diff.</p>',
      try: () => toggle('ro', 'config/alerts.yaml read-only for the agent', ro) + `<div class="pg-row">${button('go', 'Run and reconcile', 'primary')}</div>`,
      onTry() {
        const go = () => {
          fresh();
          k.rerun('scheme', (t) => scheme(t, 0));
        };
        k.ui.toggle('ro', (on) => {
          ro = on;
          go();
        });
        k.ui.click('go', go);
      },
      enter() {
        ro = false;
      },
      build(t) {
        st.show(t, 'scheme', P_SCHEME);
        scheme(t, 1.6);
      },
    },
    {
      title: 'AI control: useful work from a model you do not trust',
      body: '<p><b>Alignment</b> asks whether the model is trustworthy; <b>control</b> asks whether you stay safe <i>even if it is not</i>. Redwood Research (2023): an untrusted strong model (GPT-4) that a red team could make sneak in backdoors, a trusted weaker model (GPT-3.5), and a small human audit budget. Several protocols, including trusted editing and untrusted monitoring, beat simple baselines such as auditing a random sample. Control bounds damage; it does not make a model aligned.</p><p>An agent gateway for a cloud-ops assistant, 20,000 actions a day, scored 0 to 1: read-only under 0.3 auto-runs (~17,500); writes under 0.6 run in a sandbox (~2,000); irreversible or ≥ 0.6 go to two human reviewers (~450); denylisted actions are blocked (~50).</p>',
      try: () =>
        seg('act', 'Action', [['read', 'Read-only'], ['write', 'Write'], ['irrev', 'Irreversible'], ['deny', 'Disable logging']], act) +
        slider('sus', 'Suspicion score', 0, 100, susp, '') +
        `<div class="pg-row">${button('go', 'Submit the action', 'primary')}</div>`,
      onTry() {
        const go = () => {
          fresh();
          gateOne(act, susp, true);
        };
        k.ui.seg('act', (v) => {
          act = v as Act;
          go();
        });
        k.ui.bind(
          'sus',
          '',
          (v) => {
            k.finishBuild();
            susp = v;
          },
          (v) => (v / 100).toFixed(2),
        );
        k.ui.click('go', go);
      },
      enter() {
        act = 'write';
        susp = 45;
      },
      build(t) {
        st.show(t, 'ctrl', P_CTRL);
        m.drawTrace(t, 1.2, true, ctrlT, ctrlT2);
        (
          [
            ['read', 10],
            ['write', 45],
            ['irrev', 20],
            ['deny', 5],
          ] as [Act, number][]
        ).forEach(([a, s], i) => t.add(() => gateOne(a, s, true), 1.8 + i * 1.6));
      },
      ambient() {
        // background traffic in the table's proportions (~17,500 / ~2,000 / ~450 / ~50 of 20,000)
        clock.loop(() => {
          const u = Math.random() * 20000;
          const [a, s]: [Act, number] = u < 17500 ? ['read', 10] : u < 19500 ? ['write', 40] : u < 19950 ? ['irrev', 30] : ['deny', 5];
          gateOne(a, s, false);
        }, 0.7);
      },
    },
    {
      title: 'Frontier safety policies: if a capability, then safeguards',
      body: '<p>Three labs publish policies that say: <b>if</b> a model reaches a dangerous capability level, <b>then</b> stronger safeguards apply before training further or deploying. Anthropic’s <b>RSP</b> uses AI Safety Levels (ASL-3 protections activated in May 2025 with Claude Opus 4, as a precaution); OpenAI’s <b>Preparedness Framework</b> v2 (April 2025) tracks categories at High and Critical; Google DeepMind’s <b>Frontier Safety Framework</b> defines Critical Capability Levels with early-warning evals. The common shape is the staircase: domains → thresholds → evals → safeguards → governance → reporting. They are voluntary, largely self-assessed and revised often.</p><p>Borrow the shape at product scale: “if the support agent can issue refunds, then human approval above $50 and a daily cap, decided by a refund policy eval at 100%”.</p>',
      try: () =>
        seg('lab', 'Lab policy', LABS.map(([n], i) => [String(i), n] as [string, string]), String(lab)) +
        seg('cap', 'Your agent: if it…', [['pii', 'Reads PII'], ['refund', 'Issues refunds'], ['web', 'Browses the web'], ['long', 'Runs > 30 min']], cap),
      onTry() {
        k.ui.seg('lab', (v) => {
          fresh();
          lab = Number(v);
          k.rerun('pol', (t) => showLab(t, 0));
        });
        k.ui.seg('cap', (v) => {
          fresh();
          cap = v as Cap;
          k.rerun('pol', (t) => showCap(t, 0));
        });
      },
      enter() {
        lab = 0;
        cap = 'refund';
      },
      build(t) {
        st.show(t, 'pol', P_POL);
        showLab(t, 1.6);
        showCap(t, 5);
      },
    },
    {
      title: 'METR: success falls as tasks get longer',
      body: '<p><b>METR</b> is a nonprofit that evaluates frontier models for dangerous autonomous capabilities. Its <b>50% time horizon</b> is the human-time length of tasks a model completes with 50% success; on its suite it roughly <b>doubled about every seven months</b> from 2019 to early 2025 (the back row is a shape, not data). Caveats: mostly self-contained software tasks; the 80% horizon is several times shorter. A July 2025 trial found experienced developers took <i>longer</i> with early-2025 AI tools while believing they were faster.</p><p>An internal coding agent on 240 tasks: 88% under 15 minutes, 64% at 15–60 minutes, 38% at 1–4 hours, 13% beyond 4 hours. The team auto-assigns only tasks under an hour and splits the rest into reviewed ~30-minute checkpoints: 1–4 hour tasks rise to 61%.</p>',
      try: () => toggle('split', 'Split long tasks into reviewed ~30-min checkpoints', split) + `<div class="pg-row">${button('go', 'Run the 240 tasks', 'primary')}</div>`,
      onTry() {
        k.ui.toggle('split', (on) => {
          fresh();
          split = on;
          drawMetr(true);
          k.rerun('metr', (t) => runTasks(t, 0));
        });
        k.ui.click('go', () => {
          fresh();
          k.rerun('metr', (t) => runTasks(t, 0));
        });
      },
      enter() {
        split = false;
        drawMetr(false);
      },
      build(t) {
        st.show(t, 'metr', P_METR);
        t.add(() => drawMetr(false), 1.4);
        dbl.forEach((d, i) => t.add(() => land(d, 'cyan', 5), 1.6 + i * 0.2));
        runTasks(t, 2);
        t.add(() => {
          split = true;
          check('split', true);
          drawMetr(true);
        }, 5.4);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      tags.length = 0;
      syc = 'cmp';
      round = '0';
      variant = 0;
      fview = 'paper';
      ro = false;
      act = 'write';
      susp = 45;
      lab = 0;
      cap = 'refund';
      split = false;
    },
  };
}

const script: TopicScript = {
  marks: ['Sycophancy', 'Reward hacking', 'Sleeper agents', 'Alignment faking', 'Scheming evals', 'AI control', 'Safety policies', 'METR horizon'],
  label:
    'A 3D model of alignment and frontier-risk evaluations on a plinth: old and new model towers for sycophancy metrics; proxy and gold reward towers with a judge-tuned prompt; a backdoored model passing through three safety-training washes and a context sweep; the same requests under evaluation and production framing; an agent report reconciled with its tool log; an action gateway with four routes; the if-then staircase of frontier safety policies; and agent success by task length under a 50% plate',
  titleBlock: { title: 'ALIGNMENT · THE EVALUATION RANGE', drawing: 'DRAWING S.04 · GENAI.LEARN', scale: '1 PACKET = 1 RUN · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
