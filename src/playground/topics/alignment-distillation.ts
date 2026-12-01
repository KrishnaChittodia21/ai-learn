// Alignment & Distillation playground: "The preference lab", one station per Learn section on one plinth.
// 1 RLHF: policy, critic, reference and reward model in memory, the PPO loop with its KL leash, and the summariser that
// learned to write longer (or GRPO, which drops the critic); 2 DPO: policy and reference log-prob towers for one
// chosen / rejected pair, the margin and the loss; 3 distillation: a 70B teacher, its soft targets, 60k generations
// filtered to 52k, and the 8B student's score by method.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, toggle } from '../engine/controls';
import { hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_DPO: Pose = { az: -0.12, el: 0.56, zoom: 0.84, fx: 0, fy: 0, cy: 370 };
const P_KD: Pose = { az: -0.18, el: 0.6, zoom: 0.84, fx: 0, fy: 0, cy: 360 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE PREFERENCE LAB · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const grow = (o: Prism, h: number, animate: boolean) => {
    o.H = Math.max(1, h);
    if (animate) clock.to(o, { h: o.H, duration: 0.7, ease: 'power3.inOut' });
    else if (o.alpha > 0.5) o.h = o.H;
  };

  /* ================= 1 · RLHF ================= */
  const prompts = m.box({ x: -480, y: -40, w: 60, d: 50, h: 30, tone: 'grey', look: 'doc', label: 'PROMPTS', labelAt: 'front', spec: 'PROMPTS: the policy samples a response for each, every step (online generation).' });
  const policy = m.box({ x: -280, y: -40, w: 100, d: 80, h: 44, tone: 'green', look: 'none', label: 'POLICY π_θ', sub: 'TRAINED', spec: 'THE POLICY: starts as π_SFT (stage 1), generates and gets updated by PPO’s clipped objective.' });
  const critic = m.box({ x: -280, y: 170, w: 90, d: 70, h: 34, tone: 'mag', look: 'none', label: 'VALUE / CRITIC', sub: 'TRAINED', labelAt: 'front', spec: 'THE VALUE MODEL (critic): estimates expected reward, the baseline for advantages, to reduce variance.' });
  const rm = m.box({ x: 60, y: -180, w: 100, d: 70, h: 40, tone: 'amber', look: 'none', label: 'REWARD MODEL', sub: 'FROZEN', spec: 'REWARD MODEL (stage 2): same backbone, scalar head, trained on comparisons with −log σ(r(x, y_w) − r(x, y_l)). One number per (prompt, response).' });
  const ref = m.box({ x: 60, y: 60, w: 100, d: 70, h: 40, tone: 'blue', look: 'none', label: 'REFERENCE π_ref', sub: 'FROZEN · KL ANCHOR', labelAt: 'front', spec: 'THE REFERENCE: a frozen copy of π_SFT. KL(π_θ ‖ π_ref) keeps the policy on a leash.' });
  const comb = m.prism({ x: 250, y: -60, base: hex(44), h: 28, tone: 'green', look: 'none', label: 'r − β·KL', spec: 'PPO maximises r(x, y) − β · KL(π_θ ‖ π_ref).' });
  const RT: [string, string][] = [
    ['RM SCORE', 'mean reward-model score'],
    ['HUMAN WIN', 'human win rate vs the SFT model'],
    ['LENGTH', 'average summary length in tokens'],
  ];
  const rt = RT.map(([n, s], i) => m.box({ x: 300 + i * 105, y: 170, w: 60, d: 60, h: 1, tone: 'blue', look: 'none', spec: `${n}: ${s}. Summarisation RM trained on 50k comparisons, 72% agreement with held-out human labels.` }));
  st.add('rlhf', [prompts, policy, critic, rm, ref, comb, ...rt]);
  type Run = 'sft' | 'b002' | 'b01';
  let run: Run = 'b01';
  let grpo = false;
  const RUNS: Record<Run, [number, number | null, number, string]> = {
    sft: [1.1, null, 85, 'THE SFT STARTING POINT'],
    b002: [3.4, 48, 210, 'β = 0.02 · STEP 2,000'],
    b01: [2.6, 64, 118, 'β = 0.1 + LENGTH PENALTY'],
  };
  function drawRl(animate: boolean) {
    const [s, w, l] = RUNS[run];
    grow(rt[0], s * 30, animate);
    grow(rt[1], w === null ? 1 : w * 1.6, animate);
    grow(rt[2], l * 0.5, animate);
    m.setLabel(rt[0], s.toFixed(1), 'RM SCORE');
    m.setLabel(rt[1], w === null ? '' : `${w}%`, 'HUMAN WIN');
    m.setLabel(rt[2], String(l), 'LENGTH');
    m.tone(rt[1], w === null ? 'grey' : w > 50 ? 'green' : 'rose');
    m.tone(rt[2], l > 200 ? 'rose' : 'blue');
    if (grpo) k.readout('GRPO · VERIFIABLE REWARDS', 'NO CRITIC', 'BASELINE = MEAN REWARD OF A GROUP OF 8–64 SAMPLES PER PROMPT', 'green');
    else if (run === 'b002') k.readout(RUNS[run][3], 'REWARD HACKING', 'RM 1.1 → 3.4, BUT HUMAN WIN PEAKED AT STEP 800 (61%) · LENGTH 85 → 210', 'rose');
    else if (run === 'b01') k.readout(RUNS[run][3], '64% HUMAN WIN', '−0.002 PER TOKEN ABOVE 120 · TRACK REWARD, KL AND LENGTH TOGETHER', 'green');
    else k.readout('FOUR MODELS IN MEMORY', 'π_SFT', 'POLICY + CRITIC TRAINED · REFERENCE + REWARD MODEL FROZEN');
  }
  function step() {
    const n = grpo ? 8 : 1;
    for (let i = 0; i < n; i++)
      clock.call(i * 0.12, () => {
        route([prompts, policy, rm, comb], 'amber', 560, () => land(comb, 'green', 6));
        if (i === 0) route([policy, ref, comb], 'blue', 560);
      });
    if (!grpo) clock.call(1.2, () => route([critic, policy], 'mag', 520));
    clock.call(2, () => route([comb, policy], 'green', 520, () => land(policy, 'green', 12)));
  }

  /* ================= 2 · DPO ================= */
  const LK = 8; // height per nat of −log p
  const DPOS: [string, number, Color, number, number][] = [
    // name, x, tone, trained log p, initial log p (= reference)
    ['CHOSEN', -380, 'green', -12.0, -12.5],
    ['REJECTED', -270, 'rose', -15.0, -14.0],
  ];
  const pol = DPOS.map(([n, x, c]) => m.box({ x, y: -100, w: 70, d: 70, h: 1, tone: c, look: 'none', spec: `POLICY π_θ · log p(${n.toLowerCase()} | x), summed over the response. Taller = less likely.` }));
  const rf = DPOS.map(([n, x, c, , r]) => m.box({ x: x + 280, y: -100, w: 70, d: 70, h: -r * LK, tone: c, glass: 0.45, look: 'none', label: r.toFixed(1), sub: `REF ${n}`, spec: `REFERENCE π_ref (frozen SFT copy, or adapters off) · log p(${n.toLowerCase()} | x) = ${r.toFixed(1)}.` }));
  const polLbl = m.box({ x: -325, y: 40, w: 4, d: 4, h: 1, tone: 'grey', look: 'none', shadow: false, label: 'POLICY π_θ', sub: 'TRAINED', labelAt: 'front', spec: 'THE POLICY: the only model that gets gradients.' });
  const refLbl = m.box({ x: -45, y: 40, w: 4, d: 4, h: 1, tone: 'grey', look: 'none', shadow: false, label: 'REFERENCE', sub: 'FROZEN', labelAt: 'front', spec: 'TWO MODELS ONLY: policy + frozen reference. No reward model, no sampling: it trains like SFT.' });
  const margin = m.prism({ x: 200, y: -100, base: hex(46), h: 28, tone: 'amber', look: 'none', label: 'MARGIN', labelAt: 'front', spec: 'margin = (lp_w − ref_w) − (lp_l − ref_l). The term β·log(π_θ/π_ref) is an implicit reward.' });
  const dloss = m.box({ x: 380, y: 60, w: 80, d: 80, h: 1, tone: 'mag', look: 'none', spec: 'LOSS = −log σ(β · margin), β = 0.1. Backprop into the policy only.' });
  st.add('dpo', [...pol, ...rf, polLbl, refLbl, margin, dloss]);
  let trained = true;
  function drawDpo(animate: boolean) {
    DPOS.forEach(([n, , , lp, r], i) => {
      const v = trained ? lp : r;
      grow(pol[i], -v * LK, animate);
      m.setLabel(pol[i], v.toFixed(1), n);
    });
    const loss = trained ? 0.621 : 0.693;
    grow(dloss, loss * 150, animate);
    m.setLabel(dloss, loss.toFixed(3), 'LOSS');
    m.setLabel(margin, trained ? 'MARGIN 1.5' : 'MARGIN 0', trained ? 'β × 1.5 = 0.15' : 'POLICY = REFERENCE');
    if (trained) k.readout('CHOSEN +0.5 · REJECTED −1.0', 'LOSS 0.621', 'IMPLICIT REWARDS 0.05 / −0.10 · MARGIN 0.15 · ACCURACY 1 FOR THIS PAIR', 'green');
    else k.readout('AT INITIALISATION', 'LOSS ln 2 = 0.693', 'POLICY = REFERENCE, SO BOTH LOG-RATIOS ARE 0');
  }
  function dpoStep() {
    route([pol[0], margin], 'green', 560);
    route([pol[1], margin], 'rose', 560);
    clock.call(0.3, () => {
      route([rf[0], margin], 'green', 560);
      route([rf[1], margin], 'rose', 560);
    });
    clock.call(1.3, () => route([margin, dloss], 'amber', 520, () => land(dloss, 'mag', 10)));
    clock.call(2.2, () => route([dloss, pol[0], pol[1]], 'mag', 520));
  }

  /* ================= 3 · distillation ================= */
  const teacher = m.box({ x: -400, y: -60, w: 120, d: 110, h: 110, tone: 'mag', look: 'none', label: '70B TEACHER', sub: '1.2 S P50', spec: 'THE TEACHER: a 70B model that meets the quality bar but is slow and costly (illustrative $0.90 per 1M tokens).' });
  const gens = m.box({ x: -180, y: -190, w: 90, d: 60, h: 34, tone: 'grey', look: 'doc', label: '60K ANSWERS', spec: 'SEQUENCE-LEVEL: the teacher generates 60k answers for prompts from production logs (PII scrubbed).' });
  const judge = m.prism({ x: 20, y: -190, base: hex(42), h: 26, tone: 'amber', look: 'none', label: 'JUDGE · 52K KEPT', spec: 'FILTER: keep only answers a judge marks correct (52k). Distil correctness, not confident errors.' });
  const student = m.box({ x: 220, y: -60, w: 70, d: 60, h: 40, tone: 'green', look: 'none', label: '8B STUDENT', sub: '0.25 S P50', labelAt: 'front', spec: 'THE STUDENT: an 8B model SFT-trained with LoRA on the teacher’s outputs.' });
  const SOFT: [string, number][] = [
    ['PARIS', 0.9],
    ['LYON', 0.06],
    ['MARSEILLE', 0.03],
  ];
  const soft = SOFT.map(([n, p], i) => m.box({ x: -180 + i * 120, y: 110, w: 56, d: 56, h: p * 120, tone: i ? 'blue' : 'green', look: 'none', label: p.toFixed(2), sub: n, labelAt: 'front', spec: `SOFT TARGET “${n}” ${p.toFixed(2)}: which wrong answers are almost right (“dark knowledge”). Soften with T, scale the KL by T².` }));
  const SC: [string, number][] = [
    ['BASE 8B', 78],
    ['STUDENT', 91.5],
    ['TEACHER', 93],
  ];
  const sc = SC.map(([n, v], i) => m.box({ x: 300 + i * 100, y: 190, w: 56, d: 56, h: (v - 60) * 4, tone: i === 2 ? 'mag' : i ? 'green' : 'grey', look: 'none', spec: `${n} on the classification + rationale task.` }));
  st.add('kd', [teacher, gens, judge, student, ...sc]);
  st.add('kd-soft', soft);
  type KD = 'base' | 'seq' | 'logit';
  let kd: KD = 'logit';
  function drawKd(animate: boolean) {
    const v = kd === 'base' ? 78 : kd === 'seq' ? 91.5 : 92.3;
    grow(sc[1], (v - 60) * 4, animate);
    SC.forEach(([n, x], i) => m.setLabel(sc[i], `${i === 1 ? v : x}%`, i === 1 ? 'STUDENT' : n));
    m.tone(sc[1], kd === 'base' ? 'grey' : 'green');
    if (animate) m.toggle(kd === 'logit', ...soft);
    const sub = { base: 'NO DISTILLATION: THE BASE 8B MODEL', seq: 'SEQUENCE-LEVEL: SFT ON 52K FILTERED TEACHER ANSWERS · 0.25 S P50 · ~6× LOWER COST', logit: 'PLUS LOGIT-LEVEL KD (T = 2, α = 0.5), SAME-FAMILY TEACHER · ~2× TRAINING TIME' }[kd];
    k.readout(kd === 'base' ? 'BASE 8B' : kd === 'seq' ? 'SEQUENCE-LEVEL KD' : 'SEQUENCE + LOGIT KD', `${v}% · TEACHER 93.0%`, sub, kd === 'base' ? 'rose' : 'green');
  }
  function distil() {
    if (kd === 'base') {
      land(student, 'blue', 8);
      return;
    }
    route([teacher, gens, judge, student], 'mag', 520, () => land(student, 'green', 12));
    if (kd === 'logit') clock.call(0.6, () => soft.forEach((s, i) => clock.call(i * 0.15, () => route([teacher, s, student], i ? 'blue' : 'green', 520))));
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'RLHF: a reward model, PPO and the KL leash',
      body: '<p>It is hard to write the perfect answer but easy to say which of two is better. <b>RLHF</b> (InstructGPT): <b>1 · SFT</b> gives the policy and a frozen reference; <b>2 · a reward model</b> learns from comparisons with −log σ(r_w − r_l); <b>3 · PPO</b> maximises <code>r − β·KL(π_θ ‖ π_ref)</code> with a critic as the baseline. Four models in memory, online generation every step.</p><p>A summariser at β = 0.02: RM score 1.1 → 3.4 in 2,000 steps, but human win rate peaked at step 800 (61%) and fell to <b>48%</b>: summaries grew from 85 to 210 tokens. β = 0.1 plus a length penalty: RM 2.6, win <b>64%</b>, 118 tokens. Today <b>GRPO</b> drops the critic for verifiable rewards.</p>',
      try: () => seg('run', 'Run', [['sft', 'SFT start'], ['b002', 'β 0.02 · step 2,000'], ['b01', 'β 0.1 + length penalty']], run) + toggle('grpo', 'GRPO: drop the critic, sample a group', grpo) + `<div class="pg-row">${button('step', 'One training step', 'primary')}</div>`,
      onTry() {
        k.ui.seg('run', (v) => {
          k.finishBuild();
          run = v as Run;
          drawRl(true);
        });
        k.ui.toggle('grpo', (v) => {
          k.finishBuild();
          grpo = v;
          m.toggle(!grpo, critic);
          drawRl(true);
          step();
        });
        k.ui.click('step', () => {
          k.finishBuild();
          step();
        });
      },
      enter() {
        run = 'b01';
        grpo = false;
      },
      build(t) {
        run = 'sft';
        drawRl(false);
        st.show(t, 'rlhf', HOME, true);
        t.add(step, 2.2);
        t.add(() => {
          run = 'b002';
          k.ui.mark('run', run);
          drawRl(true);
        }, 4.8);
        t.add(() => {
          run = 'b01';
          k.ui.mark('run', run);
          drawRl(true);
          step();
        }, 7.4);
      },
    },
    {
      title: 'DPO: preferences without a reward model',
      body: '<p><b>DPO</b> skips “train a judge, then practise against it”. For a prompt, a chosen y_w and a rejected y_l, it makes the chosen answer relatively more likely and the rejected one less likely <b>compared with a frozen copy of itself</b>: <code>L = −log σ(β · [(lp_w − ref_w) − (lp_l − ref_l)])</code>. Two models, no sampling: it trains like SFT.</p><p>One pair, β = 0.1: policy −12.0 / −15.0, reference −12.5 / −14.0. Log-ratios +0.5 and −1.0, margin 1.5, loss = −log σ(0.15) = <b>0.621</b>; at initialisation it is ln 2 = 0.693. On 10k pairs, rewards/accuracies reached 0.81 and judge win rate rose from 50% to 63%.</p>',
      try: () => seg('pol', 'Policy', [['init', 'At initialisation'], ['trained', 'After the update']], trained ? 'trained' : 'init') + `<div class="pg-row">${button('dstep', 'Score the pair', 'primary')}</div>` + hint('Taller tower = lower log-probability. Watch logps/chosen: if it falls a lot, the model is lowering both answers.'),
      onTry() {
        k.ui.seg('pol', (v) => {
          k.finishBuild();
          trained = v === 'trained';
          m.clear();
          drawDpo(true);
          dpoStep();
        });
        k.ui.click('dstep', () => {
          k.finishBuild();
          m.clear();
          dpoStep();
        });
      },
      enter() {
        trained = true;
      },
      build(t) {
        trained = false;
        drawDpo(false);
        st.show(t, 'dpo', P_DPO);
        t.add(dpoStep, 1.8);
        t.add(() => {
          trained = true;
          k.ui.mark('pol', 'trained');
          drawDpo(true);
        }, 4.6);
        t.add(dpoStep, 5.4);
      },
    },
    {
      title: 'Knowledge distillation: a small student, a big teacher',
      body: '<p>A teacher’s probabilities say more than the right answer: “Paris 0.90, Lyon 0.06, Marseille 0.03” shows which wrong answers are <i>almost</i> right. <b>Logit-level</b> KD matches softened distributions (T = 2–4, KL × T²) and needs the same tokenizer. <b>Sequence-level</b> KD SFT-trains the student on teacher generations: works across tokenizers and with API teachers. <b>On-policy</b> (GKD) scores the student’s own outputs.</p><p>A 70B model at 1.2 s p50: 60k teacher answers, filtered to 52k, train an 8B student: <b>91.5%</b> vs teacher 93.0% and base 78%, at 0.25 s and ~6× lower cost. Adding logit KD (T = 2, α = 0.5): <b>92.3%</b>, ~2× training time. Check the teacher’s licence.</p>',
      try: () => seg('kd', 'Student trained by', [['base', 'No distillation'], ['seq', 'Sequence-level'], ['logit', '+ Logit-level KD']], kd),
      onTry() {
        k.ui.seg('kd', (v) => {
          k.finishBuild();
          kd = v as KD;
          m.clear();
          drawKd(true);
          clock.call(0.4, distil);
        });
      },
      enter() {
        kd = 'logit';
      },
      build(t) {
        kd = 'base';
        drawKd(false);
        st.show(t, 'kd', P_KD);
        t.add(() => {
          kd = 'seq';
          k.ui.mark('kd', kd);
          drawKd(true);
          distil();
        }, 1.8);
        t.add(() => {
          kd = 'logit';
          k.ui.mark('kd', kd);
          drawKd(true);
          distil();
        }, 5);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      run = 'b01';
      grpo = false;
      trained = true;
      kd = 'logit';
    },
  };
}

const script: TopicScript = {
  marks: ['RLHF', 'DPO', 'Distillation'],
  label:
    'A 3D model of alignment and distillation on a plinth: the RLHF loop of policy, critic, frozen reference and frozen reward model with reward, win-rate and length towers; DPO log-probability towers for the policy and reference on one chosen and rejected pair, a margin and the loss; and a 70B teacher whose filtered generations and soft targets train an 8B student, with score towers',
  titleBlock: { title: 'ALIGNMENT · THE PREFERENCE LAB', drawing: 'DRAWING A.04 · GENAI.LEARN', scale: '1 PACKET = 1 SAMPLE · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
