// LLM Observability playground: "The kitchen camera", one station per Learn section on one plinth.
// 1 four signal pylons around a chat app: logs alone say “200 OK, 2.3 s”, traces find prompt v14 truncating answers;
// 2 a RAG request as a span tree standing on its root span, inspected span by span, with the stale-policy fix;
// 3 a usage tower and a cost tower for one Anthropic call, priced right, input-only or all at full price;
// 4 a latency lane (pre-LLM, TTFT, decode) with streaming and an answer cap, beside a p95 TTFT tower under its SLO.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, rect, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.62, zoom: 0.84, fx: 0, fy: -10 };
const P_SPAN: Pose = { az: -0.12, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_TOK: Pose = { az: -0.18, el: 0.52, zoom: 0.84, fx: 0, fy: 0, cy: 370 };
const P_LAT: Pose = { az: -0.1, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE KITCHEN CAMERA · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const say = (els: SVGTextElement[], lines: string[], c?: Color) => {
    els.forEach((e, i) => (e.textContent = lines[i] ?? ''));
    els[0].style.fill = c ? `var(--${c})` : '';
  };
  /** a tower's new height (and floor): set now, tweened when it is on show */
  const grow = (o: Prism, H: number, z0 = o.z0) => {
    o.H = H;
    if (o.alpha > 0.01) clock.to(o, { h: H, z0, duration: 0.6, ease: 'power2.inOut' });
    else o.z0 = z0;
  };

  /* ================= 1 · four signals ================= */
  const users = m.box({ x: -430, y: -60, w: 70, d: 60, h: 30, label: 'USERS', sub: 'THUMBS UP / DOWN', labelAt: 'front', spec: 'USERS of a support bot. Same order, slightly different dish every time.' });
  const app = m.box({ x: -200, y: -60, w: 110, d: 80, h: 40, tone: 'blue', look: 'server', label: 'CHAT APP', sub: 'ROOT SPAN', labelAt: 'front', spec: 'THE APP: attach tenant, feature, prompt version and model version to the root span.' });
  const llm = m.box({ x: 40, y: -60, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'LLM', sub: 'PROMPT v14', labelAt: 'front', spec: 'THE MODEL CALL: record gen_ai.response.model, since aliases resolve to snapshots that can change under you.' });
  const SIG: [string, string, Color, string][] = [
    ['TRACES', 'STEP BY STEP', 'cyan', 'TRACES: what happened, step by step? e.g. retrieve 120 ms → rerank 80 ms → generate 2.1 s.'],
    ['METRICS', 'HOW OFTEN · SLOW · COSTLY', 'blue', 'METRICS: p95 TTFT, tokens/min, 429 rate.'],
    ['EVALS', 'WAS IT GOOD?', 'green', 'EVALS / FEEDBACK: faithfulness 0.82, thumbs-down rate 4%.'],
    ['LOGS', 'RAW DETAILS', 'amber', 'LOGS / EVENTS: raw details for forensics, e.g. prompt version, finish_reason = length.'],
  ];
  const pylons = SIG.map(([n, s, c, spec], i) => m.prism({ x: -390 + i * 210, y: -235, base: hex(40), h: 46, tone: c, look: 'none', label: n, sub: s, spec }));
  const meter = m.box({ x: 360, y: -60, w: 70, d: 70, h: 9 * 12, tone: 'rose', look: 'none', label: '9%', sub: 'THUMBS-DOWN', spec: 'THUMBS-DOWN RATE: 3% before Tuesday, 9% after.' });
  const sigC = card(k, m, { x: -160, y: 230, w: 470, h: 92, spec: 'The Tuesday incident: thumbs-down rate jumps from 3% to 9%.' });
  const sigL = rows(k, sigC.g, -219, 28, 3, 22);
  const sigT = m.trace([[-430, -60], [40, -60]]);
  st.add('sig', [users, app, llm, ...pylons, meter], [sigC], [sigT]);
  let view: 'logs' | 'all' = 'logs';
  let ver: 'v14' | 'v13' = 'v14';
  function drawSig() {
    const on = view === 'all' ? pylons : [pylons[3]];
    m.toggle(true, ...on);
    m.toggle(false, ...pylons.filter((p) => !on.includes(p)));
    m.setLabel(llm, 'LLM', ver === 'v14' ? 'PROMPT v14' : 'PROMPT v13');
    const rate = ver === 'v14' ? 9 : 3.1;
    grow(meter, rate * 12);
    m.setLabel(meter, `${rate}%`);
    m.tone(meter, ver === 'v14' ? 'rose' : 'green');
    if (ver === 'v13') {
      say(sigL, ['ROLLED BACK TO v13', 'thumbs-down back to 3.1% within an hour', ''], 'green');
      k.readout('ROLLBACK', '3.1%', 'THUMBS-DOWN, WITHIN AN HOUR', 'green');
    } else if (view === 'logs') {
      say(sigL, ['LOGS ONLY: “200 OK, 2.3 s”', 'no prompt version, no finish_reason', 'why did it triple? a multi-day guess'], 'amber');
      k.readout('LOGS ONLY', '200 OK, 2.3 S', 'THUMBS-DOWN 3% → 9%', 'amber');
    } else {
      say(sigL, ['TRACES, FILTER feedback = negative', '71% have prompt.version = v14', 'finish_reasons = ["length"]: max_tokens 800 → 300'], 'cyan');
      k.readout('TRACE VIEW', '71% ON v14', 'ANSWERS TRUNCATED MID-STEP', 'cyan');
    }
  }
  function traffic() {
    const bad = ver === 'v14';
    route([users, app, llm], 'blue', 600, () => {
      route([llm, app], bad ? 'rose' : 'green', 600, () => {
        route([app, users], bad ? 'rose' : 'green', 600);
        (view === 'all' ? pylons : [pylons[3]]).forEach((p, i) => clock.call(i * 0.12, () => route([app, p], SIG[pylons.indexOf(p)][2], 520)));
      });
    });
  }

  /* ================= 2 · a RAG trace ================= */
  const root = m.box({ x: 40, y: -70, w: 820, d: 200, h: 10, tone: 'blue', glass: 0.25, look: 'none', label: 'POST /ask', sub: 'ROOT SPAN', labelAt: 'front', spec: 'ROOT SPAN: tenant, user (hashed), session id, prompt version, feature flag variant.' });
  const SPANS: [string, string, number, number, Color][] = [
    ['EMBED', '', -320, 24, 'blue'],
    ['RETRIEVE', '95 MS', -160, 34, 'cyan'],
    ['RERANK', '140 MS', 0, 44, 'amber'],
    ['CHAT GPT-5-MINI', '1.9 S', 190, 110, 'mag'],
    ['GUARDRAIL', 'OPTIONAL', 360, 22, 'green'],
  ];
  const SPEC2 = [
    'EMBED span: embedding model, input token count.',
    'RETRIEVE span: index name, top_k, filter, returned doc ids and scores (ids, not full text).',
    'RERANK span: reranker model, kept ids, score cut-off.',
    'CHAT {model} span: gen_ai.* attributes, finish reason, usage; prompt and completion as redacted events.',
    'GUARDRAIL span (optional): which checks ran, verdict.',
  ];
  const spans = SPANS.map(([n, s, x, h, c], i) => m.box({ x: x + 40, y: -70, z0: 10, w: i === 3 ? 120 : 90, d: 80, h, tone: c, look: 'none', label: n, sub: s, glass: i === 4 ? 0.35 : 1, spec: SPEC2[i] }));
  const pOld = m.box({ x: -110, y: -245, w: 44, d: 40, h: 26, look: 'doc', label: '2023-V2#4', sub: 'RERANK 0.91', spec: 'pol-2023-v2#4: the 2023 refund policy, never tombstoned. It says 30 days.' });
  const pNew = m.box({ x: 110, y: -245, w: 44, d: 40, h: 26, look: 'doc', label: '2025-V5#2', sub: 'RERANK 0.88', spec: 'pol-2025-v5#2: the current refund policy. It says 14 days.' });
  const spC = card(k, m, { x: -300, y: 235, w: 480, h: 116, spec: '“What is the refund window for damaged items?”' });
  const spH = rows(k, spC.g, -224, 28, 1, 22, 'pg-lbl')[0];
  const spL = rows(k, spC.g, -224, 54, 3, 22);
  st.add('span', [root, ...spans, pOld, pNew], [spC]);
  let pick = 1;
  let fixed = false;
  function drawSpan() {
    spans.forEach((o, i) => m.tone(o, i === pick ? SPANS[i][4] : 'grey'));
    spans.forEach((o, i) => clock.to(o, { lift: i === pick ? 10 : 0, duration: 0.3 }));
    m.tone(pOld, fixed ? 'grey' : 'rose');
    m.tone(pNew, 'green');
    const L: string[][] = [
      ['EMBED', 'embedding model, input token count', '', ''],
      ['RETRIEVE · 95 MS', fixed ? "top_k=20, filter {tenant:'acme', status:'current'}" : "top_k=20, filter {tenant:'acme'}", fixed ? 'ids [pol-2025-v5#2, …]' : 'ids [pol-2023-v2#4, pol-2025-v5#2, …]', 'doc ids and scores: most RAG bugs live here'],
      ['RERANK · 140 MS', fixed ? 'pol-2023-v2#4 never reaches the reranker' : 'kept pol-2023-v2#4 (0.91) first', fixed ? 'kept pol-2025-v5#2 first' : 'pol-2025-v5#2 (0.88) second', ''],
      ['CHAT GPT-5-MINI · 1.9 S', '3,120 input / 64 output tokens, finish stop', fixed ? 'the superseded 2023 policy is filtered out' : 'answer: “30 days” (the policy says 14)', ''],
      ['GUARDRAIL (OPTIONAL)', 'which checks ran, verdict', '', ''],
    ];
    spH.textContent = L[pick][0];
    say(spL, L[pick].slice(1), pick === 3 && !fixed ? 'rose' : undefined);
    k.readout('DIAGNOSIS', fixed ? "status = 'current'" : '2 MINUTES', fixed ? 'AND DELETE SUPERSEDED VERSIONS AT INGEST' : 'THE 2023 POLICY WAS NEVER TOMBSTONED', fixed ? 'green' : 'amber');
  }
  function ask() {
    route([spans[0], spans[1]], 'blue', 600, () => {
      if (!fixed) route([spans[1], pOld, spans[2]], 'rose', 560);
      route([spans[1], pNew, spans[2]], 'green', 520, () => route([spans[2], spans[3], spans[4]], fixed ? 'green' : 'rose', 560, () => land(spans[3], fixed ? 'green' : 'rose', 12)));
    });
  }

  /* ================= 3 · token usage ================= */
  const resp = m.box({ x: -440, y: -170, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'LLM RESPONSE', sub: 'ANTHROPIC usage', labelAt: 'front', spec: 'READ USAGE FROM THE PROVIDER RESPONSE, never estimate it with a tokenizer afterwards.' });
  const TK = 1 / 45; // height per token
  const tIn = m.box({ x: -230, y: -70, w: 80, d: 80, h: 900 * TK, tone: 'blue', look: 'none', label: 'INPUT 900', labelAt: 'side', spec: 'input_tokens 900: Anthropic input_tokens EXCLUDES cache reads and writes.' });
  const tRead = m.box({ x: -230, y: -70, z0: 900 * TK, w: 80, d: 80, h: 6000 * TK, tone: 'cyan', look: 'none', label: 'CACHE READ 6,000', labelAt: 'side', spec: 'cache_read_input_tokens 6,000 (cache_creation_input_tokens 0).' });
  const tOut = m.box({ x: -230, y: -70, z0: 6900 * TK, w: 80, d: 80, h: 400 * TK, tone: 'amber', look: 'none', label: 'OUTPUT 400', labelAt: 'side', spec: 'output_tokens 400.' });
  const CK = 8000; // height per dollar
  const cIn = m.box({ x: 120, y: -70, w: 80, d: 80, h: 0.0027 * CK, tone: 'blue', look: 'none', spec: 'uncached input: 900 × $3/1M = $0.00270.' });
  const cRead = m.box({ x: 120, y: -70, z0: 0.0027 * CK, w: 80, d: 80, h: 0.0018 * CK, tone: 'cyan', look: 'none', spec: 'cache read: 6,000 × $0.30/1M = $0.00180.' });
  const cOut = m.box({ x: 120, y: -70, z0: 0.0045 * CK, w: 80, d: 80, h: 0.006 * CK, tone: 'amber', look: 'none', label: '$0.0105', sub: 'COST OF THE CALL', spec: 'output: 400 × $15/1M = $0.00600. Total $0.0105.' });
  const ledger = m.box({ x: 390, y: -200, w: 120, d: 70, h: 26, tone: 'blue', look: 'queue', label: 'USAGE LEDGER', sub: 'APPEND-ONLY', labelAt: 'front', spec: 'LEDGER ROW per call: request id, trace id, tenant, feature, model served, token breakdown, cost, price_table_version. Idempotent on request id.' });
  const redis = m.prism({ x: 390, y: 20, base: cyl(44), h: 34, tone: 'rose', look: 'db', label: 'REDIS BUDGET', sub: 'PER TENANT PER DAY', labelAt: 'front', spec: 'BUDGETS: a Redis counter per tenant per day checked before the call; soft limit alerts, hard limit downgrades the model or rejects.' });
  const tkC = card(k, m, { x: -160, y: 240, w: 470, h: 70, spec: 'Illustrative prices per 1M tokens: input $3, cache write $3.75, cache read $0.30, output $15.' });
  const tkL = rows(k, tkC.g, -219, 28, 2, 22);
  st.add('tok', [resp, tIn, tRead, tOut, cIn, cRead, cOut, ledger, redis], [tkC]);
  let how: 'right' | 'naive' | 'full' = 'right';
  function drawTok() {
    m.toggle(how !== 'naive', tRead);
    m.tone(tRead, how === 'naive' ? 'grey' : 'cyan');
    m.tone(cRead, how === 'right' ? 'cyan' : 'grey');
    if (how === 'full') {
      grow(cIn, 0.0207 * CK);
      grow(cRead, 0.001, 0.0207 * CK);
      grow(cOut, 0.006 * CK, 0.0207 * CK);
      m.tone(cIn, 'rose');
      m.setLabel(cOut, '4.6×', 'INPUT COST OVER-REPORTED');
      say(tkL, ['ALL 6,900 AT FULL PRICE', 'input cost $0.0207 vs $0.0045: 4.6× too high'], 'rose');
      k.readout('NAIVE TRACKER', '4.6× INPUT COST', 'PRICE BY TOKEN TYPE', 'rose');
    } else {
      grow(cIn, 0.0027 * CK);
      grow(cRead, how === 'naive' ? 0.001 : 0.0018 * CK, 0.0027 * CK);
      grow(cOut, 0.006 * CK, how === 'naive' ? 0.0027 * CK : 0.0045 * CK);
      m.tone(cIn, 'blue');
      if (how === 'naive') {
        m.setLabel(cOut, 'MISSING', '6,000 CACHED TOKENS');
        say(tkL, ['ONLY input_tokens', 'reports 900 input tokens, misses 6,000 cached ones'], 'rose');
        k.readout('NAIVE TRACKER', '900 TOKENS', 'TOTAL INPUT = INPUT + CACHE READ + CACHE WRITE', 'rose');
      } else {
        m.setLabel(cOut, '$0.0105', 'COST OF THE CALL');
        say(tkL, ['$0.00270 + $0.00180 + $0.00600 = $0.0105', 'one ledger row per call; tenant stays out of metric labels'], 'green');
        k.readout('PRICED BY TOKEN TYPE', '$0.0105', 'STORE price_table_version WITH THE ROW', 'green');
      }
    }
  }

  /* ================= 4 · latency ================= */
  const LS = 100; // lane units per second
  const LX = -460;
  const lane = (s0: number, s1: number) => ({ x: LX + ((s0 + s1) / 2) * LS, w: Math.max(4, (s1 - s0) * LS) });
  const pre = m.box({ ...lane(0, 0.24), y: 90, d: 70, h: 30, tone: 'cyan', look: 'none', label: 'PRE-LLM', sub: 'RETRIEVE 90 + RERANK 150 MS', labelAt: 'below', spec: 'PRE-LLM WORK: retrieve 90 ms + rerank 150 ms.' });
  const ttft = m.box({ ...lane(0.24, 0.89), y: 90, d: 70, h: 30, tone: 'amber', look: 'none', label: 'TTFT', sub: '650 MS', spec: 'TTFT = network + queueing + prefill. Grows with prompt length and provider load.' });
  const dec = m.box({ ...lane(0.89, 0.89 + 7.678), y: 90, d: 70, h: 30, tone: 'mag', look: 'none', label: 'DECODE', sub: '349 × 22 MS = 7.68 S', labelAt: 'front', spec: 'DECODE: (output_tokens − 1) × TPOT. Output length dominates total time.' });
  const reader = m.box({ x: 470, y: 230, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE USER judges first by how fast the waiter arrives (TTFT), then by how fast plates keep coming (TPOT).' });
  const LK = 60; // height per second
  const p95 = m.box({ x: 250, y: -170, w: 80, d: 80, h: 2.4 * LK, tone: 'rose', look: 'none', label: 'P95 TTFT 2.4 S', sub: 'TOP_K 20 AT PEAK', labelAt: 'front', spec: 'p95 TTFT was 2.4 s at peak because 12% of prompts exceeded 20K tokens of context.' });
  const slo = m.box({ x: 250, y: -170, z0: 1.5 * LK, w: 190, d: 150, h: 2, tone: 'green', glass: 0.25, shadow: false, look: 'none', label: 'SLO 1.5 S', labelAt: 'side', spec: 'SLO: 95% of chat requests have TTFT < 1.5 s over 28 days. The 5% is the error budget; alert on burn rate (page if 1 h burn > 14.4×).' });
  const latT = m.trace([[LX, 150], [LX + 8.57 * LS, 150]], { dashed: true });
  st.add('lat', [pre, ttft, dec, reader, p95, slo], [], [latT]);
  let outTok = 350;
  let stream = true;
  let topk = 20;
  const decS = () => ((outTok - 1) * 22) / 1000;
  function drawLat() {
    const d = decS();
    const g = lane(0.89, 0.89 + d);
    dec.x = g.x;
    dec.base = rect(g.w, 70);
    m.setLabel(dec, 'DECODE', `${outTok - 1} × 22 MS = ${d.toFixed(2)} S`);
    const tot = 0.89 + d;
    k.readout(stream ? 'FIRST VISIBLE TOKEN' : 'NO STREAMING: WAIT FOR ALL', stream ? '0.89 S' : `${tot.toFixed(1)} S`, `END-TO-END ≈ ${tot.toFixed(1)} S · ${outTok} OUTPUT TOKENS`, stream ? 'green' : 'amber');
    grow(p95, (topk === 20 ? 2.4 : 1.3) * LK);
    m.tone(p95, topk === 20 ? 'rose' : 'green');
    m.setLabel(p95, `P95 TTFT ${topk === 20 ? '2.4' : '1.3'} S`, `TOP_K ${topk}${topk === 20 ? ' AT PEAK' : ''}`);
  }
  function play() {
    const d = decS();
    const end: [number, number, number] = [LX + (0.89 + d) * LS, 90, 36];
    m.send([[LX, 90, 36, 0], [LX + 0.89 * LS, 90, 36, 0]], 'amber', { speed: 400, onDone: () => {
      if (stream) {
        land(reader, 'green', 8);
        const n = Math.max(3, Math.round(outTok / 50));
        for (let i = 0; i < n; i++) clock.call(i * 0.25, () => m.send([[LX + 0.89 * LS + (i / n) * d * LS, 90, 36, 0], R(reader)], 'mag', { speed: 700 }));
      }
      m.send([[LX + 0.89 * LS, 90, 36, 0], [...end, 0]], 'mag', { speed: 300, onDone: () => {
        if (!stream) m.send([[...end, 0], R(reader)], 'mag', { speed: 600, onDone: () => land(reader, 'amber', 12) });
      } });
    } });
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'What to capture, and why logs are not enough',
      body: '<p>A normal API is a vending machine; an LLM app is a chef: same order, slightly different dish every time, and the dish can look fine while being wrong. You need four signals: <b>traces</b> (step by step), <b>metrics</b> (how often, how slow, how costly), <b>evals / feedback</b> (was it good?) and <b>logs</b> (raw details). Instrument model calls, retrieval, tools and guardrails with <code>gen_ai.*</code> attributes, and put tenant, feature, prompt and model version on the root span.</p><p>Tuesday: thumbs-down jumps from 3% to 9%. Logs say “200 OK, 2.3 s”. Traces filtered by negative feedback: 71% on <code>prompt.version = v14</code>, <code>finish_reasons = ["length"]</code>: v14 cut <code>max_tokens</code> from 800 to 300. Rolling back to v13 restores 3.1% within an hour.</p>',
      try: () =>
        seg('view', 'Signals', [['logs', 'Logs only'], ['all', 'All four signals']], view) +
        seg('ver', 'Prompt', [['v14', 'Prompt v14'], ['v13', 'Roll back to v13']], ver) +
        `<div class="pg-row">${button('go', 'Send traffic', 'primary')}</div>`,
      onTry() {
        k.ui.seg('view', (v) => {
          k.finishBuild();
          view = v as typeof view;
          drawSig();
          traffic();
        });
        k.ui.seg('ver', (v) => {
          k.finishBuild();
          ver = v as typeof ver;
          drawSig();
          traffic();
        });
        k.ui.click('go', () => {
          k.finishBuild();
          traffic();
        });
      },
      enter() {
        view = 'logs';
        ver = 'v14';
        meter.H = 9 * 12;
      },
      build(t) {
        st.show(t, 'sig', HOME, true);
        m.drawTrace(t, 1.4, true, sigT);
        t.add(() => {
          drawSig();
          traffic();
        }, 2);
        t.add(() => {
          view = 'all';
          k.ui.mark('view', 'all');
          drawSig();
          traffic();
        }, 4.4);
      },
    },
    {
      title: 'A RAG request as a span tree',
      body: '<p>A trace is a parcel-tracking timeline for one request. Under the root span <code>POST /ask</code> stand child spans: <b>embed</b>, <b>retrieve</b> (index, top_k, filter, doc ids and scores), <b>rerank</b> (kept ids), <b>chat {model}</b> (gen_ai.* attributes, usage, finish reason) and an optional <b>guardrail</b>. Structured logs carry the <code>trace_id</code> and log decisions, not just errors.</p><p>“What is the refund window for damaged items?” answers “30 days” (policy says 14). Retrieve 95 ms, rerank 140 ms kept <code>pol-2023-v2#4</code> (0.91) above <code>pol-2025-v5#2</code> (0.88), chat 1.9 s. Diagnosis in 2 minutes: the 2023 policy was never tombstoned. Fix: <code>status = \'current\'</code> in the filter.</p>',
      try: () =>
        seg('pick', 'Inspect span', [['1', 'Retrieve'], ['2', 'Rerank'], ['3', 'Chat']], String(pick)) +
        toggle('fix', "Filter status = 'current'", fixed) +
        `<div class="pg-row">${button('ask', 'Ask again', 'primary')}</div>`,
      onTry() {
        k.ui.seg('pick', (v) => {
          k.finishBuild();
          pick = +v;
          drawSpan();
        });
        k.ui.toggle('fix', (on) => {
          k.finishBuild();
          fixed = on;
          m.toggle(!on, pOld);
          drawSpan();
          ask();
        });
        k.ui.click('ask', () => {
          k.finishBuild();
          ask();
        });
      },
      enter() {
        pick = 1;
        fixed = false;
      },
      build(t) {
        st.show(t, 'span', P_SPAN);
        t.add(() => {
          drawSpan();
          ask();
        }, 1.6);
        t.add(() => {
          pick = 2;
          k.ui.mark('pick', '2');
          drawSpan();
        }, 3.6);
        t.add(() => {
          pick = 3;
          k.ui.mark('pick', '3');
          drawSpan();
        }, 5.4);
      },
    },
    {
      title: 'Token usage: a meter per tenant, priced by token type',
      body: '<p>Tokens are your electricity meter. Read usage from the provider response (field meanings differ: Anthropic <code>input_tokens</code> excludes cache reads and writes; OpenAI <code>cached_tokens</code> is a subset of prompt tokens), price it with a versioned price table, write an append-only ledger row per call, emit metrics by model and feature (not tenant), and check a Redis budget per tenant per day.</p><p>Illustrative prices per 1M: input $3, cache read $0.30, output $15. Usage 900 input, 6,000 cache read, 400 output → $0.00270 + $0.00180 + $0.00600 = <b>$0.0105</b>.</p>',
      try: () => seg('how', 'Tracker', [['right', 'Priced by type'], ['naive', 'input_tokens only'], ['full', 'All at full price']], how) + `<div class="pg-row">${button('call', 'Make a call', 'primary')}</div>`,
      onTry() {
        k.ui.seg('how', (v) => {
          k.finishBuild();
          how = v as typeof how;
          drawTok();
        });
        k.ui.click('call', () => {
          k.finishBuild();
          route([resp, tOut], 'mag', 600, () => route([tOut, cOut, ledger], 'green', 560, () => land(ledger, 'blue', 10)));
          route([ledger, redis], 'rose', 400);
        });
      },
      enter() {
        how = 'right';
        cIn.H = 0.0027 * CK;
        cRead.H = 0.0018 * CK;
        cRead.z0 = 0.0027 * CK;
        cOut.z0 = 0.0045 * CK;
      },
      build(t) {
        st.show(t, 'tok', P_TOK);
        t.add(() => {
          drawTok();
          route([resp, tOut], 'mag', 600, () => route([tOut, cOut, ledger], 'green', 560, () => land(ledger, 'blue', 10)));
        }, 1.6);
        t.add(() => {
          how = 'full';
          k.ui.mark('how', 'full');
          drawTok();
        }, 4.4);
        t.add(() => {
          how = 'right';
          k.ui.mark('how', 'right');
          drawTok();
        }, 6.6);
      },
    },
    {
      title: 'Latency: TTFT, TPOT, p95 and SLOs',
      body: '<p>A streaming answer is a waiter: users judge first by how fast he arrives (<b>TTFT</b>), then by how fast plates keep coming (<b>TPOT</b>). End-to-end ≈ pre-LLM + TTFT + (output tokens − 1) × TPOT. Output length dominates; streaming hides it. Read p50 / p95 / p99 from histograms, never the mean, and turn it into an SLO with an error budget and burn-rate alerts.</p><p>Retrieve 90 ms + rerank 150 ms + TTFT 650 ms + 350 tokens at 22 ms: decode 7.68 s, end-to-end ≈ 8.6 s, first visible token ≈ 0.89 s. Capping answers at 150 tokens → decode 3.3 s. p95 TTFT was 2.4 s at peak; trimming top_k from 20 to 8 chunks cut it to 1.3 s, under the 1.5 s SLO.</p>',
      try: () =>
        slider('tok', 'Output tokens', 150, 350, outTok, '') +
        toggle('stream', 'Stream to the UI', stream) +
        seg('topk', 'Retrieved chunks', [['20', 'top_k 20'], ['8', 'top_k 8']], String(topk)) +
        `<div class="pg-row">${button('play', 'Play a request', 'primary')}</div>`,
      onTry() {
        k.ui.bind('tok', '', (v) => {
          k.finishBuild();
          outTok = v;
          drawLat();
        });
        k.ui.toggle('stream', (on) => {
          k.finishBuild();
          stream = on;
          drawLat();
          m.clear();
          play();
        });
        k.ui.seg('topk', (v) => {
          k.finishBuild();
          topk = +v;
          drawLat();
        });
        k.ui.click('play', () => {
          k.finishBuild();
          m.clear();
          play();
        });
      },
      enter() {
        outTok = 350;
        stream = true;
        topk = 20;
        p95.H = 2.4 * LK;
        drawLat();
      },
      build(t) {
        st.show(t, 'lat', P_LAT);
        m.drawTrace(t, 1.2, true, latT);
        t.add(() => {
          drawLat();
          play();
        }, 1.8);
        t.add(() => {
          topk = 8;
          k.ui.mark('topk', '8');
          drawLat();
        }, 5);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      view = 'logs';
      ver = 'v14';
      pick = 1;
      fixed = false;
      how = 'right';
      outTok = 350;
      stream = true;
      topk = 20;
    },
  };
}

const script: TopicScript = {
  marks: ['Four signals', 'Span tree', 'Token usage', 'Latency'],
  label:
    'A 3D model of LLM observability on a plinth: a chat app with four signal pylons (traces, metrics, evals, logs) and a thumbs-down meter; a RAG span tree standing on its root span with two policy documents; usage and cost towers for one call beside a ledger and a Redis budget; and a latency lane of pre-LLM work, TTFT and decode beside a p95 TTFT tower under its SLO plane',
  titleBlock: { title: 'OBSERVABILITY · THE KITCHEN CAMERA', drawing: 'DRAWING O.01 · GENAI.LEARN', scale: '1 PACKET = 1 REQUEST · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
