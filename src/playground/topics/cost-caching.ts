// Cost Optimization & Caching playground: "The taxi meter", one station per Learn section on one plinth.
// 1 a router splits traffic between a premium car and a small car while a monthly cost tower (input + output) shrinks
//   lever by lever beside the $16,500 baseline;
// 2 a semantic cache: exact hash first, then a threshold ring round a cached question; “parental leave US” falls inside
//   or outside it as the threshold and the numbers/countries rule change;
// 3 a prompt laid out as a row of blocks with a cache breakpoint after the contract, ten questions that read or write it;
// 4 FinOps: an enforcement staircase and two all-in cost towers where the cheaper model costs more per month.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.62, zoom: 0.84, fx: 0, fy: -10 };
const P_SEM: Pose = { az: -0.12, el: 0.64, zoom: 0.84, fx: 0, fy: 0 };
const P_PC: Pose = { az: -0.1, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_FIN: Pose = { az: -0.18, el: 0.56, zoom: 0.84, fx: 0, fy: 0, cy: 360 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE TAXI METER · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const say = (els: SVGTextElement[], lines: string[], c?: Color) => {
    els.forEach((e, i) => (e.textContent = lines[i] ?? ''));
    els[0].style.fill = c ? `var(--${c})` : '';
  };
  const grow = (o: Prism, H: number, z0 = o.z0) => {
    o.H = H;
    if (o.alpha > 0.01) clock.to(o, { h: H, z0, duration: 0.6, ease: 'power2.inOut' });
    else o.z0 = z0;
  };

  /* ================= 1 · the levers ================= */
  const riders = m.box({ x: -460, y: -90, w: 70, d: 60, h: 30, label: 'USERS', sub: '1M REQUESTS / MONTH', labelAt: 'front', spec: 'SUPPORT ASSISTANT: 1M requests a month, 3,500 input + 400 output tokens each.' });
  const router = m.prism({ x: -270, y: -90, base: hex(42), h: 34, tone: 'amber', look: 'server', label: 'ROUTER', sub: 'EASY → SMALL', labelAt: 'front', spec: 'MODEL TIERING: a small model for easy requests, escalate hard ones (typical saving 40–80%; risk: misrouted requests).' });
  const premium = m.box({ x: -60, y: -220, w: 90, d: 60, h: 30, tone: 'mag', look: 'car', label: 'PREMIUM', sub: '$3 IN / $15 OUT', spec: 'PREMIUM MODEL: illustrative $3 input / $15 output per 1M tokens.' });
  const small = m.box({ x: -60, y: 20, w: 90, d: 60, h: 30, tone: 'green', look: 'car', label: 'SMALL MODEL', sub: '$0.25 / $2', labelAt: 'front', spec: 'SMALL MODEL: illustrative $0.25 input / $2 output per 1M tokens.' });
  const CS = 1 / 100; // height per dollar
  const tIn = m.box({ x: 200, y: -110, w: 90, d: 90, h: 10500 * CS, tone: 'blue', look: 'none', spec: 'INPUT SPEND per month.' });
  const tOut = m.box({ x: 200, y: -110, z0: 10500 * CS, w: 90, d: 90, h: 6000 * CS, tone: 'amber', look: 'none', label: '$16,500', sub: 'PER MONTH', spec: 'OUTPUT SPEND per month: output tokens are the expensive side.' });
  const ghost = m.box({ x: 380, y: -110, w: 90, d: 90, h: 16500 * CS, tone: 'grey', glass: 0.22, look: 'none', label: 'BASELINE', sub: '$16,500', spec: 'BASELINE: 1M × (3,500 × 3 + 400 × 15) / 1M = $10,500 + $6,000 = $16,500 a month, all on the premium model.' });
  const gate = m.prism({ x: 380, y: 90, base: hex(36), h: 24, tone: 'green', look: 'none', label: 'EVAL GATE', sub: 'RESOLUTION WITHIN 1 PT', labelAt: 'front', spec: 'PROVE QUALITY IS UNCHANGED: the saving ships only if the eval shows resolution rate within 1 pt of baseline.' });
  const lvC = card(k, m, { x: -230, y: 235, w: 480, h: 92, spec: 'monthly cost = Σ calls × (input × p_in + cached × p_cache + output × p_out). Every lever attacks one factor.' });
  const lvL = rows(k, lvC.g, -224, 28, 3, 22);
  const lvT = m.trace([[-460, -90], [-270, -90]]);
  st.add('lever', [riders, router, premium, small, tIn, tOut, ghost, gate], [lvC], [lvT]);
  let lv = 0;
  const LV: [number, number, string, string, string[]][] = [
    [10500, 6000, '$16,500', 'PER MONTH', ['BASELINE, ALL ON PREMIUM', '1M × (3,500 × 3 + 400 × 15) / 1M', '= $10,500 input + $6,000 output']],
    [3763, 2360, '≈ $6,123', 'ROUTED', ['ROUTE 70% TO THE SMALL MODEL', '700K small ≈ $1,173', '300K still on premium = $4,950']],
    [860, 2360, '≈ $3,220', 'PREFIX CACHED', ['CACHE THE 3,000-TOKEN STATIC PREFIX', 'premium input $3,150 → ~$720', 'small-model input $613 → ~$140']],
    [860, 1487, '≈ 86% SAVED', 'ANSWERS SHORTER', ['SHORTEN ANSWERS TO 250 TOKENS', 'output falls a further ~37%', 'gated by an eval: resolution within 1 pt']],
  ];
  function drawLever() {
    const [i, o, a, b, lines] = LV[lv];
    grow(tIn, i * CS);
    grow(tOut, o * CS, i * CS);
    m.setLabel(tOut, a, b);
    say(lvL, lines, lv ? 'green' : undefined);
    m.tone(small, lv ? 'green' : 'grey');
    m.tone(router, lv ? 'amber' : 'grey');
    k.readout(lv ? `LEVER ${lv} OF 3` : 'BASELINE', a, lv === 3 ? 'ROUTING + CACHING + SHORTER ANSWERS' : lv ? 'COST PER MONTH' : 'PREMIUM MODEL FOR EVERY REQUEST', lv ? 'green' : 'amber');
  }
  function rides() {
    for (let i = 0; i < 10; i++)
      clock.call(i * 0.22, () => {
        const toSmall = lv > 0 && i % 10 < 7;
        route([riders, router, toSmall ? small : premium], toSmall ? 'green' : 'mag', 600, () => i === 9 && land(tOut, 'amber', 10));
      });
  }

  /* ================= 2 · semantic caching ================= */
  const asker = m.box({ x: -470, y: -170, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'AN HR HELP BOT gets 40K questions a day.' });
  const exact = m.prism({ x: -320, y: -170, base: hex(38), h: 26, tone: 'blue', look: 'none', label: 'EXACT CACHE', sub: 'HASH FIRST', labelAt: 'front', spec: 'NORMALISE (trim, lowercase, strip greetings) and try an exact hash cache first: cheapest.' });
  const emb = m.box({ x: -170, y: -170, w: 80, d: 60, h: 28, tone: 'cyan', look: 'none', label: 'EMBED', sub: '1536-D', labelAt: 'front', spec: 'EMBED the query, e.g. text-embedding-3-small (1536-d). ~$0.000002 per query.' });
  const CX = 140;
  const CY = -40;
  const ring = m.prism({ x: CX, y: CY, base: cyl(75, 28), h: 3, tone: 'green', glass: 0.18, shadow: false, look: 'none', label: 'THRESHOLD 0.95', sub: 'SCOPED BY TENANT, MODEL, PROMPT, LOCALE', labelAt: 'below', spec: 'VECTOR SEARCH THE CACHE scoped by tenant, model, prompt version and locale, with an expiry filter. Best cosine ≥ threshold → cached answer.' });
  const uk = m.prism({ x: CX, y: CY, base: cyl(14, 12), h: 40, tone: 'green', look: 'none', label: 'UK', sub: 'CACHED ANSWER', spec: 'CACHED: “parental leave UK”, with its answer and source doc ids.' });
  const us = m.prism({ x: CX + 90, y: CY - 30, base: cyl(12, 12), h: 30, tone: 'amber', look: 'none', label: 'US', sub: 'COS 0.94', spec: 'NEW QUERY: “parental leave US”, cosine 0.94 to the cached UK question.' });
  const hrLlm = m.box({ x: 420, y: -190, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'LLM', sub: '~$0.004 · ~2.5 S', spec: 'A MISS calls the LLM (~$0.004, ~2.5 s) and stores (embedding, query, answer, scope, expires_at).' });
  const semC = card(k, m, { x: -230, y: 235, w: 480, h: 92, spec: 'Threshold sweep on 400 labelled query pairs.' });
  const semL = rows(k, semC.g, -224, 28, 3, 22);
  st.add('sem', [asker, exact, emb, ring, uk, us, hrLlm], [semC]);
  let th = 0.95;
  let rule = false;
  const STATS: Record<string, [string, string]> = {
    '0.93': ['FALSE-HIT RATE 3.2%', '“parental leave UK” ≈ “parental leave US”, cos 0.94'],
    '0.95': ['FALSE-HIT RATE 0.6%', 'chosen: 31% of a week of queries would hit'],
    '0.97': ['HIT RATE DROPS TO 18%', 'safe, but most repeats now miss'],
  };
  function drawSem() {
    const r = (1 - th) * 1500;
    ring.base = cyl(r, 28);
    m.setLabel(ring, `THRESHOLD ${th.toFixed(2)}`);
    const [a, b] = STATS[th.toFixed(2)];
    say(semL, [a, b, rule ? 'rule on: numbers / countries in the query must match' : th === 0.95 ? '12,400 hits/day × $0.004 ≈ $50/day saved' : ''], th === 0.93 && !rule ? 'rose' : 'green');
  }
  function askUs() {
    const inside = 0.94 >= th;
    const hit = inside && !rule;
    route([asker, exact], 'amber', 620, () =>
      route([exact, emb, uk], 'amber', 600, () => {
        if (hit) {
          land(uk, 'rose', 14);
          route([uk, asker], 'rose', 700);
          k.readout('FALSE HIT · ~15 MS', 'UK ANSWER FOR A US QUESTION', `0.94 ≥ ${th.toFixed(2)}`, 'rose');
          return;
        }
        route([uk, hrLlm, asker], 'green', 600, () => land(asker, 'green', 8));
        k.readout(inside ? 'RULE BLOCKS THE HIT' : 'MISS → LLM', 'FRESH ANSWER · ~2.5 S', inside ? 'COUNTRY “US” ≠ “UK”' : `0.94 < ${th.toFixed(2)}`, 'green');
      }),
    );
  }
  function reingest() {
    m.tone(uk, 'grey');
    land(uk, 'amber', 16);
    clock.call(1.2, () => m.tone(uk, 'green'));
    k.readout('LEAVE POLICY RE-INGESTED', '1,900 ENTRIES', 'INVALIDATED BY SOURCE DOC ID', 'amber');
  }

  /* ================= 3 · prompt caching ================= */
  const stamp = m.box({ x: -460, y: -150, w: 50, d: 60, h: 24, tone: 'rose', look: 'none', label: '14:03:27', sub: 'CURRENT TIME', labelAt: 'front', spec: '“Current time: 14:03:27” at the top of the system prompt: one changed token early, and everything after it misses.' });
  const instr = m.box({ x: -380, y: -150, w: 60, d: 60, h: 30, tone: 'blue', look: 'none', label: 'INSTRUCTIONS', sub: '2K', spec: 'STATIC FIRST: tools and system instructions, 2K tokens.' });
  const contract = m.box({ x: -230, y: -150, w: 180, d: 60, h: 46, tone: 'cyan', look: 'none', label: 'CONTRACT', sub: '40K TOKENS', labelAt: 'front', spec: 'THE 40K-TOKEN CONTRACT: large documents after the instructions.' });
  const bp = m.box({ x: -125, y: -150, w: 6, d: 90, h: 70, tone: 'amber', glass: 0.5, shadow: false, look: 'none', label: 'cache_control', sub: 'BREAKPOINT', spec: 'BREAKPOINT after the contract: cache_control: { type: "ephemeral" }. Anthropic allows up to 4; TTL 5 min (refreshed on each hit) or 1 h.' });
  const quest = m.box({ x: -80, y: -150, w: 40, d: 60, h: 20, tone: 'mag', look: 'none', label: 'QUESTION', sub: '~50', labelAt: 'front', spec: 'VOLATILE LAST: the new question, ~50 tokens.' });
  const kv = m.prism({ x: 170, y: -170, base: cyl(50), h: 40, tone: 'cyan', look: 'db', label: 'PROVIDER KV CACHE', sub: 'PREFIX MATCH', spec: 'THE PROVIDER remembers its internal state (the KV cache) for the unchanged beginning of the prompt. The key is the exact token sequence from the start.' });
  const pcLlm = m.box({ x: 400, y: -170, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'LLM', sub: 'PREFILL', spec: 'THE MODEL only processes the new part on a hit: cheaper and faster (TTFT ~3.1 s → ~0.9 s).' });
  const qs = Array.from({ length: 10 }, (_, i) => m.box({ x: -40 + i * 52, y: 60, w: 34, d: 34, h: 18, tone: 'grey', look: 'none', spec: `QUESTION ${i + 1} of 10, all within 3 minutes.` }));
  const pcC = card(k, m, { x: -300, y: 235, w: 440, h: 92, spec: '10 questions within 3 minutes, illustrative $3 per 1M input tokens.' });
  const pcL = rows(k, pcC.g, -204, 28, 3, 22);
  const pcT = m.trace([[-460, -150], [-80, -150]]);
  st.add('pc', [stamp, instr, contract, bp, quest, kv, pcLlm, ...qs], [pcC], [pcT]);
  let mode: 'none' | 'bp' | 'time' = 'bp';
  const PC: Record<string, [string, string, string[]]> = {
    none: ['$1.26', 'NO CACHING', ['NO CACHING', '10 × 42K = 420K input tokens → $1.26', 'every call re-reads the whole contract']],
    bp: ['≈ $0.27', '79% SAVING · TTFT ~3.1 S → ~0.9 S', ['BREAKPOINT AFTER THE CONTRACT', 'write 42K at 1.25× = $0.1575; 9 reads at 0.1×', 'call 2: cache_read_input_tokens 42000, input 48']],
    time: ['~$1.58', 'CACHE READS DROP TO 0', ['TIMESTAMP AT THE TOP', 'the prefix changes every call: writes every call', 'static first, volatile last']],
  };
  function drawPc() {
    m.toggle(mode === 'time', stamp);
    m.toggle(mode !== 'none', bp);
    qs.forEach((q) => m.tone(q, 'grey'));
    const [v, sub, lines] = PC[mode];
    say(pcL, lines, mode === 'bp' ? 'green' : mode === 'time' ? 'rose' : undefined);
    k.readout('10 QUESTIONS', v, sub, mode === 'bp' ? 'green' : mode === 'time' ? 'rose' : 'amber');
  }
  function ask10() {
    qs.forEach((q) => m.tone(q, 'grey'));
    qs.forEach((q, i) =>
      clock.call(i * 0.45, () => {
        const c: Color = mode === 'none' ? 'blue' : mode === 'time' || i === 0 ? 'amber' : 'cyan';
        route([quest, kv, pcLlm], c, 760, () => {
          m.tone(q, c);
          land(q, c, 6);
        });
      }),
    );
  }

  /* ================= 4 · FinOps ================= */
  const RUNGS: [string, string, Color, string][] = [
    ['429', 'RATE LIMIT', 'blue', 'RATE LIMIT: requests or tokens per minute per tenant → 429 with Retry-After.'],
    ['80%', 'ALERT', 'amber', 'SOFT BUDGET at 80% of the daily / monthly budget: alert the owning team.'],
    ['90%', 'DEGRADE', 'amber', 'DEGRADE at 90%: cheaper model, defer work to batch.'],
    ['100%', 'HARD CAP', 'rose', 'HARD CAP at 100%: block, or require an override.'],
    ['Z > 4', 'PAUSE + PAGE', 'rose', 'ANOMALY: spend far above the tenant’s own baseline (e.g. z-score > 4): pause and page on-call; likely an agent loop, abuse or a bug.'],
  ];
  const rungs = RUNGS.map(([n, s, c, spec], i) => m.box({ x: -470 + i * 100, y: -160, w: 90, d: 90, h: 14 + i * 16, tone: c, look: 'none', label: n, sub: s, spec }));
  const FK = 1 / 2000; // height per dollar
  const towers = [0, 1].map((i) => {
    const [llmS, hand] = i ? [14400, 360000] : [24000, 240000];
    const x = 180 + i * 200;
    const a = m.box({ x, y: -150, w: 90, d: 90, h: llmS * FK, tone: 'mag', look: 'none', spec: i ? 'LLM SPEND with a model 40% cheaper: $14,400.' : 'LLM SPEND: $24,000 a month.' });
    const b = m.box({ x, y: -150, z0: llmS * FK, w: 90, d: 90, h: hand * FK, tone: 'amber', look: 'none', label: i ? '$374,400' : '$264,000', sub: i ? '40% CHEAPER MODEL' : 'CURRENT MODEL', spec: i ? 'HUMAN HAND-OFFS: resolution falls to 55% → 90,000 × $4 = $360,000.' : 'HUMAN HAND-OFFS: 70% resolved → 60,000 × $4 = $240,000.' });
    return [a, b];
  });
  const finC = card(k, m, { x: -230, y: 230, w: 480, h: 116, spec: 'Support assistant, one month: 200,000 conversations, each human hand-off about $4.' });
  const finH = rows(k, finC.g, -224, 28, 1, 22, 'pg-lbl')[0];
  const finL = rows(k, finC.g, -224, 54, 3, 22);
  st.add('fin', [...rungs, ...towers.flat()], [finC]);
  let cheap = false;
  let used = 50;
  function drawFin() {
    towers.forEach(([a, b], i) => {
      const on = (i === 1) === cheap;
      m.tone(a, on ? 'mag' : 'grey');
      m.tone(b, on ? 'amber' : 'grey');
    });
    finH.textContent = cheap ? 'MODEL 40% CHEAPER · 55% RESOLVED' : 'CURRENT MODEL · 70% RESOLVED';
    say(finL, cheap ? ['LLM spend $14,400; per resolved $0.131 (looks better)', 'all-in $14,400 + 90,000 × $4 = $374,400', '$110,400 a month worse'] : ['per conversation $24,000 / 200,000 = $0.12', 'per resolved $24,000 / 140,000 = $0.171', 'all-in $24,000 + 60,000 × $4 = $264,000'], cheap ? 'rose' : undefined);
    k.readout('COST PER SUCCESSFUL TASK', cheap ? '$374,400 ALL-IN' : '$264,000 ALL-IN', cheap ? 'TOKEN BILL DOWN, BUSINESS COST UP' : 'HUMAN FALLBACK INCLUDED', cheap ? 'rose' : 'green');
  }
  function drawLadder(lit: number[]) {
    rungs.forEach((o, i) => {
      m.tone(o, lit.includes(i) ? RUNGS[i][2] : 'grey');
      clock.to(o, { lift: lit.includes(i) ? 8 : 0, duration: 0.3 });
    });
  }
  const budgetRungs = () => [80, 90, 100].map((p, i) => (used >= p ? i + 1 : -1)).filter((i) => i > 0);

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Cost optimization: the levers and their order',
      body: '<p>An LLM bill is a taxi meter with two rates: the luggage you load (input tokens) and a much higher one for the distance driven (output tokens). Monthly cost = Σ calls × (input × p_in + cached × p_cache + output × p_out); every lever attacks one factor: <b>routing</b> (40–80%), <b>trimming input</b>, <b>capping output</b>, <b>prompt caching</b>, <b>response caching</b>, <b>batch</b> (~50%), <b>fewer calls</b>. Attribute cost per feature first, apply a lever, prove quality with evals.</p><p>1M requests/month, 3,500 in + 400 out on a premium model ($3 / $15): <b>$16,500</b>. Route 70% to a small model ($0.25 / $2) → $6,123. Cache the 3,000-token prefix → ≈ $3,220. Shorten answers to 250 tokens: output a further ~37% lower. ≈ 86% saved, resolution within 1 pt.</p>',
      try: () => seg('lv', 'Levers applied', [['0', 'Baseline'], ['1', '+ Route 70%'], ['2', '+ Cache prefix'], ['3', '+ Shorter answers']], String(lv)) + `<div class="pg-row">${button('ride', 'Send traffic', 'primary')}</div>`,
      onTry() {
        k.ui.seg('lv', (v) => {
          k.finishBuild();
          lv = +v;
          drawLever();
          rides();
        });
        k.ui.click('ride', () => {
          k.finishBuild();
          rides();
        });
      },
      enter() {
        lv = 0;
        tIn.H = 10500 * CS;
        tOut.H = 6000 * CS;
        tOut.z0 = 10500 * CS;
      },
      build(t) {
        st.show(t, 'lever', HOME, true);
        m.drawTrace(t, 1.4, true, lvT);
        t.add(() => {
          drawLever();
          rides();
        }, 1.8);
        [1, 2, 3].forEach((n, i) =>
          t.add(() => {
            lv = n;
            k.ui.mark('lv', String(n));
            drawLever();
            if (n === 1) rides();
          }, 4 + i * 1.8),
        );
      },
    },
    {
      title: 'Semantic caching: reuse answers for similar questions, safely',
      body: '<p>An exact cache only helps for the identical question; a semantic cache recognises that two phrasings mean the same and serves the stored answer in ~10 ms. Normalise and try the <b>exact hash</b> first, then embed and vector-search the cache <b>scoped by tenant, model, prompt version and locale</b>; hit if cosine ≥ threshold. Tune the threshold on labelled pairs and watch the false-hit rate, not just the hit rate. Never cache personalised or tool-derived answers.</p><p>HR bot, 40K questions/day. At 0.93 the false-hit rate was 3.2% (“parental leave UK” ≈ “US”, cos 0.94); at 0.95, 0.6%; at 0.97 the hit rate fell to 18%. Chose 0.95 + numbers / countries must match. 12,400 hits/day × $0.004 ≈ $50/day.</p>',
      try: () =>
        seg('th', 'Threshold', [['0.93', '0.93'], ['0.95', '0.95'], ['0.97', '0.97']], th.toFixed(2)) +
        toggle('rule', 'Numbers / countries must match', rule) +
        `<div class="pg-row">${button('ask', 'Ask “parental leave US”', 'primary')}${button('re', 'Re-ingest the policy')}</div>`,
      onTry() {
        k.ui.seg('th', (v) => {
          k.finishBuild();
          th = +v;
          drawSem();
          askUs();
        });
        k.ui.toggle('rule', (on) => {
          k.finishBuild();
          rule = on;
          drawSem();
          askUs();
        });
        k.ui.click('ask', () => {
          k.finishBuild();
          askUs();
        });
        k.ui.click('re', () => {
          k.finishBuild();
          reingest();
        });
      },
      enter() {
        th = 0.95;
        rule = false;
        ring.base = cyl(75, 28);
      },
      build(t) {
        st.show(t, 'sem', P_SEM);
        t.add(() => {
          th = 0.93;
          k.ui.mark('th', '0.93');
          drawSem();
          askUs();
        }, 1.6);
        t.add(() => {
          th = 0.95;
          k.ui.mark('th', '0.95');
          drawSem();
          askUs();
        }, 5);
      },
    },
    {
      title: 'Prompt caching: an exact prefix, static first',
      body: '<p>The model re-reads your 10-page manual on every request; prompt caching lets the provider keep its KV cache for the <b>unchanged beginning</b> of the prompt. It is an exact prefix match: change one token early and everything after it misses. Layout: tools and instructions → documents → history → the new message. Anthropic: <code>cache_control</code> breakpoints (up to 4), 5 min TTL, write 1.25×, read ≈ 0.1×. OpenAI: automatic above 1,024 tokens.</p><p>A 40K contract + 2K instructions, 10 questions within 3 minutes ($3/1M): no caching <b>$1.26</b>; breakpoint after the contract ≈ <b>$0.27</b> (79% off), TTFT ~3.1 s → ~0.9 s. Then someone put “Current time: 14:03:27” at the top: reads dropped to 0, ~$1.58.</p>',
      try: () => seg('mode', 'Prompt layout', [['none', 'No caching'], ['bp', 'Breakpoint after contract'], ['time', '+ Timestamp at top']], mode) + `<div class="pg-row">${button('ask', 'Send 10 questions', 'primary')}</div>`,
      onTry() {
        k.ui.seg('mode', (v) => {
          k.finishBuild();
          mode = v as typeof mode;
          m.clear();
          drawPc();
          ask10();
        });
        k.ui.click('ask', () => {
          k.finishBuild();
          m.clear();
          ask10();
        });
      },
      enter() {
        mode = 'bp';
      },
      build(t) {
        st.show(t, 'pc', P_PC);
        m.drawTrace(t, 1.2, true, pcT);
        t.add(() => {
          drawPc();
          ask10();
        }, 1.8);
      },
    },
    {
      title: 'LLM FinOps: cost per successful task, budgets and alerts',
      body: '<p>A bakery tracks the cost of each loaf it sells, burnt loaves included. Report <b>cost per successful task</b> (retries, judges, guardrails, embeddings all in the numerator) against the value per task; tag tenant, feature, user, route and prompt version at request creation; enforce a ladder: <b>rate limit → soft alert (80%) → degrade (90%) → hard cap (100%) → anomaly pause</b>. Forecast from drivers and watch tokens per task. Showback first, chargeback once attribution is trusted.</p><p>200,000 conversations, $24,000 LLM spend, 70% resolved, $4 per hand-off: $0.12 per conversation, $0.171 per resolved, <b>$264,000 all-in</b>. A model 40% cheaper: $14,400, but 55% resolved: $0.131 per resolved, <b>$374,400 all-in</b>, $110,400 a month worse.</p>',
      try: () =>
        seg('model', 'Model', [['cur', 'Current model'], ['cheap', '40% cheaper model']], cheap ? 'cheap' : 'cur') +
        slider('used', 'Budget used', 50, 100, used, '%') +
        `<div class="pg-row">${button('burst', 'Request burst')}${button('spike', 'Spend spike (z > 4)', 'danger')}</div>`,
      onTry() {
        k.ui.seg('model', (v) => {
          k.finishBuild();
          cheap = v === 'cheap';
          drawFin();
        });
        k.ui.bind('used', '%', (v) => {
          k.finishBuild();
          used = v;
          const lit = budgetRungs();
          drawLadder(lit);
          const top = lit[lit.length - 1];
          k.readout('BUDGET USED', `${used}%`, top ? ['', 'ALERT THE OWNING TEAM', 'CHEAPER MODEL, DEFER WORK TO BATCH', 'BLOCK, OR REQUIRE AN OVERRIDE'][top] : 'UNDER THE SOFT BUDGET', top ? RUNGS[top][2] : 'green');
        });
        k.ui.click('burst', () => {
          k.finishBuild();
          drawLadder([0, ...budgetRungs()]);
          land(rungs[0], 'blue', 14);
          k.readout('PER-TENANT RATE LIMIT', '429', 'WITH Retry-After', 'blue');
        });
        k.ui.click('spike', () => {
          k.finishBuild();
          drawLadder([4]);
          land(rungs[4], 'rose', 18);
          k.readout('ANOMALY · Z-SCORE > 4', 'PAUSE + PAGE', 'LIKELY AN AGENT LOOP, ABUSE OR A BUG', 'rose');
        });
      },
      enter() {
        cheap = false;
        used = 50;
      },
      build(t) {
        st.show(t, 'fin', P_FIN);
        t.add(() => {
          drawLadder([]);
          drawFin();
        }, 1.6);
        t.add(() => {
          cheap = true;
          k.ui.mark('model', 'cheap');
          drawFin();
        }, 4.2);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      lv = 0;
      th = 0.95;
      rule = false;
      mode = 'bp';
      cheap = false;
      used = 50;
    },
  };
}

const script: TopicScript = {
  marks: ['Cost levers', 'Semantic cache', 'Prompt caching', 'LLM FinOps'],
  label:
    'A 3D model of LLM cost optimization on a plinth: a router splitting traffic between a premium car and a small car beside a shrinking monthly cost tower and the baseline; a semantic cache with an exact cache, an embedder and a threshold ring round a cached question; a prompt laid out as blocks with a cache breakpoint, a provider KV cache and ten questions; and a FinOps budget staircase beside two all-in cost towers',
  titleBlock: { title: 'COST & CACHING · THE TAXI METER', drawing: 'DRAWING C.01 · GENAI.LEARN', scale: '1 PACKET = 1 REQUEST · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
