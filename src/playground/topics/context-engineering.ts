// Context Engineering playground: "The context window", one station per Learn section on one plinth.
// 1 compression as a descending ladder: 12 retrieved chunks, a rerank gate, a sentence-filter gate, 410 tokens left;
// 2 context engineering: a support copilot's four context slots as towers inside a 200K glass window, before and after.
// Every number on the sheet is the section's own (its text or worked example).
import { hint, seg, toggle } from '../engine/controls';
import { type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.18, el: 0.56, zoom: 0.84, fx: 0, fy: -10, cy: 360 };
const P_CTX: Pose = { az: -0.14, el: 0.54, zoom: 0.84, fx: 0, fy: 0, cy: 380 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE CONTEXT WINDOW · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const say = (els: SVGTextElement[], lines: string[], c?: Color) => {
    els.forEach((e, i) => (e.textContent = lines[i] ?? ''));
    els[0].style.fill = c ? `var(--${c})` : '';
  };

  /* ================= 1 · context compression ================= */
  const TK = 0.025; // height per token
  const user = m.box({ x: -490, y: 150, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', labelAt: 'front', spec: 'THE QUERY: “What is the refund window for damaged items?”' });
  /** a pile of `n` blocks that together stand `tokens` tall */
  const pile = (x: number, n: number, tokens: number, tone: Color, what: string) =>
    Array.from({ length: n }, (_, i) => m.box({ x, y: -60, z0: (i * tokens * TK) / n, w: 96, d: 80, h: Math.max(1.2, (tokens * TK) / n - 1.2), tone, look: 'none', spec: what }));
  const STEPS: [string, string, number, number, Color][] = [
    ['RETRIEVED', '12 CHUNKS', 6400, 12, 'blue'],
    ['RERANK ≥ 0.3', '5 CHUNKS', 2700, 5, 'cyan'],
    ['SENTENCE FILTER', '9 SENTENCES', 410, 9, 'green'],
  ];
  const PX = [-300, -40, 220];
  const piles = STEPS.map(([n, s, tok, cnt, c], i) => pile(PX[i], cnt, tok, c, `${n}: ${s}, ${tok.toLocaleString('en-US')} tokens.`));
  // the label rides on the top block of each pile
  piles.forEach((p, i) => {
    const [, s, tok] = STEPS[i];
    m.setLabel(p[p.length - 1], `${tok.toLocaleString('en-US')} TOKENS`, s);
  });
  const gates = [
    m.box({ x: -170, y: -60, w: 10, d: 150, h: 90, tone: 'cyan', glass: 0.18, shadow: false, look: 'none', label: 'RERANK THRESHOLD 0.3', labelAt: 'front', spec: 'CHUNK FILTERING: drop chunks below a rerank threshold (here 0.3), dedupe near-duplicates. Low risk.' }),
    m.box({ x: 90, y: -60, w: 10, d: 150, h: 90, tone: 'green', glass: 0.18, shadow: false, look: 'none', label: 'COSINE ≥ 0.55', labelAt: 'front', spec: 'EXTRACTIVE: keep only sentences with cosine ≥ 0.55 to the query (an embedding sentence filter).' }),
  ];
  const llm = m.box({ x: 450, y: -60, w: 100, d: 84, h: 40, tone: 'mag', look: 'robot', label: 'LLM', spec: 'THE SAME ANSWER and citation as the uncompressed run: “30 days from delivery, with photos”.' });
  const cmpC = card(k, m, { x: 260, y: 220, w: 440, h: 70 });
  const cmpL = rows(k, cmpC.g, -204, 28, 2, 22);
  st.add('compress', [user, ...piles.flat(), ...gates, llm], [cmpC]);
  let stage = 2;
  function drawStage() {
    piles.forEach((p, i) => p.forEach((o) => clock.to(o, { lift: i === stage ? 14 : 0, duration: 0.35 })));
    const [n, s, tok] = STEPS[stage];
    const last = stage === 2;
    say(cmpL, last ? ['“30 days from delivery, with photos”', 'same answer and citation as the 6,400-token run'] : [`${n} · ${s} · ${tok.toLocaleString('en-US')} tokens`, stage ? 'still more than the answer needs' : 'the answer depends on far fewer'], last ? 'green' : undefined);
    k.readout(`CONTEXT SENT · ${n}`, `${tok.toLocaleString('en-US')} TOKENS`, last ? '≈ 1.2B TOKENS/DAY ≈ $3,600/DAY SAVED · TTFT ≈ −300 MS' : 'AT 200K QUERIES/DAY, INPUT TOKENS DOMINATE COST', last ? 'green' : undefined);
  }
  function sendStage(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawStage();
      const top = piles[stage][piles[stage].length - 1];
      route([top, llm], STEPS[stage][4], 560, () => land(llm, STEPS[stage][4], stage === 0 ? 20 : 10));
    }, at);
  }

  /* ================= 2 · context engineering ================= */
  const SLOTS: [string, number, number, string][] = [
    // slot, K tokens before, after, what changed
    ['TOOLS', 11, 2, '40 tools → routed to the 6 relevant ones'],
    ['HISTORY', 38, 3, 'full 30 turns → last 4 turns + a 300-token summary'],
    ['CHUNKS', 36, 4.5, '25 chunks → reranked top 6, best first'],
    ['CRM JSON', 7, 0.4, 'raw CRM JSON → projected to 8 fields'],
  ];
  const KH = 2.6; // height per K tokens
  const SX = [-330, -190, -50, 90];
  const slots = SLOTS.map(([n, b, a, what], i) => m.box({ x: SX[i], y: -40, w: 90, d: 90, h: b * KH, tone: 'amber', look: 'none', label: `${b}K`, sub: n, spec: `${n}: ${b}K → ${a}K tokens (${what}).` }));
  const WIN_K = 200;
  const WK = 0.9; // the window column: height per K tokens
  const window_ = m.box({ x: 290, y: -40, w: 110, d: 110, h: WIN_K * WK, tone: 'grey', glass: 0.12, shadow: false, look: 'none', label: '200K WINDOW', labelAt: 'side', spec: 'THE MODEL’S 200K-TOKEN WINDOW: a fixed space, so everything in it must earn its place.' });
  const fill = m.box({ x: 290, y: -40, w: 96, d: 96, h: 92 * WK, tone: 'rose', look: 'none', label: '', spec: 'TOKENS SENT PER TURN' });
  const ceLlm = m.box({ x: 470, y: 170, w: 100, d: 84, h: 40, tone: 'mag', look: 'robot', label: 'COPILOT', labelAt: 'front', spec: 'A SUPPORT COPILOT on a 200K-token model.' });
  const ceC = card(k, m, { x: -150, y: 220, w: 520, h: 92 });
  const ceL = rows(k, ceC.g, -244, 28, 3, 22);
  st.add('engineer', [...slots, window_, fill, ceLlm], [ceC]);
  let tuned = true;
  function drawTuned(animate: boolean) {
    SLOTS.forEach(([n, b, a], i) => {
      const H = Math.max(1.5, (tuned ? a : b) * KH);
      slots[i].H = H;
      if (animate) clock.to(slots[i], { h: H, duration: 0.8, ease: 'power3.inOut', delay: i * 0.08 });
      else if (slots[i].alpha > 0.5) slots[i].h = H;
      m.setLabel(slots[i], `${tuned ? a : b}K`, n);
      m.tone(slots[i], tuned ? 'green' : 'amber');
    });
    fill.H = (tuned ? 11 : 92) * WK;
    if (animate) clock.to(fill, { h: fill.H, duration: 0.9, ease: 'power3.inOut' });
    else if (fill.alpha > 0.5) fill.h = fill.H;
    m.tone(fill, tuned ? 'green' : 'rose');
    m.setLabel(fill, tuned ? '~11K' : '92K');
    say(
      ceL,
      tuned
        ? ['~11K TOKENS (−88%) · accuracy 83% · p50 TTFT 1.2 s', 'cached system + tools prefix: cache hits on most turns', 'stable first, best evidence at the edges, question last']
        : ['92K TOKENS PER TURN · accuracy 71% · p50 TTFT 4.1 s', '40 tools, the full 30-turn history, 25 chunks, raw CRM JSON', 'more context is not better: context rot, lost in the middle'],
      tuned ? 'green' : 'rose',
    );
    k.readout('GOLDEN-SET ACCURACY', tuned ? '83%' : '71%', tuned ? 'P50 TTFT 4.1 S → 1.2 S' : 'P50 TTFT 4.1 S', tuned ? 'green' : 'rose');
  }
  function sendTurn(t: gsap.core.Timeline, at: number) {
    t.add(() => slots.forEach((o, i) => clock.call(i * 0.15, () => route([o, fill], tuned ? 'green' : 'amber', 620))), at);
    t.add(() => route([fill, ceLlm], tuned ? 'green' : 'rose', 520, () => land(ceLlm, tuned ? 'green' : 'rose', tuned ? 10 : 20)), at + 1.4);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Context compression: fewer tokens, same answer',
      body: '<p>Retrieval often hands over 20 chunks × 500 tokens while the answer needs a few hundred. <b>Context compression</b> removes what the model does not need, in a ladder from cheapest to most aggressive: <b>chunk filtering</b>, <b>extractive</b> sentence selection, <b>token-level</b> pruning (LLMLingua) and <b>abstractive</b> summaries. Stop as soon as you fit the budget.</p><p>“What is the refund window for damaged items?”: 12 chunks, <b>6,400</b> tokens → rerank threshold 0.3 keeps 5 chunks, <b>2,700</b> → a sentence filter (cosine ≥ 0.55) keeps 9 sentences, <b>410</b>. Same answer, same citation.</p>',
      try: () => seg('stage', 'Send', [['0', '12 chunks'], ['1', 'After rerank'], ['2', 'After sentence filter']], String(stage)) + hint('Skip compression under ~2K tokens: the compressor’s latency then costs more than it saves. Protect numbers, negations, IDs and code.'),
      onTry() {
        k.ui.seg('stage', (v) => {
          k.finishBuild();
          stage = +v;
          m.clear();
          k.rerun('cmp', (t) => sendStage(t, 0));
        });
      },
      enter() {
        stage = 2;
      },
      build(t) {
        st.show(t, 'compress', HOME, true);
        t.add(() => {
          m.tag(user.x, user.y, 80, '“What is the refund window for damaged items?”', 'amber');
          route([user, piles[0][11]], 'amber', 600);
        }, 2.2);
        [0, 1, 2].forEach((i) => {
          t.add(() => (stage = i), 3 + i * 2);
          if (i) t.add(() => route([piles[i - 1][piles[i - 1].length - 1], gates[i - 1], piles[i][piles[i].length - 1]], STEPS[i][4], 560), 3 + i * 2 - 1);
          sendStage(t, 3 + i * 2);
        });
      },
    },
    {
      title: 'Context engineering: what goes in, in what order, within what budget',
      body: '<p><b>Context</b> is everything the model sees on a call: instructions, tool definitions, examples, retrieved documents, memory, tool results and history. Context engineering curates “the optimal set of tokens” for each call, like packing a carry-on bag. Models suffer <b>context rot</b>, and accuracy is <b>U-shaped by position</b>: the middle is used worst.</p><p>A support copilot sent <b>92K</b> tokens a turn (71% accurate, 4.1 s to first token). Routed tools, a summarised history, reranked chunks and projected JSON: <b>~11K</b> tokens (−88%), <b>83%</b> accurate, <b>1.2 s</b>.</p>',
      try: () => toggle('tune', 'Engineer the context', tuned) + hint('Budget each slot, keep stable content first so the prefix caches, and leave an output reserve.'),
      onTry() {
        k.ui.toggle('tune', (on) => {
          k.finishBuild();
          tuned = on;
          m.clear();
          drawTuned(true);
          k.rerun('ce', (t) => sendTurn(t, 0.8));
        });
      },
      enter() {
        tuned = true;
      },
      build(t) {
        tuned = false;
        drawTuned(false);
        st.show(t, 'engineer', P_CTX);
        sendTurn(t, 1.6);
        t.add(() => {
          tuned = true;
          m.clear();
          drawTuned(true);
        }, 4.4);
        sendTurn(t, 5.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      stage = 2;
      tuned = true;
    },
  };
}

const script: TopicScript = {
  marks: ['Compression', 'Context engineering'],
  label:
    'A 3D model of context engineering, one station per section on a plinth: a descending ladder of retrieved chunks through a rerank gate and a sentence-filter gate down to 410 tokens, and four context slots as towers beside a 200K glass window that shrinks from 92K to about 11K tokens',
  titleBlock: { title: 'CONTEXT · THE WINDOW', drawing: 'DRAWING C.01 · GENAI.LEARN', scale: 'HEIGHT = TOKENS · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
