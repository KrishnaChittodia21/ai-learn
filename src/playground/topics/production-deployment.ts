// Production Deployment playground: "The release yard", one station per Learn section on one plinth.
// 1 a release bundle passes a CI eval gate, then a sticky flag router sends 5% → 25% of users to the canary while an
//   online gate compares it with control: v15 rolls back at 25%, v16 passes both gates;
// 2 an AI gateway with a circuit breaker per deployment and an ordered fallback chain through the 14:02 incident, plus
//   self-hosted reranker GPU pods scaling on queue depth;
// 3 drift: reference query clusters with a PSI tower and a new far-away cluster, thumbs-down towers, and a canary
//   prompt set catching a provider alias change while production stays pinned.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.62, zoom: 0.84, fx: 0, fy: -10 };
const P_HA: Pose = { az: -0.12, el: 0.64, zoom: 0.84, fx: 0, fy: 0 };
const P_DR: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE RELEASE YARD · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const say = (els: SVGTextElement[], lines: string[], c?: Color) => {
    els.forEach((e, i) => (e.textContent = lines[i] ?? ''));
    els[0].style.fill = c ? `var(--${c})` : '';
  };
  const grow = (o: Prism, H: number) => {
    o.H = H;
    if (o.alpha > 0.01) clock.to(o, { h: H, duration: 0.6, ease: 'power2.inOut' });
  };

  /* ================= 1 · versioned releases, canaries and eval gates ================= */
  const LAYERS: [string, Color][] = [
    ['GUARDRAILS', 'rose'],
    ['INDEX', 'cyan'],
    ['TOOLS', 'green'],
    ['PARAMS', 'amber'],
    ['MODEL SNAPSHOT', 'blue'],
    ['PROMPT v15', 'mag'],
  ];
  const bundle = LAYERS.map(([n, c], i) => m.box({ x: -440, y: -150, z0: i * 18, w: 80, d: 80, h: 17, tone: c, look: 'none', label: n, labelAt: 'side', shadow: i === 0, spec: `RELEASE CONFIG · ${n}: prompt template + version, model snapshot (a dated id, not an alias), sampling params, tool schemas, retrieval index version, guardrail policy version — versioned together and stamped on every trace.` }));
  const ci = m.prism({ x: -200, y: -190, base: hex(40), h: 30, tone: 'amber', look: 'none', label: 'CI EVAL GATE', sub: '600 GOLDEN CASES', labelAt: 'front', spec: 'OFFLINE GATE in CI on every prompt / model PR: the golden set must not regress beyond a tolerance.' });
  const crowd = m.box({ x: -430, y: 70, w: 70, d: 60, h: 30, label: 'USERS', sub: 'hash(user id) → bucket', labelAt: 'front', spec: 'STICKY ASSIGNMENT: hash(user id) → bucket, so one user never flips between versions mid-conversation.' });
  const flag = m.prism({ x: 0, y: -30, base: hex(42), h: 32, tone: 'blue', look: 'server', label: 'FLAG ROUTER', sub: 'PER-TENANT / % TARGETING', labelAt: 'front', spec: 'FEATURE FLAG: per-tenant / % targeting at runtime; gradual enablement and an instant kill switch.' });
  const ctrl = m.box({ x: 220, y: -190, w: 90, d: 60, h: 36, tone: 'blue', look: 'server', label: 'v14', sub: 'CONTROL', spec: 'CONTROL: the current release, v14.' });
  const cana = m.box({ x: 220, y: 70, w: 90, d: 60, h: 36, tone: 'mag', look: 'server', label: 'v15', sub: 'CANARY', labelAt: 'front', spec: 'CANARY: the new release, compared with control on the same metrics.' });
  const share = m.box({ x: 360, y: 70, w: 50, d: 50, h: 7, tone: 'mag', look: 'none', label: '5%', sub: 'OF USERS', spec: 'CANARY SHARE: 1% → 5% → 25% → 100% with automated checks at each step.' });
  const online = m.prism({ x: 420, y: -190, base: hex(40), h: 30, tone: 'green', look: 'none', label: 'ONLINE GATE', sub: 'CANARY VS CONTROL', spec: 'ONLINE GATE: canary vs control on error rate, p95 latency, cost/request, thumbs-down and judge scores. Promote only if all pass; auto-rollback otherwise.' });
  const cdC = card(k, m, { x: 40, y: 262, w: 470, h: 64, spec: 'Prompt v15 for a support bot: shorter, adds a refund rule.' });
  const cdL = rows(k, cdC.g, -219, 28, 2, 22);
  st.add('cd', [...bundle, ci, crowd, flag, ctrl, cana, share, online], [cdC]);
  let ver: 'v15' | 'v16' = 'v15';
  let step = 0; // v15: 0 CI, 1 5%, 2 25%, 3 rolled back · v16: 0 CI, then the canary gate passes
  function drawCd() {
    m.setLabel(bundle[5], `PROMPT ${ver}`);
    m.setLabel(cana, ver, 'CANARY');
    // v16: the section says only that it passed both gates, so its canary share is drawn without a number
    const pct = ver === 'v15' ? [0, 5, 25, 0][step] : step ? 5 : 0;
    grow(share, Math.max(2, pct * 1.4));
    if (ver === 'v15' || !step) m.setLabel(share, `${pct}%`, 'OF USERS');
    else m.setLabel(share, 'CANARY', 'GATE PASSED');
    m.tone(cana, step === 3 && ver === 'v15' ? 'rose' : 'mag');
    m.tone(online, step === 3 && ver === 'v15' ? 'rose' : 'green');
    const v15: [string, string, string[]][] = [
      ['CI · 600 GOLDEN CASES', 'PASS', ['resolution 84.1% → 85.0% · JSON validity 99.8%', 'faithfulness 0.93 → 0.92 (tolerance −0.02 ✓)']],
      ['CANARY 5% · 24 H', '≈ 9,000 CONVERSATIONS', ['thumbs-down 3.9% vs 3.6% control: within noise', 'cost/request −11%, p95 latency −300 ms → promote']],
      ['CANARY 25%', 'GATE FAILS', ['escalation to human 7.0% → 9.4% (p < 0.01)', 'for the “billing” intent']],
      ['AUTOMATED ROLLBACK', 'v14 IN 40 S', ['via the flag: the refund rule made the bot', 'defer billing questions · fixed in v16']],
    ];
    const v16: [string, string, string[]][] = [
      ['CI · 600 GOLDEN CASES', 'PASS', ['v16: the billing deferral fixed', 'offline gate passes']],
      ['ONLINE CANARY GATE', 'PASS', ['canary vs control', 'online gate passes']],
      ['v16', 'PASSED BOTH GATES', ['offline CI gate and online canary gate', 'the billing deferral is fixed']],
      ['v16', 'PASSED BOTH GATES', ['offline CI gate and online canary gate', 'the billing deferral is fixed']],
    ];
    const [a, b, lines] = (ver === 'v15' ? v15 : v16)[step];
    const bad = ver === 'v15' && step >= 2;
    say(cdL, lines, bad ? 'rose' : 'green');
    k.readout(a, b, ver, bad ? 'rose' : 'green');
  }
  function flowCd() {
    if (step === 0) {
      route([bundle[5], ci], 'mag', 520, () => land(ci, 'green', 12));
      return;
    }
    const pct = ver === 'v15' ? [0, 5, 25, 0][step] : 5; // v16: a small canary slice, no share given
    for (let i = 0; i < 8; i++)
      clock.call(i * 0.2, () => {
        const toCanary = (i * 100) / 8 < pct || (pct > 0 && i === 0);
        route([crowd, flag, toCanary ? cana : ctrl], toCanary ? 'mag' : 'blue', 640, () => i === 7 && route([cana, online], step === 2 && ver === 'v15' ? 'rose' : 'green', 520, () => land(online, step === 2 && ver === 'v15' ? 'rose' : 'green', 12)));
      });
  }
  function next() {
    step = step >= 3 ? 0 : step + 1;
    drawCd();
    flowCd();
  }

  /* ================= 2 · high availability ================= */
  const hu = m.box({ x: -470, y: -60, w: 70, d: 60, h: 30, label: 'USERS', labelAt: 'front', spec: 'USER-FACING TRAFFIC with an availability SLO above ~99.5%.' });
  const gw = m.prism({ x: -300, y: -60, base: hex(46), h: 36, tone: 'amber', look: 'server', label: 'AI GATEWAY', sub: 'HEALTH WINDOWS', labelAt: 'front', spec: 'GATEWAY (LiteLLM, Portkey, Envoy AI Gateway or your own): routes each request to provider × region × model, watching error rate, 429/529 rate and p95 TTFT per deployment over a sliding window.' });
  const DEP: [string, string][] = [
    ['P1 US-EAST', 'MODEL A · PRIMARY'],
    ['P1 EU-WEST', 'SAME MODEL · +90 MS'],
    ['P2 MODEL B', 'PROMPT v15-b · 0.91'],
    ['DEGRADE', 'CACHED ANSWER'],
  ];
  const DY = (i: number) => -240 + i * 120;
  const deps = DEP.map(([n, s], i) => m.box({ x: 110, y: DY(i), w: 90, d: 60, h: i === 3 ? 20 : 34, tone: i === 3 ? 'grey' : 'blue', look: i === 3 ? 'none' : 'server', label: n, sub: s, labelAt: 'side', spec: ['PRIMARY: model A in us-east at provider P1.', 'FALLBACK 1: the same model in eu-west (P1).', 'FALLBACK 2: equivalent model B at provider P2 with prompt variant v15-b (eval 0.91 vs 0.93 on primary). Every fallback needs its own evaluated prompt and quota.', 'LAST RESORT: graceful degradation (cached answer, search results only, “try again”).'][i] }));
  const brk = DEP.map((_, i) => m.box({ x: -90, y: DY(i), w: 26, d: 26, h: 16, tone: 'green', look: 'none', shadow: false, spec: 'CIRCUIT BREAKER: closed → open after e.g. 50% errors in 30 s → half-open probes after 60 s → closed on success.' }));
  const links = DEP.map((_, i) => m.trace([[-300, -60], [-180, -60], [-180, DY(i)], [110, DY(i)]], { dashed: i > 0 }));
  const pods = Array.from({ length: 6 }, (_, i) => m.box({ x: 400 + (i % 2) * 70, y: -60 + Math.floor(i / 2) * 70, w: 50, d: 50, h: 30, tone: 'cyan', look: 'server', spec: `RERANKER GPU POD ${i + 1}: self-hosted; minReplicas ≥ 2 across zones.` }));
  const podBase = m.box({ x: 435, y: 10, w: 180, d: 230, h: 2, tone: 'cyan', glass: 0.2, shadow: false, look: 'none', label: 'RERANKER GPU PODS', sub: 'KEDA · QUEUE WAITING > 5', labelAt: 'front', spec: 'SCALE GPU SERVERS ON QUEUE DEPTH (vllm:num_requests_waiting) and KV-cache use, not CPU; cold start is minutes, so keep warm replicas.' });
  st.add('ha', [hu, gw, ...deps, ...brk, ...pods, podBase], [], links);
  let inc = 0; // 0 healthy, 1 14:02, 2 14:10
  let chain = true;
  let scaled = false;
  const W: number[][] = [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0.65, 0.35, 0],
  ];
  function drawHa() {
    brk.forEach((b, i) => m.tone(b, i === 0 && inc > 0 ? 'rose' : i === 1 && inc === 2 ? 'amber' : 'green'));
    deps.forEach((d, i) => m.tone(d, i === 0 && inc > 0 ? 'rose' : i === 3 ? 'grey' : W[inc][i] > 0 ? 'green' : 'blue'));
    pods.forEach((p, i) => m.toggle(i < 2 || scaled, p));
    if (!chain && inc > 0) k.readout('NO FALLBACK CHAIN', '~60% ERRORS', 'FOR THE 47-MINUTE INCIDENT', 'rose');
    else if (inc === 0) k.readout('HEALTHY', 'P1 US-EAST', 'BREAKERS CLOSED', 'green');
    else if (inc === 1) k.readout('14:02 · 529 ON 62% OF CALLS', 'BREAKER OPEN 14:02:30', 'TRAFFIC → EU-WEST (+90 MS)', 'amber');
    else k.readout('14:10 · EU-WEST 429s', '35% SPILLS TO P2', 'USER-VISIBLE ERRORS PEAK 1.8% FOR 30 S', 'green');
  }
  function flowHa() {
    for (let i = 0; i < 8; i++)
      clock.call(i * 0.22, () => {
        if (!chain && inc > 0) {
          const ok = i % 5 < 2;
          route([hu, gw, deps[0]], ok ? 'green' : 'rose', 640, () => !ok && land(deps[0], 'rose', 6));
          return;
        }
        const w = W[inc];
        const pick = i / 8 < w[0] ? 0 : i / 8 < w[0] + w[1] ? 1 : 2;
        route([hu, gw, brk[pick], deps[pick]], pick === 0 ? 'blue' : pick === 1 ? 'green' : 'mag', 640);
      });
  }
  function scale() {
    scaled = true;
    pods.slice(2).forEach((p, i) => clock.call(i * 0.4, () => m.toggle(true, p)));
    k.readout('RERANKER QUEUE WAITING > 5 PER POD', '2 → 6 GPU PODS', 'READY AFTER ~4 MIN · P95 < 200 MS BY 14:09', 'cyan');
  }

  /* ================= 3 · drift monitoring ================= */
  const REF: [number, number][] = [
    [-460, -220],
    [-380, -250],
    [-420, -150],
    [-330, -190],
    [-470, -80],
    [-360, -100],
    [-280, -240],
    [-290, -130],
  ];
  const refs = REF.map(([x, y], i) => m.prism({ x, y, base: cyl(13, 10), h: 16, tone: 'blue', look: 'none', shadow: false, spec: `REFERENCE CLUSTER ${i + 1} of the March queries (40 clusters in all).` }));
  const rto = m.prism({ x: -230, y: -40, base: cyl(20, 12), h: 1.2 * 6, tone: 'amber', look: 'none', label: 'RETURN-TO-OFFICE', sub: '1.2% OF TRAFFIC', labelAt: 'front', spec: 'CLUSTER “return-to-office policy”: grew from 1.2% to 9.8% of traffic.' });
  const ai = m.prism({ x: -60, y: -240, base: cyl(22, 12), h: 7 * 6, tone: 'rose', look: 'none', label: 'AI TOOL USAGE', sub: '7% · 0.42 FROM ANY CENTROID', spec: 'NEW CLUSTER: “AI tool usage policy”, 7% of traffic, 0.42 cosine distance from any reference centroid. Retrieval top-1 median 0.48 vs 0.71 overall.' });
  const PK = 300;
  const psi = m.box({ x: -130, y: 150, w: 70, d: 70, h: 0.31 * PK, tone: 'rose', look: 'none', label: 'PSI 0.31', sub: 'SIGNIFICANT', spec: 'PSI on cluster shares: < 0.1 stable, 0.1–0.25 moderate, > 0.25 significant.' });
  const band1 = m.box({ x: -130, y: 150, z0: 0.1 * PK, w: 120, d: 110, h: 1.5, tone: 'green', glass: 0.25, shadow: false, look: 'none', label: '0.1', labelAt: 'side', spec: 'PSI 0.1: below this, stable.' });
  const band2 = m.box({ x: -130, y: 150, z0: 0.25 * PK, w: 120, d: 110, h: 1.5, tone: 'amber', glass: 0.25, shadow: false, look: 'none', label: '0.25', labelAt: 'side', spec: 'PSI 0.25: above this, significant.' });
  const TD = 8;
  const tdAi = m.box({ x: 110, y: -60, w: 70, d: 70, h: 14 * TD, tone: 'rose', look: 'none', label: '14%', sub: 'AI-USAGE CLUSTER', labelAt: 'front', spec: 'OUTPUT DRIFT: thumbs-down for the AI-usage cluster.' });
  const tdAll = m.box({ x: 230, y: -60, w: 70, d: 70, h: 4 * TD, tone: 'blue', look: 'none', label: '4%', sub: 'OVERALL', labelAt: 'front', spec: 'OVERALL thumbs-down rate.' });
  const canary = m.box({ x: 260, y: -250, w: 44, d: 40, h: 28, look: 'doc', label: 'CANARY PROMPTS', sub: 'DAILY · TEMPERATURE 0', spec: 'PROVIDER DRIFT: a fixed canary prompt set run daily at temperature 0; compare judge score, length and similarity to yesterday’s answers.' });
  const alias = m.box({ x: 440, y: -250, w: 80, d: 70, h: 40, tone: 'mag', look: 'robot', label: 'PROVIDER ALIAS', sub: 'gen_ai.response.model', spec: 'THE ALIAS can resolve to a new snapshot overnight; log gen_ai.response.model and system fingerprints.' });
  const pinned = m.box({ x: 440, y: 120, w: 90, d: 60, h: 34, tone: 'blue', look: 'server', label: 'PRODUCTION', sub: 'PINNED SNAPSHOT', labelAt: 'front', spec: 'PRODUCTION pinned to the old snapshot: unaffected while the team evaluates the new one.' });
  st.add('dr', [...refs, rto, ai, psi, band1, band2, tdAi, tdAll, canary, alias, pinned]);
  let month: 'mar' | 'sep' = 'sep';
  let ingested = false;
  let pin = true;
  function drawDr() {
    const sep = month === 'sep';
    grow(rto, (sep ? 9.8 : 1.2) * 6);
    m.setLabel(rto, 'RETURN-TO-OFFICE', `${sep ? '9.8' : '1.2'}% OF TRAFFIC`);
    m.toggle(sep, ai, tdAi, psi);
    grow(tdAi, (ingested ? 5 : 14) * TD);
    m.setLabel(tdAi, ingested ? '5%' : '14%', 'AI-USAGE CLUSTER');
    m.tone(tdAi, ingested ? 'green' : 'rose');
    m.tone(ai, ingested ? 'green' : 'rose');
    if (!sep) k.readout('MARCH · REFERENCE WINDOW', '40 CLUSTERS', 'EMBEDDED QUERIES, CLUSTERED', 'blue');
    else if (ingested) k.readout('AI-USAGE POLICY INGESTED', 'THUMBS-DOWN 5%', 'PLUS 30 GOLDEN CASES FOR THE CLUSTER', 'green');
    else k.readout('SEPTEMBER · INPUT DRIFT', 'PSI 0.31', 'TOP-1 0.48 VS 0.71 · THUMBS-DOWN 14% VS 4%', 'rose');
  }
  function overnight() {
    route([canary, alias], 'amber', 520, () => {
      land(alias, 'amber', 14);
      m.tag(alias.x, alias.y + 110, 10, 'answer length +38%', 'amber');
      k.readout('CANARY SET, NEXT MORNING', 'LENGTH +38%', 'A NEW gen_ai.response.model VALUE', 'amber');
      if (pin) route([alias, pinned], 'green', 400, () => land(pinned, 'green', 10));
      else route([alias, pinned], 'rose', 400, () => land(pinned, 'rose', 14));
      clock.call(1, () => k.readout(pin ? 'PRODUCTION PINNED' : 'PRODUCTION ON THE ALIAS', pin ? 'UNAFFECTED' : 'CHANGED UNDER YOU', pin ? 'EVALUATE THE NEW SNAPSHOT BEFORE ADOPTING IT' : 'PIN SNAPSHOT OR RE-TUNE PROMPTS', pin ? 'green' : 'rose'));
    });
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Versioned releases, canaries with eval gates and feature flags',
      body: '<p>In LLM apps behaviour changes when someone edits a prompt, swaps a model snapshot, re-indexes or tweaks temperature: treat all of these as <b>releases</b>. Version the whole bundle (prompt, model snapshot, params, tools, index, guardrails), gate it <b>offline</b> in CI on the golden set and <b>online</b> as a canary (1% → 5% → 25% → 100%) against control, with sticky assignment by <code>hash(user id)</code> and auto-rollback by flag.</p><p>Prompt v15: CI on 600 cases passes. Canary 5% for 24 h (≈ 9,000 conversations): thumbs-down 3.9% vs 3.6% (noise), cost −11%, p95 −300 ms → 25%. There escalation rises 7.0% → 9.4% for “billing”: rollback to v14 in 40 s. v16 fixes it and passes both gates.</p>',
      try: () => seg('ver', 'Release', [['v15', 'Prompt v15'], ['v16', 'Prompt v16']], ver) + `<div class="pg-row">${button('next', 'Next rollout step', 'primary')}</div>`,
      onTry() {
        k.ui.seg('ver', (v) => {
          k.finishBuild();
          ver = v as typeof ver;
          step = 0;
          drawCd();
          flowCd();
        });
        k.ui.click('next', () => {
          k.finishBuild();
          next();
        });
      },
      enter() {
        ver = 'v15';
        step = 0;
        share.H = 2;
      },
      build(t) {
        st.show(t, 'cd', HOME, true);
        [0, 1, 2, 3].forEach((s, i) =>
          t.add(() => {
            step = s;
            drawCd();
            flowCd();
          }, 1.8 + i * 2.2),
        );
        t.add(() => {}, 11.8); // let the last rollout's packets land
      },
    },
    {
      title: 'High availability: gateway, circuit breakers and a fallback chain',
      body: '<p>Depending on one LLM endpoint is a shop with one supplier. A <b>gateway</b> watches error rate, 429/529 rate and p95 TTFT per deployment; a <b>circuit breaker</b> opens after e.g. 50% errors in 30 s and probes again after 60 s; an ordered <b>fallback chain</b> goes same model in another region → equivalent model at another provider (its own evaluated prompt) → smaller model → graceful degradation. Self-hosted GPUs scale on <b>queue depth</b>, keep warm replicas, and the app tier stays stateless.</p><p>14:02: P1 us-east returns 529 on 62% of calls; the breaker opens at 14:02:30 and traffic moves to eu-west (+90 ms). 14:10: eu-west 429s rise; 35% spills to P2 (prompt v15-b, 0.91 vs 0.93). Errors peak at 1.8% for 30 s instead of ~60% for 47 minutes. The reranker scales 2 → 6 GPU pods.</p>',
      try: () =>
        seg('inc', 'Incident', [['0', 'Healthy'], ['1', '14:02 us-east 529s'], ['2', '14:10 eu-west 429s']], String(inc)) +
        toggle('chain', 'Fallback chain', chain) +
        `<div class="pg-row">${button('scale', 'Reranker queue > 5 per pod')}</div>`,
      onTry() {
        k.ui.seg('inc', (v) => {
          k.finishBuild();
          inc = +v;
          drawHa();
          flowHa();
        });
        k.ui.toggle('chain', (on) => {
          k.finishBuild();
          chain = on;
          drawHa();
          flowHa();
        });
        k.ui.click('scale', () => {
          k.finishBuild();
          scale();
        });
      },
      enter() {
        inc = 0;
        chain = true;
        scaled = false;
      },
      build(t) {
        st.show(t, 'ha', P_HA);
        m.drawTrace(t, 1.2, true, ...links);
        [0, 1, 2].forEach((n, i) =>
          t.add(() => {
            inc = n;
            k.ui.mark('inc', String(n));
            drawHa();
            flowHa();
          }, 1.8 + i * 2.4),
        );
        t.add(scale, 8.6);
      },
    },
    {
      title: 'Model drift: input, output and provider',
      body: '<p>Users ask new things (<b>input drift</b>), answers slowly get worse (<b>output drift</b>), and the provider updates the model underneath you (<b>provider drift</b>). Input: cluster reference queries and compute <b>PSI</b> on cluster shares (&lt; 0.1 stable, 0.1–0.25 moderate, &gt; 0.25 significant), and watch queries far from any centroid. Output: judge scores, feedback, refusals, length by release. Provider: log served model ids and run a daily <b>canary prompt set</b>. Drift is a signal, not a verdict.</p><p>HR assistant, reference = March (40 clusters). September PSI = 0.31: return-to-office grew 1.2% → 9.8%; a new “AI tool usage” cluster (7%) sits 0.42 from any centroid, thumbs-down 14% vs 4%. Ingesting the policy + 30 golden cases: 5%. The canary set caught answer length +38% on the alias; production was pinned.</p>',
      try: () =>
        seg('mon', 'Window', [['mar', 'March (reference)'], ['sep', 'September']], month) +
        toggle('pin', 'Production pinned to a snapshot', pin) +
        `<div class="pg-row">${button('ingest', 'Ingest the AI-usage policy')}${button('night', 'Provider updates the alias', 'danger')}</div>`,
      onTry() {
        k.ui.seg('mon', (v) => {
          k.finishBuild();
          month = v as typeof month;
          drawDr();
        });
        k.ui.toggle('pin', (on) => {
          k.finishBuild();
          pin = on;
        });
        k.ui.click('ingest', () => {
          k.finishBuild();
          month = 'sep';
          k.ui.mark('mon', 'sep');
          ingested = true;
          drawDr();
          land(ai, 'green', 14);
        });
        k.ui.click('night', () => {
          k.finishBuild();
          m.clear();
          overnight();
        });
      },
      enter() {
        month = 'mar';
        ingested = false;
        pin = true;
        rto.H = 1.2 * 6;
        tdAi.H = 14 * TD;
      },
      build(t) {
        st.show(t, 'dr', P_DR);
        t.add(drawDr, 1.6);
        t.add(() => {
          month = 'sep';
          k.ui.mark('mon', 'sep');
          drawDr();
          refs.forEach((r, i) => clock.call(i * 0.05, () => land(r, 'blue', 4)));
        }, 3.4);
        t.add(overnight, 6);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      ver = 'v15';
      step = 0;
      inc = 0;
      chain = true;
      scaled = false;
      month = 'mar';
      ingested = false;
      pin = true;
    },
  };
}

const script: TopicScript = {
  marks: ['Canary + eval gates', 'High availability', 'Drift monitoring'],
  label:
    'A 3D model of production deployment on a plinth: a versioned release bundle, a CI eval gate, a sticky flag router sending a share of users to a canary beside control and an online gate; an AI gateway with circuit breakers and a fallback chain of deployments plus reranker GPU pods; and drift monitors: reference query clusters with a PSI tower, a new far cluster, thumbs-down towers, a canary prompt set, a provider alias and a pinned production server',
  titleBlock: { title: 'DEPLOYMENT · THE RELEASE YARD', drawing: 'DRAWING D.01 · GENAI.LEARN', scale: '1 PACKET = 1 REQUEST · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
