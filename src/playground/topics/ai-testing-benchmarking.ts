// AI Testing & Benchmarking playground: "The test bench", one station per Learn section on one plinth.
// 1 the code around the model (prompt builder → injected fake client → parser) fed canned responses, a property test
// over random emails, and the LLM test pyramid beside it; 2 six public benchmarks, three models shortlisted on
// SWE-bench Verified then decided on a private benchmark and a paraphrase check, and pass@k over ten samples of one task.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, slider, toggle } from '../engine/controls';
import { cyl, type Pose, type Prism, type Tone } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_BENCH: Pose = { az: -0.18, el: 0.58, zoom: 0.86, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE TEST BENCH · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const setH = (o: Prism, H: number, d = 0.7) => {
    o.H = H;
    clock.to(o, { h: H, duration: d, ease: 'power3.inOut' });
  };

  /* ================= 1 · testing around the model ================= */
  const email = m.box({ x: -470, y: 40, w: 60, d: 50, h: 30, look: 'doc', label: 'EMAIL', labelAt: 'front', spec: 'INPUT: a customer email. The bot extracts { orderId, intent }.' });
  const builder = m.box({ x: -330, y: 40, w: 100, d: 80, h: 30, tone: 'blue', look: 'none', label: 'PROMPT BUILDER', labelAt: 'front', spec: 'YOUR CODE: prompt assembly, truncation, redaction. Its request body is what the snapshot test records.' });
  const fake = m.box({ x: -180, y: -110, w: 100, d: 80, h: 40, tone: 'amber', look: 'robot', label: 'FAKE CLIENT', sub: 'INJECTED', spec: 'A FAKE MODEL CLIENT, injected (constructor parameter or vi.mock), returns canned responses: valid JSON, malformed JSON, a 429, a refusal.' });
  const parser = m.box({ x: -40, y: 40, w: 100, d: 80, h: 30, tone: 'blue', look: 'none', label: 'PARSER', labelAt: 'front', spec: 'YOUR CODE: parsing, retries and error handling. Most bugs in LLM apps live here, not in the model.' });
  const out = m.box({ x: 90, y: 170, w: 70, d: 60, h: 22, tone: 'green', look: 'none', label: '{ orderId, intent }', labelAt: 'front', spec: 'THE RESULT the rest of the app relies on.' });
  const budget = m.box({ x: -330, y: 190, w: 140, d: 50, h: 4, tone: 'grey', look: 'none', glass: 0.4, label: '≤ 3,000 TOKENS', labelAt: 'front', spec: 'PROPERTY: for any email, the prompt stays under 3,000 tokens.' });
  const LAYERS: [string, string, Color][] = [
    ['UNIT · MS · $0', 'UNIT (most): your code + a fake model client; asserts exact values, errors, call args.', 'green'],
    ['PROPERTY · MS · $0', 'PROPERTY: fast-check generates hundreds of inputs; asserts invariants (“never throws”, “≤ 4K tokens”).', 'cyan'],
    ['SNAPSHOT · MS · $0', 'SNAPSHOT: the assembled prompt / request body; a diff shows any prompt change in review.', 'blue'],
    ['CONTRACT · SECONDS · CENTS', 'CONTRACT (few): the real API, a cheap model; schema valid, tool call shape OK.', 'amber'],
    ['EVAL SUITE · MINUTES · $', 'EVAL SUITE (nightly): the real model on a dataset; scored pass rate ≥ threshold.', 'mag'],
  ];
  const pyr = LAYERS.map(([n, s, c], i) => m.box({ x: 260, y: 0, z0: i * 30, w: 260 - i * 46, d: 220 - i * 38, h: 30, tone: c, look: 'none', label: n, labelAt: 'side', labelDx: 6 + i * 26, shadow: i === 0, depthBias: i * 40, spec: s }));
  st.add('test', [email, builder, fake, parser, out, budget, ...pyr]);
  let resp: 'valid' | 'malformed' | 'ratelimit' | 'refusal' = 'valid';
  let truncFirst = false;
  const RESP = {
    valid: ['6 OF 14 TESTS · VALID JSON', 'PARSED → { orderId, intent }', 'green'],
    malformed: ['3 OF 14 · MALFORMED', 'TRAILING PROSE · FENCED JSON · MISSING FIELD', 'amber'],
    ratelimit: ['2 OF 14 · RATE LIMIT', '429 → THE RETRY PATH RUNS', 'amber'],
    refusal: ['3 OF 14 · REFUSALS', 'HANDLED, NOT PARSED AS AN ORDER', 'amber'],
  } as const;
  function canned(t: gsap.core.Timeline, at: number) {
    const [key, val, c] = RESP[resp];
    t.add(() => route([email, builder, fake], 'blue', 620), at);
    t.add(() => {
      if (resp === 'ratelimit') {
        land(fake, 'rose', 12);
        m.tag(fake.x, fake.y, 110, '429', 'rose');
        route([fake, builder, fake], 'amber', 520);
      } else route([fake, parser], c, 560, () => (resp === 'valid' ? route([parser, out], 'green', 520, () => land(out, 'green', 12)) : land(parser, 'amber', 12)));
      k.readout(key, val, '14 UNIT TESTS · 40 MS TOTAL · $0', c);
    }, at + 1.1);
  }
  function property(t: gsap.core.Timeline, at: number) {
    t.add(() => k.readout('PROPERTY TEST', '500 RANDOM EMAILS', 'UNICODE · 20K CHARS · EMPTY STRINGS'), at);
    for (let i = 0; i < 8; i++) {
      const big = i === 6;
      t.add(() =>
        route([email, builder], big ? 'rose' : 'cyan', 700, () => {
          if (!big) return;
          if (truncFirst) {
            land(budget, 'green', 10);
            k.readout('PROPERTY HOLDS', 'EVERY PROMPT ≤ 3,000 TOKENS', 'TRUNCATE, THEN INTERPOLATE', 'green');
          } else {
            setH(builder, 64, 0.4);
            land(builder, 'rose', 18);
            m.tag(builder.x, builder.y, 120, '20K-CHAR EMAIL BLOWS THE BUDGET', 'rose');
            k.readout('PROPERTY FAILS', '> 3,000 TOKENS', 'TRUNCATION RAN AFTER TEMPLATE INTERPOLATION', 'rose');
          }
        }),
      at + 0.2 + i * 0.25);
    }
  }

  /* ================= 2 · benchmarking ================= */
  const BENCH: [string, string, string, boolean][] = [
    ['MMLU', 'SATURATED ~90%', 'MMLU: broad knowledge, 57 subjects, ~14K 4-choice questions. Saturated (~90%), some label errors.', true],
    ['MMLU-PRO', '10 OPTIONS', 'MMLU-Pro: harder knowledge + reasoning, ~12K questions with 10 options. Still discriminates mid-tier.', false],
    ['GPQA', 'DIAMOND · 198 QS', 'GPQA Diamond: grad-level, “Google-proof” science, 198 questions. Experts ~65%, skilled non-experts with web ~34%.', false],
    ['HUMANEVAL', '164 · PASS@K', 'HumanEval: Python function synthesis, 164 problems with unit tests. Saturated; use pass@k.', true],
    ['SWE-BENCH', 'VERIFIED · 500', 'SWE-bench Verified: fix real GitHub issues, 500 human-validated tasks (of 2,294). The agentic coding headline metric.', false],
    ['ARENA', 'PAIRWISE VOTES', 'Chatbot Arena / LMArena: millions of pairwise human votes, Bradley-Terry ratings with CIs and style control. A 100-point gap ≈ 64% win rate.', false],
  ];
  const benches = BENCH.map(([n, sub, s, sat], i) => m.box({ x: -440 + i * 172, y: -210, w: 74, d: 60, h: 16 + (i % 2) * 14, tone: sat ? 'grey' : 'blue', look: 'none', label: n, sub, spec: s }));
  const MODELS: [string, number, number, number, Tone][] = [
    // name, SWE-bench Verified %, private pass@1, reworded SWE-bench %
    ['MODEL A', 71, 0.58, 62, 'mag'],
    ['MODEL B', 68, 0.63, 66, 'cyan'],
    ['THIRD', 52, 0, 0, 'grey'],
  ];
  const towers = MODELS.map(([n, sw, , , c]) => m.box({ x: 0, y: 0, w: 80, d: 80, h: sw * 1.4, tone: c, look: 'none', label: `${sw}%`, sub: n, spec: `${n}: SWE-bench Verified ${sw}%.` }));
  towers.forEach((o, i) => {
    o.x = -400 + i * 150;
    o.y = 150;
  });
  const SAMPLES = 10;
  const samples = Array.from({ length: SAMPLES }, (_, i) => m.prism({ x: 150 + i * 40, y: 150, base: cyl(15, 10), h: 18, tone: i < 6 ? 'green' : 'rose', look: 'none', spec: `SAMPLE ${i + 1} of n = 10 for one task: ${i < 6 ? 'passes the hidden unit tests' : 'fails'}.` }));
  const sPl = m.plane({ x: 150, y: 190, kind: 'floor', spec: 'ONE TASK: n = 10 samples, c = 6 pass.' });
  txt(k, sPl.g, -20, 24, 'ONE TASK · n = 10 · c = 6 PASS', 'pg-ring-l').style.fontSize = '15px';
  st.add('bench', [...benches, ...towers, ...samples], [sPl]);
  let view: 'public' | 'private' | 'reworded' = 'public';
  let kk = 1;
  const C = (n: number, r: number) => {
    if (r > n) return 0;
    let v = 1;
    for (let i = 0; i < r; i++) v = (v * (n - i)) / (i + 1);
    return v;
  };
  function drawView() {
    MODELS.forEach(([n, sw, p1, rw], i) => {
      const o = towers[i];
      if (i === 2) {
        m.toggle(view === 'public', o);
        return;
      }
      if (view === 'public') {
        setH(o, sw * 1.4);
        m.setLabel(o, `${sw}%`, n);
      } else if (view === 'private') {
        setH(o, p1 * 160);
        m.setLabel(o, `pass@1 ${p1.toFixed(2)}`, n);
      } else {
        setH(o, rw * 1.4);
        m.setLabel(o, `${rw}% (−${sw - rw})`, n);
      }
    });
    if (view === 'public') k.readout('PUBLIC · SWE-BENCH VERIFIED', '71% · 68% · 52%', 'SHORTLIST: THE THIRD IS CUT');
    else if (view === 'private') k.readout('PRIVATE · 150 REAL PR DIFFS', 'B 0.63 > A 0.58', 'HIDDEN UNIT TESTS · BUGS FROM AFTER THE CUTOFFS', 'green');
    else k.readout('REWORDED SWE-BENCH ISSUES', 'A −9 PTS · B −2', 'A CONTAMINATION HINT → THEY PICK B', 'amber');
  }
  function drawK() {
    const v = 1 - C(4, kk) / C(10, kk);
    samples.forEach((s, i) => clock.to(s, { lift: i < kk ? 34 : 0, duration: 0.3 }));
    k.readout(`PASS@${kk} · n = 10, c = 6`, v === 1 ? '1.0' : v.toFixed(kk > 2 ? 3 : 2), `1 − C(4, ${kk}) / C(10, ${kk})${kk === 5 ? ' · ONLY 4 FAILURES, SO ANY 5 HOLD A PASS' : ''}`, v === 1 ? 'green' : undefined);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Test your code around the model deterministically',
      body: '<p>You don’t test the weather; you test that your umbrella opens. Most bugs live in <b>your code</b> around the model: prompt assembly, parsing, tool dispatch, retries, truncation. Inject the client so a test returns <b>canned</b> responses: valid JSON, malformed JSON, a 429, a refusal.</p><p>The pyramid: many <b>unit</b>, <b>property</b> and <b>snapshot</b> tests (ms, $0), a few <b>contract</b> tests, a nightly <b>eval suite</b>. Snapshot the prompt, never the answer. <code>temperature: 0</code> is not deterministic: for live tests, assert properties over k samples (here 200 emails × 3: 97.3% schema-valid, gate ≥ 95%).</p>',
      try: () =>
        seg('resp', 'Canned response', [['valid', 'Valid JSON'], ['malformed', 'Malformed'], ['ratelimit', '429'], ['refusal', 'Refusal']], resp) +
        `<div class="pg-row">${button('prop', 'Property test: 500 emails', 'primary')}</div>` +
        toggle('trunc', 'Truncate before interpolation', truncFirst),
      onTry() {
        k.ui.seg('resp', (v) => {
          k.finishBuild();
          resp = v as typeof resp;
          m.clear();
          k.rerun('t', (t) => canned(t, 0));
        });
        k.ui.click('prop', () => {
          k.finishBuild();
          m.clear();
          setH(builder, 30, 0.3);
          k.rerun('t', (t) => property(t, 0));
        });
        k.ui.toggle('trunc', (on) => {
          k.finishBuild();
          truncFirst = on;
          setH(builder, 30, 0.3);
        });
      },
      enter() {
        resp = 'valid';
        truncFirst = false;
        builder.H = 30;
      },
      build(t) {
        st.show(t, 'test', HOME, true);
        canned(t, 2.2);
        t.add(() => {
          resp = 'malformed';
          k.ui.mark('resp', 'malformed');
        }, 4.4);
        canned(t, 4.5);
        t.add(() => k.readout('NIGHTLY · REAL MODEL', '97.3% SCHEMA-VALID', '200 EMAILS × 3 SAMPLES · GATE ≥ 95%', 'green'), 7);
      },
    },
    {
      title: 'Benchmarks: shortlist in public, decide in private',
      body: '<p>A benchmark is a standardised exam: useless if the model saw the paper (<b>contamination</b>) or everyone scores 95% (<b>saturation</b>). Use public benchmarks to shortlist 3–4 models, then a <b>private benchmark</b> from real traffic, never published, to choose.</p><p>For a code-review assistant, SWE-bench Verified shortlists 71%, 68%, 52%. On 150 real PR diffs, B wins pass@1 0.63 to 0.58, and A drops 9 points on reworded issues vs 2 for B. <b>pass@k = 1 − C(n−c, k) / C(n, k)</b>: with n = 10 and c = 6, pass@1 = 0.60 and pass@5 = 1.0.</p>',
      try: () => seg('view', 'Scoreboard', [['public', 'SWE-bench'], ['private', 'Private'], ['reworded', 'Reworded']], view) + slider('k', 'k (pass@k)', 1, 5, kk, '') + hint('Overlapping Arena CIs = a statistical tie.'),
      onTry() {
        k.ui.seg('view', (v) => {
          k.finishBuild();
          view = v as typeof view;
          drawView();
        });
        k.ui.bind('k', '', (v) => {
          k.finishBuild();
          kk = v;
          drawK();
        });
      },
      enter() {
        view = 'public';
        kk = 1;
        MODELS.forEach(([, sw], i) => (towers[i].H = sw * 1.4));
      },
      build(t) {
        st.show(t, 'bench', P_BENCH);
        t.add(() => {
          samples.forEach((s) => (s.lift = 0));
          drawView();
        }, 1.4);
        t.add(() => land(towers[2], 'rose', 14), 2.4);
        (['private', 'reworded'] as const).forEach((v, i) =>
          t.add(() => {
            view = v;
            k.ui.mark('view', v);
            drawView();
          }, 3.6 + i * 2),
        );
        t.add(drawK, 7.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      resp = 'valid';
      truncFirst = false;
      view = 'public';
      kk = 1;
    },
  };
}

const script: TopicScript = {
  marks: ['AI testing', 'Benchmarking'],
  label:
    'A 3D model of AI testing and benchmarking on a plinth: a prompt builder, an injected fake model client and a parser fed canned responses beside the five-layer LLM test pyramid; then six public benchmarks, three models scored on SWE-bench, a private benchmark and reworded issues, and ten samples of one task for pass@k',
  titleBlock: { title: 'AI TESTING · THE TEST BENCH', drawing: 'DRAWING T.01 · GENAI.LEARN', scale: '1 PACKET = 1 TEST CASE · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
