// GenAI & LLM Fundamentals playground: "Judge and author", one station per Learn section on one plinth.
// 1 the same 10,000 support emails/day through a classic classifier (a judge that drops each email in one of 8 bins)
// and an LLM (an author that writes a JSON summary and a draft), or the hybrid; the three model families stand behind.
// 2 the next-token loop: "The capital of France is" → probability towers for " Paris", " a", " located", " the" that
// temperature sharpens or flattens and top-p cuts, a real sampler, and a context tower the chat resends every turn.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_LLM: Pose = { az: -0.1, el: 0.56, zoom: 0.84, fx: 0, fy: -20 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'JUDGE AND AUTHOR · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · judge vs author ================= */
  const inbox = m.box({ x: -470, y: 0, w: 64, d: 56, h: 30, look: 'doc', label: 'SUPPORT EMAILS', sub: '10,000 / DAY', labelAt: 'front', spec: 'THE TASK: route 10,000 support emails a day. Each is messy natural text, ~300 tokens.' });
  const judge = m.box({ x: -200, y: -150, w: 130, d: 84, h: 36, tone: 'blue', look: 'none', label: 'CLASSIC ML', sub: 'A JUDGE: PICKS A LABEL', spec: 'CLASSIC ML: label 5,000 emails into 8 categories and train a classifier. It returns “billing” with 0.93 confidence, but can’t explain itself or draft a reply.' });
  const bins = [...Array(8)].map((_, i) => m.box({ x: 20 + i * 34, y: -150, w: 26, d: 40, h: 12, tone: i === 2 ? 'green' : 'grey', look: 'none', spec: i === 2 ? 'CATEGORY “billing”: the classifier’s pick, 0.93 confidence.' : 'ONE OF THE 8 CATEGORIES the classifier was trained on.' }));
  const author = m.box({ x: -200, y: 140, w: 110, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'LLM', sub: 'AN AUTHOR: WRITES NEW TEXT', labelAt: 'front', spec: 'GENERATIVE AI: prompt an LLM with the email + the category list. It produces brand-new content that resembles what it learned from.' });
  const outC = card(k, m, { x: 170, y: 175, w: 470, h: 112, spec: 'THE LLM’S OUTPUT: a category, a summary and a draft reply, in one go.' });
  txt(k, outC.g, -220, 26, 'LLM OUTPUT · JSON', 'pg-lbl');
  const outL = rows(k, outC.g, -220, 52, 3, 22);
  const FAM: [string, string, Color][] = [
    ['LLMS', 'TEXT · CODE · JSON', 'mag'],
    ['DIFFUSION', 'IMAGES · VIDEO · AUDIO', 'cyan'],
    ['MULTIMODAL', 'TEXT ↔ IMAGES / AUDIO', 'amber'],
  ];
  const FAM_SPEC = [
    'LARGE LANGUAGE MODELS generate text, code and JSON: predict the next token, repeat. Claude, GPT, Gemini, Llama, Qwen.',
    'DIFFUSION MODELS generate images, video and audio: start from noise, denoise step by step. Stable Diffusion, Imagen, Sora-style video.',
    'MULTIMODAL MODELS: text from images or audio (and back), with a shared token space for many modalities.',
  ];
  const fams = FAM.map(([n, sub, c], i) => m.prism({ x: 300 + i * 115, y: -175, base: hex(34), h: i === 1 ? 74 : 46, tone: c, look: 'none', label: n, sub, labelAt: i === 1 ? 'top' : 'below', spec: FAM_SPEC[i] }));
  const tJudge = m.trace([[-430, -20], [-430, -150], [-260, -150]]);
  const tAuthor = m.trace([[-430, 20], [-430, 140], [-260, 140]]);
  st.add('ml', [inbox, judge, ...bins, author, ...fams], [outC], [tJudge, tAuthor]);
  type Mode = 'classic' | 'genai' | 'hybrid';
  let mode: Mode = 'genai';
  function drawMode() {
    const classic = mode !== 'genai';
    const gen = mode !== 'classic';
    m.tone(judge, classic ? 'blue' : 'grey');
    m.tone(author, gen ? 'mag' : 'grey');
    bins.forEach((b, i) => m.tone(b, classic && i === 2 ? 'green' : 'grey'));
    const json = mode === 'hybrid'
      ? ['{"summary":"Customer double-charged £49.99 on 3 March",', ' "draft_reply":"Hi Sam, sorry about the duplicate charge…"}', '(routing stays with the classifier)']
      : ['{"category":"billing",', ' "summary":"Customer double-charged £49.99 on 3 March",', ' "draft_reply":"Hi Sam, sorry about the duplicate charge…"}'];
    outL.forEach((e, i) => {
      e.textContent = gen ? json[i] : i === 0 ? 'no text: a label and a confidence only' : '';
      e.style.fill = !gen || (mode === 'hybrid' && i === 2) ? 'var(--pen-2)' : '';
    });
    if (mode === 'classic') k.readout('CLASSIC ML · A JUDGE', '“billing” · 0.93', 'TRAINED ON 5,000 LABELLED EMAILS · 8 CATEGORIES', 'blue');
    else if (mode === 'genai') k.readout('GENAI · AN AUTHOR', '≈ $14.50 / DAY', '10,000 × (700 IN × $1 + 150 OUT × $5) / 1M', 'mag');
    else k.readout('HYBRID · THE USUAL WINNER', 'CLASSIFIER ROUTES', 'THE LLM WRITES ONLY THE SUMMARY + DRAFT', 'green');
  }
  function sendMode() {
    m.tube(clock.timeline(), 0, mode !== 'genai', tJudge);
    m.tube(clock.timeline(), 0, mode !== 'classic', tAuthor);
    if (mode !== 'genai') route([inbox, judge, bins[2]], 'blue', 560, () => land(bins[2], 'green', 8));
    if (mode !== 'classic') route([inbox, author], 'amber', 520, () => land(author, 'mag', 10));
  }

  /* ================= 2 · the next-token loop ================= */
  const TOK = ['" Paris"', '" a"', '" located"', '" the"'];
  const PROBS: Record<string, number[]> = { '0.5': [0.98, 0.015, 0.005, 0.002], '1.0': [0.8, 0.1, 0.06, 0.04], '2.0': [0.54, 0.19, 0.15, 0.12] };
  const NUC = [0.89, 0.11]; // top-p 0.9 at T = 1.0: Paris + a, renormalised
  const PH = 220; // tower height for probability 1
  const prompt = m.box({ x: -330, y: 170, w: 330, d: 50, h: 14, tone: 'grey', look: 'none', label: '“THE CAPITAL OF FRANCE IS”', sub: 'THE PROMPT, AS TOKENS', labelAt: 'front', spec: 'THE PROMPT: the model reads it as tokens (word pieces), ~4 English characters each.' });
  const next = m.box({ x: -90, y: 170, w: 110, d: 50, h: 14, tone: 'green', look: 'none', label: '" PARIS"', sub: 'APPENDED', labelAt: 'front', spec: 'THE SAMPLED TOKEN is appended; the loop repeats until a stop token or max_tokens.' });
  const brain = m.box({ x: -350, y: -80, w: 110, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'LLM', sub: 'LOGITS → SOFTMAX', spec: 'THE MODEL outputs a probability for every token in its vocabulary. Temperature divides the logits before softmax.' });
  const TX = [-120, 0, 120, 240];
  const towers = TOK.map((tk, i) => m.box({ x: TX[i], y: -90, w: 72, d: 72, h: PROBS['1.0'][i] * PH, tone: i ? 'cyan' : 'blue', look: 'none', label: tk.toUpperCase(), sub: PROBS['1.0'][i].toFixed(2), spec: `NEXT-TOKEN CANDIDATE ${tk}.` }));
  const ctxT = m.prism({ x: 440, y: 90, base: cyl(48), h: 10, tone: 'amber', look: 'none', label: 'TURN 1', sub: '~300 TOKENS RESENT', labelAt: 'below', spec: 'STATELESS: the model remembers nothing between calls. A chat is your app resending the whole conversation every turn.' });
  const tLoop = m.trace([[-90, 140], [-90, 40], [-280, 40], [-280, -40]], { dashed: true });
  st.add('llm', [prompt, next, brain, ...towers, ctxT], [], [tLoop]);
  let temp = '1.0';
  let topP = false;
  let turns = 1;
  const probs = () => (topP ? [...NUC, 0, 0] : PROBS[temp]);
  function drawProbs(animate: boolean) {
    const p = probs();
    towers.forEach((o, i) => {
      const h = Math.max(p[i] * PH, 0.6);
      o.H = h;
      clock.to(o, { h, duration: animate ? 0.7 : 0.01, ease: 'power3.inOut' });
      m.setLabel(o, p[i] ? TOK[i].toUpperCase() : '', p[i] ? (p[i] < 0.01 ? p[i].toFixed(3) : p[i].toFixed(2)) : '');
      m.tone(o, p[i] ? (i ? 'cyan' : 'blue') : 'grey');
    });
    if (topP) k.readout('T = 1.0 · TOP-P = 0.9', 'PARIS 0.89 · A 0.11', '0.80 + 0.10 = 0.90 KEPT, RENORMALISED');
    else k.readout(`TEMPERATURE ${temp}`, `" PARIS" ${PROBS[temp][0].toFixed(2)}`, temp === '0.5' ? 'LOWER T SQUASHES THE TAIL' : temp === '2.0' ? 'HIGHER T FLATTENS IT: ODD CONTINUATIONS APPEAR' : 'THE MODEL’S OWN DISTRIBUTION');
  }
  function sample(pick?: number) {
    const p = probs();
    let i = pick ?? 0;
    if (pick === undefined) {
      let r = Math.random() * p.reduce((a, b) => a + b, 0);
      i = p.findIndex((q) => (r -= q) < 0);
      if (i < 0) i = 0;
    }
    route([brain, towers[i]], 'amber', 620, () => {
      land(towers[i], 'amber', 8);
      m.setLabel(next, TOK[i].toUpperCase(), 'APPENDED');
      m.tone(next, i ? 'amber' : 'green');
      m.send([R(towers[i]), [next.x, next.y, next.H + 5, 1]], i ? 'amber' : 'green', { speed: 520, onDone: () => land(next, i ? 'amber' : 'green', 10) });
    });
  }
  function drawTurns(animate: boolean) {
    const h = 10 + (turns - 1) * (190 / 19);
    ctxT.H = h;
    clock.to(ctxT, { h, duration: animate ? 0.4 : 0.01 });
    m.setLabel(ctxT, `TURN ${turns}`, `~${(turns * 300).toLocaleString('en-US')} TOKENS RESENT`);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Generative AI is an author; classic ML is a judge',
      body: '<p>Classic machine learning is a <b>judge</b>: is this email billing? It picks a label or a number. Generative AI is an <b>author</b>: it learns a probability distribution over data and, given a prompt, <b>samples</b> brand-new content. Three families: <b>LLMs</b> (text, code, JSON), <b>diffusion</b> (images, video, audio) and <b>multimodal</b> models.</p><p>One foundation model does thousands of tasks with just a prompt. Use it where language is messy; use plain code for exact rules, arithmetic and sub-50 ms budgets. Treat its output as a smart intern’s draft: verify it.</p>',
      try: () => seg('mode', 'Route the emails with', [['classic', 'Classic ML'], ['genai', 'GenAI'], ['hybrid', 'Hybrid']], mode) + hint('10,000 emails a day · ~700 input + ~150 output tokens each · illustrative $1 / $5 per 1M tokens'),
      onTry() {
        k.ui.seg('mode', (v) => {
          k.finishBuild();
          mode = v as Mode;
          m.clear();
          drawMode();
          sendMode();
        });
      },
      enter() {
        mode = 'genai';
      },
      build(t) {
        st.show(t, 'ml', HOME, true);
        m.drawTrace(t, 1.2, true, tJudge, tAuthor);
        t.add(() => m.tag(inbox.x, inbox.y, 80, '“I was charged twice…”', 'amber'), 1.6);
        t.add(() => {
          mode = 'classic';
          drawMode();
          sendMode();
        }, 2);
        t.add(() => {
          mode = 'genai';
          drawMode();
          sendMode();
        }, 4.4);
      },
      ambient: () =>
        clock.loop(() => {
          if (mode !== 'genai') route([inbox, judge, bins[2]], 'blue', 600);
          if (mode !== 'classic') route([inbox, author], 'amber', 520);
        }, 2.8),
    },
    {
      title: 'An LLM predicts one token, appends it, and repeats',
      body: '<p>An LLM is autocomplete on a planetary scale: it reads <b>tokens</b>, outputs a probability for every possible next token, <b>samples one, appends it</b>, and repeats until a stop token or <code>max_tokens</code>. Pre-training gives knowledge; SFT and RLHF/DPO make it follow instructions.</p><p><b>Temperature</b> divides the logits: low sharpens (" Paris" 0.98 at 0.5), high flattens (0.54 at 2.0). <b>Top-p 0.9</b> keeps only " Paris" + " a" and renormalises to 0.89 / 0.11. Tune one, not both. The model is <b>stateless</b>: turn 20 of a chat resends ~6,000 tokens.</p>',
      try: () =>
        seg('temp', 'Temperature', [['0.5', 'T 0.5'], ['1.0', 'T 1.0'], ['2.0', 'T 2.0']], temp) +
        toggle('topp', 'Top-p 0.9 (at T 1.0)', topP) +
        `<div class="pg-row">${button('sample', 'Sample a token', 'primary')}</div>` +
        slider('turns', 'Chat turn', 1, 20, turns, ''),
      onTry() {
        k.ui.seg('temp', (v) => {
          k.finishBuild();
          temp = v;
          if (topP && v !== '1.0') {
            topP = false;
            k.ui.el<HTMLInputElement>('topp').checked = false;
          }
          drawProbs(true);
        });
        k.ui.toggle('topp', (on) => {
          k.finishBuild();
          topP = on;
          if (on) {
            temp = '1.0';
            k.ui.mark('temp', '1.0');
          }
          drawProbs(true);
        });
        k.ui.click('sample', () => {
          k.finishBuild();
          sample();
        });
        k.ui.bind('turns', '', (v) => {
          k.finishBuild();
          turns = v;
          drawTurns(true);
        });
      },
      enter() {
        temp = '1.0';
        topP = false;
        turns = 1;
      },
      build(t) {
        st.show(t, 'llm', P_LLM);
        m.drawTrace(t, 1.2, true, tLoop);
        t.add(() => {
          drawProbs(false);
          drawTurns(false);
          route([prompt, brain], 'blue', 520, () => land(brain, 'mag'));
        }, 1.4);
        t.add(() => sample(0), 2.6);
        t.add(() => {
          temp = '0.5';
          k.ui.mark('temp', '0.5');
          drawProbs(true);
        }, 4.6);
        t.add(() => {
          temp = '2.0';
          k.ui.mark('temp', '2.0');
          drawProbs(true);
        }, 6.2);
        t.add(() => {
          temp = '1.0';
          k.ui.mark('temp', '1.0');
          drawProbs(true);
        }, 7.8);
        t.add(() => {
          turns = 20;
          k.ui.set('turns', 20);
          drawTurns(true);
          land(ctxT, 'amber', 12);
        }, 8.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      mode = 'genai';
      temp = '1.0';
      topP = false;
      turns = 1;
      towers.forEach((o, i) => (o.H = PROBS['1.0'][i] * PH));
      ctxT.H = 10;
    },
  };
}

const script: TopicScript = {
  marks: ['Judge vs author', 'The next-token loop'],
  label:
    'A 3D model of generative AI, one station per section on a plinth: support emails routed by a classic classifier into eight bins or by an LLM that writes a JSON summary and draft, beside towers for LLMs, diffusion and multimodal models; and the next-token loop with probability towers for the prompt “The capital of France is” that temperature and top-p reshape, and a context tower the chat resends every turn',
  titleBlock: { title: 'GENAI · JUDGE AND AUTHOR', drawing: 'DRAWING G.01 · GENAI.LEARN', scale: '1 TOWER = 1 CANDIDATE TOKEN · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
