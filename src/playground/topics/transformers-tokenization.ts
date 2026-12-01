// Transformers & Tokenization playground: "Tokens in, probabilities out", one station per Learn section on one plinth.
// 1 a decoder-only transformer as a tower: five token tiles feed an embedding slab, 12 blocks of self-attention + MLP
// (GPT-2 small), an output head with a 50,257-long logit vector and four candidate towers; prefill sends all five
// tokens up at once, decode one pass per new token; attention beams fan out from " of" to the past only (causal mask)
// or both ways (encoder-only, BERT). 2 a tokenizer bench: a sentence bar (one unit per character) cut into token tiles
// for each of the section's o200k_base examples, BPE merging strawberry's 10 bytes into st · raw · berry, and the
// tokenizers' vocabularies as towers. Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, toggle } from '../engine/controls';
import { rect, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations } from '../kit/cards';

const HOME: Pose = { az: -0.18, el: 0.56, zoom: 0.8, fx: 0, fy: -30, cy: 380 };
const P_TOK: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'TOKENS IN, PROBABILITIES OUT · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · the transformer tower ================= */
  const WORDS = ['THE', '␣CAPITAL', '␣OF', '␣FRANCE', '␣IS'];
  const TXS = [-420, -310, -200, -90, 20, 130, 240];
  const toks = WORDS.map((w, i) => m.box({ x: TXS[i], y: 210, w: 92, d: 46, h: 12, tone: 'blue', look: 'none', label: w, labelAt: 'front', spec: `TOKEN ${i + 1} of 5 in o200k_base: “${w.replace('␣', ' ')}”. Each id looks up a learned vector.` }));
  const outs = ['␣PARIS', '.'].map((w, i) => m.box({ x: TXS[5 + i], y: 210, w: 92, d: 46, h: 12, tone: 'green', look: 'none', label: w, labelAt: 'front', spec: i ? 'THE NEXT PASS: with 6 tokens in, the whole stack runs again and gives “.”' : 'GREEDY DECODING picks “ Paris” and appends it: 6 tokens.' }));
  const SX = -200;
  const SY = -60;
  const emb = m.box({ x: SX, y: SY, w: 380, d: 120, h: 12, tone: 'blue', look: 'none', label: 'EMBEDDINGS + POSITION (ROPE)', labelAt: 'side', spec: 'TOKEN IDS → EMBEDDINGS: each id looks up a learned vector (4,096 numbers in Llama 3 8B). Position is mixed in; modern models use RoPE.' });
  const NB = 12;
  const BZ = (i: number) => 18 + i * 15;
  const attn = [...Array(NB)].map((_, i) => m.box({ x: SX - 95, y: SY, z0: BZ(i), w: 185, d: 110, h: 9, tone: 'cyan', look: 'none', shadow: false, spec: 'SELF-ATTENTION: every token looks back at earlier tokens and pulls in what is relevant (“it” looks at “the cat”). A causal mask blocks the future.' }));
  const mlp = [...Array(NB)].map((_, i) => m.box({ x: SX + 100, y: SY, z0: BZ(i), w: 175, d: 110, h: 9, tone: 'mag', look: 'none', shadow: false, spec: 'MLP (FEED-FORWARD): each token processes what it gathered; most of the model’s “knowledge” lives here. Residuals + normalisation keep the stack trainable.' }));
  const head = m.box({ x: SX, y: SY, z0: BZ(NB) + 6, w: 380, d: 120, h: 8, tone: 'amber', look: 'none', shadow: false, spec: 'OUTPUT HEAD: the last position’s vector becomes logits, one score per vocabulary entry (50,257 in GPT-2 small), then softmax → probabilities → a sampler picks a token.' });
  const CAND: [string, number][] = [['␣PARIS', 0.21], ['␣THE', 0.09], ['␣A', 0.05], ['␣NOW', 0.03]];
  const cands = CAND.map(([w, p], i) => m.box({ x: 170 + i * 95, y: -150, w: 64, d: 64, h: p * 520, tone: i ? 'cyan' : 'green', look: 'none', label: w, sub: p.toFixed(2), spec: `CANDIDATE “${w.replace('␣', ' ')}” · ${p.toFixed(2)} after softmax (illustrative).` }));
  const FAM: Record<string, string> = { dec: 'DECODER-ONLY · GPT, CLAUDE, LLAMA', enc: 'ENCODER-ONLY · BERT' };
  // attention fan: from a point above " of" to every token it may look at
  const SRC = 2;
  const fan = toks.map((o) => m.beam(() => [toks[SRC].x, toks[SRC].y, 70], () => [o.x, o.y, o.H + 4], 'cyan'));
  fan.forEach((b) => m.beamStyle(b, { dash: 'solid', width: 1.8 }));
  st.add('tower', [...toks, emb, ...attn, ...mlp, head, ...cands], [], fan);
  let fam: 'dec' | 'enc' = 'dec';
  let phase: 'prefill' | 'decode' = 'prefill';
  const blocks = [...attn, ...mlp];
  const up = (x: number, lane: number): Way[] => [
    [x, 210, 17, 0],
    [SX - 95 + lane, SY, 14, 1],
    [SX - 95 + lane, SY, BZ(NB) + 16, 0],
  ];
  function drawFan() {
    const enc = fam === 'enc';
    fan.forEach((b, i) => {
      const ok = enc || i <= SRC;
      m.beamStyle(b, { color: ok ? (i === SRC ? 'amber' : 'cyan') : 'rose', dash: ok ? 'solid' : 'dashed', width: ok ? 2 : 1 });
      clock.to(b, { on: ok ? 1 : 0.25, duration: 0.3 });
    });
    k.readout(FAM[fam], enc ? 'SEES BOTH WAYS' : 'SEES ONLY THE PAST', enc ? 'FOR EMBEDDINGS AND CLASSIFICATION' : 'THE CAUSAL MASK FORBIDS LOOKING AHEAD', enc ? 'amber' : 'cyan');
  }
  const glowStack = (c: Color) => blocks.forEach((b, i) => clock.call((i % NB) * 0.06, () => m.burst(b.x, b.y, b.z0 + 9, c, 2)));
  function prefill(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      phase = 'prefill';
      m.set(false, ...outs);
      k.readout('PREFILL · ONE PARALLEL PASS', '5 TOKENS IN', 'READ IN A FEW MS', 'blue');
      toks.forEach((o, i) => m.send([R(o), ...up(o.x, i * 40 - 70), [head.x, head.y, head.z0 + 14, 0]], 'blue', { speed: 520 }));
      glowStack('cyan');
    }, at);
    t.add(() => m.send([[head.x, head.y, head.z0 + 14, 0], R(cands[0])], 'green', { speed: 520, onDone: () => land(cands[0], 'green', 12) }), at + 1.6);
    t.add(() => {
      m.toggle(true, outs[0]);
      k.readout('GREEDY PICK', '“ PARIS” · 0.21', '50,257 LOGITS → SOFTMAX → ONE TOKEN', 'green');
    }, at + 2.4);
  }
  function decode(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      phase = 'decode';
      m.set(true, outs[0]);
      m.set(false, outs[1]);
      k.readout('DECODE · ONE PASS PER OUTPUT TOKEN', '6 TOKENS IN → “.”', 'A 300-TOKEN ANSWER = 300 SEQUENTIAL STEPS', 'amber');
      m.send([R(outs[0]), ...up(outs[0].x, 140), [head.x, head.y, head.z0 + 14, 0]], 'amber', { speed: 420 });
      glowStack('amber');
    }, at);
    t.add(() => m.send([[head.x, head.y, head.z0 + 14, 0], [outs[1].x, outs[1].y, 20, 1]], 'amber', { speed: 520 }), at + 1.4);
    t.add(() => {
      m.toggle(true, outs[1]);
      k.readout('~5 S FOR 300 TOKENS AT 60 TOKENS/S', 'STREAM IT', 'CAP MAX_TOKENS · OUTPUT PRICED 3–5× INPUT', 'amber');
    }, at + 2.2);
  }

  /* ================= 2 · tokenization ================= */
  type Sample = { name: string; text: string; chars: number | null; n: number; pieces: string[]; vocab: number; note: string };
  const SAMPLES: Record<string, Sample> = {
    en: { name: 'ENGLISH', text: '“YOUR ORDER WILL ARRIVE BY TOMORROW.”', chars: 35, n: 7, pieces: ['Your', 'order', 'will', 'arrive', 'by', 'tomorrow', '.'], vocab: 2, note: '≈ 4 CHARACTERS PER TOKEN IN ENGLISH' },
    hi: { name: 'HINDI', text: 'THE SAME SENTENCE IN HINDI', chars: 29, n: 10, pieces: ['आप', 'का', 'ऑ', 'र्ड'], vocab: 2, note: 'STILL ~1.4× THE ENGLISH COUNT' },
    hi1: { name: 'HINDI · CL100K', text: 'THE SAME SENTENCE IN HINDI', chars: 29, n: 31, pieces: [], vocab: 1, note: 'THE BIGGER O200K VOCABULARY CUT THIS ~3×' },
    ja: { name: 'JAPANESE', text: 'THE SAME SENTENCE IN JAPANESE', chars: 14, n: 11, pieces: ['明', '日', 'まで', 'に'], vocab: 2, note: 'NON-LATIN SCRIPTS USE MORE TOKENS PER CHARACTER' },
    sb: { name: 'STRAWBERRY', text: '“STRAWBERRY”', chars: 10, n: 3, pieces: ['st', 'raw', 'berry'], vocab: 2, note: 'THE MODEL SEES ST|RAW|BERRY, NOT ITS LETTERS' },
    num: { name: 'DIGITS', text: '“1234567890”', chars: 10, n: 4, pieces: ['123', '456', '789', '0'], vocab: 2, note: 'NUMBERS TAKE MORE TOKENS PER CHARACTER' },
  };
  const CW = 15; // sheet units per character
  const BX = -470; // left end of the bar and the tile row
  const bar = m.box({ x: BX + (35 * CW) / 2, y: -160, w: 35 * CW, d: 40, h: 16, tone: 'grey', look: 'none', label: '', labelAt: 'top', spec: 'THE TEXT: one unit of length per character.' });
  const MAXT = 31;
  const tiles = [...Array(MAXT)].map(() => m.box({ x: BX, y: 20, w: 40, d: 60, h: 18, tone: 'cyan', look: 'none', labelAt: 'front', spec: 'ONE TOKEN: an integer id for a sub-word piece.' }));
  const VOC: [string, string, number, string][] = [
    ['30,522', 'WORDPIECE', 30522, 'BERT'],
    ['50,257', 'GPT-2', 50257, 'GPT-2/3 (byte-level BPE)'],
    ['~100K', 'CL100K', 100000, 'GPT-3.5, GPT-4, OpenAI embeddings v3 (cl100k_base)'],
    ['128,256', 'LLAMA 3', 128256, 'Llama 3.x (tiktoken-style BPE)'],
    ['~200K', 'O200K', 200000, 'GPT-4o, o-series and later OpenAI models (o200k_base)'],
  ];
  const vocab = VOC.map(([n, sub, v, who], i) => m.box({ x: 150 + i * 95, y: -190, w: 54, d: 54, h: v / 1300, tone: 'grey', look: 'none', label: n, sub, spec: `VOCABULARY ${n} tokens · used by ${who}. Each model family has its own tokenizer.` }));
  st.add('tok', [bar, ...vocab]); // the tiles are laid by drawSample
  let cur = 'en';
  let space = false;
  function layTiles(n: number, labels: string[], animate: boolean, c: Color = 'cyan') {
    const w = Math.min(64, 690 / n - 6);
    tiles.forEach((o, i) => {
      const on = i < n;
      o.base = rect(w, 60);
      const x = BX + w / 2 + i * (w + 6);
      if (animate) clock.to(o, { x, duration: 0.6, ease: 'power3.inOut' });
      else o.x = x;
      m.setLabel(o, w > 30 ? (labels[i] ?? '') : '');
      m.tone(o, labels[i] !== undefined ? c : 'grey');
      if (animate) m.toggle(on, o);
      else m.set(on, o);
    });
  }
  function drawSample(animate: boolean) {
    const s = SAMPLES[cur];
    const sp = cur === 'sb' && space;
    const chars = sp ? 11 : (s.chars ?? 10);
    const bw = chars * CW;
    const apply = () => {
      bar.base = rect(bw, 40);
      bar.x = BX + bw / 2;
    };
    apply();
    m.setLabel(bar, sp ? '“␣STRAWBERRY”' : s.text, sp ? 'WITH A LEADING SPACE' : `${s.chars} CHARACTERS`);
    layTiles(sp ? 1 : s.n, sp ? ['␣strawberry'] : s.pieces, animate);
    vocab.forEach((o, i) => m.tone(o, i === (s.vocab === 1 ? 2 : 4) ? (s.vocab === 1 ? 'amber' : 'blue') : 'grey'));
    if (sp) k.readout('O200K_BASE · “ STRAWBERRY”', '1 TOKEN', 'THE MODEL NEVER SEES ITS LETTERS AT ALL', 'amber');
    else k.readout(`${s.vocab === 1 ? 'CL100K_BASE' : 'O200K_BASE'} · ${s.name}`, `${s.chars} CHARS → ${s.n} TOKENS`, s.note, cur === 'hi1' ? 'amber' : undefined);
  }
  const BYTES = 'strawberry'.split('');
  function merge(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      cur = 'sb';
      space = false;
      k.ui.mark('sample', 'sb');
      drawSample(false);
      layTiles(10, BYTES, false, 'amber');
      k.readout('BPE · START FROM BYTES', '10 BYTES', 'MERGE THE MOST FREQUENT ADJACENT PAIR, REPEAT', 'amber');
    }, at);
    t.add(() => {
      layTiles(3, SAMPLES.sb.pieces, true, 'cyan');
      tiles.slice(0, 3).forEach((o) => m.burst(o.x, o.y, 20, 'cyan', 6));
      k.readout('BPE · THE MERGES ARE THE TOKENIZER', '10 BYTES → 3 TOKENS', 'ST · RAW · BERRY', 'cyan');
    }, at + 1.6);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'A transformer: tokens in, next-token probabilities out',
      body: '<p>A transformer is a very large autocomplete. Token ids become <b>embeddings</b> (position mixed in, RoPE), pass through <b>N identical blocks</b> (12 in GPT-2 small, 32 in Llama 3 8B) of <b>self-attention</b> (tokens pull in what is relevant from earlier tokens) and an <b>MLP</b> (where most knowledge lives), and an <b>output head</b> turns the last position into logits over the vocabulary → softmax → a sampler.</p><p>Prompt “The capital of France is” = 5 tokens, read in one parallel <b>prefill</b> pass. Then <b>decode</b> is one pass per output token: a 300-token answer is 300 steps, ~5 s at 60 tokens/s. So output dominates latency and costs 3–5× more.</p>',
      try: () =>
        seg('fam', 'Attention mask', [['dec', 'Causal (decoder-only)'], ['enc', 'Both ways (BERT)']], fam) +
        `<div class="pg-row">${button('prefill', 'Prefill the prompt')}${button('decode', 'Decode a token', 'primary')}</div>` +
        hint('Encoder–decoder (T5, the original 2017 model) reads the input both ways and writes the output left to right.'),
      onTry() {
        k.ui.seg('fam', (v) => {
          k.finishBuild();
          fam = v as typeof fam;
          drawFan();
        });
        k.ui.click('prefill', () => {
          k.finishBuild();
          m.clear();
          k.rerun('pass', (t) => prefill(t, 0));
        });
        k.ui.click('decode', () => {
          k.finishBuild();
          m.clear();
          k.rerun('pass', (t) => (phase === 'prefill' && outs[0].alpha < 0.5 ? prefill(t, 0) : decode(t, 0)));
        });
      },
      enter() {
        fam = 'dec';
        phase = 'prefill';
      },
      build(t) {
        st.show(t, 'tower', HOME, true);
        t.add(() => {
          m.tag(SX - 95, SY + 55, BZ(6), 'SELF-ATTENTION × 12', 'cyan');
          m.tag(SX + 100, SY + 55, BZ(6), 'MLP × 12', 'mag');
          m.tag(head.x, head.y, head.z0 + 30, 'OUTPUT HEAD · 50,257 LOGITS (GPT-2 SMALL)', 'amber');
        }, 1.6);
        t.add(() => drawFan(), 2);
        prefill(t, 3.4);
        decode(t, 7);
      },
    },
    {
      title: 'Tokenization: BPE pieces, not words',
      body: '<p>The model never sees letters or words, only integer ids for <b>sub-word pieces</b>, like a phrasebook: common chunks get their own entry, rare words are spelled from smaller pieces, anything can fall back to raw bytes. <b>BPE</b> starts from the 256 bytes, merges the most frequent adjacent pair, and repeats ~100K–200K times; the merges <i>are</i> the tokenizer.</p><p>English ≈ 4 characters per token; code, numbers and non-Latin scripts take more. Billing, context windows and rate limits are all in tokens, so count with the exact tokenizer of the model you call, never <code>text.length / 4</code>.</p>',
      try: () =>
        seg('sample', 'Text', [['en', 'English'], ['hi', 'Hindi'], ['hi1', 'Hindi · cl100k'], ['ja', 'Japanese'], ['sb', 'strawberry'], ['num', '1234567890']], cur) +
        toggle('space', 'Leading space (“ strawberry”)', space) +
        `<div class="pg-row">${button('bpe', 'Watch BPE merge strawberry', 'primary')}</div>`,
      onTry() {
        k.ui.seg('sample', (v) => {
          k.finishBuild();
          cur = v;
          drawSample(true);
        });
        k.ui.toggle('space', (on) => {
          k.finishBuild();
          space = on;
          if (on) {
            cur = 'sb';
            k.ui.mark('sample', 'sb');
          }
          drawSample(true);
        });
        k.ui.click('bpe', () => {
          k.finishBuild();
          if (space) {
            space = false;
            k.ui.el<HTMLInputElement>('space').checked = false;
          }
          k.rerun('bpe', (t) => merge(t, 0));
        });
      },
      enter() {
        cur = 'en';
        space = false;
      },
      build(t) {
        st.show(t, 'tok', P_TOK);
        m.lower(t, 0, ...outs);
        t.add(() => drawSample(false), 0.05);
        t.add(() => {
          cur = 'hi';
          k.ui.mark('sample', 'hi');
          drawSample(true);
        }, 3);
        t.add(() => {
          cur = 'hi1';
          k.ui.mark('sample', 'hi1');
          drawSample(true);
        }, 5);
        merge(t, 7);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      fam = 'dec';
      phase = 'prefill';
      cur = 'en';
      space = false;
    },
  };
}

const script: TopicScript = {
  marks: ['The transformer', 'Tokenization'],
  label:
    'A 3D model of a transformer and its tokenizer, one station per section on a plinth: five prompt tokens feeding a tower of embeddings, twelve attention and MLP blocks and an output head with candidate-token towers, with attention beams under a causal mask; and a tokenizer bench where sentences are cut into token tiles, strawberry’s bytes merge by BPE, and vocabularies stand as towers',
  titleBlock: { title: 'TRANSFORMERS · TOKENS IN, PROBABILITIES OUT', drawing: 'DRAWING T.01 · GENAI.LEARN', scale: '1 TILE = 1 TOKEN · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
