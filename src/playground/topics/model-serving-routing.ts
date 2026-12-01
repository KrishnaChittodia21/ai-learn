// Model Serving, Routing, Selection and Fallbacks playground: "The model kitchen", one station per Learn section.
// 1 a vLLM kitchen: clients → API server → scheduler → one H100, a batch slab sized by --max-num-seqs and a KV cache of
// 16-token blocks (paged vs contiguous); 2 a triage desk sends a share of 1M requests to the strong model, cost and pass
// rate as towers; 3 a hard-constraint gate, then three candidates ranked by $ per successful task; 4 a fallback chain
// of four hops with a circuit breaker in front of the primary during a 529 outage.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, toggle } from '../engine/controls';
import { hex, type Pose, type Prism, type Tone } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_ROUTE: Pose = { az: -0.1, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_SEL: Pose = { az: -0.16, el: 0.58, zoom: 0.86, fx: 0, fy: 0 };
const P_FB: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE MODEL KITCHEN · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const grow = (o: Prism, H: number, animate = true) => {
    o.H = H;
    if (animate) clock.to(o, { h: H, duration: 0.7, ease: 'power3.inOut' });
    else if (o.alpha > 0.5) o.h = H;
  };

  /* ================= 1 · serving ================= */
  const clients = m.box({ x: -470, y: -130, w: 80, d: 60, h: 30, look: 'people', label: 'CLIENTS', sub: 'HTTP / SSE', labelAt: 'front', spec: 'CLIENTS: a chat app, prompts ~1,500 tokens, outputs ~300.' });
  const api = m.box({ x: -280, y: -130, w: 110, d: 70, h: 30, tone: 'blue', look: 'server', label: 'API SERVER', sub: 'OPENAI-COMPATIBLE', labelAt: 'front', spec: 'THE API SERVER tokenises requests and streams tokens back over SSE.' });
  const sched = m.prism({ x: -70, y: -130, base: hex(46), h: 26, tone: 'amber', look: 'none', label: 'SCHEDULER', sub: 'CONTINUOUS BATCHING', labelAt: 'front', spec: 'CONTINUOUS BATCHING: new requests join the running batch at every decode step; finished ones leave immediately.' });
  const gpu = m.box({ x: 180, y: -130, w: 150, d: 100, h: 48, tone: 'mag', look: 'server', label: 'ONE H100 80 GB', sub: 'LLAMA-3.1-8B · PREFILL + DECODE', spec: 'PREFILL processes the prompt (compute-bound); DECODE generates one token per step per sequence.' });
  const batch = m.box({ x: 60, y: 10, w: 60, d: 50, h: 10, tone: 'amber', glass: 0.7, look: 'none', label: 'RUNNING BATCH', labelAt: 'front', spec: 'THE RUNNING BATCH: its size is capped by --max-num-seqs. Bigger batches: more tokens/s, slower per user.' });
  const KX = (i: number) => 300 + (i % 6) * 36;
  const KY = (i: number) => 60 + Math.floor(i / 6) * 36;
  const kv = Array.from({ length: 24 }, (_, i) => m.box({ x: KX(i), y: KY(i), w: 28, d: 28, h: 12, tone: 'cyan', look: 'none', shadow: false, spec: 'ONE KV-CACHE BLOCK of 16 tokens (PagedAttention block table).' }));
  const kvLbl = m.plane({ x: 390, y: 232, kind: 'floor', spec: 'PAGEDATTENTION: the KV cache in fixed 16-token blocks, allocated on demand like OS virtual memory.' });
  txt(k, kvLbl.g, -110, 0, 'KV CACHE · 16-TOKEN BLOCKS', 'pg-lbl-s').style.fontSize = '15px';
  const MET: [string, string][] = [
    ['TOK/S', 'OUTPUT THROUGHPUT'],
    ['TTFT', 'P95 TIME TO FIRST TOKEN'],
    ['ITL', 'TIME PER OUTPUT TOKEN'],
  ];
  const mets = MET.map(([n, s], i) => m.box({ x: -430 + i * 130, y: 140, w: 60, d: 60, h: 20, tone: 'cyan', look: 'none', label: n, labelAt: 'below', spec: `${n}: ${s.toLowerCase()}.` }));
  const sT = m.trace([[-470, -60], [180, -60]]);
  st.add('serve', [clients, api, sched, gpu, batch, ...kv, ...mets], [kvLbl], [sT]);
  type Cfg = '16' | '128' | '64p';
  const CFG: Record<Cfg, { seqs: number; tok: number; ttft: number; itl: number; ok: boolean }> = {
    '16': { seqs: 16, tok: 1900, ttft: 310, itl: 9, ok: true },
    '128': { seqs: 128, tok: 6800, ttft: 1400, itl: 19, ok: false },
    '64p': { seqs: 64, tok: 5600, ttft: 420, itl: 14, ok: true },
  };
  let cfg: Cfg = '64p';
  let contiguous = false;
  let prefixTag: ReturnType<typeof m.tag> | null = null;
  function drawServe(animate: boolean) {
    const c = CFG[cfg];
    batch.base = [
      [-c.seqs * 1.1, -25],
      [c.seqs * 1.1, -25],
      [c.seqs * 1.1, 25],
      [-c.seqs * 1.1, 25],
    ];
    m.setLabel(batch, `MAX-NUM-SEQS ${c.seqs}`);
    grow(mets[0], c.tok / 60, animate);
    grow(mets[1], c.ttft / 14, animate);
    grow(mets[2], c.itl * 3, animate);
    m.setLabel(mets[0], `${c.tok.toLocaleString('en-US')} TOK/S`);
    m.setLabel(mets[1], c.ttft >= 1000 ? `TTFT ${c.ttft / 1000} S` : `TTFT ${c.ttft} MS`);
    m.setLabel(mets[2], `ITL ${c.itl} MS`);
    m.tone(mets[1], c.ttft < 500 ? 'green' : 'rose');
    m.tone(mets[2], 'green');
    // paged: blocks on demand; contiguous: whole reservations sit mostly empty (60–80% waste)
    kv.forEach((b, i) => {
      const used = contiguous ? i % 6 < 2 : i < 20;
      m.tone(b, contiguous && !used ? 'rose' : cfg === '64p' && !contiguous && i < 4 ? 'amber' : 'cyan');
      b.glass = used ? 1 : 0.25;
      if (b.alpha > 0.5) b.fill = b.glass;
    });
    if (prefixTag) m.untag(prefixTag);
    prefixTag = cfg === '64p' && !contiguous ? m.tag(kv[0].x, kv[0].y, 40, '900-TOKEN SHARED SYSTEM PROMPT', 'amber') : null;
    if (contiguous) k.readout('CONTIGUOUS PRE-ALLOCATION', '60–80% KV WASTED', 'SMALLER BATCHES · PAGEDATTENTION GAVE 2–4× THROUGHPUT', 'rose');
    else if (c.ok) k.readout('SLO: TTFT < 500 MS · ITL < 25 MS', cfg === '64p' ? '≈ 18 REQ/S PER GPU' : 'MEETS THE SLO', cfg === '64p' ? '5,600 / 300 · 120 REQ/S PEAK → 7 GPUS + 1–2 HEADROOM' : 'BUT 1,900 TOK/S: FEWER REQUESTS PER GPU', 'green');
    else k.readout('SLO: TTFT < 500 MS · ITL < 25 MS', 'TTFT 1.4 S MISSES', 'MOST TOKENS/S, LOWEST GOODPUT', 'rose');
  }
  function serveFlow() {
    route([clients, api, sched, gpu], 'blue', 620, () => {
      land(gpu, 'mag', 8);
      route([gpu, clients], 'green', 700);
    });
  }

  /* ================= 2 · routing ================= */
  const reqs = m.box({ x: -470, y: 0, w: 80, d: 60, h: 30, look: 'people', label: '1M REQUESTS', sub: '2K IN + 500 OUT', labelAt: 'front', spec: 'A CODING ASSISTANT: 1M requests/month, avg 2k input + 500 output tokens.' });
  const router = m.prism({ x: -270, y: 0, base: hex(48), h: 30, tone: 'amber', look: 'none', label: 'ROUTER', sub: 'p_strong ≥ t ?', labelAt: 'front', spec: 'THE ROUTER outputs p_strong ∈ [0,1]; the threshold t is calibrated on a validation set to a target strong-model share.' });
  const strong = m.box({ x: 0, y: -140, w: 120, d: 90, h: 80, tone: 'mag', look: 'robot', label: 'STRONG MODEL', sub: '$3 / $15 PER 1M', spec: 'THE STRONG MODEL: illustrative $3 / $15 per 1M input / output tokens.' });
  const small = m.box({ x: 0, y: 140, w: 110, d: 80, h: 26, tone: 'blue', look: 'robot', label: 'SMALL MODEL', sub: '$0.15 / $0.60', labelAt: 'front', spec: 'THE SMALL MODEL: illustrative $0.15 / $0.60 per 1M input / output tokens.' });
  const valid = m.prism({ x: 220, y: 140, base: hex(38), h: 24, tone: 'green', look: 'none', label: 'VALIDATOR', sub: 'CASCADE', labelAt: 'front', spec: 'A CASCADE uses a validator instead of a predictor (schema, unit tests, confidence, a judge) and escalates on failure.' });
  const cost = m.box({ x: 360, y: -120, w: 70, d: 70, h: 20, tone: 'amber', look: 'none', label: '$', sub: 'COST / MONTH', spec: 'COST PER MONTH at this strong-model share.' });
  const pass = m.box({ x: 480, y: -120, w: 70, d: 70, h: 20, tone: 'green', look: 'none', label: '%', sub: 'EVAL PASS RATE', spec: 'EVAL PASS RATE at this strong-model share.' });
  const rT = m.trace([[-470, 0], [-120, 0], [-120, -140], [0, -140]]);
  const rT2 = m.trace([[-120, 0], [-120, 140], [220, 140]], { dashed: true });
  st.add('route', [reqs, router, strong, small, valid, cost, pass], [], [rT, rT2]);
  type Share = '0' | '30' | '40' | '100';
  const SHARE: Record<Share, [number, number, string]> = {
    '0': [600, 64, 'SMALL-ONLY: $300 + $300'],
    '30': [4520, 84, '0.3 × $13,500 + 0.7 × $600 + ROUTER ~$50'],
    '40': [5800, 85.3, 'RAISING THE STRONG SHARE TO 40%'],
    '100': [13500, 86, 'ALL-STRONG: $6,000 + $7,500'],
  };
  let share: Share = '30';
  let cascade = false;
  function drawRoute(animate: boolean) {
    const [c, p, why] = SHARE[share];
    grow(cost, 10 + c / 110, animate);
    grow(pass, p * 1.3, animate);
    m.setLabel(cost, `$${c.toLocaleString('en-US')}`);
    m.setLabel(pass, `${p}%`);
    k.readout(`STRONG SHARE ${share}%`, `$${c.toLocaleString('en-US')} / MONTH · ${p}%`, why, share === '30' ? 'green' : share === '0' ? 'rose' : undefined);
  }
  function sendBatch() {
    const n = Number(share) / 10;
    for (let i = 0; i < 10; i++) {
      const hard = i < n;
      clock.call(i * 0.22, () =>
        route([reqs, router, hard ? strong : small], hard ? 'mag' : 'blue', 620, () => {
          land(hard ? strong : small, hard ? 'mag' : 'blue', 6);
          if (!hard && cascade) route([small, valid], 'green', 600, () => land(valid, 'green', 6));
        }),
      );
    }
    if (cascade)
      clock.call(2.6, () =>
        route([small, valid], 'rose', 600, () => {
          land(valid, 'rose', 12);
          route([valid, strong], 'amber', 600, () => land(strong, 'amber', 10));
          k.readout('CASCADE', 'VALIDATION FAILED → ESCALATE', 'THE CHEAP CALL IS PAID ON ESCALATED REQUESTS; NO TRAINING NEEDED', 'amber');
        }),
      );
  }

  /* ================= 3 · selection ================= */
  const pool = Array.from({ length: 10 }, (_, i) => m.box({ x: -500 + (i % 5) * 44, y: -40 + Math.floor(i / 5) * 60, w: 30, d: 30, h: 22, tone: 'grey', look: 'none', spec: 'A CANDIDATE MODEL (10+ on the long list).' }));
  const gate = m.box({ x: -210, y: 0, w: 8, d: 240, h: 64, tone: 'rose', glass: 0.3, shadow: false, look: 'none', label: 'HARD CONSTRAINTS', sub: 'CONTEXT · MODALITY · RESIDENCY · LICENCE · QPS', spec: 'HARD CONSTRAINTS (pass / fail): context window, modality, tool calling, data residency, licence, rate limits at peak QPS, deployment target.' });
  const CAND: [string, number, string, number, number, string][] = [
    // name, pass rate, p95, $ per success (tokens only), effective $ incl. review, maths
    ['FRONTIER A', 96, '3.1 S', 0.0141, 0.022, '4% × $0.20 + $0.0141'],
    ['MID B', 93, '1.8 S', 0.0018, 0.016, '7% × $0.20 + $0.0018'],
    ['SMALL C', 81, '1.1 S', 0.0005, 0.038, '19% × $0.20 + $0.0005'],
  ];
  const towers = CAND.map(([n, p, l], i) => m.box({ x: 20 + i * 170, y: -40, w: 80, d: 80, h: 20, tone: 'blue', look: 'none', label: n, sub: `${p}% · P95 ${l}`, spec: `${n}: pass rate ${p}% on your eval, p95 ${l}.` }));
  const harness = m.box({ x: 190, y: 170, w: 200, d: 60, h: 18, tone: 'cyan', look: 'queue', label: 'YOUR EVAL SET', sub: 'INVOICE EXTRACTION · 40K DOCS / DAY', labelAt: 'front', spec: 'YOUR EVAL: same prompts, temperature and harness for every survivor. ~3k input + 300 output tokens, p95 < 4 s, EU residency.' });
  let rank: 'token' | 'task' = 'task';
  let fallback = true;
  const fbBeam = m.beam(() => [towers[1].x, towers[1].y, towers[1].H + 6], () => [towers[0].x, towers[0].y, towers[0].H + 6], 'amber');
  st.add('sel', [...pool, gate, ...towers, harness], [], [fbBeam]);
  function drawSel(animate: boolean) {
    const v = CAND.map((c) => (rank === 'task' ? c[4] : c[3]));
    const best = v.indexOf(Math.min(...v));
    towers.forEach((o, i) => {
      grow(o, 8 + v[i] * 3000, animate);
      m.tone(o, i === best ? 'green' : 'blue');
      m.setLabel(o, `$${v[i]}`, `${CAND[i][0]} · ${CAND[i][1]}%`);
    });
    k.readout(
      rank === 'task' ? 'COST PER SUCCESSFUL TASK · ~$0.20 PER HUMAN REVIEW' : '(TOKENS × PRICE) / SUCCESS RATE',
      `${CAND[best][0]} WINS`,
      rank === 'task' ? `${CAND[best][5]} ≈ $${CAND[best][4]}` : 'BEFORE THE COST OF HANDLING FAILURES',
      rank === 'task' ? 'green' : 'amber',
    );
    m.beamOn(clock.timeline(), 0, rank === 'task' && fallback, fbBeam);
  }

  /* ================= 4 · fallbacks ================= */
  const fReq = m.box({ x: -480, y: 0, w: 60, d: 60, h: 30, look: 'people', label: 'REQUESTS', labelAt: 'front', spec: 'REQUESTS from a production LLM feature with an availability target.' });
  const brk = m.box({ x: -320, y: 0, w: 60, d: 60, h: 34, tone: 'green', look: 'none', label: 'BREAKER', sub: 'CLOSED', labelAt: 'front', spec: 'A CIRCUIT BREAKER per (provider, model): CLOSED → OPEN after too many failures → HALF-OPEN probe after a cool-down.' });
  const HOPS: [string, string, number, Tone, string][] = [
    ['HOP 1 · PRIMARY', 'PRIMARY REGION', 80, 'mag', 'PRIMARY model, primary region (TTFT timeout 2–5 s, total 30–60 s).'],
    ['HOP 2 · SAME MODEL', 'OTHER REGION / PROVIDER', 66, 'blue', 'SAME MODEL via another region or provider (e.g. a cloud marketplace): identical prompts, nearly identical behaviour.'],
    ['HOP 3 · OTHER VENDOR', 'ITS OWN PROMPT', 50, 'cyan', 'A COMPARABLE MODEL from another vendor, with its own tested prompt variant.'],
    ['HOP 4 · SMALL / CACHED', 'DEGRADED NOTICE', 32, 'grey', 'A SMALLER MODEL with a degraded-mode notice, or a cached / static answer for read-only questions.'],
  ];
  const hops = HOPS.map(([n, s, h, c, spec], i) => m.box({ x: -140 + i * 190, y: -150 + i * 100, w: 100, d: 80, h, tone: c, look: 'server', label: n, sub: s, labelAt: i ? 'front' : 'top', spec }));
  const fT = m.trace([[-480, 0], [-140, 0], [-140, -150]]);
  const fT2 = m.trace(
    hops.map((o) => [o.x, o.y + 60] as [number, number]),
    { dashed: true },
  );
  st.add('fb', [fReq, brk, ...hops], [], [fT, fT2]);
  let outage = true;
  let breaker = true;
  function setBreaker(s: 'CLOSED' | 'OPEN' | 'HALF-OPEN') {
    m.setLabel(brk, 'BREAKER', s);
    m.tone(brk, s === 'CLOSED' ? 'green' : s === 'OPEN' ? 'rose' : 'amber');
  }
  function fallbackRun() {
    m.clear();
    if (!outage) {
      setBreaker('CLOSED');
      for (let i = 0; i < 4; i++) clock.call(i * 0.3, () => route([fReq, brk, hops[0]], 'green', 620, () => land(hops[0], 'green', 6)));
      k.readout('NORMAL DAY', 'FALLBACK RATE 0.4%', 'P95 3 S · EVERY HOP STILL MONITORED AND TESTED', 'green');
      return;
    }
    if (!breaker) {
      setBreaker('CLOSED');
      for (let i = 0; i < 3; i++)
        clock.call(i * 0.7, () =>
          route([fReq, brk, hops[0]], 'amber', 620, () => {
            land(hops[0], 'rose', 10);
            // 2 retries (1 s + 2 s backoff) hammer the struggling provider before the fallback
            route([hops[0], brk, hops[0]], 'rose', 700, () => {
              land(hops[0], 'rose', 10);
              route([hops[0], brk, hops[0]], 'rose', 700, () => route([hops[0], hops[1]], 'blue', 620, () => land(hops[1], 'blue', 8)));
            });
          }),
        );
      m.tag(hops[0].x, hops[0].y, 175, '529 OVERLOADED', 'rose');
      k.readout('529 ON 60% OF CALLS · NO BREAKER', 'P95 3 S → 24 S', 'RETRIES TRIPLE LOAD ON THE STRUGGLING PROVIDER', 'rose');
      return;
    }
    setBreaker('OPEN');
    m.tag(hops[0].x, hops[0].y, 175, '529 OVERLOADED', 'rose');
    for (let i = 0; i < 4; i++) clock.call(i * 0.3, () => route([fReq, brk, hops[1]], 'blue', 620, () => land(hops[1], 'blue', 6)));
    clock.call(2.2, () => {
      setBreaker('HALF-OPEN');
      route([brk, hops[0]], 'amber', 600, () => {
        land(hops[0], 'rose', 10);
        setBreaker('OPEN');
      });
    });
    k.readout('OPEN AFTER 50% ERRORS IN 20 S · 45 S COOL-DOWN', 'P95 3.6 S', 'FALLBACK RATE 61% FOR 22 MINUTES · ONE PROBE PER 45 S', 'green');
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Model serving: keep every burner busy, never reserve a table for one',
      body: '<p>An inference server is a restaurant kitchen: it tokenises, schedules requests into GPU batches, runs <b>prefill</b> (the prompt) and <b>decode</b> (one token per step), manages the KV cache and streams tokens back. <b>Continuous batching</b> lets requests join and leave the batch at every step; <b>PagedAttention</b> (vLLM) stores the KV cache in fixed blocks, under 4% waste versus 60–80%.</p><p>Llama-3.1-8B on one H100 80 GB, SLO TTFT &lt; 500 ms and ITL &lt; 25 ms: optimise <b>goodput</b>, not raw tokens/s. Engines: vLLM, SGLang, TensorRT-LLM; TGI is in maintenance mode since Dec 2025.</p>',
      try: () =>
        seg('cfg', 'vLLM config', [['16', '--max-num-seqs 16'], ['128', '128'], ['64p', '64 + prefix caching']], cfg) +
        toggle('contig', 'Contiguous pre-allocation (no PagedAttention)', contiguous),
      onTry() {
        k.ui.seg('cfg', (v) => {
          k.finishBuild();
          cfg = v as Cfg;
          drawServe(true);
          serveFlow();
        });
        k.ui.toggle('contig', (on) => {
          k.finishBuild();
          contiguous = on;
          drawServe(true);
        });
      },
      enter() {
        cfg = '64p';
        contiguous = false;
      },
      build(t) {
        st.show(t, 'serve', HOME, true);
        m.drawTrace(t, 1.4, true, sT);
        t.add(serveFlow, 2);
        t.add(() => drawServe(false), 3.2);
      },
      ambient: () => clock.loop(serveFlow, 1.6),
    },
    {
      title: 'Routing: a triage desk in front of a cheap and a strong model',
      body: '<p>Most patients need a nurse, a few need a specialist. A <b>router</b> (rules, classifier, embedding kNN, LLM router) predicts <code>p_strong</code>; the threshold is calibrated so a target share goes to the strong model. A <b>cascade</b> answers cheaply first and escalates when a validator fails.</p><p>1M requests/month: all-strong costs <b>$13,500</b> (86% pass), small-only $600 (64%). Calibrated to 30% strong: <b>≈ $4,520</b> and 84%, about one-third of the cost. RouteLLM kept ~95% of GPT-4’s quality on MT Bench while cutting cost by over 85%.</p>',
      try: () =>
        seg('share', 'Strong-model share', [['0', 'Small only'], ['30', '30% strong'], ['40', '40%'], ['100', 'All strong']], share) +
        toggle('casc', 'Cascade: validate small-model answers', cascade) +
        `<div class="pg-row">${button('send', 'Send 10 requests', 'primary')}</div>`,
      onTry() {
        k.ui.seg('share', (v) => {
          k.finishBuild();
          share = v as Share;
          drawRoute(true);
          sendBatch();
        });
        k.ui.toggle('casc', (on) => {
          k.finishBuild();
          cascade = on;
          sendBatch();
        });
        k.ui.click('send', () => {
          k.finishBuild();
          drawRoute(true);
          sendBatch();
        });
      },
      enter() {
        share = '30';
        cascade = false;
      },
      build(t) {
        st.show(t, 'route', P_ROUTE);
        m.drawTrace(t, 1.2, true, rT, rT2);
        t.add(() => drawRoute(true), 1.4);
        t.add(sendBatch, 1.8);
      },
    },
    {
      title: 'Model selection: hard constraints first, then cost per successful task',
      body: '<p>Choosing a model is hiring: public benchmarks shortlist, <b>your eval</b> decides. Stage 1 is pass/fail (context, modality, residency, licence, QPS); stage 2 weights quality, p95 latency, cost and reliability on the survivors.</p><p>Invoice extraction, 40k docs/day, p95 &lt; 4 s, EU residency. Per token Small C looks cheapest, but it fails 19% and each failure needs ~$0.20 of human review: effective ~$0.038. Mid B ≈ $0.016, Frontier A ≈ $0.022. <b>Mid B wins</b>; A stays as a router fallback for low-confidence docs. Pin the version; re-select on every major release.</p>',
      try: () =>
        seg('rank', 'Rank by', [['token', '$ per success (tokens)'], ['task', 'incl. human review']], rank) +
        toggle('fb', 'Keep Frontier A as a fallback', fallback),
      onTry() {
        k.ui.seg('rank', (v) => {
          k.finishBuild();
          rank = v as typeof rank;
          drawSel(true);
        });
        k.ui.toggle('fb', (on) => {
          k.finishBuild();
          fallback = on;
          drawSel(true);
        });
      },
      enter() {
        rank = 'task';
        fallback = true;
      },
      build(t) {
        st.show(t, 'sel', P_SEL);
        t.add(() => {
          k.readout('10+ CANDIDATES', 'HARD CONSTRAINTS', 'PASS / FAIL BEFORE ANY SCORING');
          pool.forEach((o, i) => clock.call(i * 0.12, () => m.send([R(o), [gate.x, o.y, 40, 1]], i < 3 ? 'green' : 'rose', { speed: 520 })));
        }, 1.4);
        t.add(() => m.lower(clock.timeline(), 0, ...pool.slice(3)), 3);
        t.add(() => {
          towers.forEach((o) => route([harness, o], 'cyan', 560));
          rank = 'token';
          drawSel(true);
        }, 3.4);
        t.add(() => {
          rank = 'task';
          drawSel(true);
        }, 5.4);
      },
    },
    {
      title: 'Fallbacks: a backup generator and a fuse in front of the primary',
      body: '<p>Plan for 429s, 5xx / 529 overloaded, outages, timeouts and stalled streams. A chain: the <b>same model</b> in another region or provider first, then a comparable model with its own prompt, then a small model or cached answer with a notice. A <b>circuit breaker</b> per hop goes closed → open → half-open. Retry only retryable errors, with backoff, jitter and a <b>retry budget</b>; fall back before the first streamed token.</p><p>Monday: 529 on 60% of calls for 22 minutes. Without a breaker p95 jumps from 3 s to 24 s. With one (open after 50% errors in 20 s, 45 s cool-down) p95 is 3.6 s and no user sees an error.</p>',
      try: () =>
        toggle('out', 'Primary returns 529 on 60% of calls', outage) +
        toggle('brk', 'Circuit breaker', breaker) +
        `<div class="pg-row">${button('go', 'Send requests', 'primary')}</div>` +
        hint('Never retry 400 / 401 / content-policy errors.'),
      onTry() {
        k.ui.toggle('out', (on) => {
          k.finishBuild();
          outage = on;
          fallbackRun();
        });
        k.ui.toggle('brk', (on) => {
          k.finishBuild();
          breaker = on;
          fallbackRun();
        });
        k.ui.click('go', () => {
          k.finishBuild();
          fallbackRun();
        });
      },
      enter() {
        outage = true;
        breaker = true;
      },
      build(t) {
        st.show(t, 'fb', P_FB);
        t.add(() => setBreaker('CLOSED'), 0);
        m.drawTrace(t, 1.2, true, fT, fT2);
        t.add(fallbackRun, 1.8);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      cfg = '64p';
      contiguous = false;
      share = '30';
      cascade = false;
      rank = 'task';
      fallback = true;
      outage = true;
      breaker = true;
    },
  };
}

const script: TopicScript = {
  marks: ['Serving', 'Routing', 'Selection', 'Fallbacks'],
  label:
    'A 3D model of LLM serving and routing on a plinth: clients, an API server, a continuous-batching scheduler and one H100 with a KV cache of 16-token blocks; a router sending requests to a small or a strong model with cost and pass-rate towers; a hard-constraint gate and three candidate models ranked by cost per successful task; and a four-hop fallback chain behind a circuit breaker',
  titleBlock: { title: 'SERVING · THE MODEL KITCHEN', drawing: 'DRAWING S.01 · GENAI.LEARN', scale: '1 PACKET = 1 REQUEST · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
