// Chunking Fundamentals playground: "Index cards", one station per Learn section on one plinth.
// 1 the refund sentence laid along the floor as a ribbon; scissors cut it every 60 characters or at sentence ends, the
//   chunks float up as cards and a query finds the damaged-items rule (0.61 vs 0.83); 2 a 50K-token handbook strip
//   striped into 391, 112, 56 or 28 chunks, beside a 3D bar chart of Recall@5 and prompt tokens per configuration;
// 3 recursive splitting as towers of characters under a chunkSize plate: split on paragraphs, then sentences, then
//   stack small pieces back up to 500; or cut blindly every 500.
// Every number on the sheet is the section's own (its text or worked example).
import { seg } from '../engine/controls';
import { type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.1, el: 0.66, zoom: 0.84, fx: 0, fy: -10 };
const P_SIZE: Pose = { az: -0.18, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_REC: Pose = { az: -0.16, el: 0.5, zoom: 0.86, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'INDEX CARDS · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · strategies ================= */
  const TEXT = 'Refunds are issued within 14 days. Items must be unused. Damaged items: contact support within 48 hours for a replacement.';
  const CW = 7.9; // floor units per character
  const X0 = -(TEXT.length * CW) / 2;
  const RY = 40;
  const xAt = (i: number) => X0 + i * CW;
  const ribbon = m.plane({ x: 0, y: RY, kind: 'floor', spec: 'THE TEXT: 122 characters, three sentences.' });
  k.mk('rect', { class: 'pg-ink', x: X0 - 10, y: -20, width: TEXT.length * CW + 20, height: 34, rx: 4 }, ribbon.g);
  const rt = txt(k, ribbon.g, X0, 3, TEXT, 'pg-note');
  rt.style.fontSize = '13.2px';
  rt.setAttribute('textLength', String(TEXT.length * CW));
  const DAM = TEXT.indexOf('Damaged');
  const FIXED: [number, number][] = [[0, DAM + 3], [DAM + 3, TEXT.length]];
  const SENT: [number, number][] = [[0, DAM - 1], [DAM, TEXT.length]];
  const blade = (i: number) => m.box({ x: xAt(i), y: RY, w: 3, d: 70, h: 50, tone: 'rose', glass: 0.35, shadow: false, look: 'none', spec: 'A CUT.' });
  const blades = [blade(DAM + 3), blade(DAM - 0.5)];
  const cards = [0, 1].map((i) => m.box({ x: 0, y: RY - 120, z0: 40, w: 100, d: 24, h: 26, tone: 'blue', look: 'none', label: `CHUNK ${i + 1}`, spec: 'A CHUNK: what gets embedded and retrieved.' }));
  const user = m.box({ x: 420, y: 200, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', sub: '“DAMAGED ITEM POLICY”', labelAt: 'front', spec: 'THE QUERY “damaged item policy”, embedded and compared with each chunk.' });
  const chC = card(k, m, { x: -140, y: 235, w: 620, h: 92, spec: 'THE CHUNKS the splitter produced.' });
  const chL = rows(k, chC.g, -296, 28, 3, 22);
  st.add('strat', [...blades, ...cards, user], [ribbon, chC]);
  let strat: 'fixed' | 'sentence' = 'fixed';
  function drawStrat(animate: boolean) {
    const fixed = strat === 'fixed';
    const span = fixed ? FIXED : SENT;
    if (animate) {
      m.toggle(fixed, blades[0]);
      m.toggle(!fixed, blades[1]);
    } else {
      m.set(fixed, blades[0]);
      m.set(!fixed, blades[1]);
    }
    cards.forEach((c, i) => {
      const [a, b] = span[i];
      const w = (b - a) * CW - 6;
      const x = (xAt(a) + xAt(b)) / 2;
      const apply = () => {
        c.base = [[-w / 2, -12], [w / 2, -12], [w / 2, 12], [-w / 2, 12]];
      };
      if (animate) clock.to(c, { x, duration: 0.7, ease: 'power3.inOut', onStart: apply });
      else {
        c.x = x;
        apply();
      }
      m.tone(c, i === 1 ? (fixed ? 'amber' : 'green') : 'blue');
    });
    chL[0].textContent = `1 “${TEXT.slice(span[0][0], span[0][1])}”`;
    chL[1].textContent = `2 “${TEXT.slice(span[1][0], fixed ? DAM + 2 + 59 : span[1][1])}${fixed ? '…' : ''}”`;
    chL[2].textContent = fixed ? 'fixed 60 chars: cuts mid-word (“Dam | aged”)' : 'sentence-packed to 60: whole sentences only';
    chL[2].style.fill = `var(--${fixed ? 'rose' : 'green'})`;
    k.readout('“DAMAGED ITEM POLICY” → CHUNK 2', fixed ? '0.61' : '0.83', fixed ? 'THE CHUNK STARTS WITH “aged”' : 'THE ANSWER CITES THE 48-HOUR RULE', fixed ? 'amber' : 'green');
  }
  function ask(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawStrat(false);
      m.send([R(user), R(cards[1])], strat === 'fixed' ? 'amber' : 'green', { speed: 520, onDone: () => land(cards[1], strat === 'fixed' ? 'amber' : 'green', 14) });
    }, at);
  }

  /* ================= 2 · size and overlap ================= */
  const CFG: [number, number, number, number, number][] = [
    // size, overlap, chunks, Recall@5, prompt tokens (top-5)
    [128, 0, 391, 0.71, 640],
    [512, 64, 112, 0.88, 2560],
    [1024, 128, 56, 0.82, 5120],
    [2048, 256, 28, 0.69, 10240],
  ];
  const BX = [-330, -110, 110, 330];
  const recT = CFG.map(([s, o, , r], i) => m.box({ x: BX[i] - 28, y: -130, w: 48, d: 48, h: r * 140, tone: 'green', look: 'none', label: r.toFixed(2), sub: i ? undefined : 'RECALL@5', spec: `${s} / ${o}: Recall@5 ${r.toFixed(2)} on 60 questions.` }));
  const tokT = CFG.map(([s, o, , , p], i) => m.box({ x: BX[i] + 30, y: -130, w: 48, d: 48, h: p / 100, tone: 'amber', look: 'none', label: p.toLocaleString('en-US'), sub: i ? undefined : 'PROMPT TOKENS', labelAt: 'below', spec: `${s} / ${o}: top-5 × ${s} = ${p.toLocaleString('en-US')} prompt tokens.` }));
  const SW = 920;
  const strip = m.plane({ x: -SW / 2, y: 110, kind: 'floor', spec: 'THE HANDBOOK: 100 pages, ~50K tokens, cut into chunks. Darker bands are the overlap stored twice.' });
  const segG = k.mk('g', {}, strip.g);
  const stripLbl = txt(k, strip.g, 0, 76, '', 'pg-lbl');
  stripLbl.style.fontSize = '15px';
  const sizeC = card(k, m, { x: 290, y: 245, w: 360, h: 74, spec: 'THE ARITHMETIC behind a size you can defend.' });
  rows(k, sizeC.g, -166, 28, 2, 22).forEach((e, i) => (e.textContent = ['storage factor = size / (size − overlap)', 'top_k × chunk size must fit the prompt'][i]));
  st.add('size', [...recT, ...tokT], [strip, sizeC]);
  let cfg = 1;
  function drawCfg() {
    const [s, o, n, r, p] = CFG[cfg];
    segG.replaceChildren();
    const w = SW / n;
    const ov = (o / s) * w;
    for (let i = 0; i < n; i++) {
      const e = k.mk('rect', { x: i * w, y: 0, width: Math.max(0.6, w - 0.6), height: 46 }, segG);
      e.style.fill = `var(--${i % 2 ? 'blue' : 'cyan'})`;
      e.style.fillOpacity = '0.35';
      if (ov > 0 && i) {
        const e2 = k.mk('rect', { x: i * w, y: 0, width: ov, height: 46 }, segG);
        e2.style.fill = 'var(--mag)';
        e2.style.fillOpacity = '0.6';
      }
    }
    stripLbl.textContent = `${n} CHUNKS · SIZE ${s} / OVERLAP ${o}${s === 512 ? ' · STORAGE ≈ 1.14×' : ''}`;
    [...recT, ...tokT].forEach((o2, i) => clock.to(o2, { lift: i % 4 === cfg ? 14 : 0, duration: 0.35 }));
    k.readout(`SIZE ${s} / OVERLAP ${o} · RECALL@5`, r.toFixed(2), `${n} CHUNKS · ${p.toLocaleString('en-US')} PROMPT TOKENS AT TOP-5`, cfg === 1 ? 'green' : undefined);
  }

  /* ================= 3 · recursive ================= */
  const HC = 0.2; // tower height per character
  const plate = m.box({ x: 0, y: -40, z0: 500 * HC, w: 900, d: 150, h: 2, tone: 'amber', glass: 0.2, shadow: false, look: 'none', label: 'CHUNKSIZE 500', labelAt: 'side', spec: 'CHUNKSIZE 500: every chunk must fit under this plate (characters, unless you pass a token lengthFunction).' });
  const P1 = m.box({ x: -340, y: -40, w: 60, d: 60, h: 300 * HC, tone: 'blue', look: 'none', label: '¶1 · 300', labelAt: 'below', spec: '¶1: 300 characters. Fits.' });
  const P2 = m.box({ x: -100, y: -40, w: 60, d: 60, h: 950 * HC, tone: 'rose', look: 'none', label: '¶2 · 950', labelAt: 'below', spec: '¶2: 950 characters, no line breaks. Too big: split with the next separator.' });
  const P3 = m.box({ x: 300, y: -40, w: 60, d: 60, h: 200 * HC, tone: 'blue', look: 'none', label: '¶3 · 200', labelAt: 'below', spec: '¶3: 200 characters.' });
  const SENTS = [180, 220, 260, 290];
  const SXS = [-210, -110, -10, 90];
  const sents = SENTS.map((c, i) => m.box({ x: SXS[i], y: -40, w: 56, d: 56, h: c * HC, tone: 'cyan', look: 'none', label: `S${i + 1} · ${c}`, labelAt: 'below', spec: `SENTENCE ${i + 1} of ¶2: ${c} characters.` }));
  const FX = [-250, 0, 250];
  const fixedT = [500, 500, 450].map((c, i) => m.box({ x: FX[i], y: -40, w: 70, d: 60, h: c * HC, tone: i < 2 ? 'rose' : 'amber', look: 'none', label: `FIXED · ${c}`, labelAt: 'below', spec: i < 2 ? 'A FIXED 500-CHARACTER CUT: ends mid-word.' : 'THE LAST 450 CHARACTERS.' }));
  const recC = card(k, m, { x: -300, y: 250, w: 420, h: 74 });
  const recL = rows(k, recC.g, -196, 28, 2, 22);
  st.add('rec', [plate, P1, P2, P3, ...sents, ...fixedT], [recC]);
  type Stage = 'para' | 'sent' | 'merge' | 'fixed';
  let stage: Stage = 'merge';
  function drawStage(animate: boolean) {
    const show = (on: boolean, ...ps: Prism[]) => (animate ? m.toggle(on, ...ps) : m.set(on, ...ps));
    const mv = (o: Prism, v: { x?: number; z0?: number }) => (animate ? clock.to(o, { ...v, duration: 0.7, ease: 'power3.inOut' }) : Object.assign(o, v));
    const fixed = stage === 'fixed';
    show(!fixed, P1, P3);
    show(stage === 'para', P2);
    show(stage === 'sent' || stage === 'merge', ...sents);
    show(fixed, ...fixedT);
    const merged = stage === 'merge';
    // merge: S2 stacks onto S1 (180 + 220 = 400), ¶3 onto S4 (290 + 200 = 490)
    mv(sents[1], merged ? { x: SXS[0], z0: 180 * HC } : { x: SXS[1], z0: 0 });
    mv(P3, merged ? { x: SXS[3], z0: 290 * HC } : { x: 300, z0: 0 });
    m.setLabel(sents[1], merged ? '' : 'S2 · 220');
    m.setLabel(P3, merged ? '' : '¶3 · 200');
    m.setLabel(sents[0], merged ? 'S1+S2 · 400' : 'S1 · 180');
    m.setLabel(sents[3], merged ? 'S4+¶3 · 490' : 'S4 · 290');
    const L: Record<Stage, [string, string, string, string, Color]> = {
      para: ['split “\\n\\n” → [300, 950, 200]', '950 > 500: try “\\n” (none), then “. ”', 'SPLIT ON PARAGRAPHS', '3 PIECES', 'rose'],
      sent: ['¶2 split on “. ” → 180, 220, 260, 290', 'every piece fits; now merge small ones', 'SPLIT ON SENTENCES', '6 PIECES', 'amber'],
      merge: ['merge up to 500 → [300] [400] [260] [490]', 'each ends at a sentence or paragraph', 'MERGED', '4 CHUNKS', 'green'],
      fixed: ['fixed 500: [500] [500] [450]', 'two of them end mid-word', 'FIXED-SIZE 500', '3 CHUNKS', 'rose'],
    };
    const [a, b, key, val, c] = L[stage];
    recL[0].textContent = a;
    recL[1].textContent = b;
    recL[1].style.fill = `var(--${c})`;
    k.readout(`1,450 CHARS · ${key}`, val, 'CHUNKSIZE 500 · CHUNKOVERLAP 50', c);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Chunking: where do the scissors go?',
      body: '<p>You can’t hand the model a 200-page manual for every question, so you cut it into index cards. <b>Fixed-size</b> cuts every N characters or tokens; <b>sentence</b> packs whole sentences; <b>paragraph</b> splits on blank lines; <b>recursive</b> tries paragraph → line → sentence → word; <b>document-specific</b> follows headings, tags or functions.</p><p>Every strategy trades <b>precision</b> (small, focused chunks) against <b>context</b>. Cut every 60 characters and chunk 2 starts with “aged”: the query “damaged item policy” scores <b>0.61</b>. Pack sentences and it scores <b>0.83</b>.</p>',
      try: () => seg('strat', 'Cut', [['fixed', 'Fixed 60 chars'], ['sentence', 'Sentence-packed']], strat),
      onTry() {
        k.ui.seg('strat', (v) => {
          k.finishBuild();
          strat = v as typeof strat;
          drawStrat(true);
          m.clear();
          k.rerun('strat', (t) => ask(t, 0.8));
        });
      },
      enter() {
        strat = 'fixed';
      },
      build(t) {
        st.show(t, 'strat', HOME, true);
        t.add(() => drawStrat(false), 0.05);
        ask(t, 2.2);
        t.add(() => {
          strat = 'sentence';
          k.ui.mark('strat', 'sentence');
          drawStrat(true);
        }, 4.6);
        ask(t, 5.6);
        k.note(t, 3, m.atPose(HOME, xAt(DAM + 2), RY, 50), { x: 760, y: 130 }, ['scissors without looking'], 'rose');
      },
    },
    {
      title: 'Size and overlap: the zoom level of your search',
      body: '<p>Zoomed in (128 tokens) you find exact sentences but lose the story; zoomed out (2,048) every chunk mentions everything and its vector blurs. Measure in tokens; 256–512 for facts, 512–1,024 for explanations, overlap 10–20%. Storage grows by size ÷ (size − overlap): 512 / 64 stores ≈ 1.14×.</p><p>A 100-page handbook, 60 questions, top-5: <b>512 / 64 wins</b> at Recall@5 0.88, with half the prompt tokens of 1,024. 128-token chunks lose the “unless…” sentences; 2,048 blends several policies into one vector. Choose with an eval sweep, not intuition.</p>',
      try: () => seg('cfg', 'Size / overlap', CFG.map(([s, o], i) => [String(i), `${s} / ${o}`] as [string, string]), String(cfg)),
      onTry() {
        k.ui.seg('cfg', (v) => {
          k.finishBuild();
          cfg = +v;
          drawCfg();
        });
      },
      enter() {
        cfg = 0;
      },
      build(t) {
        st.show(t, 'size', P_SIZE);
        [0, 1, 2, 3, 1].forEach((c, i) =>
          t.add(() => {
            cfg = c;
            k.ui.mark('cfg', String(c));
            drawCfg();
          }, 1.2 + i * 1.3),
        );
      },
    },
    {
      title: 'Recursive splitting: break along the grooves first',
      body: '<p>Like breaking a chocolate bar along its grooves before reaching for a knife. <code>RecursiveCharacterTextSplitter</code> tries <code>["\\n\\n", "\\n", " ", ""]</code> in order, recursively splits pieces still over <code>chunkSize</code>, then <b>merges</b> small pieces back up to it with <code>chunkOverlap</code>. Size is characters unless you pass a token <code>lengthFunction</code>.</p><p>1,450 characters, chunkSize 500: ¶2 (950) is too big, has no line breaks, so it splits on “. ” into 180, 220, 260 and 290; merging gives <b>4 chunks</b> [300], [400], [260], [490], none over 500. Fixed 500 gives 3, two ending mid-word.</p>',
      try: () => seg('stage', 'Step', [['para', '1 · “\\n\\n”'], ['sent', '2 · “. ”'], ['merge', '3 · merge'], ['fixed', 'Fixed 500']], stage),
      onTry() {
        k.ui.seg('stage', (v) => {
          k.finishBuild();
          stage = v as Stage;
          drawStage(true);
        });
      },
      enter() {
        stage = 'para';
      },
      build(t) {
        st.show(t, 'rec', P_REC);
        t.add(() => drawStage(false), 0.05);
        (['sent', 'merge'] as Stage[]).forEach((s, i) =>
          t.add(() => {
            stage = s;
            k.ui.mark('stage', s);
            drawStage(true);
          }, 2.6 + i * 2.4),
        );
        t.add(() => m.burst(P2.x, P2.y, 500 * HC, 'rose', 16), 1.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      strat = 'fixed';
      cfg = 1;
      stage = 'merge';
    },
  };
}

const script: TopicScript = {
  marks: ['Strategies', 'Size & overlap', 'Recursive'],
  label:
    'A 3D model of chunking, one station per section on a plinth: a sentence ribbon cut by fixed-size or sentence scissors into floating chunk cards, a handbook strip striped into chunks beside a bar chart of recall and prompt tokens per size, and recursive splitting as character towers under a chunk-size plate',
  titleBlock: { title: 'CHUNKING · INDEX CARDS', drawing: 'DRAWING C.01 · GENAI.LEARN', scale: '1 CARD = 1 CHUNK · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
