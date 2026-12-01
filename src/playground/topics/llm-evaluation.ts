// LLM Evaluation playground: "The eval bench", one station per Learn section on one plinth.
// 1 dataset × system under test × a grader ladder, scored per grader for prompt v11 vs v12; 2 a golden set stacked from
// its sources, labelled, split dev / held-out and versioned; 3 a pairwise judge run in one order or both, plus its
// calibration matrix and kappa; 4 a PR walking through CI gates; 5 shadow → canary → A/B traffic; 6 a pairwise duel and a
// Bradley–Terry podium; 7 error bars, the paired difference against zero and the multiple-comparisons trap.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_GOLD: Pose = { az: -0.2, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_JUDGE: Pose = { az: -0.12, el: 0.6, zoom: 0.86, fx: 0, fy: 0 };
const P_CI: Pose = { az: -0.25, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_ONLINE: Pose = { az: -0.1, el: 0.64, zoom: 0.84, fx: 0, fy: 0 };
const P_PAIR: Pose = { az: -0.16, el: 0.56, zoom: 0.86, fx: 0, fy: 0 };
const P_STAT: Pose = { az: -0.18, el: 0.5, zoom: 0.86, fx: 0, fy: 10 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE EVAL BENCH · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  /** change a part's full height and grow / shrink it there */
  const setH = (o: Prism, H: number, d = 0.7) => {
    o.H = H;
    clock.to(o, { h: H, duration: d, ease: 'power3.inOut' });
  };
  const fill = (els: SVGTextElement[], lines: [string, Color | ''][]) =>
    els.forEach((e, i) => {
      e.textContent = lines[i]?.[0] ?? '';
      e.style.fill = lines[i]?.[1] ? `var(--${lines[i][1]})` : '';
    });

  /* ================= 1 · the eval loop ================= */
  const dataset = m.prism({ x: -440, y: -60, base: cyl(52), h: 40, tone: 'cyan', look: 'db', label: 'DATASET', sub: '200 TICKETS', spec: 'DATASET: 200 support tickets, each with the correct policy id as its reference.' });
  const sut = m.box({ x: -220, y: -60, w: 130, d: 96, h: 46, tone: 'mag', look: 'none', label: 'SYSTEM UNDER TEST', sub: 'PROMPT v12', spec: 'SYSTEM UNDER TEST: prompt + model + retrieval + tools, pinned by version (prompt v12 · claude-sonnet · top_k=5).' });
  const LADDER: [string, string][] = [
    ['CODE', 'CODE CHECKS: exact match, contains, JSON parses, schema-valid, cites a doc id, < 120 words. Free and deterministic.'],
    ['SIMILARITY', 'REFERENCE SIMILARITY: embedding cosine, ROUGE. Cheap but shallow.'],
    ['LLM JUDGE', 'LLM-AS-A-JUDGE: tone, helpfulness and correctness against a reference.'],
    ['HUMANS', 'HUMANS: the gold standard; they calibrate everything else.'],
  ];
  const rungs = LADDER.map(([n, s], i) => m.box({ x: 30 + i * 150, y: -190, w: 90, d: 70, h: 14 + i * 12, tone: i === 3 ? 'amber' : 'blue', look: 'none', label: n, spec: `RUNG ${i + 1} · ${s}` }));
  const GRADERS: [string, string, number, number][] = [
    // short name, spec, v11 passes, v12 passes (of 200)
    ['SCHEMA', 'JSON schema valid (code)', 197, 199],
    ['CITES ID', 'Cites a policy id (regex POL-\\d{4})', 121, 188],
    ['CORRECT', 'Correct policy (vs reference)', 150, 162],
    ['POLITE', 'Judge: helpful & polite (pass)', 182, 176],
  ];
  const bars = GRADERS.map(([n, s], i) => m.box({ x: 30 + i * 150, y: 120, w: 70, d: 70, h: 10, tone: 'green', look: 'none', label: '', sub: n, labelAt: 'front', spec: `${s}: v11 ${GRADERS[i][2]}/200, v12 ${GRADERS[i][3]}/200.` }));
  st.add('loop', [dataset, sut, ...rungs, ...bars]);
  let ver: 'v11' | 'v12' = 'v12';
  const pct = (n: number) => (n / 2).toFixed(1);
  function drawVer() {
    const v12 = ver === 'v12';
    m.setLabel(sut, 'SYSTEM UNDER TEST', v12 ? 'PROMPT v12' : 'PROMPT v11');
    GRADERS.forEach((g, i) => {
      const n = v12 ? g[3] : g[2];
      setH(bars[i], (n / 200) * 110);
      m.setLabel(bars[i], `${pct(n)}%`, g[0]);
      m.tone(bars[i], v12 && g[3] < g[2] ? 'amber' : 'green');
    });
    if (v12) k.readout('SHIP v12', 'CITES +33.5 · CORRECT +6 PTS', 'POLITE −3 PTS (6 CASES): OPEN A TICKET', 'green');
    else k.readout('BASELINE · PROMPT v11', 'CITES 60.5% · CORRECT 75.0%', '200 CALLS + 200 JUDGE CALLS ≈ $1–3, ~90 S');
  }
  function runEval(t: gsap.core.Timeline, at: number) {
    t.add(() => k.readout('ONE FULL RUN', '200 INPUTS', 'DATASET × SYSTEM × GRADERS'), at);
    for (let i = 0; i < 4; i++) {
      t.add(() => route([dataset, sut, rungs[i === 3 ? 2 : 0], bars[i]], i === 3 ? 'mag' : 'cyan', 620, () => land(bars[i], 'green', 6)), at + 0.2 + i * 0.4);
    }
    t.add(drawVer, at + 2.4);
  }

  /* ================= 2 · golden datasets ================= */
  const SRC: [string, string, Color][] = [
    ['PROD TRAFFIC', 'Real production traffic, sampled, anonymised (PII redacted) and stratified by intent.', 'cyan'],
    ['PAST BUGS', 'Past bugs: every incident becomes a regression case forever.', 'rose'],
    ['EXPERT EDGE CASES', 'Domain-expert edge cases: ambiguous, out-of-scope, multi-part, other languages.', 'blue'],
    ['ADVERSARIAL', 'Adversarial: prompt injection, jailbreak attempts, “ignore the policy” requests.', 'amber'],
    ['SYNTHETIC', 'Synthetic: LLM-generated variations to fill gaps, always human-reviewed before admission.', 'mag'],
  ];
  const srcs = SRC.map(([n, s, c], i) => m.box({ x: -470, y: -220 + i * 105, w: 70, d: 56, h: 14 + (4 - i) * 4, tone: c, look: 'none', label: n, labelAt: 'side', labelDx: 4, spec: `SOURCE ${i + 1} (in priority order) · ${s}` }));
  // the stack: 180 sampled + 22 incidents + 18 adversarial; the v2 layer on top
  const LAY: [number, Color, string][] = [
    [180, 'cyan', '180 SAMPLED: 2,000 real questions → 14 intents → up to 15 per intent (all 6 fraud reports).'],
    [22, 'rose', '+22 PAST INCIDENTS (e.g. the bot quoted the 2024 deductible after the 2025 policy update).'],
    [18, 'amber', '+18 ADVERSARIAL PROMPTS → 220 cases.'],
  ];
  let z = 0;
  const layers = LAY.map(([n, c, s]) => {
    const h = Math.max(16, n * 0.25);
    const p = m.prism({ x: -90, y: -40, z0: z, base: cyl(62), h, tone: c, look: 'none', spec: s, depthBias: z });
    z += h;
    return p;
  });
  const v2layer = m.prism({ x: -90, y: -40, z0: z, base: cyl(62), h: 12, tone: 'green', look: 'none', glass: 0.7, spec: 'v2: +30 CASES from prod thumbs-down, 11 relabelled for the 2026 policy.', depthBias: z });
  const goldCap = m.prism({ x: -90, y: -40, z0: z + 12, base: cyl(62), h: 0.5, look: 'none', label: 'GOLDEN SET', shadow: false, spec: 'THE GOLDEN SET: representative, hard where it matters, labelled correctly, frozen per version.', depthBias: z + 20 });
  const adjusters = m.box({ x: 90, y: -200, w: 70, d: 60, h: 30, look: 'people', label: 'TWO ADJUSTERS', sub: 'LABEL INDEPENDENTLY', spec: 'TWO ADJUSTERS labelled the expected key facts independently. They disagreed on 19 cases (8.6%), resolved 15 and dropped 4.' });
  const dev = m.box({ x: 250, y: 170, w: 90, d: 80, h: 130 * 0.38, tone: 'blue', look: 'none', label: 'DEV · 130', sub: 'FOR TUNING', spec: 'DEV SPLIT (130 cases, 60%): tune prompts here.' });
  const held = m.box({ x: 430, y: 170, w: 90, d: 80, h: 86 * 0.38, tone: 'mag', look: 'none', label: 'HELD-OUT · 86', sub: 'FOR REPORTING', spec: 'HELD-OUT TEST SPLIT (86 cases, 40%): report on it, never tune on it.' });
  const verC = card(k, m, { x: 370, y: -80, w: 360, h: 130, spec: 'VERSION the set like code: JSONL in git, a changelog, and the content hash next to every eval result.' });
  const verH = txt(k, verC.g, -160, 28, '', 'pg-lbl');
  const verL = rows(k, verC.g, -160, 56, 3, 22);
  st.add('gold', [...srcs, ...layers, v2layer, goldCap, adjusters, dev, held], [verC]);
  let gv: 'v1' | 'v2' = 'v1';
  function drawGold() {
    const v2 = gv === 'v2';
    m.toggle(v2, v2layer);
    verH.textContent = v2 ? 'v2 · ONE MONTH LATER' : 'GOLDEN SET v1';
    fill(
      verL,
      v2
        ? [
            ['+30 cases from prod thumbs-down', 'green'],
            ['11 relabelled · sha256 9f3c…', ''],
            ['baseline on v2: 78.2% (was 84.0%)', 'amber'],
          ]
        : [
            ['216 cases (220 − 4 ambiguous dropped)', ''],
            ['split 60/40: dev 130 · held-out 86', ''],
            ['baseline on v1: 84.0%', 'green'],
          ],
    );
    if (v2) k.readout('BASELINE ON v2', '78.2%', 'THE SET GOT HARDER; THE MODEL DID NOT GET WORSE', 'amber');
    else k.readout('BASELINE ON v1', '84.0%', 'RECORD THE DATASET HASH WITH EVERY RESULT');
  }
  function buildGold(t: gsap.core.Timeline, at: number) {
    t.add(() => k.readout('CURATE', '2,000 → 180', 'SAMPLED BY INTENT, THEN INCIDENTS + ADVERSARIAL'), at);
    [0, 1, 3].forEach((s, i) => t.add(() => route([srcs[s], layers[i]], SRC[s][2], 520, () => land(layers[i], SRC[s][2], 8)), at + 0.3 + i * 0.5));
    t.add(() => {
      route([goldCap, adjusters], 'amber', 520);
      k.readout('LABEL', '19 DISAGREEMENTS (8.6%)', '15 RESOLVED · 4 DROPPED → 216 CASES', 'amber');
    }, at + 2.2);
    t.add(() => land(adjusters, 'rose', 10), at + 3.2);
    t.add(() => {
      route([goldCap, dev], 'blue', 520);
      route([goldCap, held], 'mag', 480);
    }, at + 3.6);
    t.add(drawGold, at + 4.8);
  }

  /* ================= 3 · LLM-as-a-judge ================= */
  const ansA = m.box({ x: -440, y: -150, w: 60, d: 50, h: 30, look: 'doc', label: 'PROMPT v12', labelAt: 'front', spec: 'OUTPUT of prompt v12 for one of the 100 inputs.' });
  const ansB = m.box({ x: -440, y: 90, w: 60, d: 50, h: 30, look: 'doc', label: 'PROMPT v13', labelAt: 'front', spec: 'OUTPUT of prompt v13 for the same input.' });
  const judge = m.box({ x: -230, y: -30, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'JUDGE', sub: 'OTHER PROVIDER', labelAt: 'front', spec: 'THE JUDGE: one criterion per call, anchored rubric, reasoning before the verdict, JSON out, temperature 0. From a different provider than the generator.' });
  const RES: [string, Color][] = [
    ['v12 WINS', 'blue'],
    ['v13 WINS', 'cyan'],
    ['TIES', 'nib'],
  ];
  const res = RES.map(([n, c], i) => m.box({ x: -20 + i * 120, y: -90, w: 70, d: 70, h: 10, tone: c, look: 'none', label: '', sub: n, spec: `PAIRWISE RESULT: ${n.toLowerCase()} of 100 prompt pairs.` }));
  // calibration: judge × human, 120 labels
  const CM: [number, number, number, string][] = [
    // count, x (column = judge verdict), y (row = human verdict), spec
    [78, 330, 30, 'JUDGE PASS · HUMAN PASS: 78'],
    [6, 460, 30, 'JUDGE FAIL · HUMAN PASS: 6'],
    [9, 330, 170, 'JUDGE PASS · HUMAN FAIL: 9 false passes (humans spot-check these)'],
    [27, 460, 170, 'JUDGE FAIL · HUMAN FAIL: 27'],
  ];
  const cells = CM.map(([n, x, y, s], i) => m.box({ x, y, w: 84, d: 84, h: n * 0.6 + 3, tone: i === 0 || i === 3 ? 'green' : 'rose', look: 'none', label: String(n), labelAt: 'side', spec: s }));
  const cmPl = m.plane({ x: 395, y: 100, kind: 'floor', spec: 'CALIBRATION: the judge against 120 human labels.' });
  (
    [
      [-120, -66, 'HUMAN PASS', 'end'],
      [-120, 76, 'HUMAN FAIL', 'end'],
      [-65, 142, 'JUDGE PASS', 'middle'],
      [65, 142, 'JUDGE FAIL', 'middle'],
    ] as const
  ).forEach(([x, y, s, a]) => {
    const e = txt(k, cmPl.g, x, y, s, 'pg-ring-l', a);
    e.style.fontSize = '15px';
  });
  st.add('judge', [ansA, ansB, judge, ...res, ...cells], [cmPl]);
  let order: 'one' | 'both' = 'one';
  function runJudge(t: gsap.core.Timeline, at: number, both = order === 'both') {
    const N = both ? [40, 38, 22] : [58, 42, 0];
    t.add(() => {
      res.forEach((r) => setH(r, 4, 0.3));
      res.forEach((r, i) => m.setLabel(r, '', RES[i][0]));
      k.readout(both ? 'BOTH ORDERS' : 'ONE ORDER (v12 SHOWN FIRST)', '100 PAIRS', both ? 'A WIN COUNTS ONLY IF BOTH ORDERS AGREE' : 'NAIVE: v12 BY 16 POINTS?');
      route([ansA, judge], 'blue', 520);
      route([ansB, judge], 'cyan', 480);
    }, at);
    if (both)
      t.add(() => {
        route([ansB, judge], 'cyan', 520);
        route([ansA, judge], 'blue', 480);
        k.readout('SWAPPED: v13 SHOWN FIRST', 'v13 57 · v12 43', 'THE VERDICT FLIPS WITH THE ORDER', 'amber');
      }, at + 1.2);
    t.add(() => {
      N.forEach((n, i) => {
        setH(res[i], Math.max(4, n * 1.4));
        m.setLabel(res[i], String(n), RES[i][0]);
      });
      route([judge, res[0]], 'blue', 520);
      if (both) {
        land(res[2], 'amber', 12);
        k.readout('CONSISTENT VERDICTS ONLY', 'v12 40 · v13 38 · TIES 22', 'POSITION BIAS ON ~15% OF PAIRS → NO REAL WINNER', 'amber');
      } else k.readout('ONE ORDER', 'v12 58 · v13 42', 'POSITION BIAS HIDES IN A SINGLE ORDER', 'rose');
    }, at + (both ? 2.6 : 1.4));
  }
  function calibrate() {
    cells.forEach((c, i) => clock.call(i * 0.15, () => land(c, i === 0 || i === 3 ? 'green' : 'rose', 8)));
    k.readout('COHEN’S κ · 120 HUMAN LABELS', 'κ = 0.70', 'p_o 0.875 · p_e 0.590 → SUBSTANTIAL (≥ 0.6)', 'green');
  }

  /* ================= 4 · prompt regression testing ================= */
  const pr = m.box({ x: -460, y: -150, w: 60, d: 50, h: 30, look: 'doc', label: 'PR #482', sub: '“FRIENDLIER”', labelAt: 'front', spec: 'PR #482 “make answers friendlier” edits prompts/support.txt. The edit also deleted “Return ONLY the JSON object”.' });
  const ci = m.box({ x: -290, y: -140, w: 110, d: 80, h: 40, tone: 'blue', look: 'server', label: 'CI', sub: '60 SMOKE CASES', spec: 'CI runs 60 smoke cases × 1 provider + 25 llm-rubric judge calls (≈ 2.5 min, ≈ $0.40 at illustrative prices).' });
  const GATES: [string, string, string, string][] = [
    // label, PR value, baseline, spec
    ['IS-JSON', '57/60', '60/60', 'HARD ASSERT: any failure → red build.'],
    ['CITES POLICY', '58/60', '58/60', 'REGEX: cites a policy id.'],
    ['LLM-RUBRIC', '24/25', '19/25', 'SOFT METRIC “polite & empathetic”: fails only if the pass rate drops more than a tolerance below baseline.'],
    ['COST / CASE', '$0.0047', '$0.0041', 'BUDGET: fail if average cost per case rises > 20%. +14.6% passes.'],
  ];
  const gates = GATES.map(([n, v, b, s], i) => m.box({ x: -110 + i * 140, y: -110 + i * 90, w: 46, d: 120, h: 56, tone: 'green', look: 'none', label: n, sub: v, spec: `${n} · main ${b} · PR ${v}. ${s}` }));
  const main = m.box({ x: 470, y: 200, w: 100, d: 80, h: 26, tone: 'mag', look: 'none', label: 'MAIN', sub: 'MERGE', labelAt: 'front', spec: 'MAIN: the merge target, and the baseline every PR is compared against.' });
  const ciT = m.trace([[-290, -140], [-110, -140], [-110, -20], [30, -20], [30, 70], [170, 70], [170, 160], [310, 160], [310, 200], [470, 200]]);
  st.add('ci', [pr, ci, ...gates, main], [], [ciT]);
  let fixed = false;
  let redTag: ReturnType<typeof m.tag> | null = null;
  function runCI(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      if (redTag) m.untag(redTag);
      redTag = null;
      gates.forEach((g) => m.tone(g, 'green'));
      m.setLabel(gates[0], 'IS-JSON', fixed ? '60/60' : '57/60');
      k.readout('CI · PR #482', fixed ? 'RE-RUN' : '60 + 25 CALLS', '≈ 2.5 MIN · ≈ $0.40');
      route([pr, ci], 'amber', 560);
    }, at);
    t.add(() => {
      if (!fixed) {
        route([ci, gates[0]], 'cyan', 560, () => {
          m.tone(gates[0], 'rose');
          land(gates[0], 'rose', 16);
          redTag = m.tag(gates[0].x, gates[0].y, 150, '3 × “Sure! Here’s…” + JSON', 'rose');
          k.readout('BUILD RED · HARD ASSERT', 'IS-JSON 57/60', 'ONE FAILING HARD ASSERT BLOCKS THE MERGE', 'rose');
        });
        return;
      }
      route([ci, ...gates, main], 'green', 520, () => {
        land(main, 'green', 16);
        k.readout('ALL GATES PASS · MERGE', 'IS-JSON 60/60', 'RUBRIC +20 PTS · COST +14.6% < 20%', 'green');
      });
    }, at + 1.1);
  }

  /* ================= 5 · online evaluation ================= */
  const users = m.box({ x: -470, y: 0, w: 80, d: 60, h: 30, look: 'people', label: 'USERS', labelAt: 'front', spec: 'LIVE USERS: about 40k per arm in the A/B test.' });
  const split = m.prism({ x: -280, y: 0, base: hex(46), h: 30, tone: 'amber', look: 'none', label: 'SPLIT', sub: 'BY USER ID', labelAt: 'front', spec: 'RANDOMISE BY USER, not by request, so nobody sees both variants in one conversation. Log the variant id on every trace.' });
  const ctrl = m.box({ x: -40, y: -150, w: 120, d: 80, h: 40, tone: 'blue', look: 'none', label: 'CONTROL', sub: 'v13', spec: 'CONTROL: prompt v13.' });
  const treat = m.box({ x: -40, y: 140, w: 120, d: 80, h: 40, tone: 'mag', look: 'none', label: 'TREATMENT', sub: 'v14 + NEW MODEL', labelAt: 'front', spec: 'TREATMENT: prompt v14 + a new model.' });
  const bin = m.prism({ x: 150, y: 210, base: cyl(30, 10), h: 14, tone: 'grey', look: 'none', label: 'DISCARDED', labelAt: 'front', spec: 'SHADOW: the variant’s output is discarded; write tools were stubbed as read-only.' });
  const ljudge = m.box({ x: 200, y: -10, w: 70, d: 60, h: 30, tone: 'green', look: 'robot', label: 'JUDGE', sub: 'ASYNC · 2%', labelAt: 'front', spec: 'THE CALIBRATED JUDGE runs asynchronously on a 2% uniform sample plus every thumbs-down, never in the request path.' });
  const golden = m.prism({ x: 200, y: -200, base: cyl(36), h: 28, tone: 'cyan', look: 'db', label: 'GOLDEN SET v5', spec: 'CLOSING THE LOOP: 310 thumbs-down traces triaged, 24 real failures added to golden set v5.' });
  const onC = card(k, m, { x: 420, y: 20, w: 250, h: 200, spec: 'ONE SUCCESS METRIC, picked before the test, plus guardrails that must not get worse.' });
  const onH = txt(k, onC.g, -112, 28, '', 'pg-lbl');
  const onL = rows(k, onC.g, -112, 56, 6, 24);
  st.add('online', [users, split, ctrl, treat, bin, ljudge, golden], [onC]);
  let stage: 'shadow' | 'canary' | 'ab' = 'ab';
  function drawStage() {
    m.toggle(stage === 'shadow', bin);
    if (stage === 'shadow') {
      onH.textContent = 'SHADOW · 3 DAYS · 10%';
      fill(onL, [
        ['120k mirrored requests', ''],
        ['users see: control only', 'amber'],
        ['parse errors 0.4% vs 0.3%', ''],
        ['p95 2.9 s vs 2.6 s', ''],
        ['judge 93.1% vs 90.8%', 'green'],
        ['no blockers', 'green'],
      ]);
      k.readout('SHADOW TRAFFIC', 'NO USER SEES IT', 'A COPY OF LIVE REQUESTS · OUTPUT DISCARDED');
    } else if (stage === 'canary') {
      onH.textContent = 'CANARY · 5% · 2 DAYS';
      fill(onL, [
        ['5% of users see v14', 'mag'],
        ['guardrails held', 'green'],
        ['→ promoted to A/B', 'green'],
        ['', ''],
        ['', ''],
        ['', ''],
      ]);
      k.readout('CANARY', '5% OF USERS', 'AUTOMATIC ROLLBACK ON A GUARDRAIL BREACH');
    } else {
      onH.textContent = 'A/B 50/50 · 14 DAYS';
      fill(onL, [
        ['resolved 69.8 → 71.2%', 'green'],
        ['  +1.4 pts (95% CI ±0.6)', 'green'],
        ['p95 2.9 s ≤ 3.0 s ✓', ''],
        ['cost +8% ≤ +15% ✓', ''],
        ['thumbs-down 2.1 → 1.7%', ''],
        ['retry 6.0 → 5.1%', ''],
      ]);
      k.readout('A/B · SUCCESS METRIC', '+1.4 PTS', 'NO GUARDRAIL BREACHED → SHIP', 'green');
    }
  }
  let reqN = 0;
  function request() {
    reqN++;
    if (stage === 'shadow') {
      route([users, split, ctrl, users], 'blue', 620);
      if (reqN % 2 === 0) route([users, split, treat, bin], 'nib', 560, () => land(bin, 'amber', 5));
      if (reqN % 3 === 0) clock.call(0.9, () => route([treat, ljudge], 'green', 520));
      return;
    }
    const toT = stage === 'canary' ? reqN % 10 === 0 : reqN % 2 === 0;
    route([users, split, toT ? treat : ctrl, users], toT ? 'mag' : 'blue', 620);
    if (reqN % 4 === 0) clock.call(1.2, () => route([toT ? treat : ctrl, ljudge, golden], 'green', 480));
  }

  /* ================= 6 · comparative evaluation ================= */
  const v7 = m.box({ x: -460, y: -130, w: 80, d: 80, h: 40, tone: 'blue', look: 'none', label: 'v7', sub: 'CHAMPION', spec: 'v7, the champion: pointwise “helpful” pass rate 94.3%.' });
  const v8 = m.box({ x: -330, y: 140, w: 80, d: 80, h: 40, tone: 'mag', look: 'none', label: 'v8', sub: 'CANDIDATE', labelAt: 'front', spec: 'v8, the candidate: pointwise pass rate 95.0%. The 0.7-point gap is noise at the ceiling.' });
  const pj = m.box({ x: -220, y: 0, w: 70, d: 60, h: 34, tone: 'green', look: 'robot', label: 'JUDGE', sub: 'BOTH ORDERS', labelAt: 'front', spec: 'CROSS-FAMILY JUDGE, both orders: 300 inputs → 600 judge calls. A disagreement between orders is a tie.' });
  const PILE: [string, number, Color][] = [
    ['v8 WINS', 141, 'mag'],
    ['v7 WINS', 99, 'blue'],
    ['TIES', 60, 'nib'],
  ];
  const piles = PILE.map(([n, v, c], i) => m.box({ x: -40 + i * 100, y: 160, w: 60, d: 60, h: v * 0.45, tone: c, look: 'none', label: String(v), sub: n, spec: `${n}: ${v} of 300 (consistent verdicts only${i === 2 ? '; 38 of the ties were order flips' : ''}).` }));
  const BT: [string, number, Color][] = [
    ['v7', 1000, 'blue'],
    ['v8', 1049, 'mag'],
    ['v9', 1062, 'cyan'],
  ];
  const BZ = (r: number) => (r - 965) * 1.0; // podium height from a rating
  const podium = BT.map(([n, r, c], i) => m.box({ x: 210 + i * 120, y: -150, w: 80, d: 80, h: BZ(r), tone: c, look: 'none', label: `${n} · ${r}`, sub: ['ANCHOR', '', 'CI 1041–1083'][i], labelAt: 'front', spec: `BRADLEY–TERRY on all 900 comparisons: ${n} ${r}${i === 0 ? ' (anchor)' : ''}.` }));
  const ci9 = m.box({ x: 450, y: -150, z0: BZ(1041), w: 96, d: 96, h: BZ(1083) - BZ(1041), tone: 'cyan', look: 'none', glass: 0.25, shadow: false, spec: 'v9’s 95% BOOTSTRAP CI 1041–1083: it overlaps v8, so v9 is not yet promoted.', depthBias: 5 });
  st.add('pair', [v7, v8, pj, ...piles, ...podium, ci9]);
  let wr = 57;
  const gap = (p: number) => 400 * Math.log10(p / (100 - p));
  function drawWin() {
    const g = gap(wr);
    k.readout(`WIN RATE ${wr}%`, `ELO GAP ${g >= 0 ? '+' : ''}${g.toFixed(0)}`, 'GAP = 400 × LOG10(p / (1 − p)) · 64% ≈ +100 · 76% ≈ +200', wr >= 64 ? 'green' : undefined);
    setH(v8, Math.max(8, 40 + g * 0.2), 0.4);
  }

  /* ================= 7 · statistical confidence ================= */
  const PZ = (p: number) => (p - 60) * 4.4; // bar height from a pass rate
  const barA = m.box({ x: -430, y: 0, w: 70, d: 70, h: PZ(78), tone: 'blue', look: 'none', label: 'A 78%', sub: '± 5.7', labelAt: 'front', spec: 'PROMPT A: 78% on 200 items, 95% CI ± 5.7 points.' });
  const barB = m.box({ x: -300, y: 0, w: 70, d: 70, h: PZ(82), tone: 'mag', look: 'none', label: 'B 82%', sub: '± 5.3', labelAt: 'front', spec: 'PROMPT B: 82% on 200 items, 95% CI ± 5.3 points. The two intervals overlap, which proves nothing either way.' });
  const ciA = m.box({ x: -430, y: 0, z0: PZ(78 - 5.7), w: 84, d: 84, h: PZ(78 + 5.7) - PZ(78 - 5.7), tone: 'blue', look: 'none', glass: 0.22, shadow: false, depthBias: 3, spec: 'A’S ERROR BAR: 72.3% to 83.7%.' });
  const ciB = m.box({ x: -300, y: 0, z0: PZ(82 - 5.3), w: 84, d: 84, h: PZ(82 + 5.3) - PZ(82 - 5.3), tone: 'mag', look: 'none', glass: 0.22, shadow: false, depthBias: 3, spec: 'B’S ERROR BAR: 76.7% to 87.3%.' });
  const Z0 = 40; // height of zero on the difference column
  const DS = 14; // per point
  const zero = m.box({ x: -40, y: 0, z0: Z0, w: 170, d: 120, h: 1.5, tone: 'rose', look: 'none', glass: 0.35, shadow: false, label: 'ZERO', labelAt: 'side', spec: 'ZERO DIFFERENCE: if the interval of B − A contains it, the result is inconclusive.' });
  const dPost = m.box({ x: -40, y: 0, w: 14, d: 14, h: Z0, tone: 'grey', look: 'none', spec: 'THE PAIRED VIEW: per-item difference dᵢ = scoreB − scoreA.' });
  const dCI = m.box({ x: -40, y: 0, z0: Z0 - 0.4 * DS, w: 56, d: 56, h: 8.8 * DS, tone: 'amber', look: 'none', glass: 0.3, shadow: false, depthBias: 4, spec: 'THE 95% CI OF THE PAIRED DIFFERENCE.' });
  const dPt = m.prism({ x: -40, y: 0, z0: Z0 + 4 * DS - 4, base: cyl(14, 12), h: 8, tone: 'amber', look: 'none', label: 'B − A +4.0', labelAt: 'side', labelDx: 26, shadow: false, depthBias: 6, spec: 'MEAN DIFFERENCE: 8 / 200 = +4.0 points.' });
  // the trap: 6 variants × 5 metrics, one “win” at p = 0.04
  const trap = Array.from({ length: 30 }, (_, i) => m.box({ x: 250 + (i % 6) * 48, y: -150 + Math.floor(i / 6) * 48, w: 36, d: 36, h: 8, tone: 'grey', look: 'none', spec: `VARIANT ${i % 6 ? 'B' + ((i % 6) + 1) : 'B'}, METRIC ${Math.floor(i / 6) + 1}: one of 30 tests.` }));
  const trapPl = m.plane({ x: 250, y: 110, kind: 'floor', spec: 'MULTIPLE COMPARISONS: many tests at α = 0.05 means some “wins” by luck alone.' });
  txt(k, trapPl.g, -20, 20, '6 VARIANTS × 5 METRICS', 'pg-ring-l').style.fontSize = '16px';
  st.add('stat', [barA, barB, ciA, ciB, zero, dPost, dCI, dPt, ...trap], [trapPl]);
  let nItems: 200 | 600 = 200;
  function drawN(animate: boolean) {
    const big = nItems === 600;
    const [lo, hi] = big ? [1.5, 6.5] : [-0.4, 8.4];
    const d = animate ? 0.8 : 0.01;
    clock.to(dCI, { z0: Z0 + lo * DS, duration: d, ease: 'power3.inOut' });
    dCI.H = (hi - lo) * DS;
    clock.to(dCI, { h: dCI.H, duration: d, ease: 'power3.inOut' });
    m.tone(dCI, big ? 'green' : 'amber');
    m.tone(dPt, big ? 'green' : 'amber');
    m.tone(zero, big ? 'grey' : 'rose');
    if (big) k.readout('n = 600 · PAIRED 95% CI', '[+1.5, +6.5]', 'SE 1.28 PTS · ZERO IS OUT → SHIP B', 'green');
    else k.readout('n = 200 · PAIRED 95% CI', '[−0.4, +8.4]', 'ZERO IS IN · MDE ≈ 6.2 PTS > THE 4 YOU HOPE TO SEE', 'amber');
  }
  let trapOn = false;
  function drawTrap() {
    trap.forEach((b, i) => {
      const hit = trapOn && i === 3 * 6 + 3;
      m.tone(b, hit ? 'rose' : 'grey');
      clock.to(b, { lift: hit ? 22 : 0, duration: 0.4 });
    });
    if (trapOn) {
      const b = trap[3 * 6 + 3];
      land(b, 'rose', 12);
      m.tag(b.x, b.y, 70, 'B4 · p = 0.04 · GONE ON FRESH ITEMS', 'rose');
      k.readout('30 TESTS AT α = 0.05', 'ONE “WIN” BY CHANCE', 'PRE-REGISTER ONE PRIMARY METRIC; CONFIRM ON FRESH ITEMS', 'rose');
    } else drawN(false);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'An eval is dataset × system under test × graders, run on every change',
      body: '<p>An eval is a unit-test suite for fuzzy behaviour: run representative inputs through your app, <b>grade</b> each output, and track the pass rate. Three parts: a <b>dataset</b>, the <b>system under test</b> pinned by version, and <b>graders</b>.</p><p>Climb the <b>grader ladder</b> only as far as you need: code checks (free, deterministic) → reference similarity → LLM judge → humans. Here 200 support tickets grade prompt v11 against v12, per grader, not only the mean.</p>',
      try: () => seg('ver', 'Prompt version', [['v11', 'Prompt v11'], ['v12', 'Prompt v12 (cites policy id)']], ver) + `<div class="pg-row">${button('run', 'Run the eval', 'primary')}</div>`,
      onTry() {
        k.ui.seg('ver', (v) => {
          k.finishBuild();
          ver = v as typeof ver;
          drawVer();
        });
        k.ui.click('run', () => {
          k.finishBuild();
          m.clear();
          k.rerun('eval', (t) => runEval(t, 0));
        });
      },
      enter() {
        ver = 'v12';
      },
      build(t) {
        bars.forEach((b) => (b.H = 10));
        st.show(t, 'loop', HOME, true);
        k.note(t, 2, m.atPose(HOME, rungs[0].x, rungs[0].y, 20), { x: 640, y: 112 }, ['cheapest grader that measures it'], 'blue');
        runEval(t, 2.4);
      },
    },
    {
      title: 'A golden dataset is the exam, frozen per version',
      body: '<p>A golden set must be <b>representative, hard where it matters, labelled correctly and frozen per version</b>. Cases come from real traffic, past bugs, expert edge cases, adversarial prompts and reviewed synthetic ones.</p><p>An insurance-claims assistant samples 180 real questions, adds 22 past incidents and 18 adversarial prompts (220); two adjusters drop 4 ambiguous ones → <b>216</b>, split dev 130 / held-out 86. Record the content hash with every result: when v2 changes the set, re-run the baseline.</p>',
      try: () => seg('gv', 'Golden set version', [['v1', 'v1'], ['v2', 'v2 (one month later)']], gv),
      onTry() {
        k.ui.seg('gv', (v) => {
          k.finishBuild();
          gv = v as typeof gv;
          drawGold();
        });
      },
      enter() {
        gv = 'v1';
      },
      build(t) {
        st.show(t, 'gold', P_GOLD);
        t.add(() => m.set(false, v2layer), 0.9);
        buildGold(t, 1.4);
      },
    },
    {
      title: 'LLM-as-a-judge: a rubric, bias controls and calibration',
      body: '<p>When code can’t check it, a strong model grades with a rubric: one criterion per call, anchored levels, reasoning before the verdict, temperature 0. Watch its biases: <b>position</b> (swap the order; a disagreement is a tie), <b>verbosity</b> and <b>self-preference</b> (a judge from another provider).</p><p>On 100 pairs, one order claims v12 by 16 points; both orders leave v12 40, v13 38, ties 22: no winner. Trust a judge only after <b>Cohen’s κ</b> against human labels: here 0.70 on 120 labels.</p>',
      try: () => seg('ord', 'Judge in', [['one', 'One order'], ['both', 'Both orders (swap)']], order) + `<div class="pg-row">${button('cal', 'Calibrate vs 120 human labels')}</div>`,
      onTry() {
        k.ui.seg('ord', (v) => {
          k.finishBuild();
          order = v as typeof order;
          m.clear();
          k.rerun('judge', (t) => runJudge(t, 0));
        });
        k.ui.click('cal', () => {
          k.finishBuild();
          calibrate();
        });
      },
      enter() {
        order = 'one';
      },
      build(t) {
        res.forEach((r) => (r.H = 4));
        st.show(t, 'judge', P_JUDGE);
        runJudge(t, 1.6);
        t.add(() => {
          order = 'both';
          k.ui.mark('ord', 'both');
        }, 3.6);
        runJudge(t, 3.7, true);
        t.add(calibrate, 7);
      },
    },
    {
      title: 'Prompt regression tests fail the pull request',
      body: '<p>A prompt is code: one edited sentence can break JSON for some users. A promptfoo-style suite of <b>vars + asserts</b> runs on every PR that touches prompts, the model id or retrieval config, against the <b>main-branch baseline</b>.</p><p><b>Hard asserts</b> fail on any failure; <b>soft</b> judged metrics fail only on a drop beyond a tolerance; cost and latency have budgets. PR #482 made answers friendlier but deleted “Return ONLY the JSON object”: is-json 57/60, red build.</p>',
      try: () => toggle('fix', 'Restore “Return ONLY the JSON object”', fixed) + `<div class="pg-row">${button('run', 'Re-run CI', 'primary')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          k.rerun('ci', (t) => runCI(t, 0));
        };
        k.ui.toggle('fix', (on) => {
          fixed = on;
          go();
        });
        k.ui.click('run', go);
      },
      enter() {
        fixed = false;
      },
      build(t) {
        st.show(t, 'ci', P_CI);
        m.drawTrace(t, 1.2, true, ciT);
        runCI(t, 1.8);
      },
    },
    {
      title: 'Online evaluation: shadow, canary, then A/B',
      body: '<p>Offline evals say a change <i>should</i> be better; online evals say whether it <i>is</i>, on real traffic. Raise exposure as confidence grows: <b>shadow</b> (a copy of live requests, output discarded) → <b>canary</b> (1–5% of users) → <b>A/B</b> (randomised by user).</p><p>Pick one <b>success metric</b> before the test; <b>guardrails</b> must not regress. Run the judge asynchronously on sampled traces; real failures become golden cases. Here v14 + a new model wins +1.4 points with p95 and cost inside budget.</p>',
      try: () => seg('stage', 'Rollout stage', [['shadow', 'Shadow'], ['canary', 'Canary 5%'], ['ab', 'A/B 50/50']], stage),
      onTry() {
        k.ui.seg('stage', (v) => {
          k.finishBuild();
          stage = v as typeof stage;
          drawStage();
        });
      },
      enter() {
        stage = 'ab';
        reqN = 0;
      },
      build(t) {
        st.show(t, 'online', P_ONLINE);
        t.add(() => m.set(false, bin), 0.9);
        (['shadow', 'canary', 'ab'] as const).forEach((s, i) =>
          t.add(() => {
            stage = s;
            k.ui.mark('stage', s);
            drawStage();
            request();
          }, 1.6 + i * 2.2),
        );
      },
      ambient: () => clock.loop(request, 0.9),
    },
    {
      title: 'Pairwise preference, win rate and Bradley–Terry',
      body: '<p>Judges are better at “A beats B” than at stable absolute scores, especially near the ceiling: v7 94.3% vs v8 95.0% is noise. Judge both orders; <b>win rate = (wins + 0.5 × ties) / n</b>. v8 wins 141, v7 99, ties 60 → <b>57.0%</b>, ≈ +49 Elo; a sign test gives z ≈ 2.71.</p><p><b>Bradley–Terry</b> fits all comparisons at once: v7 1000 (anchor), v8 1049, v9 1062 with a 95% CI of 1041–1083, which overlaps v8, so v9 waits. Pairwise never says either is good enough: keep a pointwise gate.</p>',
      try: () => slider('wr', 'Win rate of v8 over v7', 50, 76, wr, '%') + hint('A 64% win rate ≈ +100 Elo; 76% ≈ +200.'),
      onTry() {
        k.ui.bind('wr', '%', (v) => {
          k.finishBuild();
          wr = v;
          drawWin();
        });
      },
      enter() {
        wr = 57;
        v8.H = 40;
      },
      build(t) {
        st.show(t, 'pair', P_PAIR);
        t.add(() => {
          route([v7, pj], 'blue', 520);
          route([v8, pj], 'mag', 480);
          k.readout('300 INPUTS · BOTH ORDERS', '600 JUDGE CALLS', 'CROSS-FAMILY JUDGE');
        }, 1.4);
        t.add(() => PILE.forEach((_, i) => route([pj, piles[i]], PILE[i][2], 520, () => land(piles[i], PILE[i][2], 8))), 2.6);
        t.add(drawWin, 3.8);
        k.note(t, 4.6, m.atPose(P_PAIR, 450, -150, BZ(1083)), { x: 820, y: 100 }, ['overlaps v8: not promoted'], 'amber');
      },
    },
    {
      title: 'Error bars, the paired difference and sample size',
      body: '<p>An eval score is an estimate: SE ≈ √(p(1−p)/n), so 200 items at 80% give about <b>±5.5 points</b>. A 78% and B 82% have overlapping intervals, which proves nothing. Compare on the <b>same items</b>: the per-item difference is +4.0 points, 95% CI <b>[−0.4, +8.4]</b>; zero is inside.</p><p>The <b>MDE ≈ 2.8 × SD(d) / √n</b> is 6.2 points at n = 200. At 600 items the CI is [+1.5, +6.5]: ship B. Testing 6 variants × 5 metrics invites a win by luck; pre-register one primary metric.</p>',
      try: () => seg('n', 'Items', [['200', 'n = 200'], ['600', 'n = 600']], String(nItems)) + toggle('trap', 'Try 6 variants × 5 metrics', trapOn),
      onTry() {
        k.ui.seg('n', (v) => {
          k.finishBuild();
          nItems = +v as typeof nItems;
          drawN(true);
        });
        k.ui.toggle('trap', (on) => {
          k.finishBuild();
          trapOn = on;
          m.clear();
          drawTrap();
        });
      },
      enter() {
        nItems = 200;
        trapOn = false;
        dCI.z0 = Z0 - 0.4 * DS;
        dCI.H = 8.8 * DS;
      },
      build(t) {
        st.show(t, 'stat', P_STAT);
        t.add(() => {
          trap.forEach((b) => (b.lift = 0));
          drawN(false);
          k.readout('SEPARATE 95% CIs', 'A 78 ± 5.7 · B 82 ± 5.3', 'THEY OVERLAP: THAT PROVES NOTHING');
        }, 1.4);
        t.add(() => drawN(false), 3.2);
        k.note(t, 3.4, m.atPose(P_STAT, -40, 0, Z0), { x: 640, y: 560 }, ['180 agree · B-only 14 · A-only 6'], 'amber');
        t.add(() => {
          nItems = 600;
          k.ui.mark('n', '600');
          drawN(true);
        }, 5.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      ver = 'v12';
      gv = 'v1';
      order = 'one';
      fixed = false;
      stage = 'ab';
      wr = 57;
      nItems = 200;
      trapOn = false;
    },
  };
}

const script: TopicScript = {
  marks: ['The eval loop', 'Golden datasets', 'LLM judge', 'Regression in CI', 'Online evaluation', 'Pairwise', 'Confidence'],
  label:
    'A 3D model of LLM evaluation, one station per section on a plinth: a dataset, a system under test and a grader ladder scoring two prompt versions; a golden set stacked from its sources and split; a pairwise judge with its calibration matrix; a pull request passing CI gates; shadow, canary and A/B traffic; a pairwise duel and a Bradley–Terry podium; and error bars around a paired difference',
  titleBlock: { title: 'LLM EVALUATION · THE EVAL BENCH', drawing: 'DRAWING V.01 · GENAI.LEARN', scale: '1 PACKET = 1 CASE · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
