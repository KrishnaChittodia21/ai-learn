// Reranking and Result Fusion playground: "Retrieve wide, rerank narrow", one station per Learn section on one plinth.
// 1 a vector top-50 shortlist whose right answer sits at #7 until a cross-encoder lifts it to #1, 2 bi-encoder rooms vs
// one cross-encoder room scoring the same three docs, 3 an LLM judge reranking ten passages pointwise, pairwise or
// listwise (with RankGPT's sliding window), 4 RRF stacking 1/(k + rank) from two ranked lists, 5 min-max score fusion
// with an α slider vs a raw sum, 6 the three Ks and the context K that reaches the LLM.
// Every number on the sheet is the section's own (its text or worked example), or its formula applied to them.
import { hint, seg, slider } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_CROSS: Pose = { az: -0.22, el: 0.58, zoom: 0.86, fx: 0, fy: 0 };
const P_LLM: Pose = { az: -0.1, el: 0.64, zoom: 0.86, fx: 0, fy: 0 };
const P_RRF: Pose = { az: -0.26, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_FUSE: Pose = { az: -0.12, el: 0.56, zoom: 0.86, fx: 0, fy: 0 };
const P_TOPK: Pose = { az: -0.18, el: 0.66, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'RETRIEVE WIDE · RERANK NARROW · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) =>
    m.send(
      stops.map((s) => (Array.isArray(s) ? s : R(s))),
      c,
      { speed, onDone },
    );
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  /** change a part's full height; a hidden part only remembers it, so the chapter's raise still grows it */
  const setH = (o: Prism, H: number, anim: boolean, z0?: number) => {
    o.H = H;
    if (anim) clock.to(o, { h: H, ...(z0 === undefined ? {} : { z0 }), duration: 0.6, ease: 'power3.out' });
    else {
      if (o.alpha > 0.01) o.h = H;
      if (z0 !== undefined) o.z0 = z0;
    }
  };
  const moveX = (o: Prism, x: number, anim: boolean) => (anim ? clock.to(o, { x, duration: 0.8, ease: 'power3.inOut' }) : (o.x = x));
  const ft = (g: Element, x: number, y: number, s: string, cls = 'pg-lbl-s', anchor = 'start') => {
    const e = txt(k, g, x, y, s, cls, anchor);
    e.style.fontSize = '15px';
    return e;
  };

  /* ================= 1 · two-stage retrieval ================= */
  const VAC: [string, number | null, number | null][] = [
    ['Vacation request process', 0.84, 0.41],
    ['Holiday calendar 2026', 0.83, 0.08],
    ['', null, null],
    ['', null, null],
    ['', null, null],
    ['', null, null],
    ['Carry-over policy: max 5 days until March 31', 0.79, 0.97],
  ];
  const SX = (i: number) => -200 + i * 64;
  const RR_SLOT = [1, 2, 3, 4, 5, 6, 0]; // after the rerank: the carry-over policy moves from #7 to #1
  const vUser = m.box({ x: -470, y: 180, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE QUESTION: “Can I carry over unused vacation days to next year?”' });
  const corpus = m.prism({ x: -460, y: -160, base: cyl(58), h: 60, tone: 'blue', look: 'db', label: 'CORPUS', sub: 'MILLIONS OF CHUNKS', spec: 'THE CORPUS: precomputed indexes (HNSW, inverted index) let stage 1 search millions of chunks per query.' });
  const retr = m.box({ x: -310, y: -170, w: 130, d: 76, h: 28, tone: 'blue', look: 'none', label: 'STAGE 1 · RETRIEVE', sub: 'VECTOR · TOP 50', spec: 'STAGE 1: a fast, rough sieve (BM25, bi-encoder, hybrid). Retrieve wide for recall: 50–150 candidates.' });
  const cands = VAC.map(([name, v], i) =>
    m.box({ x: SX(i), y: 0, w: 48, d: 48, h: (v ?? 0.81) * 150, tone: v === null ? 'grey' : i === 6 ? 'amber' : 'blue', glass: v === null ? 0.3 : 1, look: 'none', label: v === null ? undefined : v.toFixed(2), spec: v === null ? 'ANOTHER CANDIDATE from the top 50 (its scores are not in the example).' : `“${name}” · cosine ${v.toFixed(2)}` }),
  );
  const ranks = m.plane({ x: SX(0) - 24, y: 40, kind: 'floor' });
  VAC.forEach((_, i) => ft(ranks.g, i * 64 + 24, 22, `#${i + 1}`, 'pg-lbl-s', 'middle'));
  const cutTop = m.box({ x: SX(4.5), y: 0, w: 4, d: 120, h: 150, tone: 'rose', glass: 0.3, shadow: false, look: 'none', label: 'TOP-5 → LLM', spec: 'CONTEXT K = 5: only the first five candidates are sent to the LLM.' });
  const reranker = m.box({ x: -330, y: 0, w: 120, d: 70, h: 26, tone: 'mag', look: 'none', label: 'STAGE 2 · RERANK', sub: 'CROSS-ENCODER · 50 PAIRS', labelAt: 'front', spec: 'STAGE 2: a stronger model reads each (query, chunk) pair of the shortlist and reorders it for precision.' });
  const vLlm = m.box({ x: 430, y: 10, w: 110, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'LLM', sub: 'STAGE 3 · GENERATE', spec: 'STAGE 3: the LLM answers from the top 5 (0.5–3 s, illustrative).' });
  const vacC = card(k, m, { x: 140, y: 262, w: 560, h: 60, spec: 'THE ANSWER, from whatever made the top 5.' });
  const vacL = rows(k, vacC.g, -264, 30, 2, 24);
  vacL[0].classList.add('pg-note-k');
  st.add('rerank', [vUser, corpus, retr, ...cands, cutTop, vLlm], [ranks, vacC]);
  st.add('rerank-opt', [reranker]); // raised only while the reranker is on
  let rerankOn = true;
  function drawVac(anim: boolean) {
    VAC.forEach(([, v, r], i) => {
      const o = cands[i];
      moveX(o, SX(rerankOn ? RR_SLOT[i] : i), anim);
      if (v === null) setH(o, rerankOn ? 10 : 0.81 * 150, anim);
      else {
        setH(o, (rerankOn ? r! : v) * 150, anim);
        m.setLabel(o, (rerankOn ? r! : v).toFixed(2));
      }
    });
    if (anim) m.toggle(rerankOn, reranker);
    m.tone(cands[6], rerankOn ? 'green' : 'amber');
    vacL[0].textContent = rerankOn ? '“Yes, up to 5 days, used by March 31.”' : '“I couldn’t find a policy.”';
    vacL[0].style.fill = `var(--${rerankOn ? 'green' : 'rose'})`;
    vacL[1].textContent = rerankOn ? 'Carry-over: cosine #7 → reranked #1 (0.97), ~120 ms extra.' : 'Carry-over policy sits at #7 (cosine 0.79), outside the top 5.';
    k.readout('CARRY-OVER POLICY RANK', rerankOn ? '#7 → #1' : '#7', rerankOn ? 'RERANK SCORE 0.97 · +~120 MS' : 'VECTOR TOP 50 ONLY · NOT IN THE TOP 5', rerankOn ? 'green' : 'rose');
  }
  function askVac(t: gsap.core.Timeline, at: number, rr = rerankOn) {
    t.add(() => {
      if (rr !== rerankOn) {
        rerankOn = rr;
        k.ui.mark('rr', rr ? 'on' : 'off');
        drawVac(true);
      }
      m.clear();
      route([vUser, retr, corpus], 'amber', 620);
    }, at);
    t.add(() => cands.forEach((_, i) => route([corpus, [SX(i), 0, 8, 1]], 'blue', 700)), at + 1.1);
    if (rr) t.add(() => cands.forEach((o) => route([o, reranker], 'mag', 700)), at + 2.2);
    t.add(() => cands.forEach((o, i) => (rr ? RR_SLOT[i] : i) < 5 && route([o, vLlm], i === 6 ? 'green' : 'cyan', 640, i === 6 ? () => land(vLlm, 'green') : undefined)), at + (rr ? 3.2 : 2.2));
  }

  /* ================= 2 · bi-encoder vs cross-encoder ================= */
  const XD: [string, string, number, number][] = [
    ['A', 'Use sorted(items, reverse=True) to sort a list in descending order.', 0.71, 9.8],
    ['B', 'Descending stairs safely: hold the handrail...', 0.52, -10.9],
    ['C', 'Python lists support append, pop and sort methods.', 0.69, 3.1],
  ];
  const xQuery = m.box({ x: -470, y: 160, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', labelAt: 'front', spec: 'THE QUERY: “python list sort descending”.' });
  const xDocs = XD.map(([n, s], i) => m.box({ x: -470, y: -210 + i * 95, w: 50, d: 44, h: 30, look: 'doc', label: `DOC ${n}`, labelAt: 'side', spec: `DOC ${n}: “${s}”` }));
  const qEnc = m.box({ x: -230, y: 160, w: 150, d: 70, h: 28, tone: 'blue', look: 'none', label: 'QUERY ENCODER', labelAt: 'front', spec: 'BI-ENCODER: the query is embedded on its own, once per query.' });
  const dEnc = m.box({ x: -230, y: -120, w: 150, d: 80, h: 34, tone: 'blue', look: 'none', label: 'DOC ENCODER', sub: 'VECTORS PRECOMPUTED', spec: 'BI-ENCODER: each document is embedded separately, ahead of time, and stored as a vector.' });
  const cosine = m.prism({ x: -10, y: 20, base: hex(48), h: 26, tone: 'cyan', look: 'none', label: 'COSINE', sub: '1 PASS + ANN', spec: 'BI-ENCODER SCORE: compare the two vectors. Fast, precomputable, good for the first stage.' });
  const xEnc = m.box({ x: -170, y: -30, w: 240, d: 170, h: 60, tone: 'mag', look: 'none', label: 'CROSS-ENCODER', sub: '[CLS] QUERY [SEP] DOCUMENT', spec: 'CROSS-ENCODER: one transformer reads the pair together, so every query token attends to every document token. N passes for N candidates.' });
  const XT = [190, 300, 410];
  const xTow = XD.map(([n], i) => m.box({ x: XT[i], y: 20, w: 64, d: 64, h: 100, tone: 'cyan', look: 'none', label: '', sub: `DOC ${n}`, spec: `DOC ${n}: its relevance score for this query.` }));
  const xC = card(k, m, { x: 190, y: 260, w: 600, h: 96, spec: 'THE THREE CANDIDATES. The shared word “descending” helps B under cosine.' });
  rows(k, xC.g, -284, 28, 3, 24).forEach((e, i) => (e.textContent = `${XD[i][0]}  ${XD[i][1]}`));
  st.add('cross', [xQuery, ...xDocs, qEnc, dEnc, cosine, ...xTow], [xC]);
  st.add('cross-opt', [xEnc]); // raised only in cross-encoder mode
  let crossOn = true;
  const xH = (i: number) => (crossOn ? Math.max(4, (XD[i][3] + 11) * 7) : XD[i][2] * 160);
  function drawCross(anim: boolean) {
    XD.forEach(([, , cos, lg], i) => {
      setH(xTow[i], xH(i), anim);
      m.setLabel(xTow[i], crossOn ? (lg > 0 ? lg.toFixed(1) : `−${Math.abs(lg).toFixed(1)}`) : cos.toFixed(2));
      m.tone(xTow[i], i === 1 ? (crossOn ? 'rose' : 'amber') : crossOn ? 'mag' : 'cyan');
    });
    if (anim) {
      m.toggle(!crossOn, qEnc, dEnc, cosine);
      m.toggle(crossOn, xEnc);
    }
    k.readout(
      crossOn ? 'CROSS-ENCODER · LOGITS' : 'BI-ENCODER · COSINE',
      crossOn ? 'A 9.8 · C 3.1 · B −10.9' : 'A 0.71 · C 0.69 · B 0.52',
      crossOn ? 'MINILM-L6, 100 × ~300 TOKENS: ≈ 90 MS T4 GPU · ≈ 600 MS 8 CPU CORES' : 'B IS CLOSE: THE SHARED WORD “DESCENDING” HELPS IT',
      crossOn ? 'mag' : 'amber',
    );
  }
  function askCross(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      if (crossOn)
        XD.forEach((_, i) =>
          clock.call(i * 0.5, () => {
            route([xQuery, xEnc], 'amber', 620);
            route([xDocs[i], xEnc, xTow[i]], 'mag', 560, () => land(xTow[i], i === 1 ? 'rose' : 'mag'));
          }),
        );
      else {
        route([xQuery, qEnc, cosine], 'amber', 600);
        xDocs.forEach((d, i) => route([d, dEnc, cosine, xTow[i]], 'blue', 520, () => land(xTow[i], 'cyan')));
      }
    }, at);
  }

  /* ================= 3 · LLM rerankers ================= */
  const PX = (i: number) => -410 + i * 68;
  const pass = Array.from({ length: 10 }, (_, i) =>
    m.box({ x: PX(i), y: -70, w: 50, d: 50, h: 18, tone: i === 3 ? 'amber' : 'blue', look: 'none', label: `[${i + 1}]`, spec: i === 3 ? '[4] the EU-specific contractor addendum: the cross-encoder ranked it 3rd (the employee policy shared more terms).' : `PASSAGE [${i + 1}] of the cross-encoder’s top 10.` }),
  );
  const judge = m.box({ x: 420, y: -70, w: 110, d: 90, h: 42, tone: 'mag', look: 'robot', label: 'LLM JUDGE', spec: 'AN LLM AS RERANKER: it can follow nuanced instructions, such as the user’s role and region.' });
  const strip = m.plane({ x: -410, y: 110, kind: 'floor', spec: 'RANKGPT’S SLIDING WINDOW: a list must fit in the prompt, so rank passages 80–100 first, then slide back by 10.' });
  for (let i = 0; i < 100; i++) k.mk('rect', { x: i * 6.3, y: 0, width: 4.6, height: 26, rx: 1, fill: 'var(--blue)', opacity: 0.4 }, strip.g);
  ft(strip.g, 0, 66, '100 CANDIDATES · WINDOW 20, STEP 10 (RANKGPT)');
  const win = m.box({ x: -410 + 90 * 6.3, y: 123, w: 126, d: 40, h: 12, tone: 'amber', glass: 0.35, shadow: false, look: 'none', label: '80–100', spec: 'THE WINDOW: 20 passages ranked per call; strong passages bubble up as it slides back.' });
  st.add('llm', [...pass, judge, win], [strip]);
  type Style = 'point' | 'pair' | 'list';
  let style: Style = 'list';
  // listwise output [4] > [1] > [7] > …; the rest keep their order, greyed (the example doesn't rank them)
  const LIST_ORDER = [3, 0, 6, 1, 2, 4, 5, 7, 8, 9];
  function drawStyle(anim: boolean) {
    (style === 'list' && listed ? LIST_ORDER : LIST_ORDER.map((_, i) => i)).forEach((p, slot) => moveX(pass[p], PX(slot), anim));
    pass.forEach((o, i) => m.tone(o, style === 'list' && listed ? (i === 3 ? 'green' : i === 0 || i === 6 ? 'cyan' : 'grey') : i === 3 ? 'amber' : 'blue'));
    const RO: Record<Style, [string, string, string]> = {
      point: ['POINTWISE · “RATE 0–10”', 'N CALLS', 'PARALLEL, SIMPLE, POORLY CALIBRATED'],
      pair: ['PAIRWISE · “A OR B?”', 'O(N LOG N)+ CALLS', 'ACCURATE, EXPENSIVE'],
      list: ['LISTWISE · “RANK THESE”', listed ? '[4] > [1] > [7] > …' : 'FEW CALLS', '≈ 3K IN · ~40 OUT TOKENS · $0.003 · +~700 MS (ILLUSTRATIVE)'],
    };
    const [a, b, c] = RO[style];
    k.readout(a, b, c, style === 'list' && listed ? 'green' : undefined);
  }
  let listed = false;
  function slide(t: gsap.core.Timeline, at: number) {
    for (let s = 8; s >= 0; s--)
      t.add(() => {
        clock.to(win, { x: -410 + (s * 10 + 10) * 6.3, duration: 0.3, ease: 'power2.inOut' });
        m.setLabel(win, `${s * 10}–${s * 10 + 20}`);
      }, at + (8 - s) * 0.35);
  }
  function askStyle(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      listed = false;
      drawStyle(true);
      m.tag(PX(4), -70, 90, '“Which laptop policy applies to contractors in Germany?”', 'amber');
    }, at);
    if (style === 'point') t.add(() => pass.forEach((o) => route([o, judge], 'cyan', 560, () => land(judge, 'cyan', 4))), at + 0.6);
    else if (style === 'pair') for (let i = 0; i < 5; i++) t.add(() => [pass[2 * i], pass[2 * i + 1]].forEach((o) => route([o, judge], 'blue', 620)), at + 0.6 + i * 0.55);
    else {
      slide(t, at + 0.4);
      t.add(() => pass.forEach((o) => route([o, judge], 'cyan', 520)), at + 0.6);
      t.add(() => {
        listed = true;
        drawStyle(true);
        route([judge, [PX(0), -70, 30, 1]], 'green', 520, () => land(pass[3], 'green', 14));
      }, at + 3.4);
    }
  }

  /* ================= 4 · reciprocal rank fusion ================= */
  type D = 'D1' | 'D2' | 'D3' | 'D4';
  const RRF: [D, number | null, number | null, Color][] = [
    ['D1', 1, 2, 'blue'],
    ['D2', 2, null, 'amber'],
    ['D3', 3, 1, 'green'],
    ['D4', null, 3, 'mag'],
  ];
  const LX = { bm: -430, de: -270 };
  const RY = (r: number) => -190 + (r - 1) * 80;
  const listBlocks = RRF.flatMap(([d, b, de, c]) => [
    ...(b ? [{ list: 'bm' as const, d, o: m.box({ x: LX.bm, y: RY(b), w: 80, d: 54, h: 16, tone: c, look: 'none', label: d, labelAt: 'side', spec: `${d}: BM25 rank ${b}.` }) }] : []),
    ...(de ? [{ list: 'de' as const, d, o: m.box({ x: LX.de, y: RY(de), w: 80, d: 54, h: 16, tone: c, look: 'none', label: d, labelAt: 'side', spec: `${d}: dense rank ${de}.` }) }] : []),
  ]);
  const lists = m.plane({ x: -520, y: -250, kind: 'floor' });
  ft(lists.g, 90, 0, 'BM25', 'pg-lbl', 'middle');
  ft(lists.g, 250, 0, 'DENSE', 'pg-lbl', 'middle');
  [1, 2, 3].forEach((r) => ft(lists.g, 0, RY(r) + 255, `#${r}`, 'pg-lbl-s'));
  const FX = [70, 190, 310, 430];
  const fBm = RRF.map(([d]) => m.box({ x: 0, y: -80, w: 70, d: 70, h: 10, tone: 'amber', look: 'none', shadow: false, spec: `${d}: its BM25 term, 1 / (k + BM25 rank).` }));
  const fDe = RRF.map(([d]) => m.box({ x: 0, y: -80, w: 70, d: 70, h: 10, tone: 'cyan', look: 'none', label: d, sub: '', spec: `${d}: its dense term, 1 / (k + dense rank), stacked on the BM25 term.` }));
  const LAD = Array.from({ length: 10 }, (_, i) => m.box({ x: -110 + i * 46, y: 150, w: 32, d: 32, h: 100, tone: 'blue', glass: 0.7, look: 'none', label: i === 0 || i === 9 ? '' : undefined, spec: `RANK ${i + 1} earns 1 / (k + ${i + 1}).` }));
  const ladF = m.plane({ x: -130, y: 250, kind: 'floor' });
  ft(ladF.g, 0, 30, 'POINTS PER RANK, 1 … 10 · score(d) = Σ 1 / (k + rankᵢ(d))');
  st.add('rrf', [...listBlocks.map((b) => b.o), ...fBm, ...fDe, ...LAD], [lists, ladF]);
  let kk = 60;
  const term = (r: number | null) => (r ? 1 / (kk + r) : 0);
  function drawRrf(anim: boolean) {
    const sc = RRF.map(([, b, de]) => term(b) + term(de));
    const order = sc.map((s, i) => [s, i]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
    const S = 150 / Math.max(...sc);
    RRF.forEach(([, b, de], i) => {
      const slot = order.indexOf(i);
      moveX(fBm[i], FX[slot], anim);
      moveX(fDe[i], FX[slot], anim);
      const hb = Math.max(0.01, term(b) * S);
      setH(fBm[i], hb, anim);
      setH(fDe[i], Math.max(0.01, term(de) * S), anim, b ? hb : 0);
      m.setLabel(fDe[i], RRF[i][0], sc[i].toFixed(5));
      m.tone(fDe[i], de ? 'cyan' : 'amber'); // no dense term: its cap is the BM25 block's roof
    });
    LAD.forEach((o, i) => {
      setH(o, (120 * (kk + 1)) / (kk + i + 1), anim);
      if (i === 0 || i === 9) m.setLabel(o, `1/${kk + i + 1}`);
    });
    k.readout(`RRF · k = ${kk}`, 'D1, D3, D2, D4', kk === 60 ? 'RANK 1 = 1/61 ≈ 0.0164 · RANK 10 = 1/70 ≈ 0.0143' : 'A SMALLER k: THE TOP POSITIONS MATTER MUCH MORE', kk === 60 ? 'green' : 'amber');
  }
  function askRrf(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      m.tag(-350, -260, 40, '“reset MFA token”', 'amber');
      listBlocks.forEach((b, j) => {
        const i = RRF.findIndex((r) => r[0] === b.d);
        const tgt = b.list === 'bm' ? fBm[i] : fDe[i];
        clock.call(j * 0.18, () => route([b.o, tgt], b.list === 'bm' ? 'amber' : 'cyan', 560, () => land(tgt, b.list === 'bm' ? 'amber' : 'cyan', 6)));
      });
    }, at);
  }

  /* ================= 5 · score fusion ================= */
  const SF: [string, number, number, number, number][] = [
    // doc, BM25, min-max, cosine, min-max
    ['A', 12.4, (12.4 - 3) / 9.4, 0.61, 0],
    ['B', 8.1, (8.1 - 3) / 9.4, 0.82, 1],
    ['C', 3.0, 0, 0.79, (0.79 - 0.61) / 0.21],
  ];
  const inBm = SF.map(([d, b], j) => m.box({ x: -450 + j * 150, y: -170, w: 46, d: 46, h: b * 8, tone: 'amber', look: 'none', label: b.toFixed(1), sub: `${d} · BM25`, spec: `DOC ${d}: BM25 ${b.toFixed(1)}. BM25 scores here run 3.0–12.4.` }));
  const inCos = SF.map(([d, , , c], j) => m.box({ x: -400 + j * 150, y: -170, w: 46, d: 46, h: c * 8, tone: 'cyan', look: 'none', label: c.toFixed(2), labelAt: 'side', spec: `DOC ${d}: cosine ${c.toFixed(2)}. Cosine scores here run 0.61–0.82: on the same scale they are a sliver.` }));
  const norm = m.prism({ x: -60, y: 40, base: hex(56), h: 30, tone: 'blue', look: 'none', label: 'MIN-MAX', sub: '(s − min) / (max − min)', labelAt: 'front', spec: 'STEP 1 · NORMALISE each list to 0..1: BM25 (x − 3.0) / 9.4, cosine (x − 0.61) / 0.21.' });
  const FFX = [180, 310, 440];
  const fsLo = SF.map(([d]) => m.box({ x: 0, y: 40, w: 70, d: 70, h: 10, tone: 'amber', look: 'none', shadow: false, spec: `DOC ${d}: the sparse (BM25) part.` }));
  const fsHi = SF.map(([d]) => m.box({ x: 0, y: 40, w: 70, d: 70, h: 10, tone: 'cyan', look: 'none', label: d, spec: `DOC ${d}: the dense (cosine) part, stacked on the sparse part.` }));
  const sfC = card(k, m, { x: -270, y: 250, w: 520, h: 70, spec: 'STEP 2 · COMBINE: a convex combination of the normalised scores.' });
  txt(k, sfC.g, -244, 30, 'fused = α · dense′ + (1 − α) · sparse′', 'pg-note-k');
  const sfL = txt(k, sfC.g, -244, 54, '', 'pg-note');
  st.add('fuse', [...inBm, ...inCos, norm, ...fsLo, ...fsHi], [sfC]);
  let raw = false;
  let alpha = 5; // tenths
  function drawFuse(anim: boolean) {
    const a = alpha / 10;
    const parts = SF.map(([, b, bn, c, cn]) => (raw ? [b, c] : [(1 - a) * bn, a * cn]));
    const tot = parts.map(([p, q]) => p + q);
    const order = tot.map((s, i) => [s, i]).sort((x, y) => y[0] - x[0]).map((x) => x[1]);
    const S = raw ? 10 : 150;
    SF.forEach(([d], i) => {
      moveX(fsLo[i], FFX[order.indexOf(i)], anim);
      moveX(fsHi[i], FFX[order.indexOf(i)], anim);
      const lo = Math.max(0.01, parts[i][0] * S);
      setH(fsLo[i], lo, anim);
      setH(fsHi[i], Math.max(0.01, parts[i][1] * S), anim, lo);
      m.setLabel(fsHi[i], d, raw ? tot[i].toFixed(2) : tot[i].toFixed(3));
    });
    if (anim) m.toggle(!raw, norm);
    const ord = order.map((i) => SF[i][0]).join(', ');
    sfL.textContent = raw ? 'Raw sum: BM25’s bigger scale (3.0–12.4) silently dominates cosine (0.61–0.82).' : `α = ${a.toFixed(1)} · α = 1 is pure vector, α = 0 pure keyword.`;
    k.readout(raw ? 'RAW BM25 + COSINE' : `MIN-MAX FUSION · α ${a.toFixed(1)}`, raw ? 'A WINS · 13.01' : ord, raw ? 'ONLY BECAUSE BM25 HAS THE BIGGER SCALE' : '“error E1043 on firmware update”', raw ? 'rose' : 'green');
  }
  function askFuse(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      SF.forEach((_, i) => {
        const via = raw ? [] : [norm];
        clock.call(i * 0.25, () => {
          route([inBm[i], ...via, fsLo[i]], 'amber', 560);
          route([inCos[i], ...via, fsHi[i]], 'cyan', 560, () => land(fsHi[i], 'cyan', 6));
        });
      });
    }, at);
  }

  /* ================= 6 · top-K ================= */
  const KT: [string, number | null, number, number][] = [
    // K, recall %, accuracy %, input tokens (K)
    ['3', 71, 68, 1.2],
    ['5', 82, 77, 2.0],
    ['10', 90, 81, 4.0],
    ['20', 94, 80, 8.0],
    ['40', 96, 74, 16],
    ['dyn', null, 81, 2.6],
  ];
  const tiles = Array.from({ length: 40 }, (_, i) => m.box({ x: -200 + (i % 8) * 44, y: -260 + Math.floor(i / 8) * 44, w: 34, d: 34, h: 8, tone: 'grey', look: 'none', shadow: false, spec: `CHUNK ${i + 1} of the reranked list (400-token chunks).` }));
  const tLlm = m.box({ x: 330, y: -170, w: 110, d: 90, h: 42, tone: 'mag', look: 'robot', label: 'LLM', sub: 'CONTEXT K', spec: 'CONTEXT K (5–20 typical): the chunks the LLM reads. Too few miss the answer; too many add noise and cost.' });
  const met = (x: number, sub: string, c: Color, spec: string) => m.box({ x, y: 120, w: 70, d: 70, h: 60, tone: c, look: 'none', label: '', sub, spec });
  const mRecall = met(-430, 'RECALL@K', 'cyan', 'RECALL@K rises with K, then plateaus.');
  const mAcc = met(-310, 'ACCURACY', 'green', 'ANSWER ACCURACY rises, peaks, then falls as distractors and lost-in-the-middle kick in.');
  const mTok = met(-190, 'INPUT TOKENS', 'amber', 'INPUT TOKENS grow with K: you pay for every chunk.');
  const chart = card(k, m, { x: 330, y: 170, w: 400, h: 180, spec: 'GOLDEN SET: 400 questions, 400-token chunks, cross-encoder reranker. Knee at K ≈ 10.' });
  txt(k, chart.g, -184, 24, 'RECALL@K AND ACCURACY VS CONTEXT K', 'pg-lbl');
  const CX = [-130, -70, -10, 60, 140];
  KT.slice(0, 5).forEach(([kn], i) => txt(k, chart.g, CX[i], 174, kn, 'pg-note', 'middle'));
  const CY = (p: number) => 160 - (p - 60) * 3;
  k.mk('polyline', { points: KT.slice(0, 5).map(([, r], i) => `${CX[i]},${CY(r!)}`).join(' '), fill: 'none', stroke: 'var(--cyan)', 'stroke-width': 2.4 }, chart.g);
  k.mk('polyline', { points: KT.slice(0, 5).map(([, , a], i) => `${CX[i]},${CY(a)}`).join(' '), fill: 'none', stroke: 'var(--green)', 'stroke-width': 2.4 }, chart.g);
  txt(k, chart.g, 150, CY(96) - 8, 'recall', 'pg-note', 'end').style.fill = 'var(--cyan)';
  txt(k, chart.g, 150, CY(74) + 22, 'accuracy', 'pg-note', 'end').style.fill = 'var(--green)';
  const mark = k.mk('line', { x1: 0, x2: 0, y1: 50, y2: 160, stroke: 'var(--amber)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, chart.g);
  const markT = txt(k, chart.g, 0, 44, '', 'pg-note-k', 'middle');
  st.add('topk', [...tiles, tLlm, mRecall, mAcc, mTok], [chart]);
  let kSel = 2;
  function drawK(anim: boolean) {
    const [kn, r, a, tok] = KT[kSel];
    const dyn = kn === 'dyn';
    const n = dyn ? 6 : +kn;
    tiles.forEach((o, i) => {
      m.tone(o, i < n ? 'cyan' : 'grey');
      if (anim) clock.to(o, { lift: i < n ? 10 : 0, duration: 0.3, delay: i * 0.01 });
      else o.lift = i < n ? 10 : 0;
    });
    setH(mRecall, r === null ? 6 : r * 1.5, anim);
    m.setLabel(mRecall, r === null ? '—' : `${r}%`);
    m.tone(mRecall, r === null ? 'grey' : 'cyan');
    setH(mAcc, a * 1.5, anim);
    m.setLabel(mAcc, `${a}%`);
    setH(mTok, tok * 8, anim);
    m.setLabel(mTok, `${tok}K`);
    const x = dyn ? -10 : CX[kSel];
    mark.setAttribute('x1', String(x));
    mark.setAttribute('x2', String(x));
    markT.setAttribute('x', String(x));
    markT.textContent = dyn ? 'DYNAMIC' : `K = ${kn}`;
    k.readout(
      dyn ? 'DYNAMIC K · SCORE ≥ 0.35, MIN 3, MAX 12' : `CONTEXT K = ${kn}`,
      dyn ? '6.4 CHUNKS · 81%' : `${a}% ACCURACY`,
      dyn ? 'SAME ACCURACY AS K = 10 AT 35% FEWER TOKENS (2.6K)' : `RECALL@K ${r}% · ${tok}K INPUT TOKENS · KNEE AT K ≈ 10`,
      dyn || kn === '10' ? 'green' : a < 77 ? 'amber' : undefined,
    );
  }
  function askK(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      const n = KT[kSel][0] === 'dyn' ? 6 : +KT[kSel][0];
      tiles.slice(0, n).forEach((o, i) => clock.call(i * 0.04, () => route([o, tLlm], 'cyan', 640)));
      clock.call(1.2, () => land(tLlm, KT[kSel][2] >= 80 ? 'green' : 'amber', 12));
      if (KT[kSel][0] === 'dyn') m.tag(tLlm.x, tLlm.y, 100, 'AVG 6.4 CHUNKS PER QUERY', 'green');
    }, at);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Reranking: a second, smarter pass over the shortlist',
      body: '<p>A first-stage retriever is a fast but rough sieve; a <b>reranker</b> is the expert who reads the shortlist carefully. Retrieve wide (50–150 candidates) for <b>recall</b>, reorder with a stronger model for <b>precision</b>, send only the top few to the LLM.</p><p>“Can I carry over unused vacation days?” The vector top 50 puts the carry-over policy at <b>#7</b> (0.79). A cross-encoder scores the 50 pairs and it jumps to <b>#1</b> (0.97): the answer goes from “I couldn’t find a policy” to “Yes, up to 5 days, used by March 31”, for about 120 ms. A reranker cannot fix missing recall.</p>',
      try: () => seg('rr', 'Second stage', [['off', 'Vector top 50 only'], ['on', '+ Cross-encoder rerank']], rerankOn ? 'on' : 'off'),
      onTry() {
        k.ui.seg('rr', (v) => {
          k.finishBuild();
          rerankOn = v === 'on';
          drawVac(true);
          k.rerun('rr', (t) => askVac(t, 0.4));
        });
      },
      enter() {
        rerankOn = false;
        drawVac(false);
      },
      build(t) {
        st.show(t, 'rerank', HOME, true);
        t.add(() => m.tag(vUser.x, vUser.y, 80, '“Can I carry over unused vacation days to next year?”', 'amber'), 1.6);
        askVac(t, 2, false);
        askVac(t, 5.6, true);
      },
    },
    {
      title: 'Cross-encoders read the query and the document together',
      body: '<p>A <b>bi-encoder</b> embeds the query and each document separately and compares vectors: documents are precomputed, one encoder pass per query. A <b>cross-encoder</b> puts them in the same room: <code>[CLS] query [SEP] document</code> through one transformer, every query token attending to every document token, one score out. No precomputing: N passes for N candidates, notably better on fine distinctions.</p><p>For “python list sort descending”, cosine keeps the stairs document B close (0.52) because they share “descending”; the cross-encoder pushes it to −10.9. Scores are <b>relative</b> per query: calibrate before thresholding.</p>',
      try: () => seg('enc', 'Scorer', [['bi', 'Bi-encoder (cosine)'], ['cross', 'Cross-encoder (logits)']], crossOn ? 'cross' : 'bi'),
      onTry() {
        k.ui.seg('enc', (v) => {
          k.finishBuild();
          crossOn = v === 'cross';
          drawCross(true);
          k.rerun('cross', (t) => askCross(t, 0.5));
        });
      },
      enter() {
        crossOn = false;
        drawCross(false);
      },
      build(t) {
        st.show(t, 'cross', P_CROSS);
        t.add(() => m.tag(xQuery.x, xQuery.y, 80, '“python list sort descending”', 'amber'), 1.4);
        askCross(t, 1.8);
        t.add(() => {
          crossOn = true;
          k.ui.mark('enc', 'cross');
          drawCross(true);
        }, 4.6);
        askCross(t, 5.4);
      },
    },
    {
      title: 'LLM rerankers: pointwise, pairwise or listwise',
      body: '<p>Instead of a dedicated reranker, ask an LLM to judge relevance. It can follow nuanced instructions (“prefer documents valid for the EU region”). <b>Pointwise</b>: rate each doc, N parallel calls, poorly calibrated. <b>Pairwise</b>: “A or B?”, accurate, expensive. <b>Listwise</b>: “rank these”, few calls (RankGPT); a <b>sliding window</b> ranks 80–100 first, then slides back by 10 so strong passages bubble up.</p><p>With the user’s role and region, a listwise prompt outputs <code>[4] &gt; [1] &gt; [7]</code>: the EU contractor addendum the cross-encoder had ranked 3rd comes first. Watch for position bias and parsing errors; use it as a final, small-N pass.</p>',
      try: () => seg('style', 'Style', [['point', 'Pointwise'], ['pair', 'Pairwise'], ['list', 'Listwise']], style),
      onTry() {
        k.ui.seg('style', (v) => {
          k.finishBuild();
          style = v as Style;
          k.rerun('llm', (t) => askStyle(t, 0));
        });
      },
      enter() {
        style = 'list';
        listed = false;
        drawStyle(false);
      },
      build(t) {
        st.show(t, 'llm', P_LLM);
        askStyle(t, 1.6);
      },
    },
    {
      title: 'Reciprocal rank fusion: points for finishing position',
      body: '<p>Several ranked lists (BM25, dense, multi-query) need one final list. <b>RRF</b> ignores raw scores and awards points by position, like a league that scores finishing places, not lap times: <code>score(d) = Σ 1 / (k + rankᵢ(d))</code>, ranks from 1, <b>k = 60</b> by default. A document missing from a list gets 0 from it.</p><p>k = 60 flattens the curve (rank 1 ≈ 0.0164, rank 10 ≈ 0.0143), so <b>agreement</b> wins: D1 (BM25 #1, dense #2) beats D3 (dense #1). No normalisation needed. Fuse first, then rerank.</p>',
      try: () => seg('k', 'k', [['60', 'k = 60 (default)'], ['10', 'k = 10']], String(kk)) + hint('Watch the points ladder: a smaller k makes the top positions matter much more.'),
      onTry() {
        k.ui.seg('k', (v) => {
          k.finishBuild();
          kk = +v;
          drawRrf(true);
        });
      },
      enter() {
        kk = 60;
        drawRrf(false);
      },
      build(t) {
        st.show(t, 'rrf', P_RRF);
        askRrf(t, 1.6);
      },
    },
    {
      title: 'Score fusion: normalise, then combine',
      body: '<p>Score fusion keeps the <b>magnitudes</b> RRF throws away, but two teachers grading on different scales must be put on one scale first. <b>Min-max</b> maps each list to 0..1 (simple, outlier-sensitive); <b>z-score</b> is more robust. Then <code>fused = α·dense′ + (1 − α)·sparse′</code>, α tuned on labelled queries for NDCG@10.</p><p>“error E1043 on firmware update”: at α = 0.5 the order is <b>B, A, C</b>. Add the raw scores instead and A (13.01) wins only because BM25 has the bigger scale. Favour keywords with α = 0.3 and A edges ahead. No labels yet? Start with RRF.</p>',
      try: () => seg('raw', 'Combine', [['norm', 'Min-max, then α'], ['raw', 'Raw sum (wrong)']], raw ? 'raw' : 'norm') + slider('alpha', 'α (dense weight)', 0, 10, alpha, ''),
      onTry() {
        k.ui.seg('raw', (v) => {
          k.finishBuild();
          raw = v === 'raw';
          drawFuse(true);
          k.rerun('fuse', (t) => askFuse(t, 0.3));
        });
        k.ui.bind(
          'alpha',
          '',
          (v) => {
            k.finishBuild();
            alpha = v;
            if (raw) {
              raw = false;
              k.ui.mark('raw', 'norm');
            }
            drawFuse(true);
          },
          (v) => (v / 10).toFixed(1),
        );
      },
      enter() {
        raw = false;
        alpha = 5;
        drawFuse(false);
      },
      build(t) {
        st.show(t, 'fuse', P_FUSE);
        askFuse(t, 1.6);
      },
    },
    {
      title: 'Top-K: how many chunks reach the LLM',
      body: '<p>There are three Ks: <b>retrieval K</b> (50–150, for recall@K), <b>rerank K</b> (50–100, latency vs recall) and <b>context K</b> (5–20, accuracy and cost). Recall rises with K and plateaus; answer accuracy rises, <b>peaks, then falls</b> as distractors and lost-in-the-middle kick in.</p><p>On a 400-question golden set the knee is <b>K ≈ 10</b> (81%). <b>Dynamic K</b> (reranker score ≥ 0.35, min 3, max 12) averaged 6.4 chunks for the same 81% at 35% fewer tokens. Re-tune K whenever the chunking, reranker or LLM changes.</p>',
      try: () => seg('kk', 'Context K', KT.map(([kn]) => [kn, kn === 'dyn' ? 'Dynamic' : kn] as [string, string]), KT[kSel][0]),
      onTry() {
        k.ui.seg('kk', (v) => {
          k.finishBuild();
          kSel = KT.findIndex(([kn]) => kn === v);
          drawK(true);
          k.rerun('topk', (t) => askK(t, 0.3));
        });
      },
      enter() {
        kSel = 2;
        drawK(false);
      },
      build(t) {
        st.show(t, 'topk', P_TOPK);
        askK(t, 1.8);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      rerankOn = true;
      crossOn = true;
      style = 'list';
      listed = false;
      kk = 60;
      raw = false;
      alpha = 5;
      kSel = 2;
    },
  };
}

const script: TopicScript = {
  marks: ['Rerank', 'Cross-encoder', 'LLM rerank', 'RRF', 'Score fusion', 'Top-K'],
  label:
    'A 3D model of reranking and fusion, one station per section on a plinth: a vector shortlist reordered by a cross-encoder, bi-encoder rooms against one cross-encoder room, an LLM judge with a sliding window, reciprocal rank fusion stacks, min-max score fusion with an alpha slider, and context-K towers with a recall and accuracy chart',
  titleBlock: { title: 'RERANKING · FUSION', drawing: 'DRAWING R.04 · GENAI.LEARN', scale: '1 BLOCK = 1 CANDIDATE · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
