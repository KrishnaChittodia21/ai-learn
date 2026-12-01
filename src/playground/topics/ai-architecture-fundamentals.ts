// AI Architecture Fundamentals playground: "The AI office", one station per Learn section on one plinth.
// 1 a support question walks the six concerns ringed around a stateless model, 2 a request descends a four-floor
// layer tower beside a cross-cutting platform column, 3 accuracy towers climb toward a 95% goal plate as compound
// components are added, 4 a team's call passes the gateway's checkpoints to a provider (or a cheaper model past budget).
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_LAYER: Pose = { az: -0.32, el: 0.5, zoom: 0.8, fx: 0, fy: 0, cy: 470 };
const P_COMP: Pose = { az: -0.12, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_GW: Pose = { az: -0.14, el: 0.64, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE AI OFFICE · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 600, onDone?: () => void) => m.send(stops.map((s) => (Array.isArray(s) ? s : R(s))), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · the anatomy: six concerns around a stateless model ================= */
  const user = m.box({ x: -490, y: 150, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'THE USER asks: “Can I return a laptop after 40 days?”' });
  const model = m.prism({ x: -40, y: -10, base: cyl(54), h: 60, tone: 'mag', glass: 0.35, look: 'none', label: 'MODEL', sub: 'STATELESS: TEXT IN, TEXT OUT', labelAt: 'front', spec: 'THE MODEL is a stateless function: text in, text out. It owns language; your code owns state, permissions, data freshness and correctness checks.' });
  const C = (label: string, sub: string, x: number, y: number, tone: Color, spec: string, front = false) =>
    m.box({ x, y, w: 120, d: 70, h: 30, tone, look: 'none', label, sub, labelAt: front ? 'front' : 'top', spec });
  const exp = C('EXPERIENCE', 'UI · AUTH · FEEDBACK', -320, 150, 'blue', 'EXPERIENCE: chat / stream UI, auth, feedback buttons (React, SSE, WebSockets).', true);
  const orch = C('ORCHESTRATION', 'PROMPT · TOOL LOOP · STATE', -320, -120, 'amber', 'ORCHESTRATION: prompt assembly, tool loop, state (LangGraph, plain TS, workflow engine).');
  const ctx = C('CONTEXT', 'RETRIEVAL · MEMORY · TOOLS', -40, -220, 'cyan', 'CONTEXT: retrieval, memory, tool results (pgvector, Qdrant, Redis).');
  const access = C('MODEL ACCESS', 'CALL · RETRIES · FALLBACK', 250, -120, 'mag', 'MODEL ACCESS: provider call, retries, fallback (gateway, SDKs).');
  const guard = C('GUARDRAILS', 'VALIDATION · PII · POLICY', 250, 150, 'rose', 'GUARDRAILS: input / output validation, PII, policy (classifiers, Zod schemas).', true);
  const ops = C('OPS', 'TRACES · COST · EVALS', -40, 210, 'green', 'OPS: traces, cost, evals, prompt versions (OpenTelemetry, Langfuse, CI evals).', true);
  const cfg = m.box({ x: -500, y: -120, w: 64, d: 56, h: 30, look: 'doc', label: 'VERSIONED CONFIG', sub: 'support-answer@v14', labelAt: 'front', spec: 'EXTERNALISE WHAT CHANGES: prompt templates, model ids, temperature and retrieval k live in versioned config, so you roll forward and back without a deploy.' });
  st.add('anat', [user, model, exp, orch, ctx, access, guard, ops, cfg]);
  type Owner = 'none' | 'context' | 'guardrails' | 'ops';
  const OWNED: Record<Exclude<Owner, 'none'>, Prism> = { context: ctx, guardrails: guard, ops };
  let unowned: Owner = 'none';
  let external = true;
  // the request, hop by hop: [from, to, readout on arrival]
  type Hop = [Prism, Prism, [string, string, string] | null];
  const HOPS: Hop[] = [
    [user, exp, ['1 · EXPERIENCE', 'SSE STREAM OPENED', 'USER ID + TENANT FROM JWT · TRACE ID t-91f']],
    [exp, orch, ['2 · ORCHESTRATION', 'support-answer@v14', 'PROMPT LOADED FROM CONFIG']],
    [orch, ctx, ['3 · CONTEXT', '5 CHUNKS · 2,100 TOKENS', 'returns-policy-2026.pdf · ORDER HISTORY: BOUGHT 52 DAYS AGO']],
    [ctx, orch, null],
    [orch, access, ['4 · MODEL ACCESS', '2,600 IN + 180 OUT', 'TTFT 420 MS · TOTAL 2.1 S']],
    [access, model, null],
    [model, access, null],
    [access, guard, ['5 · GUARDRAILS', 'SCHEMA CHECK PASSES', 'CITATION [returns-policy section 3] PRESENT']],
    [guard, ops, ['6 · OPS', '$0.004 (ILLUSTRATIVE)', 'TRACE: RETRIEVAL 140 MS · MODEL 2.1 S']],
    [ops, exp, null],
    [exp, user, null],
  ];
  function ask(t: gsap.core.Timeline, at: number) {
    const dead = unowned === 'none' ? null : OWNED[unowned];
    t.add(() => {
      [ctx, guard, ops].forEach((o) => m.tone(o, o === dead ? 'grey' : o === ctx ? 'cyan' : o === guard ? 'rose' : 'green'));
      m.toggle(external, cfg);
    }, at);
    for (let i = 0; i < HOPS.length; i++) {
      const [a, b, say] = HOPS[i];
      const fail = b === dead;
      t.add(() => {
        route([a, b], fail ? 'rose' : i === HOPS.length - 1 ? 'green' : 'amber', 600, () => {
          land(b, fail ? 'rose' : 'amber', fail ? 18 : 8);
          if (fail) return k.readout('NO OWNER', `${unowned.toUpperCase()} FAILS FIRST`, 'A CONCERN WITH NO OWNER FAILS IN PRODUCTION FIRST', 'rose');
          if (b === orch && i === 1 && !external) return k.readout('2 · ORCHESTRATION', 'PROMPT IN CODE', 'CHANGING IT MEANS A DEPLOY · NO ROLL BACK BY CONFIG', 'amber');
          if (say) k.readout(...say);
          if (b === user) {
            k.readout('ANSWER', '30-DAY WINDOW · 52 DAYS', 'YOU CAN REQUEST A WARRANTY REPAIR INSTEAD', 'green');
            m.tag(user.x + 30, user.y, 90, '“No — laptops have a 30-day window; you are at 52 days.”', 'green');
          }
        });
        if (b === orch && i === 1 && external) route([cfg, orch], 'cyan', 600);
      }, at + 0.4 + i * 0.75);
      if (fail) break;
    }
  }

  /* ================= 2 · layers: a building, downward calls only ================= */
  const TX = -170;
  const FLOORS: [string, string, Color, string][] = [
    ['4 · MODEL', 'GATEWAY · ROUTING · FALLBACKS', 'mag', 'LAYER 4 · MODEL: gateway, routing, fallbacks, self-hosted and API models. Contract: OpenAI-compatible /chat/completions.'],
    ['3 · KNOWLEDGE', 'search(q, user, filters)', 'cyan', 'LAYER 3 · KNOWLEDGE / RETRIEVAL: ingestion, indexes, ACL filters, memory, tools / MCP. Contract: search(q, user, filters).'],
    ['2 · ORCHESTRATION', 'run(task, ctx)', 'amber', 'LAYER 2 · ORCHESTRATION: workflows, agents, prompt templates, tool loop. Contract: run(task, ctx).'],
    ['1 · EXPERIENCE', 'USER INTENT + IDENTITY', 'blue', 'LAYER 1 · EXPERIENCE: chat UI, copilots in apps, APIs, Slack bots. Contract: user intent + identity.'],
  ];
  const FZ = (i: number) => i * 62;
  const slabs = FLOORS.map(([label, sub, tone, spec], i) => m.box({ x: TX, y: 0, z0: FZ(i), w: 360, d: 220, h: 26, tone, glass: 0.55, look: 'none', label, sub, labelAt: 'side', spec }));
  const platform = m.box({ x: TX - 250, y: 0, w: 60, d: 220, h: FZ(3) + 26, tone: 'green', glass: 0.5, look: 'none', label: '5 · PLATFORM', sub: 'CROSS-CUTTING', spec: 'LAYER 5 · PLATFORM / OPS / GOVERNANCE: identity, secrets, observability, evals, cost, policy, audit. Enforced in the gateway and retrieval APIs so no team can skip it.' });
  const FEAT = ['SUPPORT CHAT', 'ANALYST COPILOT', 'DOCUMENT SUMMARISER'];
  const feats = FEAT.map((f, i) => m.box({ x: TX - 110 + i * 110, y: -40, z0: FZ(3) + 26, w: 56, d: 56, h: 24, tone: 'blue', look: 'none', spec: `FEATURE ${i + 1} OF 3: ${f}, on the experience floor.` }));
  const lUser = m.box({ x: -490, y: 160, w: 56, d: 56, h: 30, look: 'person', label: 'END USER', labelAt: 'front', spec: 'THE END USER: their identity flows through every layer, so retrieval filters by their ACLs, not the service account’s.' });
  const shared = m.prism({ x: 380, y: 60, base: cyl(56), h: 50, tone: 'cyan', look: 'db', label: 'ONE RETRIEVAL SERVICE', sub: '25 GB · ACL-FILTERED', labelAt: 'front', spec: 'WITH LAYERS: one retrieval service (25 GB, ACL-filtered), one gateway with per-team virtual keys and PII redaction, one trace store.' });
  const copies = [-150, 0, 150].map((y, i) => m.prism({ x: 400, y, base: cyl(42), h: 40, tone: 'rose', look: 'db', label: i === 2 ? '3 × 25 GB' : undefined, sub: i === 2 ? 'EACH TEAM ITS OWN COPY' : undefined, labelAt: 'front', spec: `WITHOUT LAYERS: team ${i + 1} embeds the docs itself (4M chunks ≈ 25 GB), uses its own OpenAI key and logs nothing centrally.` }));
  st.add('layers', [...slabs, platform, ...feats, lUser, shared, ...copies]);
  let layered = true;
  let selfHosted = false;
  const roofOf = (i: number, dx: number): Way => [TX + dx, 30, FZ(i) + 31, 1];
  function setLayered(on: boolean, animate: boolean) {
    layered = on;
    if (animate) {
      m.toggle(on, shared, platform);
      m.toggle(!on, ...copies);
    } else {
      m.set(on, shared, platform);
      m.set(!on, ...copies);
    }
    k.readout(
      on ? 'WITH LAYERS' : 'WITHOUT LAYERS',
      on ? 'AUDIT = ONE QUERY' : 'AUDIT: NOBODY CAN ANSWER',
      on ? 'ONE QUERY OVER GATEWAY LOGS' : '“WHICH FEATURES SENT ACCOUNT NUMBERS TO A PROVIDER?”',
      on ? 'green' : 'rose',
    );
  }
  function setModel(sh: boolean) {
    selfHosted = sh;
    m.setLabel(slabs[0], '4 · MODEL', sh ? 'ROUTING RULE → SELF-HOSTED 8B' : 'GATEWAY · ROUTING · FALLBACKS');
    m.tone(slabs[0], sh ? 'green' : 'mag');
  }
  function descend(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      m.clear();
      k.readout('DOWNWARD CALLS ONLY', 'INTENT + IDENTITY', 'EACH FLOOR USES ONLY THE FLOOR BELOW, THROUGH ITS CONTRACT');
      route([lUser, roofOf(3, -120), roofOf(2, -60), roofOf(1, 0)], 'amber', 520, () => {
        m.tag(TX, 30, FZ(1) + 40, 'FILTER BY THE END USER’S ACLS', 'cyan');
        route([roofOf(1, 0), roofOf(0, 60)], 'amber', 520, () => {
          if (layered) route([roofOf(0, 60), R(platform)], 'green', 520, () => land(platform, 'green'));
          route([roofOf(0, 60), roofOf(3, 140), lUser], 'green', 520, () => land(lUser, 'green', 12));
          if (selfHosted) {
            m.tag(TX, -40, FZ(3) + 70, 'NO PRODUCT CODE CHANGES', 'green');
            k.readout('SUMMARISER → SELF-HOSTED 8B', '~$9K → ~$2K / MONTH', 'A ROUTING-RULE CHANGE IN LAYER 4 (ILLUSTRATIVE)', 'green');
          } else k.readout('UPWARD', 'EVENTS OR CALLBACKS', layered ? 'THE GATEWAY LOGS THE CALL IN THE PLATFORM LAYER' : 'NO CENTRAL LOG: EACH TEAM ITS OWN KEY', layered ? 'green' : 'rose');
        });
      });
    }, at);
  }

  /* ================= 3 · compound AI: accuracy towers and a goal plate ================= */
  const ACC = [86, 89, 93, 95.4];
  const AH = (a: number) => (a - 80) * 12;
  const VX = [-330, -170, -10, 150];
  const VER = ['SINGLE CALL', 'V1', 'V2', 'V3'];
  const towers = ACC.map((a, i) => m.box({ x: VX[i], y: -170, w: 80, d: 80, h: AH(a), tone: 'grey', look: 'none', label: `${a}%`, sub: VER[i], spec: `${VER[i]}: ${a}% field accuracy on 500 labelled contracts.` }));
  const goal = m.box({ x: -90, y: -170, z0: AH(95), w: 620, d: 130, h: 2, tone: 'green', glass: 0.2, shadow: false, look: 'none', label: 'GOAL 95%', labelAt: 'side', spec: 'THE GOAL: 95% field accuracy on 500 labelled contracts.' });
  const contract = m.box({ x: -490, y: 130, w: 64, d: 56, h: 30, look: 'doc', label: 'CONTRACT', labelAt: 'front', spec: 'A CONTRACT: clause extraction. Retrieval cuts the input from 30K to 4K tokens.' });
  const P = (label: string, x: number, tone: Color, spec: string) => m.box({ x, y: 130, w: 110, d: 70, h: 30, tone, look: 'none', label, labelAt: 'front', spec });
  const frontier = P('FRONTIER MODEL', -150, 'mag', 'ONE FRONTIER CALL does everything: 86%, $0.06 per contract (illustrative).');
  const retr = P('RETRIEVE 3', -320, 'cyan', 'RETRIEVE the 3 relevant sections: input drops from 30K to 4K tokens.');
  const mid = P('MID-SIZE MODEL', -150, 'mag', 'A MID-SIZE MODEL extracts the fields from the 4K tokens.');
  const schema = P('SCHEMA CHECK', 20, 'amber', 'A SCHEMA VALIDATOR, with one repair retry.');
  const rule = P('RULE CHECK', 190, 'amber', 'A RULE CHECK: “termination date must be after start date”, with one repair retry.');
  const vote = m.prism({ x: 360, y: 130, base: hex(46), h: 34, tone: 'green', look: 'none', label: 'SAMPLE 3 · VOTE', labelAt: 'front', spec: 'ON LOW-CONFIDENCE FIELDS: sample 3 extractions and majority-vote.' });
  const fields = m.box({ x: 500, y: 130, w: 60, d: 60, h: 20, tone: 'blue', look: 'none', spec: 'THE EXTRACTED FIELDS. Each failure can be attributed to a component.' });
  const STAGES: Prism[][] = [[frontier], [retr, mid], [retr, mid, schema, rule], [retr, mid, schema, rule, vote]];
  const VAR = [frontier, retr, mid, schema, rule, vote];
  st.add('comp', [...towers, goal, contract, ...VAR, fields]);
  let ver = 0;
  const RO: [string, string, string][] = [
    ['SINGLE FRONTIER CALL', '86% · $0.06 / CONTRACT', 'ILLUSTRATIVE PRICE · GOAL 95%'],
    ['V1 · RETRIEVE + MID-SIZE MODEL', '89% · $0.012', 'INPUT CUT FROM 30K TO 4K TOKENS'],
    ['V2 · + SCHEMA VALIDATOR + RULE CHECK', '93%', 'ONE REPAIR RETRY'],
    ['V3 · SAMPLE 3 + MAJORITY VOTE', '95.4% · $0.017', 'MORE ACCURATE AND ~3.5× CHEAPER THAN THE SINGLE CALL'],
  ];
  function setVer(v: number) {
    ver = v;
    const on = STAGES[v];
    m.toggle(false, ...VAR.filter((o) => !on.includes(o)));
    m.toggle(true, ...on);
    towers.forEach((o, i) => m.tone(o, i > v ? 'grey' : i < v ? 'cyan' : ACC[i] >= 95 ? 'green' : 'amber'));
    clock.to(towers, { lift: 0, duration: 0.3 });
    clock.to(towers[v], { lift: 10, duration: 0.3 });
    k.readout(...RO[v], v === 3 ? 'green' : undefined);
    k.ui.set('ver', v);
  }
  function runContract() {
    const lane = STAGES[ver];
    m.clear();
    route([contract, ...lane.filter((o) => o !== vote)], 'amber', 600, () => {
      if (ver === 2) m.tag(rule.x, rule.y, 70, 'ONE REPAIR RETRY', 'amber');
      if (ver === 3) {
        [-1, 0, 1].forEach((d) => route([R(rule), [vote.x, vote.y + d * 26, 40, 1]], 'cyan', 500));
        clock.call(0.7, () => route([vote, fields, towers[3]], 'green', 600, () => land(towers[3], 'green', 16)));
        return;
      }
      route([lane[lane.length - 1], fields, towers[ver]], ver === 0 ? 'mag' : 'amber', 600, () => land(towers[ver], 'amber', 12));
    });
  }

  /* ================= 4 · the LLM gateway: one governed front door ================= */
  const team = m.box({ x: -490, y: 0, w: 56, d: 56, h: 30, look: 'people', label: 'TEAM SEARCH-UX', labelAt: 'front', spec: 'TEAM “search-ux” calls model: default-chat with virtual key sk-team-search-… (one of 200 internal teams).' });
  const gw = m.box({ x: -40, y: 0, w: 600, d: 170, h: 10, tone: 'blue', glass: 0.5, look: 'none', label: 'LLM GATEWAY', sub: 'STATELESS · ONE OPENAI-COMPATIBLE API', labelAt: 'front', spec: 'THE GATEWAY: a reverse proxy in front of OpenAI, Anthropic, Bedrock, Vertex and self-hosted vLLM. Stateless and horizontally scaled; overhead under ~10–20 ms p99.' });
  const G = (label: string, x: number, tone: Color, spec: string) => m.prism({ x, y: 0, z0: 10, base: hex(38), h: 30, tone, look: 'none', label, spec });
  const auth = G('AUTH', -270, 'blue', 'AUTH: virtual keys per team / app mapped to real provider keys (never shipped to clients).');
  const quota = G('QUOTA', -120, 'amber', 'QUOTAS: requests/min, tokens/min, $ budgets per key / team, with alerts.');
  const safety = G('SAFETY', 30, 'rose', 'SAFETY: PII redaction, prompt-injection and content filters, allow-listed models. Safety checks fail closed.');
  const routing = G('ROUTING', 180, 'mag', 'ROUTING: logical aliases (default-chat) → provider / model; weighted, latency- or cost-based.');
  const primary = m.prism({ x: 430, y: -130, base: cyl(48), h: 44, tone: 'cyan', look: 'server', label: 'PRIMARY PROVIDER', spec: 'THE PRIMARY PROVIDER behind the default-chat alias.' });
  const cheap = m.prism({ x: 430, y: 140, base: cyl(40), h: 34, tone: 'green', look: 'server', label: 'CHEAPER MODEL', labelAt: 'front', spec: 'THE BUDGET-FALLBACK TARGET: a cheaper model, instead of returning 429.' });
  const log = m.prism({ x: -330, y: 200, base: cyl(40), h: 30, tone: 'green', look: 'db', label: 'CALL LOG', labelAt: 'front', spec: 'LOGGING: per-call tokens, cost, latency, metadata (team, feature, trace id). Cache and logging fail open.' });
  st.add('gw', [team, gw, auth, quota, safety, routing, primary, cheap, log]);
  let spend = 3910;
  let outage: 'none' | 'safety' | 'logging' = 'none';
  const money = (v: number) => `$${v.toLocaleString('en-US')}`;
  function call(t: gsap.core.Timeline, at: number) {
    const over = spend > 4000;
    t.add(() => {
      m.tone(safety, outage === 'safety' ? 'grey' : 'rose');
      m.tone(log, outage === 'logging' ? 'grey' : 'green');
      route([team, auth], 'amber', 600, () => {
        land(auth, 'blue');
        k.readout('AUTH · sk-team-search-…', 'TEAM search-ux', `BUDGET $4,000 · SPENT ${money(spend)}`);
      });
    }, at);
    t.add(() => route([auth, quota], 'amber', 600, () => k.readout('QUOTA', '1,850 IN + 300 OUT (EST.)', 'WITHIN THE 200K TPM LIMIT')), at + 0.9);
    t.add(
      () =>
        route([quota, safety], outage === 'safety' ? 'rose' : 'amber', 600, () => {
          if (outage === 'safety') {
            land(safety, 'rose', 18);
            k.readout('SAFETY CHECK DOWN', 'FAILS CLOSED', 'THE REQUEST IS BLOCKED, NOT SENT UNCHECKED', 'rose');
            return;
          }
          k.readout('SAFETY · PII SANITIZER', 'EMAIL → PLACEHOLDER', '“john.doe@acme.com” NEVER REACHES THE PROVIDER');
          route([safety, routing], 'amber', 600, () => {
            const dest = over ? cheap : primary;
            k.readout('ROUTING · default-chat', over ? 'BUDGET FALLBACK' : 'PRIMARY PROVIDER', over ? `SPENT ${money(spend)} > $4,000 → CHEAPER MODEL, NOT 429` : 'p95 LATENCY HEALTHY · NO FAILOVER', over ? 'amber' : undefined);
            route([routing, dest], over ? 'green' : 'cyan', 600, () => {
              land(dest, over ? 'green' : 'cyan');
              route([dest, team], 'green', 700, () => land(team, 'green', 12));
              if (over) route([quota, team], 'amber', 500, () => m.tag(team.x + 40, team.y, 90, 'SLACK ALERT', 'amber'));
              if (outage === 'logging') {
                k.readout('LOGGING DOWN', 'FAILS OPEN', 'THE RESPONSE STILL STREAMS BACK', 'amber');
                return;
              }
              route([routing, log], 'green', 600, () => {
                land(log, 'green');
                k.readout('LOG ROW · TRACE t-77a', '2,150 TOKENS · $0.0061', `1.3 S · ILLUSTRATIVE PRICE${over ? ' · VIA CHEAPER MODEL' : ''}`, 'green');
              });
            });
          });
        }),
      at + 1.8,
    );
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'The anatomy of a production LLM app: six concerns around a stateless model',
      body: '<p>An LLM is a brilliant contractor who forgets everything between visits; the <b>architecture</b> is the office around them. A production request flows through six concerns: <b>experience</b>, <b>orchestration</b>, <b>context</b>, <b>model access</b>, <b>guardrails</b> and <b>ops</b>. The model is a <b>stateless function</b>; everything that makes the product reliable lives around it.</p><p>“Can I return a laptop after 40 days?” Trace t-91f loads <code>support-answer@v14</code>, retrieves 5 chunks (2,100 tokens), spends 2,600 + 180 tokens (TTFT 420 ms), passes the schema check and costs $0.004 (illustrative). Two rules: <b>externalise what changes</b> into versioned config, and <b>make every step observable</b>.</p>',
      try: () =>
        seg('own', 'Concern with no owner', [['none', 'All owned'], ['context', 'Context'], ['guardrails', 'Guardrails'], ['ops', 'Ops']], unowned) +
        toggle('cfg', 'Prompt in versioned config', external) +
        `<div class="pg-row">${button('ask', 'Ask the question', 'primary')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          k.rerun('anat', (t) => ask(t, 0));
        };
        k.ui.seg('own', (v) => {
          unowned = v as Owner;
          go();
        });
        k.ui.toggle('cfg', (on) => {
          external = on;
          go();
        });
        k.ui.click('ask', go);
      },
      enter() {
        unowned = 'none';
        external = true;
      },
      build(t) {
        st.show(t, 'anat', HOME, true);
        ask(t, 2.4);
      },
    },
    {
      title: 'Layered architecture: floors that only call the floor below',
      body: '<p>A layered architecture is a building: tenants never touch the plumbing, and each floor uses only the floor below through well-defined pipes. Five layers: <b>experience</b>, <b>orchestration</b>, <b>knowledge / retrieval</b>, <b>model</b>, and a cross-cutting <b>platform / ops / governance</b> layer. Downward calls only; <b>identity flows through every layer</b> so retrieval filters by the end user’s ACLs.</p><p>A bank with 3 AI features: without layers, 3 copies of 4M chunks (≈ 3 × 25 GB), separate keys, no central logs. With layers, one retrieval service, one gateway, one trace store; moving the summariser to a self-hosted 8B model is a routing-rule change: ~$9K → ~$2K/month (illustrative).</p>',
      try: () =>
        toggle('lay', 'Shared layers (retrieval, gateway, trace store)', layered) +
        seg('mdl', 'Summariser model', [['frontier', 'Frontier model'], ['8b', 'Self-hosted 8B']], selfHosted ? '8b' : 'frontier') +
        `<div class="pg-row">${button('req', 'Send a request down', 'primary')}</div>`,
      onTry() {
        k.ui.toggle('lay', (on) => {
          k.finishBuild();
          m.clear();
          setLayered(on, true);
        });
        k.ui.seg('mdl', (v) => {
          k.finishBuild();
          setModel(v === '8b');
          k.rerun('layers', (t) => descend(t, 0));
        });
        k.ui.click('req', () => {
          k.finishBuild();
          k.rerun('layers', (t) => descend(t, 0));
        });
      },
      enter() {
        layered = true;
        setModel(false);
      },
      build(t) {
        st.show(t, 'layers', P_LAYER);
        m.lower(t, 1.2, ...copies);
        t.add(() => setLayered(true, false), 2);
        descend(t, 2.4);
      },
    },
    {
      title: 'Compound AI systems: a team instead of a soloist',
      body: '<p>A compound AI system combines several model calls, retrievers, tools and checkers that each do one job well (Berkeley BAIR, 2024). Sampling + a verifier is often cheaper than a bigger model; retrieval brings fresh, private data; a checker is easier to audit than weights. Add <b>one component at a time</b>, justified by evals.</p><p>Contract-clause extraction, goal 95% on 500 labelled contracts: a single frontier call scores 86% at $0.06; v1 retrieves 3 sections (30K → 4K tokens) for a mid-size model: 89%, $0.012; v2 adds a schema validator and a rule check with one repair retry: 93%; v3 samples 3 on low-confidence fields and votes: <b>95.4%</b>, $0.017, ~3.5× cheaper.</p>',
      try: () => slider('ver', 'Components added', 0, 3, ver, '') + `<div class="pg-row">${button('run', 'Extract a contract', 'primary')}</div>`,
      onTry() {
        k.ui.bind(
          'ver',
          '',
          (v) => {
            k.finishBuild();
            m.clear();
            setVer(v);
          },
          (v) => VER[v],
        );
        k.ui.click('run', () => {
          k.finishBuild();
          runContract();
        });
      },
      enter() {
        ver = 0;
      },
      build(t) {
        st.show(t, 'comp', P_COMP);
        m.lower(t, 1.2, retr, mid, schema, rule, vote);
        [0, 1, 2, 3].forEach((v) =>
          t.add(() => {
            setVer(v);
            clock.call(0.9, runContract);
          }, 2 + v * 3.2),
        );
      },
    },
    {
      title: 'The LLM gateway: one governed front door to every model',
      body: '<p>An LLM gateway is airport security plus air-traffic control for model calls: one checkpoint verifies who you are, how much you may spend, where the request should fly, and records the trip. It handles <b>auth</b>, <b>quotas</b>, <b>routing</b>, <b>reliability</b>, <b>caching</b>, <b>safety</b> and <b>logging</b> (LiteLLM Proxy, Portkey, Kong AI Gateway). Safety checks <b>fail closed</b>; cache and logging <b>fail open</b>.</p><p>Team search-ux (budget $4,000, spent $3,910) calls <code>default-chat</code>: 1,850 + 300 tokens within 200K TPM, the PII sanitizer replaces an email, the alias routes to the primary provider, and the log row reads 2,150 tokens, $0.0061, 1.3 s. Past $4,000 the budget-fallback rule reroutes to a cheaper model instead of a 429, with a Slack alert.</p>',
      try: () =>
        slider('spend', 'Team spend this month', 3910, 4010, spend, '') +
        seg('out', 'Outage', [['none', 'None'], ['safety', 'Safety check'], ['logging', 'Logging']], outage) +
        `<div class="pg-row">${button('call', 'Call default-chat', 'primary')}</div>`,
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          k.rerun('gw', (t) => call(t, 0));
        };
        k.ui.bind('spend', '', (v) => (spend = v), money);
        k.ui.el('spend').addEventListener('change', go);
        k.ui.seg('out', (v) => {
          outage = v as typeof outage;
          go();
        });
        k.ui.click('call', go);
      },
      enter() {
        spend = 3910;
        outage = 'none';
      },
      build(t) {
        st.show(t, 'gw', P_GW);
        call(t, 1.8);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      unowned = 'none';
      external = true;
      layered = true;
      setModel(false);
      ver = 0;
      spend = 3910;
      outage = 'none';
    },
  };
}

const script: TopicScript = {
  marks: ['App anatomy', 'Layers', 'Compound AI', 'LLM gateway'],
  label:
    'A 3D model of AI application architecture on a plinth: six concerns ringed around a stateless model that a support question walks through; a four-floor layer tower beside a cross-cutting platform column with shared or duplicated vector stores; accuracy towers rising toward a 95% goal plate as compound components are added; and an LLM gateway whose auth, quota, safety and routing checkpoints send a team’s call to a primary provider or a cheaper model',
  titleBlock: { title: 'AI ARCHITECTURE · THE AI OFFICE', drawing: 'DRAWING A.01 · GENAI.LEARN', scale: '1 PACKET = 1 REQUEST · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
