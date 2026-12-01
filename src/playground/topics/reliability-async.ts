// Reliability & Async playground: "The water tower", one station per Learn section on one plinth.
// 1 a shared token bucket (a tank in Redis at 90% of the provider limit) drained by a tenant's backfill, with and without
//   per-tenant buckets;
// 2 a retry lane spaced by the real waits (retry-after 7 s, 0.6 s, 1.4 s), a stream lane with or without an idle
//   timeout, and the retry storm when every layer retries;
// 3 sync vs async: a 4-minute report through a 60 s load balancer, or 202 + job id, SSE progress, idempotency and a
//   retried webhook, with the job state tiles;
// 4 a BullMQ queue, workers × concurrency 5 sized by Little's law, a DLQ, and a stalled job re-queued after an OOM kill.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, slider, toggle } from '../engine/controls';
import { cyl, type Pose, type Prism, type Tone } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.62, zoom: 0.84, fx: 0, fy: -10 };
const P_RT: Pose = { az: -0.1, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_AS: Pose = { az: -0.14, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_Q: Pose = { az: -0.2, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE WATER TOWER · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const say = (els: SVGTextElement[], lines: string[], c?: Color) => {
    els.forEach((e, i) => (e.textContent = lines[i] ?? ''));
    els[0].style.fill = c ? `var(--${c})` : '';
  };

  /* ================= 1 · token buckets ================= */
  const TX = -40;
  const TY = -110;
  const tank = m.prism({ x: TX, y: TY, base: cyl(72, 20), h: 120, tone: 'blue', glass: 0.14, look: 'none', label: 'SHARED BUCKET', sub: 'REDIS · ATOMIC LUA', spec: 'THE SHARED BUCKET: in Redis, updated by an atomic Lua script so 40 pods share one view. Run at 90%: refill 1.8M / 60 = 30,000 tokens/s, capacity 300,000 (≈ 10 s burst).' });
  const water = m.prism({ x: TX, y: TY, base: cyl(64, 20), h: 100, tone: 'cyan', glass: 0.5, shadow: false, look: 'none', depthBias: 2, spec: 'THE TANK LEVEL: tokens available right now.' });
  const acme = m.box({ x: -450, y: -200, w: 70, d: 60, h: 30, tone: 'amber', look: 'queue', label: 'ACME', sub: 'BACKFILL 20,000 DOCS', labelAt: 'front', spec: 'TENANT ACME starts a 20,000-document backfill.' });
  const people = m.box({ x: -450, y: 40, w: 70, d: 60, h: 30, label: 'USERS', sub: 'INTERACTIVE', labelAt: 'front', spec: 'EVERYONE ELSE: interactive users of other tenants.' });
  const acmeB = m.prism({ x: -260, y: -200, base: cyl(34, 16), h: 50, tone: 'amber', glass: 0.3, look: 'none', label: '25% CAP', sub: '450K TPM', labelAt: 'front', spec: 'PER-TENANT BUCKET for acme: 25% of the shared 1.8M TPM = 450K TPM.' });
  const restB = m.prism({ x: -260, y: 40, base: cyl(34, 16), h: 50, tone: 'green', glass: 0.3, look: 'none', label: 'OTHERS', sub: '~1.35M TPM', labelAt: 'front', spec: 'EVERYONE ELSE keeps ~1.35M TPM.' });
  const prov = m.box({ x: 300, y: -110, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'PROVIDER', sub: '2M TPM · 5,000 RPM', spec: 'THE PROVIDER LIMIT, per organisation / project and per model: all your pods share it.' });
  const tbC = card(k, m, { x: 80, y: 235, w: 470, h: 92, spec: 'Requests average 6,000 input + 500 max output = 6,500 tokens.' });
  const tbL = rows(k, tbC.g, -219, 28, 3, 22);
  st.add('tb', [tank, water, acme, people, acmeB, restB, prov], [tbC]);
  let backfill = false;
  let perTenant = false;
  const level = (f: number) => clock.to(water, { h: Math.max(1, 108 * f), duration: 1.2, ease: 'power2.inOut' });
  function drawTb() {
    m.toggle(perTenant, acmeB, restB);
    m.tone(acme, backfill ? 'amber' : 'grey');
    if (!backfill) {
      level(0.85);
      say(tbL, ['2,000,000 / 6,500 ≈ 307 requests/min', 'far below 5,000 RPM: TPM is the binding limit', 'run the shared bucket at 90%: 1.8M TPM'], 'cyan');
      k.readout('BINDING LIMIT', 'TPM', '≈ 307 REQUESTS / MIN', 'cyan');
    } else if (!perTenant) {
      level(0.03);
      say(tbL, ['NO PER-TENANT BUCKETS', 'acme drinks the whole 1.8M TPM', 'interactive users get 429s for ~70 minutes'], 'rose');
      k.readout('ACME BACKFILL', '429 FOR EVERYONE', '~70 MINUTES', 'rose');
    } else {
      level(0.6);
      say(tbL, ['GLOBAL → TENANT → USER BUCKETS', 'acme capped at 25% (450K TPM): ~4.8 h', 'everyone else keeps ~1.35M TPM'], 'green');
      k.readout('PER-TENANT CAP', '~1.35M TPM KEPT', 'ACME TAKES ~4.8 H', 'green');
    }
  }
  function drip() {
    m.send([[TX, TY, 230, 0], [TX, TY, 20 + water.h, 0]], 'cyan', { speed: 400, size: 3.4 });
    const starved = backfill && !perTenant;
    route([people, ...(perTenant ? [restB] : []), tank], starved ? 'rose' : 'green', 640, () => {
      if (starved) land(tank, 'rose', 8);
      else route([tank, prov], 'green', 640);
    });
    if (backfill) [0, 1, 2].forEach((i) => clock.call(i * 0.1, () => route([acme, ...(perTenant ? [acmeB] : []), tank], 'amber', 640, () => (perTenant && i ? land(acmeB, 'amber', 4) : route([tank, prov], 'amber', 640)))));
  }

  /* ================= 2 · retries and timeouts ================= */
  const RS = 80; // lane units per second
  const RX = -450;
  const ATT: [string, string, number, Color][] = [
    ['429', 'RETRY-AFTER 7', 0, 'rose'],
    ['503', 'NO HEADER', 7.0, 'rose'],
    ['ECONNRESET', '', 7.6, 'rose'],
    ['200 OK', 'ATTEMPT 4', 9.0, 'green'],
  ];
  const atts = ATT.map(([n, s, at, c], i) => m.box({ x: RX + at * RS, y: -60, w: 34, d: 60, h: 30, tone: c, look: 'none', label: n, sub: s, labelAt: i % 2 ? 'front' : 'top', spec: `ATTEMPT ${i + 1}: ${n}${i < 3 ? ' → retry' : ', success. Total extra latency ≈ 9.0 s.'}` }));
  const WAITS: [number, number, string][] = [
    [0, 7.0, 'retry-after 7 s wins over the computed jitter 0–0.5 s → wait 7.0 s'],
    [7.0, 7.6, 'random(0, 1 s) = 0.6 s'],
    [7.6, 9.0, 'random(0, 2 s) = 1.4 s'],
  ];
  const waits = WAITS.map(([a, b, spec], i) => m.box({ x: RX + ((a + b) / 2) * RS, y: -60, w: (b - a) * RS - 36, d: 30, h: 4, tone: 'amber', glass: 0.35, shadow: false, look: 'none', label: i ? undefined : 'WAIT 7.0 S', sub: i ? undefined : 'RETRY-AFTER WINS', labelAt: 'front', spec: `WAIT: ${spec}.` }));
  const sTok = m.box({ x: -400, y: 120, w: 100, d: 50, h: 22, tone: 'mag', look: 'none', label: '120 TOKENS', sub: 'THEN STALLS', labelAt: 'front', spec: 'A STREAM emits 120 tokens then stalls (TTFT normally 800 ms).' });
  const stall = m.box({ x: -180, y: 120, w: 340, d: 50, h: 6, tone: 'green', glass: 0.4, shadow: false, look: 'none', label: 'IDLE TIMEOUT 20 S', sub: 'ABORT AND RETRY', labelAt: 'front', spec: 'THE STALL: an idle timeout between chunks aborts it; a total timeout alone either kills long healthy answers or waits forever.' });
  const click = m.box({ x: -200, y: -240, w: 56, d: 56, h: 30, look: 'person', label: 'ONE CLICK', labelAt: 'front', spec: 'ONE USER CLICK.' });
  const storm = Array.from({ length: 18 }, (_, i) => m.box({ x: -80 + (i % 6) * 30, y: -265 + Math.floor(i / 6) * 34, w: 20, d: 20, h: 14, tone: 'rose', look: 'none', shadow: false, spec: `CALL ${i + 1}: SDK retries twice × your code 3× × the gateway 3× = 18 calls.` }));
  const rtT = m.trace([[RX, -60], [RX + 9 * RS, -60]], { dashed: true });
  st.add('rt', [...atts, ...waits, sTok, stall, click, ...storm], [], [rtT]);
  let layers: 'one' | 'all' = 'one';
  let idle = true;
  function drawRt() {
    const n = layers === 'all' ? 18 : 4;
    storm.forEach((o, i) => m.toggle(i < n, o));
    storm.forEach((o) => m.tone(o, layers === 'all' ? 'rose' : 'green'));
    stall.base = [
      [-170, -25],
      [idle ? 170 : 340, -25],
      [idle ? 170 : 340, 25],
      [-170, 25],
    ];
    m.tone(stall, idle ? 'green' : 'rose');
    m.setLabel(stall, idle ? 'IDLE TIMEOUT 20 S' : 'NO IDLE TIMEOUT', idle ? 'ABORT AT +20 S AND RETRY' : 'HANGS UNTIL THE 10-MINUTE SDK DEFAULT');
    k.readout(layers === 'all' ? 'EVERY LAYER RETRIES' : 'ONE LAYER OWNS RETRIES', layers === 'all' ? '2 × 3 × 3 = 18 CALLS' : '≈ 9.0 S EXTRA', layers === 'all' ? 'CAP TOTAL RETRY TRAFFIC (≤ 10%)' : 'BASE 500 MS · CAP 20 S · 5 ATTEMPTS · FULL JITTER', layers === 'all' ? 'rose' : 'green');
  }
  function attempts() {
    atts.forEach((o, i) =>
      clock.call(i * 0.9, () => {
        m.send([[o.x, -60 - 120, 90, 0], R(o)], i === 3 ? 'green' : 'rose', { speed: 500, onDone: () => land(o, ATT[i][3], i === 3 ? 14 : 8) });
      }),
    );
  }

  /* ================= 3 · async processing ================= */
  const cli = m.box({ x: -470, y: -110, w: 70, d: 60, h: 30, label: 'CLIENT', sub: 'BROWSER TAB', labelAt: 'front', spec: 'THE CLIENT asks for a 20-page due-diligence report (~4 min, 12 retrieval + LLM steps).' });
  const alb = m.box({ x: -300, y: -110, w: 80, d: 60, h: 34, tone: 'amber', look: 'server', label: 'LOAD BALANCER', sub: '60 S IDLE TIMEOUT', labelAt: 'front', spec: 'THE ALB cuts idle connections at 60 s.' });
  const api = m.box({ x: -130, y: -110, w: 90, d: 60, h: 34, tone: 'blue', look: 'server', label: 'REPORTS API', sub: 'POST /reports', labelAt: 'front', spec: 'THE API validates and persists the job as queued with an idempotency key (same request twice → same job), then enqueues it.' });
  const store = m.prism({ x: -130, y: -250, base: cyl(40), h: 30, tone: 'cyan', look: 'db', label: 'JOB STORE', sub: 'IDEMPOTENCY KEY', labelAt: 'side', spec: 'JOBS: status, progress, results with a retention period.' });
  const jq = m.box({ x: 50, y: -110, w: 100, d: 60, h: 24, tone: 'blue', look: 'queue', label: 'QUEUE', labelAt: 'front', spec: 'THE QUEUE hands jobs to workers.' });
  const wk = m.box({ x: 220, y: -110, w: 90, d: 70, h: 40, tone: 'blue', look: 'server', label: 'WORKER', sub: '12 STEPS · ~4 MIN', labelAt: 'front', spec: 'THE WORKER runs the 12 steps and updates status and progress; cancellation must really stop the LLM calls (AbortController).' });
  const partner = m.box({ x: 420, y: -240, w: 90, d: 60, h: 34, tone: 'mag', look: 'server', label: 'PARTNER', sub: 'WEBHOOK URL', labelAt: 'front', spec: 'A PARTNER INTEGRATION receives the result by webhook, signed with HMAC and retried.' });
  const STATES: [string, Tone][] = [
    ['QUEUED', 'blue'],
    ['RUNNING', 'amber'],
    ['SUCCEEDED', 'green'],
    ['FAILED', 'rose'],
    ['CANCELLED', 'grey'],
  ];
  const tiles = STATES.map(([n, c], i) => m.box({ x: -300 + i * 150, y: 120, w: 110, d: 70, h: 8, tone: c, look: 'none', label: n, labelAt: 'front', spec: `JOB STATE ${n}: queued → running → succeeded | failed | cancelled.` }));
  const asT = m.trace([[-470, -110], [220, -110]]);
  const tileT = m.trace([[-300, 120], [0, 120]], { dashed: true });
  st.add('as', [cli, alb, api, store, jq, wk, partner, ...tiles], [], [asT, tileT]);
  let async = true;
  const lightTile = (i: number) => tiles.forEach((o, j) => clock.to(o, { lift: j === i ? 10 : 0, duration: 0.3 }));
  function runReport(twice = false) {
    lightTile(-1);
    if (!async) {
      [0, twice ? 1 : -1].filter((n) => n >= 0).forEach((n) =>
        clock.call(n * 0.4, () =>
          route([cli, alb, api, wk], 'amber', 560, () =>
            clock.call(1.4, () => {
              land(alb, 'rose', 16);
              m.send([R(alb), R(cli)], 'rose', { speed: 600 });
            }),
          ),
        ),
      );
      k.readout('SYNC · ALB 60 S IDLE TIMEOUT', '100% CUT', twice ? '3.4 DUPLICATE JOBS PER USER, TRIPLING COST' : 'A ~4-MINUTE JOB NEVER ANSWERS', 'rose');
      return;
    }
    route([cli, alb, api, store], 'blue', 600, () => {
      land(store, 'cyan', 10);
      lightTile(0);
      m.send([R(api), R(cli)], 'green', { speed: 600 });
      k.readout('202 ACCEPTED', 'jobId "rep_42"', 'status "queued"', 'green');
      route([api, jq, wk], 'blue', 560, () => {
        lightTile(1);
        [0, 1, 2].forEach((i) => clock.call(0.5 + i * 0.6, () => m.send([R(wk), R(cli)], 'amber', { speed: 700 })));
        k.readout('SSE /reports/rep_42/events', 'step 3/12', 'analysing financials', 'amber');
        clock.call(2.6, () => {
          lightTile(2);
          land(tiles[2], 'green', 12);
          k.readout('rep_42', 'SUCCEEDED', 'ZERO TIMEOUTS · COST BACK TO 1×', 'green');
        });
      });
    });
    if (twice)
      clock.call(0.35, () =>
        route([cli, alb, api, store], 'blue', 600, () => {
          land(store, 'green', 8);
          m.tag(store.x, store.y, 70, 'same key → same rep_42', 'green');
        }),
      );
  }
  function webhook() {
    (['rose', 'green'] as Color[]).forEach((c, i) =>
      clock.call(i * 1.4, () =>
        route([wk, partner], c, 520, () => {
          land(partner, c, 12);
          k.readout('WEBHOOK · X-Signature: sha256=…', i ? 'DELIVERED ON TRY 2' : 'FIRST DELIVERY 500', i ? 'RETRIED AT 30 S (THEN 2 MIN, 10 MIN)' : 'RETRIED, NOT LOST', c);
        }),
      ),
    );
  }

  /* ================= 4 · queues and workers ================= */
  const tix = m.box({ x: -470, y: -90, w: 50, d: 44, h: 30, look: 'doc', label: 'TICKETS', sub: '30,000 NIGHTLY', labelAt: 'front', spec: 'NIGHTLY JOB: summarise 30,000 support tickets (avg 6 s per call, 4,000 tokens).' });
  const bq = m.box({ x: -300, y: -90, w: 110, d: 70, h: 30, tone: 'blue', look: 'queue', label: 'BULLMQ QUEUE', sub: 'REDIS', labelAt: 'front', spec: 'THE QUEUE: attempts 5, exponential backoff 2,000 ms with jitter 0.5; deterministic jobId for dedupe.' });
  const WY = (i: number) => -250 + i * 82;
  const workers = Array.from({ length: 5 }, (_, i) => m.box({ x: -60, y: WY(i), w: 120, d: 56, h: 22, tone: 'blue', look: 'server', spec: `WORKER ${i + 1}: concurrency 5 (parallel jobs per process; LLM calls are I/O bound).` }));
  const slots = workers.flatMap((_w, i) => Array.from({ length: 5 }, (_, j) => m.box({ x: -100 + j * 20, y: WY(i), z0: 22, w: 14, d: 14, h: 12, tone: 'cyan', look: 'none', shadow: false, spec: `WORKER ${i + 1}, SLOT ${j + 1}: one in-flight LLM call.` })));
  const qProv = m.box({ x: 300, y: -170, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'PROVIDER', sub: '600K TPM FOR THIS JOB', spec: 'PROVIDER BUDGET for this job: 600K TPM → 600,000 / 4,000 = 150 calls/min = 2.5/s.' });
  const dlq = m.box({ x: -300, y: 130, w: 100, d: 60, h: 20, tone: 'rose', look: 'queue', label: 'summarise-dlq', sub: 'INSPECT AND REPLAY', labelAt: 'front', spec: 'DEAD LETTERS: on final failure the job is copied to a *-dlq queue with its error and attempts.' });
  const qC = card(k, m, { x: 260, y: 225, w: 440, h: 92, spec: "Little's law: in-flight ≈ throughput × latency." });
  const qL = rows(k, qC.g, -204, 28, 3, 22);
  const qT = m.trace([[-470, -90], [-120, -90]]);
  st.add('q', [tix, bq, ...workers, ...slots, qProv, dlq], [qC], [qT]);
  let nW = 3;
  function drawQ() {
    workers.forEach((w, i) => m.toggle(i < nW, w));
    slots.forEach((s, i) => m.toggle(Math.floor(i / 5) < nW, s));
    const inflight = nW * 5;
    const fits = inflight <= 15;
    const mins = 3000 / Math.min(inflight, 15);
    say(
      qL,
      [`${nW} WORKERS × CONCURRENCY 5 = ${inflight} IN FLIGHT`, 'needed ≈ 2.5/s × 6 s = 15', fits ? `runtime ≈ 30,000 / ${(inflight * 10).toFixed(0)} per min ≈ ${mins.toFixed(0)} min` : 'more than 600K TPM allows → 429s'],
      inflight === 15 ? 'green' : fits ? 'amber' : 'rose',
    );
    k.readout('IN FLIGHT', `${inflight} / 15`, inflight === 15 ? 'RUNTIME ≈ 200 MIN' : fits ? 'UNDER THE PROVIDER BUDGET: SLOWER' : 'OVER THE PROVIDER BUDGET', inflight === 15 ? 'green' : fits ? 'amber' : 'rose');
  }
  function work() {
    const i = Math.floor(Math.random() * nW);
    route([bq, workers[i], qProv], 'blue', 620, () => route([qProv, workers[i]], 'green', 620));
  }
  function poison() {
    const w = workers[0];
    route([bq, w], 'amber', 600, () => {
      land(w, 'rose', 12);
      route([w, dlq], 'rose', 520, () => land(dlq, 'rose', 12));
      k.readout('UnrecoverableError', 'DLQ AFTER 1 ATTEMPT', '90 TICKETS (0.3%) · NOT 5 WASTED ATTEMPTS', 'rose');
    });
  }
  function oom() {
    const i = Math.min(1, nW - 1);
    const w = workers[i];
    const mine = slots.slice(i * 5, i * 5 + 5);
    m.toggle(false, w, ...mine);
    mine.forEach((s, j) => clock.call(j * 0.12, () => m.send([[s.x, s.y, 40, 0], R(bq)], 'amber', { speed: 520 })));
    k.readout('02:14 · WORKER OOM-KILLED', '5 STALLED JOBS', 'RE-QUEUED · IDEMPOTENT UPSERTS BY TICKET ID', 'amber');
    clock.call(1.8, () => {
      m.toggle(true, w, ...mine);
      mine.forEach((s) => m.tone(s, 'cyan'));
    });
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Rate limiting: token buckets for RPM and TPM',
      body: '<p>A provider rate limit is a water tank that refills at a fixed rate; drink faster than it refills and the tap shuts (HTTP 429). A token bucket of capacity C refills at r = limit / 60 per second; a request needing n units waits until the bucket holds n. Keep the buckets in <b>Redis</b> with an atomic Lua script so all pods share one view, and nest them: <b>global</b> (at ~90% of the real limit) → <b>per tenant</b> → <b>per user</b>.</p><p>2,000,000 TPM and 5,000 RPM; requests average 6,500 tokens → ≈ 307 requests/min: TPM binds. Acme starts a 20,000-document backfill: without per-tenant buckets everyone else gets 429s for ~70 minutes; capped at 25% (450K TPM) acme takes ~4.8 h and the rest keep ~1.35M TPM.</p>',
      try: () => seg('bf', 'Acme backfill', [['off', 'Not running'], ['on', 'Start the backfill']], backfill ? 'on' : 'off') + toggle('pt', 'Per-tenant buckets (acme 25%)', perTenant),
      onTry() {
        k.ui.seg('bf', (v) => {
          k.finishBuild();
          backfill = v === 'on';
          drawTb();
        });
        k.ui.toggle('pt', (on) => {
          k.finishBuild();
          perTenant = on;
          drawTb();
        });
      },
      enter() {
        backfill = false;
        perTenant = false;
      },
      build(t) {
        st.show(t, 'tb', HOME, true);
        t.add(drawTb, 1.6);
        t.add(() => {
          backfill = true;
          k.ui.mark('bf', 'on');
          drawTb();
        }, 4);
      },
      ambient() {
        clock.loop(drip, 0.7);
      },
    },
    {
      title: 'Retries and timeouts: backoff with jitter, Retry-After, idle timeouts',
      body: '<p>Retrying is redialling a busy line: redial instantly and everyone else does too. Retry only transient errors (429, 408, 409, 5xx, 529, ECONNRESET), never 400/401/403/404/413/422. Full jitter: delay = random(0, min(cap, base × 2^attempt)); a <code>retry-after</code> header wins. Streams need a <b>first-token</b> and an <b>idle</b> timeout, not just a total one. One layer owns retries: SDK 2 × code 3 × gateway 3 = <b>18 calls</b> per click.</p><p>Base 500 ms, cap 20 s, 5 attempts: 429 with retry-after 7 → wait 7.0 s; 503 → 0.6 s; ECONNRESET → 1.4 s; attempt 4 succeeds, ≈ 9.0 s extra. A stream emits 120 tokens then stalls: a 20 s idle timeout aborts and retries; without it, it hangs until the 10-minute SDK default.</p>',
      try: () =>
        seg('lay', 'Who retries', [['one', 'One layer'], ['all', 'SDK + code + gateway']], layers) +
        toggle('idle', '20 s idle timeout on the stream', idle) +
        `<div class="pg-row">${button('go', 'Replay the attempts', 'primary')}</div>`,
      onTry() {
        k.ui.seg('lay', (v) => {
          k.finishBuild();
          layers = v as typeof layers;
          drawRt();
          if (layers === 'all') storm.forEach((o, i) => clock.call(i * 0.06, () => m.send([R(click), R(o)], 'rose', { speed: 700 })));
        });
        k.ui.toggle('idle', (on) => {
          k.finishBuild();
          idle = on;
          drawRt();
        });
        k.ui.click('go', () => {
          k.finishBuild();
          m.clear();
          attempts();
        });
      },
      enter() {
        layers = 'one';
        idle = true;
      },
      build(t) {
        st.show(t, 'rt', P_RT);
        m.drawTrace(t, 1.2, true, rtT);
        t.add(() => {
          drawRt();
          attempts();
        }, 1.6);
        t.add(() => {
          layers = 'all';
          k.ui.mark('lay', 'all');
          drawRt();
          storm.forEach((o, i) => clock.call(i * 0.06, () => m.send([R(click), R(o)], 'rose', { speed: 700 })));
        }, 5.6);
      },
    },
    {
      title: 'Async processing: 202 + job id, polling, webhooks and SSE',
      body: '<p>For a 3-second answer you wait at the counter; for a 6-minute report you get a ticket and a buzzer. Go async beyond ~30 s or when work must survive restarts: load balancers commonly cut idle connections at 30–60 s. Return <b>202 + job id</b>, dedupe with an <b>idempotency key</b>, model the job as a state machine (queued → running → succeeded | failed | cancelled) with real cancellation, and deliver by polling, <b>SSE</b> for UIs, or signed and retried <b>webhooks</b> for servers.</p><p>A due-diligence report takes ~4 min. Sync: the ALB’s 60 s idle timeout kills 100% of requests; retries spawn 3.4 jobs per user. Async: 202 <code>{ jobId: "rep_42" }</code>, SSE shows “step 3/12”, duplicate clicks return rep_42; the partner webhook gets 500 first and succeeds on the 2nd try.</p>',
      try: () =>
        seg('mode', 'Mode', [['sync', 'Synchronous'], ['async', 'Async (202 + job id)']], async ? 'async' : 'sync') +
        `<div class="pg-row">${button('one', 'Request the report', 'primary')}${button('two', 'Click twice')}${button('hook', 'Deliver the webhook')}</div>`,
      onTry() {
        k.ui.seg('mode', (v) => {
          k.finishBuild();
          async = v === 'async';
          m.clear();
          runReport();
        });
        k.ui.click('one', () => {
          k.finishBuild();
          m.clear();
          runReport();
        });
        k.ui.click('two', () => {
          k.finishBuild();
          m.clear();
          runReport(true);
        });
        k.ui.click('hook', () => {
          k.finishBuild();
          webhook();
        });
      },
      enter() {
        async = false;
      },
      build(t) {
        st.show(t, 'as', P_AS);
        m.drawTrace(t, 1.2, true, asT, tileT);
        t.add(() => runReport(true), 1.6);
        t.add(() => {
          m.clear();
          async = true;
          k.ui.mark('mode', 'async');
          runReport(true);
        }, 5.2);
      },
    },
    {
      title: 'Background jobs and queues: workers, concurrency, retries and DLQs',
      body: '<p>A queue is a restaurant ticket rail: orders pinned instantly, cooks take them at a sustainable pace, failed dishes remade a limited number of times, and dishes that keep failing go to the manager’s tray (the <b>dead-letter queue</b>). BullMQ: <code>concurrency</code> per worker, <code>attempts: 5</code> with exponential backoff and jitter, <code>UnrecoverableError</code> for permanent failures, stalled-job detection with idempotent processors. Workers × concurrency must fit the provider limit (Little’s law).</p><p>30,000 tickets, 6 s and 4,000 tokens per call, 600K TPM → 2.5 calls/s × 6 s = 15 in flight: 3 workers × concurrency 5, ≈ 200 min. 90 tickets (0.3%) go to the DLQ after 1 attempt; a worker OOM-killed at 02:14 had its 5 jobs re-processed.</p>',
      try: () => slider('w', 'Workers (concurrency 5)', 1, 5, nW, '') + `<div class="pg-row">${button('bad', 'Unparseable attachment', 'danger')}${button('oom', 'OOM-kill a worker')}</div>`,
      onTry() {
        k.ui.bind('w', '', (v) => {
          k.finishBuild();
          nW = v;
          drawQ();
        });
        k.ui.click('bad', () => {
          k.finishBuild();
          poison();
        });
        k.ui.click('oom', () => {
          k.finishBuild();
          oom();
        });
      },
      enter() {
        nW = 3;
      },
      build(t) {
        st.show(t, 'q', P_Q);
        m.drawTrace(t, 1.2, true, qT);
        t.add(drawQ, 1.6);
        t.add(poison, 2.6);
        t.add(oom, 5.4);
        t.add(drawQ, 7.8);
      },
      ambient() {
        clock.loop(work, 0.5);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      backfill = false;
      perTenant = false;
      layers = 'one';
      idle = true;
      async = false;
      nW = 3;
    },
  };
}

const script: TopicScript = {
  marks: ['Rate limiting', 'Retries', 'Async jobs', 'Queues & DLQs'],
  label:
    'A 3D model of LLM reliability on a plinth: a shared token-bucket tank in Redis drained by a tenant backfill, with per-tenant buckets; a retry lane spaced by real waits, a stalled stream with an idle timeout and an 18-call retry storm; a sync vs async report path with a load balancer, job store, queue, worker, partner webhook and job-state tiles; and a BullMQ queue with workers, concurrency slots, a provider and a dead-letter queue',
  titleBlock: { title: 'RELIABILITY · THE WATER TOWER', drawing: 'DRAWING R.01 · GENAI.LEARN', scale: '1 PACKET = 1 CALL · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
