// Advanced RAG Patterns playground: "Pipelines that check themselves", one station per Learn section on one plinth.
// 1 CRAG: grader score towers between an upper and a lower threshold plate pick correct, incorrect or ambiguous;
// 2 Self-RAG: reflection tokens on three candidate segments, ranked by LM probability plus weighted critique scores;
// 3 Adaptive RAG: a complexity classifier splits a 10,000-a-day stream into three lanes of different length;
// 4 Agentic RAG: a model in a ring of tools, a runtime executing its calls until end_turn or the budget.
// Every number on the sheet is the section's own (its text or worked example), or its formula applied to them.
import { hint, seg, slider } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_SELF: Pose = { az: -0.24, el: 0.6, zoom: 0.86, fx: 0, fy: 0 };
const P_ADAPT: Pose = { az: -0.1, el: 0.7, zoom: 0.84, fx: 0, fy: 0 };
const P_AGENT: Pose = { az: -0.2, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'PIPELINES THAT CHECK THEMSELVES · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) =>
    m.send(
      stops.map((s) => (Array.isArray(s) ? s : R(s))),
      c,
      { speed, onDone },
    );
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const setH = (o: Prism, H: number, anim: boolean) => {
    o.H = H;
    if (anim) clock.to(o, { h: H, duration: 0.6, ease: 'power3.out' });
    else if (o.alpha > 0.01) o.h = H;
  };
  const ft = (g: Element, x: number, y: number, s: string, cls = 'pg-lbl-s', anchor = 'start') => {
    const e = txt(k, g, x, y, s, cls, anchor);
    e.style.fontSize = '15px';
    return e;
  };
  const say = (els: SVGTextElement[], lines: string[], c: Color) =>
    els.forEach((e, i) => {
      e.textContent = lines[i] ?? '';
      e.style.fill = i === 0 ? `var(--${c})` : '';
    });

  /* ================= 1 · corrective RAG ================= */
  type CQ = 'sdk' | 'timeout' | 'amb';
  const CRAG: Record<CQ, { q: string; scores: (number | null)[]; names: string[]; act: string; c: Color; lines: string[] }> = {
    sdk: {
      q: '“Does our SDK support Node 22’s built-in fetch with proxies?”',
      scores: [0.21, 0.18, 0.12, 0.09],
      names: ['install guide', 'changelog 2023', 'proxy env vars for Python SDK', 'a fourth chunk'],
      act: 'INCORRECT',
      c: 'rose',
      lines: ['INCORRECT: all four below the lower threshold 0.3', 'web: 5 pages → strips scored → 3 strips kept', 'the answer cites the web strips; internal docs don’t cover it'],
    },
    timeout: {
      q: '“How do I set the SDK timeout?”',
      scores: [0.91, null, null, null],
      names: ['the timeout chunk', '', '', ''],
      act: 'CORRECT',
      c: 'green',
      lines: ['CORRECT: the top chunk (0.91) clears the upper threshold 0.6', 'refine: the 600-token chunk → 2 sentences (90 tokens)', 'generate from the refined knowledge'],
    },
    amb: {
      q: 'Otherwise: no doc above 0.6, not all below 0.3',
      scores: [null, null, null, null],
      names: ['', '', '', ''],
      act: 'AMBIGUOUS',
      c: 'amber',
      lines: ['AMBIGUOUS: neither rule fires', 'combine refined internal docs and refined web results', ''],
    },
  };
  const S = 200; // tower height per grader point
  const cUser = m.box({ x: -480, y: 10, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE QUESTION goes to the retriever as usual.' });
  const cStore = m.prism({ x: -460, y: -150, base: cyl(52), h: 46, tone: 'cyan', look: 'db', label: 'RETRIEVER', sub: '4 CHUNKS', spec: 'ANY RETRIEVER: CRAG is plug-and-play, it wraps any retriever and generator.' });
  const CTX = (i: number) => -300 + i * 62;
  const gTow = [0, 1, 2, 3].map((i) => m.box({ x: CTX(i), y: -40, w: 46, d: 46, h: 40, tone: 'blue', look: 'none', spec: 'A RETRIEVED CHUNK and its grader score.' }));
  const plate = (z: number, label: string, spec: string) => m.box({ x: CTX(1.5), y: -40, z0: z, w: 250, d: 100, h: 2, tone: 'amber', glass: 0.22, shadow: false, look: 'none', label, labelAt: 'side', spec });
  const upper = plate(0.6 * S, 'UPPER 0.6', 'UPPER THRESHOLD (dataset-tuned): at least one doc above it → CORRECT.');
  const lower = plate(0.3 * S, 'LOWER 0.3', 'LOWER THRESHOLD (dataset-tuned): every doc below it → INCORRECT.');
  const evalr = m.prism({ x: 100, y: -40, base: hex(52), h: 32, tone: 'mag', look: 'none', label: 'EVALUATOR', sub: 'T5-LARGE OR LLM GRADER', labelAt: 'front', spec: 'RETRIEVAL EVALUATOR: scores each (question, document) pair. In practice often a prompted LLM grader returning {relevant: yes|no}.' });
  const refine = m.box({ x: 230, y: -170, w: 150, d: 76, h: 30, tone: 'green', look: 'none', label: 'REFINE', sub: 'DECOMPOSE → RECOMPOSE', spec: 'KNOWLEDGE REFINEMENT: split docs into knowledge strips, score each, drop the low ones, concatenate the rest.' });
  const rewrite = m.box({ x: 150, y: 170, w: 130, d: 70, h: 26, tone: 'amber', look: 'none', label: 'REWRITE', sub: 'KEYWORD QUERY', labelAt: 'front', spec: 'INCORRECT → discard the internal docs and rewrite the question into keywords.' });
  const web = m.box({ x: 330, y: 170, w: 70, d: 70, h: 40, look: 'globe', label: 'WEB', sub: 'TAVILY OR BING', labelAt: 'front', spec: 'WEB SEARCH FALLBACK: a search API. Avoid it where external data is untrusted or prohibited.' });
  const cLlm = m.box({ x: 470, y: -40, w: 110, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'LLM', labelAt: 'front', spec: 'GENERATE from the refined knowledge.' });
  const cragC = card(k, m, { x: -230, y: 250, w: 540, h: 84, spec: 'WHAT THE EVALUATOR DECIDED and what happened next.' });
  const cragL = rows(k, cragC.g, -264, 28, 3, 22);
  cragL[0].classList.add('pg-note-k');
  st.add('crag', [cUser, cStore, ...gTow, upper, lower, evalr, refine, rewrite, web, cLlm], [cragC]);
  let cq: CQ = 'sdk';
  let webOk = true;
  function drawCrag(anim: boolean) {
    const Q = CRAG[cq];
    Q.scores.forEach((s, i) => {
      const o = gTow[i];
      o.lift = 0;
      setH(o, s === null ? (cq === 'amb' ? 0.45 * S : 12) : s * S, anim);
      m.setLabel(o, s === null ? '' : s.toFixed(2));
      m.tone(o, s === null ? (cq === 'amb' ? 'amber' : 'grey') : s >= 0.6 ? 'green' : s < 0.3 ? 'rose' : 'amber');
      o.g.dataset.spec = s === null ? (cq === 'amb' ? 'A CHUNK BETWEEN THE THRESHOLDS (the section gives no example scores).' : 'ANOTHER CHUNK (its score is not in the example).') : `${Q.names[i].toUpperCase()}: grader score ${s.toFixed(2)}.`;
    });
    [rewrite, web].forEach((o) => m.tone(o, webOk ? (o === rewrite ? 'amber' : '') : 'grey'));
    const noWeb = !webOk && cq === 'sdk';
    const lines = !webOk && cq === 'amb' ? [Q.lines[0], 'refined internal docs only:', 'web fallback is off, so the web half is skipped'] : Q.lines;
    say(cragL, noWeb ? [`${Q.act}: and the web is off-limits here`, 'internal-only or regulated domain: no web fallback', 'fall back to “I don’t know” instead'] : lines, noWeb ? 'amber' : Q.c);
    k.readout('RETRIEVAL EVALUATOR', Q.act, noWeb ? 'NO WEB: ANSWER “I DON’T KNOW”' : cq === 'sdk' ? 'ALL BELOW 0.3 → DISCARD, REWRITE, SEARCH THE WEB' : cq === 'timeout' ? 'ONE ABOVE 0.6 → REFINE THE INTERNAL DOCS' : 'REFINED INTERNAL + REFINED WEB', Q.c);
  }
  function askCrag(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      m.tag(-60, -280, 10, CRAG[cq].q, 'amber');
      route([cUser, cStore], 'amber', 620);
    }, at);
    t.add(() => gTow.forEach((o) => route([cStore, o], 'cyan', 640)), at + 1);
    t.add(() => gTow.forEach((o) => route([o, evalr], 'mag', 620, () => land(evalr, 'mag', 4))), at + 2);
    t.add(() => {
      const internal = cq !== 'sdk';
      const viaWeb = cq !== 'timeout';
      if (internal) route([evalr, refine, cLlm], 'green', 520, () => land(cLlm, 'green'));
      if (viaWeb && webOk) {
        route([evalr, rewrite], 'amber', 560, () => cq === 'sdk' && m.tag(rewrite.x, rewrite.y, 50, '“node 22 fetch undici proxy ProxyAgent”', 'amber'));
        clock.call(1, () => route([rewrite, web, refine, cLlm], 'amber', 520, () => land(cLlm, cq === 'sdk' ? 'green' : 'amber')));
      }
      if (viaWeb && !webOk && !internal) route([evalr, cLlm], 'rose', 520, () => m.tag(cLlm.x, cLlm.y, 90, '“I DON’T KNOW”', 'amber'));
      if (cq === 'sdk') gTow.forEach((o) => clock.to(o, { lift: -6, duration: 0.4 }));
    }, at + 3);
  }

  /* ================= 2 · Self-RAG ================= */
  const gen = m.box({ x: -430, y: -20, w: 110, d: 90, h: 42, tone: 'mag', look: 'robot', label: 'GENERATOR', sub: 'LLAMA 2 7B / 13B', labelAt: 'front', spec: 'THE GENERATOR learned the reflection tokens by ordinary next-token prediction on critic-labelled text. No RL.' });
  const gate = m.prism({ x: -240, y: -20, base: hex(48), h: 30, tone: 'blue', look: 'none', label: '[RETRIEVE]?', labelAt: 'front', sub: 'YES / NO / CONTINUE', spec: 'RETRIEVE TOKEN: if P(Retrieve = yes) exceeds a threshold, retrieve K passages for the next segment.' });
  const PASS: [string, string][] = [
    ['p1', 'Wikipedia, Opera House'],
    ['p2', 'Harbour Bridge'],
    ['p3', 'blog'],
  ];
  const pDocs = PASS.map(([n, src], i) => m.box({ x: -20 + i * 40, y: -240 + i * 180, w: 50, d: 44, h: 30, look: 'doc', label: n.toUpperCase(), sub: src.split(',')[0].toUpperCase(), labelAt: 'side', spec: `PASSAGE ${n} (${src}): one candidate segment is generated from it, in parallel.` }));
  const segs = PASS.map(([n], i) => m.box({ x: 170 + i * 90, y: -240 + i * 180, w: 70, d: 60, h: 40, tone: 'cyan', look: 'none', label: '', spec: `CANDIDATE SEGMENT from ${n}: ranked by LM probability + weighted critique-token probabilities.` }));
  const out = m.box({ x: 460, y: -150, w: 120, d: 90, h: 34, tone: 'green', look: 'none', label: 'OUTPUT', sub: '[UTILITY:5]', labelAt: 'front', spec: 'THE BEST SEGMENT wins the segment-level beam search; the final token rates the whole response.' });
  const selfC = card(k, m, { x: -250, y: 255, w: 560, h: 66, spec: 'THE SCORE: w_rel = 1, w_use = 0.5; the ISSUP weight is tunable without retraining.' });
  const selfL = rows(k, selfC.g, -264, 28, 2, 22);
  selfL[0].classList.add('pg-note-k');
  selfL.forEach((e) => (e.style.whiteSpace = 'pre'));
  st.add('self', [gen, gate, ...pDocs, ...segs, out], [selfC]);
  let selfQ: 'opera' | 'haiku' = 'opera';
  let wSup = 10; // tenths
  const selfScore = () => {
    const w = wSup / 10;
    return [-1.1 + 0.97 + w * 0.95 + 0.5 * 0.9, null, -0.9 + 0.88 + w * 0.1 + 0.5 * 0.6];
  };
  function drawSelf(anim: boolean) {
    const sc = selfScore();
    const haiku = selfQ === 'haiku';
    segs.forEach((o, i) => {
      const s = sc[i];
      setH(o, haiku ? 6 : s === null ? 8 : Math.max(6, s * 70), anim);
      m.setLabel(o, haiku || s === null ? '' : s.toFixed(2), '');
      m.tone(o, haiku ? 'grey' : s === null ? 'grey' : i === 0 ? 'green' : 'amber');
    });
    if (anim) m.toggle(!haiku, ...pDocs, ...segs);
    const w = (wSup / 10).toFixed(1);
    selfL[0].textContent = haiku ? '“Write a haiku about rain” → [No Retrieval]: answers directly, no wasted search' : `p1 = −1.1 + 0.97 + ${w}×0.95 + 0.5×0.9 = ${sc[0]!.toFixed(2)}`;
    selfL[1].textContent = haiku ? '' : `p3 = −0.9 + 0.88 + ${w}×0.10 + 0.5×0.6 = ${sc[2]!.toFixed(2)}   → p1 wins`;
    selfL[0].style.fill = haiku ? 'var(--amber)' : '';
    k.readout(haiku ? 'REFLECTION TOKEN' : `w_sup = ${w}`, haiku ? '[NO RETRIEVAL]' : `p1 ${sc[0]!.toFixed(2)} · p3 ${sc[2]!.toFixed(2)}`, haiku ? 'NOTHING TO LOOK UP' : 'HIGHER w_sup FAVOURS GROUNDED OUTPUT; LOWER FAVOURS FLUENCY', haiku ? 'amber' : 'green');
  }
  function askSelf(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      m.tag(-330, -60, 150, selfQ === 'haiku' ? '“Write a haiku about rain”' : '“Who designed the Sydney Opera House and when did it open?”', 'amber');
      route([gen, gate], 'mag', 600, () => m.tag(gate.x, gate.y, 60, selfQ === 'haiku' ? '[No Retrieval]' : '[Retrieval] P = 0.93', selfQ === 'haiku' ? 'amber' : 'blue'));
    }, at);
    if (selfQ === 'haiku') {
      t.add(() => route([gate, out], 'amber', 520, () => land(out, 'amber')), at + 1.2);
      return;
    }
    t.add(() => pDocs.forEach((d) => route([gate, d], 'blue', 600)), at + 1.2);
    const TAGS: [string, Color][] = [
      ['[Relevant] … [Fully supported]', 'green'],
      ['[Irrelevant]', 'rose'],
      ['[Relevant] … [No support / Contradictory]', 'amber'],
    ];
    t.add(() => pDocs.forEach((d, i) => route([d, segs[i]], 'cyan', 560, () => m.setLabel(segs[i], segs[i].lt?.textContent ?? '', TAGS[i][0]))), at + 2.2);
    t.add(() => route([segs[0], out], 'green', 520, () => land(out, 'green', 14)), at + 4);
  }

  /* ================= 3 · adaptive RAG ================= */
  const LANES: [string, string, number, number, number, Color][] = [
    // label, example, share, latency s, tokens
    ['A', '“What does API stand for?”', 0.25, 0.9, 400, 'green'],
    ['B', '“Default timeout of the Python SDK?”', 0.6, 1.6, 2500, 'cyan'],
    ['C', '“Which plan includes SSO and what’s its rate limit in EU?”', 0.15, 4.8, 7000, 'mag'],
  ];
  const LY = [-210, -40, 130];
  const crowd = m.box({ x: -480, y: -40, w: 70, d: 70, h: 30, look: 'people', label: 'USERS', sub: '10,000 QUESTIONS/DAY', labelAt: 'front', spec: 'MIXED TRAFFIC on a product assistant: easy, one-lookup and multi-hop questions.' });
  const clf = m.prism({ x: -300, y: -40, base: hex(52), h: 32, tone: 'blue', look: 'none', label: 'CLASSIFIER', sub: 'A · B · C', labelAt: 'front', spec: 'QUERY-COMPLEXITY CLASSIFIER (T5-large in the paper): a few milliseconds. Labels = the simplest strategy that answered correctly.' });
  const aLlm = m.box({ x: 470, y: -40, w: 110, d: 90, h: 42, tone: 'mag', look: 'robot', label: 'LLM', labelAt: 'front', spec: 'EVERY LANE ends at the LLM.' });
  const laneT = [
    m.trace([[-250, -40], [-170, -40], [-170, -210], [400, -210]]),
    m.trace([[-250, -40], [400, -40]]),
    m.trace([[-170, -40], [-170, 130], [400, 130]]),
  ];
  const bStore = m.prism({ x: 230, y: -40, base: cyl(42), h: 40, tone: 'cyan', look: 'db', label: 'RETRIEVE', sub: 'SINGLE-STEP', spec: 'B · ONE LOOKUP: single-step RAG.' });
  const hops = [0, 1, 2].map((i) => m.prism({ x: 180 + i * 90, y: 130, base: cyl(30), h: 34, tone: 'mag', look: 'db', label: `HOP ${i + 1}`, labelAt: 'front', spec: 'C · MULTI-HOP: iterative retrieval interleaved with reasoning (IRCoT-style).' }));
  const laneF = m.plane({ x: -150, y: 0, kind: 'floor' });
  const TOK = ['400', '2,500', '7,000'];
  LANES.forEach(([l, , sh, lat], i) => ft(laneF.g, 0, LY[i] - 14, `${l} · ${Math.round(sh * 100)}% · ${lat} S · ${TOK[i]} TOK`, 'pg-lbl-s'));
  const avgLat = m.box({ x: -470, y: 215, w: 56, d: 56, h: 38, tone: 'green', look: 'none', label: '', sub: 'LATENCY', spec: 'WEIGHTED AVERAGE LATENCY = 0.25×0.9 + 0.60×1.6 + 0.15×4.8.' });
  const avgTok = m.box({ x: -370, y: 215, w: 56, d: 56, h: 38, tone: 'amber', look: 'none', label: '', sub: 'TOKENS', spec: 'AVERAGE TOKENS = 100 + 1,500 + 1,050.' });
  st.add('adapt', [crowd, clf, aLlm, bStore, ...hops, avgLat, avgTok], [laneF], laneT);
  let adaptive = true;
  function drawAdapt(anim: boolean) {
    setH(avgLat, (adaptive ? 1.9 : 4.8) * 20, anim);
    setH(avgTok, (adaptive ? 2650 : 7000) / 70, anim);
    m.setLabel(avgLat, adaptive ? '1.9 S' : '4.8 S');
    m.setLabel(avgTok, adaptive ? '2,650' : '7,000');
    m.tone(avgLat, adaptive ? 'green' : 'rose');
    k.readout(adaptive ? 'ADAPTIVE · A 25% · B 60% · C 15%' : 'ALWAYS MULTI-STEP', adaptive ? '1.9 S · 2,650 TOKENS' : '4.8 S · 7,000 TOKENS', adaptive ? '0.225 + 0.96 + 0.72 = 1.9 S AVERAGE' : 'EVERY QUESTION RUNS THE 3-HOP PATH', adaptive ? 'green' : 'rose');
  }
  // a fixed 20-question mix in the 25 / 60 / 15 shares
  const MIX = [1, 0, 1, 1, 2, 1, 0, 1, 1, 0, 1, 2, 1, 1, 0, 1, 1, 2, 1, 0];
  let mixI = 0;
  function oneQ() {
    const lane = adaptive ? MIX[mixI++ % MIX.length] : 2;
    const c = LANES[lane][5];
    const path: (Prism | Way)[] = lane === 0 ? [[-170, -210, 7, 1], [400, -210, 7, 0], aLlm] : lane === 1 ? [bStore, aLlm] : hops.concat(aLlm);
    route([crowd, clf], c, 700, () => route([clf, ...path], c, lane === 2 ? 380 : 620));
  }
  function askAdapt(t: gsap.core.Timeline, at: number) {
    LANES.forEach(([l, q], i) =>
      t.add(() => {
        mixI = 0;
        const tg = m.tag(60, LY[i], 60, `${l} · ${q}`, LANES[i][5]);
        clock.call(1.5, () => m.untag(tg));
      }, at + i * 1.6),
    );
  }

  /* ================= 4 · agentic RAG ================= */
  const TOOLS = ['search_incidents', 'fetch_document', 'search_docs', 'sql_query', 'web_search'];
  const tools = TOOLS.map((s, i) => m.box({ x: -400 + i * 205, y: -240, w: 160, d: 50, h: 16, tone: i < 2 ? 'cyan' : 'blue', look: 'none', label: `${s}()`, labelAt: 'front', spec: `TOOL ${s}(): read-only, executed by your code, its result returned as a tool result.` }));
  const model = m.box({ x: 0, y: 10, w: 120, d: 96, h: 44, tone: 'mag', look: 'robot', label: 'MODEL', labelAt: 'front', spec: 'THE MODEL decides what, where and how often to search, and stops at end_turn.' });
  const runtime = m.box({ x: 0, y: 170, w: 170, d: 70, h: 22, tone: 'amber', look: 'none', label: 'YOUR CODE', labelAt: 'front', spec: 'THE RUNTIME executes each tool call, returns the result and loops; it stops the run at a step, token or time budget.' });
  const aUser = m.box({ x: -470, y: 170, w: 56, d: 56, h: 30, look: 'person', label: 'ANALYST', labelAt: 'front', spec: 'AN OPEN-ENDED, MULTI-SOURCE QUESTION: where agentic RAG earns its cost.' });
  const agC = card(k, m, { x: 300, y: 165, w: 480, h: 140, spec: 'THE RUN: model → tool_use → execute → tool_result → model, until end_turn.' });
  txt(k, agC.g, -224, 26, 'STEP · CALL → RESULT', 'pg-lbl');
  const agL = rows(k, agC.g, -224, 54, 4, 24);
  st.add('agent', [...tools, model, runtime, aUser], [agC]);
  let agentic = true;
  const STEPS: [number, string, string][] = [
    [0, '1 search_incidents(2026-03-03, checkout)', 'INC-5120 payment gateway timeouts'],
    [1, '2 fetch_document(INC-5120-postmortem)', 'connection pool exhaustion'],
    [0, '3 search_incidents(2026-02, checkout)', 'INC-4977 TLS cert expiry'],
  ];
  function askAgent(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      agL.forEach((e) => (e.textContent = ''));
      m.tag(-250, 250, 30, '“Why did checkout errors spike on 3 March — same root cause as February?”', 'amber');
      route([aUser, model], 'amber', 600);
    }, at);
    if (!agentic) {
      t.add(() => {
        k.readout('SINGLE-SHOT PIPELINE', '1 RETRIEVAL', 'FOUND ONLY THE MARCH INCIDENT', 'rose');
        route([model, runtime, tools[2], runtime, model], 'blue', 560);
        agL[0].textContent = 'one fixed retrieval → the March incident only';
      }, at + 1);
      t.add(() => {
        agL[1].textContent = '“Same cause.” Wrong.';
        agL[1].style.fill = 'var(--rose)';
        route([model, aUser], 'rose', 520, () => land(aUser, 'rose'));
      }, at + 4);
      return;
    }
    STEPS.forEach(([ti, call, res], i) => {
      const s = at + 1 + i * 2.4;
      t.add(() => {
        k.readout('AGENTIC RAG · MODEL TURN', `${i + 1} / 4`, 'THE MODEL PICKS THE TOOL; YOUR CODE RUNS IT');
        agL[i].textContent = call;
        agL[i].style.fill = '';
        route([model, runtime, tools[ti]], 'mag', 620, () => land(tools[ti], 'cyan', 8));
      }, s);
      t.add(() => {
        agL[i].textContent = `${call.split('(')[0]} → ${res}`;
        route([tools[ti], runtime, model], 'cyan', 620);
      }, s + 1.2);
    });
    t.add(() => {
      k.readout('END_TURN · 4 MODEL TURNS, 3 TOOL CALLS', '~11K TOKENS · 6.2 S', 'DIFFERENT ROOT CAUSES, CITING BOTH POSTMORTEMS', 'green');
      agL[3].textContent = '4 answer: different root causes, both cited';
      agL[3].style.fill = 'var(--green)';
      route([model, aUser], 'green', 520, () => land(aUser, 'green', 14));
    }, at + 1 + 3 * 2.4);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Corrective RAG: grade the retrieval, then refine or search the web',
      body: '<p>Before the model reads the retrieved pages, a quick “editor” checks them. A lightweight <b>retrieval evaluator</b> scores each (question, document) pair and two dataset-tuned thresholds pick an action: <b>Correct</b> (one doc above the upper threshold: refine the internal docs), <b>Incorrect</b> (all below the lower one: discard them, rewrite the query into keywords, search the web) or <b>Ambiguous</b> (do both).</p><p><b>Decompose-then-recompose</b> filters at the strip level: split into sentences, score each, keep the good ones. In regulated or internal-only domains, skip the web and say “I don’t know”.</p>',
      try: () => seg('cq', 'Question', [['sdk', 'Node 22 fetch + proxy'], ['timeout', 'SDK timeout'], ['amb', 'Ambiguous']], cq) + seg('web', 'Fallback', [['on', 'Web fallback'], ['off', 'Internal-only']], webOk ? 'on' : 'off'),
      onTry() {
        const go = () => {
          drawCrag(true);
          k.rerun('crag', (t) => askCrag(t, 0));
        };
        k.ui.seg('cq', (v) => {
          k.finishBuild();
          cq = v as CQ;
          go();
        });
        k.ui.seg('web', (v) => {
          k.finishBuild();
          webOk = v === 'on';
          go();
        });
      },
      enter() {
        cq = 'sdk';
        webOk = true;
        drawCrag(false);
      },
      build(t) {
        st.show(t, 'crag', HOME, true);
        askCrag(t, 1.8);
      },
    },
    {
      title: 'Self-RAG: reflection tokens decide, then critique',
      body: '<p>A careful writer pauses: do I need to look this up? Is this source relevant? Is my sentence backed by it? Self-RAG teaches the model four <b>reflection tokens</b>: <b>Retrieve</b> (yes / no / continue), <b>ISREL</b> (relevant?), <b>ISSUP</b> (supported: fully / partially / no) and <b>ISUSE</b> (useful, 1–5).</p><p>When P(Retrieve) clears a threshold it retrieves K passages and writes one candidate per passage in parallel, ranked by LM probability plus a <b>weighted sum of critique probabilities</b>. For the Opera House, p1 (1.27) beats the unsupported blog p3 (0.38). A haiku gets <b>[No Retrieval]</b>. With closed APIs, emulate it with graders in a loop.</p>',
      try: () => seg('sq', 'Input', [['opera', 'Sydney Opera House'], ['haiku', 'A haiku about rain']], selfQ) + slider('wsup', 'ISSUP weight w_sup', 0, 20, wSup, ''),
      onTry() {
        k.ui.seg('sq', (v) => {
          k.finishBuild();
          selfQ = v as 'opera' | 'haiku';
          drawSelf(true);
          k.rerun('self', (t) => askSelf(t, 0));
        });
        k.ui.bind(
          'wsup',
          '',
          (v) => {
            k.finishBuild();
            wSup = v;
            drawSelf(true);
          },
          (v) => (v / 10).toFixed(1),
        );
      },
      enter() {
        selfQ = 'opera';
        wSup = 10;
        drawSelf(false);
      },
      build(t) {
        st.show(t, 'self', P_SELF);
        askSelf(t, 1.6);
      },
    },
    {
      title: 'Adaptive RAG: route by query complexity',
      body: '<p>You don’t open the encyclopedia for “what’s 2 + 2”, you open it once for a single fact and several times for a multi-hop question. A small <b>query-complexity classifier</b> picks: <b>A</b> no retrieval, <b>B</b> single-step RAG, <b>C</b> iterative multi-step retrieval. Its training labels are the <b>simplest strategy that answered correctly</b>.</p><p>On 10,000 questions a day (25% A, 60% B, 15% C) the weighted average is <b>1.9 s</b> and 2,650 tokens, against 4.8 s and 7,000 if every query ran the multi-step path. Escalate when the classifier is unsure: under-retrieving is the dangerous error.</p>',
      try: () => seg('ad', 'Routing', [['on', 'Adaptive (A / B / C)'], ['off', 'Always multi-step']], adaptive ? 'on' : 'off') + hint('The stream keeps flowing: watch where the questions go.'),
      onTry() {
        k.ui.seg('ad', (v) => {
          k.finishBuild();
          adaptive = v === 'on';
          drawAdapt(true);
        });
      },
      enter() {
        adaptive = true;
        drawAdapt(false);
      },
      build(t) {
        st.show(t, 'adapt', P_ADAPT);
        m.drawTrace(t, 0.8, true, ...laneT);
        askAdapt(t, 1.6);
      },
      ambient() {
        clock.loop(oneQ, 0.55);
      },
    },
    {
      title: 'Agentic RAG: retrieval becomes a tool in a loop',
      body: '<p>Instead of a fixed pipeline, give a research assistant search tools and a goal. The model emits tool calls (<code>search_docs</code>, <code>sql_query</code>, <code>web_search</code>, <code>fetch_document</code> …), your code executes them and returns tool results, and the loop runs until the model stops (<code>end_turn</code>) or your <b>budget</b> does.</p><p>“Why did checkout errors spike on 3 March, same cause as February?” takes 4 model turns, 3 tool calls, ~11K tokens and 6.2 s, and finds two different root causes. A single-shot pipeline retrieved only March and wrongly said “same cause”. Keep plain pipelines for high-QPS FAQs.</p>',
      try: () => seg('ag', 'Control flow', [['agent', 'Agentic (model decides)'], ['pipe', 'Single-shot pipeline']], agentic ? 'agent' : 'pipe'),
      onTry() {
        k.ui.seg('ag', (v) => {
          k.finishBuild();
          agentic = v === 'agent';
          k.rerun('agent', (t) => askAgent(t, 0));
        });
      },
      enter() {
        agentic = true;
      },
      build(t) {
        st.show(t, 'agent', P_AGENT);
        askAgent(t, 1.6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      cq = 'sdk';
      webOk = true;
      selfQ = 'opera';
      wSup = 10;
      adaptive = true;
      agentic = true;
    },
  };
}

const script: TopicScript = {
  marks: ['CRAG', 'Self-RAG', 'Adaptive RAG', 'Agentic RAG'],
  label:
    'A 3D model of advanced RAG patterns, one station per section on a plinth: grader score towers between two threshold plates with a web fallback lane, Self-RAG candidate segments tagged with reflection tokens, a complexity classifier splitting a question stream into three lanes, and a model in a ring of tools run by a budgeted loop',
  titleBlock: { title: 'ADVANCED RAG PATTERNS', drawing: 'DRAWING R.06 · GENAI.LEARN', scale: '1 PACKET = 1 CALL · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
