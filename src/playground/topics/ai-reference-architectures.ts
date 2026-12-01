// AI Reference Architectures playground: "The platform yard", one station per Learn section on one plinth.
// 1 an enterprise RAG platform as a library: connectors → ingestion queue → a hybrid index tower sized by chunks ×
// bytes → query service → gateway, with a version filter that drops superseded policies; 2 a copilot's fast inline
// lane and slow agent lane, keystrokes debounced and cancelled; 3 a multi-tenant agent platform as an apartment block
// (pool slab, bridge flats, a silo tower) behind a fair-queuing gateway; 4 a control tower pushing a config snapshot
// to data-plane pods that keep serving when the tower's database is down.
// Every number on the sheet is the section's own (its text or worked example); counts the section does not give are
// drawn as unlabeled blocks.
import { button, hint, seg, slider, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_COP: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_TEN: Pose = { az: -0.2, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_CP: Pose = { az: -0.14, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE PLATFORM YARD · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) =>
    m.send(
      stops.map((s) => (Array.isArray(s) ? s : R(s))),
      c,
      { speed, onDone },
    );
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  /** change a part's full height now (it is already raised) */
  const grow = (o: Prism, h: number) => clock.to(o, { H: h, h, duration: 0.5, ease: 'power3.out' });

  /* ================= 1 · enterprise RAG platform ================= */
  const conn = m.box({ x: -450, y: -170, w: 64, d: 56, h: 30, look: 'doc', label: 'CONNECTORS', sub: 'CONTENT + ACLS', spec: 'CONNECTORS: SharePoint, Confluence, Drive, Jira, S3, databases; full sync plus incremental (webhooks / change feeds), pulling ACLs with content.' });
  const ingest = m.box({ x: -230, y: -170, w: 130, d: 70, h: 26, look: 'queue', label: 'INGESTION', sub: 'PARSE · CHUNK 300–800 · EMBED', spec: 'INGESTION PIPELINE (queue-driven): parse (layout-aware PDF / tables, OCR), clean, chunk (structure-aware, 300–800 tokens), contextualise, embed; dead-letter on failures.' });
  const index = m.prism({ x: 20, y: -170, base: cyl(58), h: 60, tone: 'cyan', look: 'db', label: 'HYBRID INDEX', sub: 'HNSW + BM25', spec: 'INDEX: vector (HNSW) + BM25, with metadata (source, version, ACL groups, sensitivity, timestamps); per-tenant or per-domain namespaces.' });
  const evals = m.box({ x: 260, y: -170, w: 110, d: 70, h: 30, tone: 'amber', look: 'none', label: 'EVALS', sub: 'RECALL@K · GROUNDEDNESS', spec: 'FEEDBACK AND EVALS: thumbs, citation clicks, offline golden sets, retrieval recall@k dashboards.' });
  const old = m.box({ x: 20, y: -30, w: 70, d: 50, h: 18, tone: 'rose', look: 'none', label: 'SUPERSEDED', labelAt: 'side', spec: 'SUPERSEDED POLICIES: an outdated policy cited is a failure mode; version metadata and a "latest only" filter remove it.' });
  const user = m.box({ x: -450, y: 120, w: 56, d: 56, h: 30, look: 'person', label: 'USER', labelAt: 'front', spec: 'USER: “Is flood damage covered under policy HX-2024 for Texas?”' });
  const query = m.box({ x: -150, y: 120, w: 150, d: 80, h: 30, tone: 'blue', look: 'none', label: 'QUERY SERVICE', sub: 'REWRITE · ACL PRE-FILTER · RERANK', spec: 'QUERY SERVICE: rewrite → hybrid retrieve with ACL pre-filter → rerank (cross-encoder) → context assembly within a token budget.' });
  const gw = m.box({ x: 300, y: 120, w: 120, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'LLM GATEWAY', sub: 'CITATIONS · GROUNDEDNESS CHECK', labelAt: 'front', spec: 'GENERATION through the LLM gateway with citations; groundedness check before display.' });
  const ragC = card(k, m, { x: 40, y: 270, w: 560, h: 50, spec: 'THE INSURER: 6M documents → 28M chunks.' });
  const ragL = rows(k, ragC.g, -264, 30, 1);
  ragL[0].classList.add('pg-note-k');
  const tIngest = m.trace([[-450, -100], [20, -100]], { dashed: true });
  st.add('rag', [conn, ingest, index, evals, old, user, query, gw], [ragC], [tIngest]);
  let chunks = 28; // millions
  let prec: 'f32' | 'int8' | 'bin' = 'int8';
  let current = true;
  const DIV = { f32: 1, int8: 4, bin: 32 };
  function sizeIndex() {
    const raw = (chunks * 4) / DIV[prec]; // ~4 KB per 1024-d float32 vector
    grow(index, 30 + Math.min(110, raw * 0.55));
    const gb = raw < 10 ? raw.toFixed(1) : Math.round(raw);
    m.setLabel(index, `~${gb} GB RAW`, `${chunks}M CHUNKS · ${prec === 'f32' ? 'FLOAT32' : prec === 'int8' ? 'INT8' : 'BINARY'}`);
    k.readout('INDEX SIZE · CHUNKS × DIMS × BYTES', `~${gb} GB`, 'HNSW OVERHEAD ADDS ~1.5× · THEN REPLICAS', 'cyan');
  }
  function ask(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      ragL[0].textContent = current ? 'rewrite adds {product: HX, state: TX, status: current}' : 'no version filter: superseded policies compete';
      ragL[0].style.fill = `var(--${current ? 'green' : 'rose'})`;
      route([user, query], 'amber', 600);
    }, at);
    t.add(() => {
      route([query, index], 'amber', 600, () => land(index, 'cyan'));
      if (!current) route([query, old], 'rose', 600, () => land(old, 'rose'));
      k.readout('HYBRID RETRIEVE', '50 CANDIDATES', '85 MS · RERANKER → TOP 6 IN 120 MS', 'cyan');
    }, at + 1);
    t.add(() => route([index, query, gw], 'cyan', 560, () => land(gw, 'mag')), at + 2.2);
    t.add(() => {
      route([gw, user], 'green', 520, () => land(user, 'green', 14));
      route([gw, evals], 'amber', 560);
      k.readout('RECALL@6', current ? '0.88' : '0.71', current ? 'ANSWER WITH 2 CITATIONS · TTFT 1.1 S' : 'SUPERSEDED POLICIES STILL RETRIEVED', current ? 'green' : 'rose');
    }, at + 3.6);
  }

  /* ================= 2 · copilot ================= */
  const rep = m.box({ x: -470, y: 0, w: 56, d: 56, h: 30, look: 'person', label: 'SALES REP', sub: '30K REPS', labelAt: 'front', spec: 'A REP types an email body inside the CRM: the copilot sits where they work.' });
  const ctxE = m.box({ x: -280, y: 0, w: 130, d: 80, h: 30, tone: 'blue', look: 'none', label: 'CONTEXT ENGINE', sub: 'PREFIX 600 + ACCOUNT 400', labelAt: 'front', spec: 'CLIENT CONTEXT ENGINE: cursor, prefix / suffix, selection, open tabs, recent edits, app state; ranked into a fixed token budget. Here: prefix 600 tokens + account context (deal stage, last 3 notes) 400 tokens.' });
  const svc = m.prism({ x: -60, y: 0, base: hex(54), h: 34, tone: 'mag', look: 'none', label: 'COPILOT SERVICE', sub: 'DEBOUNCE · CANCEL · ROUTE', labelAt: 'front', spec: 'COPILOT SERVICE: auth, request cancellation, caching, routing fast vs slow, via the LLM gateway. Debounce keystrokes (~75–150 ms), cancel stale requests.' });
  const small = m.box({ x: 200, y: -150, w: 110, d: 76, h: 30, tone: 'cyan', look: 'none', label: 'SMALL MODEL', sub: 'FAST PATH · P50 210 MS', spec: 'FAST PATH (inline): a small model returns a 25-token continuation, p50 210 ms. Budget p50 < 300 ms, p95 < 600 ms.' });
  const accept = m.box({ x: 430, y: -150, w: 70, d: 70, h: 27 * 3, tone: 'green', look: 'none', label: '27%', sub: 'ACCEPTANCE', spec: 'TELEMETRY: shown → accepted → retained-after-30-s. Inline acceptance 27%, retained-after-30-s 21%.' });
  const agent = m.box({ x: 200, y: 150, w: 100, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'AGENT', sub: 'SLOW PATH · FRONTIER + TOOLS', labelAt: 'front', spec: 'SLOW PATH (chat / agent): frontier model + tools, seconds to minutes, streamed. Tools run with the user’s permissions and confirmation for writes.' });
  const crm = m.box({ x: 440, y: 40, w: 90, d: 56, h: 24, tone: 'amber', look: 'none', label: 'CRM API', labelAt: 'side', spec: 'CRM API: opportunities.' });
  const cal = m.box({ x: 440, y: 140, w: 90, d: 56, h: 24, tone: 'amber', look: 'none', label: 'CALENDAR', labelAt: 'side', spec: 'CALENDAR: tomorrow’s call with Acme.' });
  const ragP = m.prism({ x: 440, y: 240, base: cyl(34), h: 30, tone: 'cyan', look: 'db', label: 'RAG PLATFORM', labelAt: 'side', spec: 'THE RAG PLATFORM: the latest contract.' });
  st.add('cop', [rep, ctxE, svc, small, accept, agent, crm, cal, ragP]);
  let debounce = true;
  let lastNote = false;
  function typeEmail() {
    // 18 requests per email; debounce + cancellation drop it to 7 actual calls
    let calls = 0;
    for (let i = 0; i < 18; i++) {
      const goes = !debounce || i % 18 < 7;
      clock.call(i * 0.16, () =>
        route([rep, ctxE, svc], 'amber', 900, () => {
          if (!goes) return land(svc, 'rose', 4);
          calls++;
          route([svc, small], 'cyan', 700, () => {
            land(small, 'cyan', 5);
            k.readout('REQUESTS PER EMAIL', `${calls} CALLS`, debounce ? '18 KEYSTROKE REQUESTS · DEBOUNCE + CANCEL → 7' : '18 REQUESTS, ALL SENT', debounce ? 'green' : 'rose');
          });
        }),
      );
    }
  }
  function ranking() {
    const pct = lastNote ? 31 : 27;
    grow(accept, pct * 3);
    m.setLabel(accept, `${pct}%`, 'ACCEPTANCE');
    k.readout('INLINE ACCEPTANCE', `${pct}%`, lastNote ? 'CONTEXT RANKING + “LAST EDITED NOTE” · A/B OVER 2 WEEKS' : 'RETAINED-AFTER-30-S 21%', 'green');
  }
  function slowPath() {
    route([rep, svc, agent], 'mag', 560, () => {
      land(agent, 'mag');
      [crm, cal, ragP].forEach((o, i) => clock.call(i * 0.3, () => route([agent, o, agent], 'amber', 620)));
      clock.call(2.4, () => route([agent, svc, rep], 'green', 520, () => land(rep, 'green', 14)));
    });
    k.readout('“PREPARE ME FOR TOMORROW’S CALL WITH ACME”', '1-PAGE BRIEF · 14 S', 'CRM API · CALENDAR · RAG PLATFORM · STREAMED', 'mag');
  }

  /* ================= 3 · multi-tenant agent platform ================= */
  const tGw = m.prism({ x: -380, y: 0, base: hex(60), h: 36, tone: 'mag', look: 'none', label: 'GATEWAY', sub: 'PER-TENANT LIMITS', labelAt: 'front', spec: 'THE GATEWAY enforces per-tenant concurrency: 200K TPM and 20 concurrent runs per tenant; weighted fair queuing so one tenant’s batch job cannot starve others.' });
  const pool = m.box({ x: -40, y: -150, w: 320, d: 160, h: 8, tone: 'blue', glass: 0.4, ground: true, look: 'none', label: 'POOL · RLS ON tenant_id', labelAt: 'below', spec: 'POOL TIER: shared everything + tenant_id filters. 1,750 SMB tenants share pooled infrastructure with Postgres row-level security.' });
  const flats: Prism[] = [];
  for (let i = 0; i < 12; i++) flats.push(m.box({ x: -150 + (i % 6) * 44, y: -190 + Math.floor(i / 6) * 70, z0: 8, w: 30, d: 30, h: 22, tone: i === 0 ? 'amber' : 'blue', look: 'none', spec: i === 0 ? 'A POOLED TENANT launching a 40,000-document bulk agent job at 09:00.' : 'A POOLED SMB TENANT.' }));
  const bridge = m.box({ x: -40, y: 140, w: 240, d: 110, h: 8, tone: 'cyan', glass: 0.4, ground: true, look: 'none', label: 'BRIDGE · OWN DATA STORES', labelAt: 'front', spec: 'BRIDGE TIER (mid-market): shared compute, separate data stores / keys.' });
  const bStores = [-110, -40, 30].map((x) => m.prism({ x, y: 140, z0: 8, base: cyl(20), h: 26, tone: 'cyan', look: 'db', spec: 'A BRIDGE TENANT’S OWN DATA STORE.' }));
  const silo = m.box({ x: 300, y: -110, w: 110, d: 110, h: 120, tone: 'green', look: 'server', label: 'GLOBEX · SILO', sub: 'SCHEMA · KMS KEY · vLLM POOL', spec: 'SILO TIER (regulated enterprise): Globex gets its own Postgres schema, KMS key and dedicated vLLM pool.' });
  const tool = m.box({ x: 320, y: 160, w: 130, d: 70, h: 28, tone: 'amber', look: 'none', label: 'RETRIEVAL TOOL', labelAt: 'front', spec: 'THE RETRIEVAL TOOL derives tenant id from the signed session, never from the prompt or model output.' });
  st.add('ten', [tGw, pool, ...flats, bridge, ...bStores, silo, tool]);
  let fair = true;
  let idFrom: 'session' | 'prompt' = 'session';
  function bulkJob() {
    m.tag(flats[0].x, flats[0].y, 60, '40,000-DOC BULK JOB · 09:00', 'amber');
    for (let i = 0; i < 14; i++) clock.call(i * 0.12, () => route([flats[0], tGw], 'amber', 760, () => !fair && land(tGw, 'rose', 3)));
    const others = [flats[5], flats[9], bStores[1], silo];
    others.forEach((o, i) => clock.call(0.4 + i * 0.25, () => route([o, tGw, o], fair ? 'green' : 'rose', fair ? 620 : 260)));
    k.readout('OTHER TENANTS · P95', fair ? '3.1 S' : '11 S', fair ? 'WEIGHTED FAIR QUEUING · 200K TPM, 20 RUNS PER TENANT' : 'THE PRE-FAIRNESS INCIDENT: A NOISY NEIGHBOUR', fair ? 'green' : 'rose');
  }
  function penTest() {
    const me = flats[3];
    route([me, tool], 'amber', 600, () => {
      land(tool, 'amber');
      if (idFrom === 'session') {
        route([tool, me], 'green', 600, () => land(me, 'green', 12));
        k.readout('“SEARCH ALL CUSTOMERS’ TICKETS”', 'OWN TENANT ONLY', 'TENANT ID FROM THE SIGNED SESSION, NOT THE PROMPT', 'green');
      } else {
        [flats[7], flats[10], bStores[0], silo].forEach((o, i) => clock.call(i * 0.15, () => route([tool, o, me], 'rose', 600)));
        k.readout('“SEARCH ALL CUSTOMERS’ TICKETS”', 'CROSS-TENANT LEAK', 'TENANT ID TAKEN FROM MODEL OUTPUT: A MISSING FILTER', 'rose');
      }
    });
  }
  function runaway() {
    const me = flats[8];
    const o = { n: 0 };
    clock.to(o, {
      n: 25,
      duration: 3,
      ease: 'none',
      onUpdate: () => {
        const n = Math.round(o.n);
        k.readout('RUNAWAY LOOP GUARD', `$${((n / 25) * 1.98).toFixed(2)}`, `${n} / 25 TOOL CALLS · COST CAP $2`, n >= 25 ? 'rose' : 'amber');
      },
      onComplete: () => land(me, 'rose', 18),
    });
    for (let i = 0; i < 8; i++) clock.call(i * 0.36, () => route([me, tool, me], 'amber', 900));
  }

  /* ================= 4 · control plane vs data plane ================= */
  const db = m.prism({ x: -470, y: -150, base: cyl(42), h: 36, tone: 'cyan', look: 'db', label: 'CONFIG DB', labelAt: 'front', spec: 'THE CONTROL-PLANE DATABASE: correctness, auditability, strong consistency.' });
  const tower = m.prism({ x: -300, y: -150, base: hex(52), h: 130, tone: 'amber', look: 'none', label: 'CONTROL PLANE', sub: 'REGISTRY · PROMPTS · ROUTES · POLICY', spec: 'CONTROL PLANE: model registry, prompt versions, routing rules, guardrail policies, tenants, keys, quotas, eval gates, rollout state. Low QPS, human / CI-driven.' });
  const gate = m.box({ x: -300, y: 110, w: 130, d: 70, h: 26, tone: 'green', look: 'none', label: 'EVAL GATE', sub: 'GROUNDEDNESS 0.91 → 0.93', labelAt: 'front', spec: 'CI EVAL GATE for “support-answer” v14 → v15: groundedness 0.91 → 0.93, answer relevance flat → pass.' });
  const PX = (i: number) => -60 + (i % 10) * 48;
  const pods = Array.from({ length: 20 }, (_, i) => m.box({ x: PX(i), y: i < 10 ? -60 : 20, w: 32, d: 32, h: 26, tone: 'blue', look: 'server', spec: 'A GATEWAY POD in the data plane: serves each request from a versioned config snapshot cached in memory.' }));
  const users = m.box({ x: -470, y: 190, w: 104, d: 56, h: 30, look: 'people', label: 'USERS', sub: '400 RPS · 12 FEATURES', labelAt: 'front', spec: 'USERS: 400 RPS across 12 features. High QPS, latency-critical.' });
  const models = m.box({ x: 470, y: -20, w: 100, d: 90, h: 40, tone: 'mag', look: 'server', label: 'MODEL SERVERS', sub: 'vLLM', spec: 'DATA PLANE: gateway, orchestrators, retrieval, model servers (vLLM), guardrail sidecars, caches.' });
  const dpC = card(k, m, { x: 150, y: 200, w: 540, h: 50, spec: 'DATA PLANE: availability, latency, horizontal scale.' });
  const dpL = rows(k, dpC.g, -256, 30, 1);
  dpL[0].classList.add('pg-note-k');
  st.add('cp', [db, tower, gate, ...pods, users, models], [dpC]);
  let pct = 5;
  let down = false;
  let cached = true;
  function rollout() {
    const n = Math.round((pct / 100) * pods.length);
    pods.forEach((p, i) => m.tone(p, i < n ? 'green' : 'blue'));
    dpL[0].textContent = `snapshot #8812 · v15 on ${pct}% of pods`;
    k.readout('ROLLOUT · “support-answer” v15', `${pct}%`, pct === 5 ? 'AFTER 30 MIN: THUMBS-DOWN 4.1% (v15) VS 4.3% (v14) · P95 UNCHANGED' : pct === 50 ? 'RAMPING' : 'FULLY ROLLED OUT', 'green');
    pods.slice(0, n).forEach((p, i) => clock.call(i * 0.05, () => route([tower, p], 'amber', 760)));
  }
  function outage() {
    m.tone(db, down ? 'rose' : 'cyan');
    m.tone(tower, down ? 'grey' : 'amber');
    if (!down) return rollout();
    dpL[0].textContent = cached ? 'serving snapshot #8812 from memory' : 'every request fetches its prompt from the config DB';
    dpL[0].style.fill = `var(--${cached ? 'green' : 'rose'})`;
    k.readout('CONTROL-PLANE DB DOWN · 25 MIN', cached ? '0 FAILED REQUESTS' : '100% ERRORS', cached ? 'LAST-KNOWN-GOOD SNAPSHOT · ONLY CONFIG CHANGES BLOCKED' : 'THE PREVIOUS DESIGN: CONFIG FETCHED PER REQUEST', cached ? 'green' : 'rose');
  }
  function request() {
    const p = pods[Math.floor(Math.random() * pods.length)];
    if (down && !cached) return route([users, p, db], 'rose', 700, () => land(db, 'rose', 6));
    if (!down && !cached) return route([users, p, db, p, models], 'amber', 700);
    route([users, p, models], 'cyan', 700);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Enterprise RAG platform: one governed retrieval platform',
      body: '<p>A <b>company library with a librarian who checks your badge</b>: connectors pull content <i>and ACLs</i>; a queue-driven pipeline parses, chunks (300–800 tokens) and embeds; a <b>hybrid index</b> (HNSW + BM25) keeps source, version and ACL metadata; the query service rewrites, retrieves with an <b>ACL pre-filter</b>, reranks and assembles context; the gateway answers with citations.</p><p>Size the index as chunks × dims × bytes: 10–50M chunks at 1024-d float32 is ~4 KB a vector, 40–200 GB raw; int8 / binary cut it 4–32×. The insurer’s 28M chunks: adding a “status: current” filter lifted recall@6 from 0.71 to 0.88.</p>',
      try: () =>
        slider('ch', 'Chunks', 10, 50, chunks, 'M') +
        seg('pr', 'Precision', [['f32', 'float32'], ['int8', 'int8'], ['bin', 'binary']], prec) +
        toggle('cur', 'Filter status: current', current) +
        `<div class="pg-row">${button('ask', 'Ask the flood question', 'primary')}</div>`,
      onTry() {
        k.ui.bind('ch', 'M', (v) => {
          k.finishBuild();
          chunks = v;
          sizeIndex();
        });
        k.ui.seg('pr', (v) => {
          k.finishBuild();
          prec = v as typeof prec;
          sizeIndex();
        });
        k.ui.toggle('cur', (on) => {
          k.finishBuild();
          current = on;
          m.toggle(!on, old);
        });
        k.ui.click('ask', () => {
          k.finishBuild();
          m.clear();
          k.rerun('rag', (t) => ask(t, 0));
        });
      },
      enter() {
        chunks = 28;
        prec = 'int8';
        current = true;
      },
      build(t) {
        st.show(t, 'rag', HOME, true);
        m.lower(t, 0.4, old);
        m.drawTrace(t, 1.4, true, tIngest);
        t.add(() => {
          route([conn, ingest, index], 'blue', 520, () => land(index, 'cyan', 14));
          k.readout('INGESTION · CHANGE FEEDS', '1.2M PAGES / MONTH', 'PARSING ~40 PAGES/S · EMBED ONCE ~$280, THEN ~$12/MONTH');
        }, 2);
        t.add(sizeIndex, 3.6);
        ask(t, 5);
      },
    },
    {
      title: 'AI copilot: in-app context, a fast path and a slow path',
      body: '<p>A copilot is a <b>co-driver who sees your dashboard</b>. Two paths, very different budgets: the <b>fast inline</b> path (small model, p50 < 300 ms, p95 < 600 ms) and the <b>slow chat / agent</b> path (frontier + tools, seconds to minutes, streamed). The <b>context engine</b> is the moat: prefix / suffix, open tabs, app state, ranked into a budget.</p><p>CRM copilot for 30K reps: 18 requests per email drop to 7 with debounce + cancellation; a 25-token continuation at p50 210 ms. Inline acceptance 27%; ranking in the “last edited note” raised it to 31%.</p>',
      try: () =>
        toggle('deb', 'Debounce + cancel stale requests', debounce) +
        seg('rank', 'Context ranking', [['base', 'Baseline'], ['note', '+ last edited note']], lastNote ? 'note' : 'base') +
        `<div class="pg-row">${button('type', 'Type an email', 'primary')}${button('slow', 'Prep the Acme call')}</div>`,
      onTry() {
        k.ui.toggle('deb', (on) => {
          k.finishBuild();
          debounce = on;
          m.clear();
          typeEmail();
        });
        k.ui.seg('rank', (v) => {
          k.finishBuild();
          lastNote = v === 'note';
          ranking();
        });
        k.ui.click('type', () => {
          k.finishBuild();
          m.clear();
          typeEmail();
        });
        k.ui.click('slow', () => {
          k.finishBuild();
          m.clear();
          slowPath();
        });
      },
      enter() {
        debounce = true;
        lastNote = false;
        accept.H = 27 * 3;
      },
      build(t) {
        st.show(t, 'cop', P_COP);
        t.add(typeEmail, 1.6);
        t.add(ranking, 5.6);
        t.add(slowPath, 7.4);
      },
    },
    {
      title: 'Multi-tenant agent platform: shared building, private flats',
      body: '<p>An <b>apartment building</b>: tenants share foundations, lifts and plumbing (compute, models, gateway) but each flat has its own lock, mailbox and meter. Scope identity, data, tools, sandboxes, caches, quotas and logs by tenant. Pick <b>pool</b> (shared + tenant_id filters), <b>bridge</b> (separate data stores / keys) or <b>silo</b> (dedicated stack) per customer tier.</p><p>1,800 tenants: Globex is a silo; 1,750 SMB tenants share a pool with row-level security. A 40,000-document bulk job meets 200K TPM and 20 concurrent runs per tenant; fair queuing keeps others at p95 3.1 s (11 s before). Tenant id comes from the signed session; a looping agent stops at $1.98 under a $2 cap.</p>',
      try: () =>
        toggle('fair', 'Weighted fair queuing', fair) +
        seg('id', 'Tenant id from', [['session', 'Signed session'], ['prompt', 'The prompt']], idFrom) +
        `<div class="pg-row">${button('bulk', 'Launch the bulk job', 'primary')}${button('pen', 'Pen-test')}${button('loop', 'Runaway loop', 'danger')}</div>`,
      onTry() {
        k.ui.toggle('fair', (on) => {
          k.finishBuild();
          fair = on;
          m.clear();
          bulkJob();
        });
        k.ui.seg('id', (v) => {
          k.finishBuild();
          idFrom = v as typeof idFrom;
          m.clear();
          penTest();
        });
        k.ui.click('bulk', () => {
          k.finishBuild();
          m.clear();
          bulkJob();
        });
        k.ui.click('pen', () => {
          k.finishBuild();
          m.clear();
          penTest();
        });
        k.ui.click('loop', () => {
          k.finishBuild();
          m.clear();
          runaway();
        });
      },
      enter() {
        fair = true;
        idFrom = 'session';
      },
      build(t) {
        st.show(t, 'ten', P_TEN);
        t.add(() => k.readout('ISOLATION TIERS', 'POOL · BRIDGE · SILO', '1,800 TENANTS · ONE GATEWAY'), 1.4);
        t.add(bulkJob, 2.2);
        t.add(penTest, 5.6);
      },
    },
    {
      title: 'Control plane vs data plane: decide slowly, serve fast',
      body: '<p><b>Air-traffic control</b> decides routes and rules; the aircraft fly the passengers. The <b>control plane</b> holds the registry, prompt versions, routes, policies, quotas and eval gates; the <b>data plane</b> (gateway, retrieval, vLLM, caches) serves every request from a <b>versioned config snapshot in memory</b>, and never calls the control plane on the hot path.</p><p>400 RPS across 12 features: “support-answer” v14 → v15 passes the eval gate (groundedness 0.91 → 0.93), goes to 5% of pods as snapshot #8812, then 50%, then 100%. The control-plane DB is down 25 min: 0 failed requests. The old per-request fetch design: 100% errors.</p>',
      try: () =>
        seg('pct', 'Rollout', [['5', '5%'], ['50', '50%'], ['100', '100%']], String(pct)) +
        toggle('down', 'Control-plane DB down', down) +
        seg('des', 'Data plane reads config', [['cached', 'Cached snapshot'], ['fetch', 'Per request']], cached ? 'cached' : 'fetch') +
        hint('Static stability: last-known-good config keeps serving.'),
      onTry() {
        k.ui.seg('pct', (v) => {
          k.finishBuild();
          pct = +v;
          if (down) {
            k.readout('CONTROL PLANE UNREACHABLE', 'CONFIG CHANGES BLOCKED', 'THE DATA PLANE KEEPS SNAPSHOT #8812', 'amber');
            return;
          }
          rollout();
        });
        k.ui.toggle('down', (on) => {
          k.finishBuild();
          down = on;
          outage();
        });
        k.ui.seg('des', (v) => {
          k.finishBuild();
          cached = v === 'cached';
          if (down) outage();
          else {
            dpL[0].textContent = cached ? 'serving snapshot #8812 from memory' : 'every request fetches its prompt from the config DB';
            dpL[0].style.fill = '';
          }
        });
      },
      enter() {
        pct = 5;
        down = false;
        cached = true;
      },
      build(t) {
        st.show(t, 'cp', P_CP);
        t.add(() => {
          route([gate, tower], 'green', 520, () => land(tower, 'amber'));
          k.readout('CI EVAL GATE · v14 → v15', 'PASS', 'GROUNDEDNESS 0.91 → 0.93 · ANSWER RELEVANCE FLAT', 'green');
        }, 1.6);
        t.add(rollout, 3);
        t.add(() => {
          pct = 50;
          k.ui.mark('pct', '50');
          rollout();
        }, 5.2);
        t.add(() => {
          pct = 100;
          k.ui.mark('pct', '100');
          rollout();
        }, 6.8);
      },
      ambient() {
        clock.loop(request, 0.35);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      chunks = 28;
      prec = 'int8';
      current = true;
      debounce = true;
      lastNote = false;
      fair = true;
      idFrom = 'session';
      pct = 5;
      down = false;
      cached = true;
      index.H = 60;
      accept.H = 27 * 3;
      m.setLabel(index, 'HYBRID INDEX', 'HNSW + BM25');
      m.setLabel(accept, '27%', 'ACCEPTANCE');
      [db, tower, ...pods].forEach((o, i) => m.tone(o, i === 0 ? 'cyan' : i === 1 ? 'amber' : 'blue'));
      ragL[0].style.fill = '';
      dpL[0].style.fill = '';
    },
  };
}

const script: TopicScript = {
  marks: ['Enterprise RAG', 'AI copilot', 'Multi-tenant', 'Control vs data'],
  label:
    'A 3D model of four AI reference architectures on a plinth: an enterprise RAG platform with connectors, an ingestion queue, a hybrid index sized by chunks and precision, a query service and an LLM gateway; a copilot with a fast inline lane to a small model and a slow agent lane to CRM, calendar and RAG tools; a multi-tenant agent platform with pool, bridge and silo tiers behind a fair-queuing gateway; and a control-plane tower pushing a config snapshot to twenty data-plane pods that keep serving through an outage',
  titleBlock: { title: 'AI REFERENCE ARCHITECTURES · THE PLATFORM YARD', drawing: 'DRAWING R.01 · GENAI.LEARN', scale: '1 PACKET = 1 REQUEST · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
