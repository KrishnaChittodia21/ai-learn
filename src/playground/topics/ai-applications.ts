// AI Applications playground: "The application floor", one station per Learn section on one plinth.
// 1 text-to-SQL: 240 tables on the floor, a schema linker lifts the four the question needs, the LLM writes SQL, an AST
// validator and a read-only warehouse stand in its way; 2 a chatbot: guard, intent router, session store, handlers
// (help-doc RAG, user-scoped tools, scripted flows) and a human to escalate to; 3 enterprise search: ACL-stamped chunks
// filtered by the caller's principals before retrieval, then rerank and a cited answer.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_BOT: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_ES: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE APPLICATION FLOOR · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const grow = (o: Prism, H: number, animate = true) => {
    o.H = H;
    if (animate) clock.to(o, { h: H, duration: 0.7, ease: 'power3.inOut' });
    else if (o.alpha > 0.5) o.h = H;
  };

  /* ================= 1 · text-to-SQL ================= */
  const schema = m.plane({ x: -500, y: -230, kind: 'floor', spec: 'THE WAREHOUSE SCHEMA: 240 tables, far too many to put in a prompt.' });
  for (let i = 0; i < 240; i++) k.mk('rect', { x: (i % 16) * 17, y: Math.floor(i / 16) * 17, width: 13, height: 13, rx: 2, fill: 'var(--pen-3)', opacity: 0.35 }, schema.g);
  txt(k, schema.g, 0, 278, '240 TABLES', 'pg-lbl-s').style.fontSize = '15px';
  const user = m.box({ x: -470, y: 200, w: 56, d: 56, h: 30, look: 'person', label: 'ANALYST', labelAt: 'front', spec: 'THE QUESTION: “Top 3 products by revenue in Germany last quarter.”' });
  const linker = m.prism({ x: -110, y: 200, base: hex(44), h: 26, tone: 'amber', look: 'none', label: 'SCHEMA LINKER', sub: 'EMBEDDINGS + VALUE INDEX', labelAt: 'front', spec: 'SCHEMA LINKING: embed table / column descriptions and match entity values to columns; the biggest accuracy lever on real databases.' });
  const TB = ['orders', 'order_items', 'products', 'customers'];
  const linked = TB.map((n, i) => m.box({ x: -210 + i * 105, y: -150, w: 70, d: 56, h: 26, tone: 'blue', look: 'none', label: n, labelAt: i % 2 ? 'front' : 'top', spec: `LINKED TABLE ${n}: names, types, FKs and sample values go into the prompt.` }));
  const llm = m.box({ x: 120, y: 200, w: 110, d: 80, h: 38, tone: 'mag', look: 'robot', label: 'LLM', sub: '{ sql, tables_used, assumptions }', labelAt: 'front', spec: 'GENERATE SQL as structured output, with the compact schema, a glossary, 3–5 few-shot pairs and the dialect.' });
  const ast = m.box({ x: 300, y: 60, w: 10, d: 200, h: 56, tone: 'green', glass: 0.3, shadow: false, look: 'none', label: 'AST VALIDATOR', sub: 'SELECT ONLY · ALLOWLIST · LIMIT', spec: 'VALIDATE: parse to an AST; allow only a single SELECT; tables in an allowlist; inject LIMIT; reject pg_sleep or dblink.' });
  const wh = m.prism({ x: 470, y: 60, base: cyl(54), h: 48, tone: 'cyan', look: 'db', label: 'WAREHOUSE', sub: 'analyst_ro · TIMEOUT · RLS', labelAt: 'front', spec: 'EXECUTE with a read-only role, statement_timeout and row-level security: DROP / UPDATE fail even if validation misses them.' });
  const ptok = m.box({ x: 470, y: -170, w: 60, d: 60, h: 20, tone: 'amber', look: 'none', label: 'PROMPT', labelAt: 'below', spec: 'PROMPT SIZE (√ scale): the whole schema vs only the linked tables.' });
  const qT = m.trace([[-470, 200], [120, 200], [120, 60], [470, 60]]);
  st.add('sql', [user, linker, ...linked, llm, ast, wh, ptok], [schema], [qT]);
  type Sql = 'select' | 'drop' | 'sleep';
  let sql: Sql = 'select';
  let samples = true;
  function askSql() {
    m.clear();
    grow(ptok, Math.sqrt(60000) * 0.5);
    m.setLabel(ptok, '~60K TOKENS');
    route([user, linker], 'amber', 560, () => {
      linked.forEach((o, i) => clock.call(i * 0.12, () => m.send([R(linker), R(o)], 'blue', { speed: 560, onDone: () => land(o, 'blue', 6) })));
      grow(ptok, Math.sqrt(1800) * 0.5);
      m.setLabel(ptok, '~1.8K TOKENS');
      k.readout('SCHEMA LINKING', '4 OF 240 TABLES', 'PROMPT ~60K → ~1.8K TOKENS', 'amber');
    });
    clock.call(1.8, () =>
      route([linker, llm], 'mag', 560, () => {
        if (sql === 'drop' || sql === 'sleep') {
          m.send([R(llm), [ast.x, ast.y + 60, 40, 1]], 'rose', {
            speed: 520,
            onDone: () => {
              m.burst(ast.x, ast.y + 60, 40, 'rose', 16);
              m.tag(ast.x, ast.y, 90, sql === 'drop' ? 'NOT A SINGLE SELECT' : 'pg_sleep REJECTED', 'rose');
              k.readout('AST VALIDATOR', 'BLOCKED', sql === 'drop' ? 'AND THE READ-ONLY ROLE WOULD STOP DROP / UPDATE ANYWAY' : 'statement_timeout + LIMIT STOP RUNAWAY QUERIES TOO', 'rose');
            },
          });
          return;
        }
        route([llm, wh], 'green', 560, () => {
          if (!samples) {
            land(wh, 'rose', 12);
            m.tag(wh.x, wh.y, 90, "c.country = 'Germany' → 0 ROWS", 'rose');
            clock.call(0.6, () => route([wh, llm], 'amber', 560, () => land(llm, 'amber', 8)));
            k.readout('REPAIR (≤ 2 TRIES)', '0 ROWS', 'SAMPLE VALUES (“country: ’DE’,’FR’,’US’”) WOULD HAVE FIXED IT', 'rose');
            return;
          }
          land(wh, 'green', 14);
          m.tag(wh.x, wh.y, 90, "c.country = 'DE' · LIMIT 3 · 140 MS", 'green');
          route([wh, user], 'green', 520);
          k.readout('SINGLE SELECT ✔ · ALLOWLIST ✔ · LIMIT ✔', 'RAN IN 140 MS', 'UNDER THE analyst_ro ROLE · SHOW THE SQL', 'green');
        });
      }),
    );
  }

  /* ================= 2 · chatbots ================= */
  const cUser = m.box({ x: -480, y: 0, w: 56, d: 56, h: 30, look: 'person', label: 'CUSTOMER', labelAt: 'front', spec: 'TURN 7 of a delivery-issue chat: “This is the third time I’m asking. Where is my parcel??”' });
  const guard = m.box({ x: -350, y: 0, w: 10, d: 140, h: 44, tone: 'rose', glass: 0.3, shadow: false, look: 'none', label: 'GUARD', sub: 'MODERATION · INJECTION', spec: 'GUARDRAILS: input moderation and injection checks, output policy checks, PII handling.' });
  const router = m.prism({ x: -190, y: 0, base: hex(46), h: 28, tone: 'amber', look: 'none', label: 'ROUTER', sub: 'INTENT + CONFIDENCE', labelAt: 'front', spec: 'THE ROUTER: a cheap classifier or small model maps the message to an intent and picks the handler, model and tools.' });
  const sess = m.prism({ x: -190, y: 200, base: cyl(50), h: 36, tone: 'cyan', look: 'db', label: 'SESSION STORE', sub: 'REDIS · SLOTS · SUMMARY · FLAGS', labelAt: 'front', spec: 'SESSION STATE (Redis / Postgres): ids, entitlements, intent, slots, turn count, escalation flags. Your code owns it; the LLM reads it. Summary every 10 turns.' });
  const H3: [string, string, Color, string][] = [
    ['HELP-DOC RAG', 'FAQ', 'blue', 'RAG OVER HELP DOCS for how-to questions.'],
    ['TOOL FLOWS', 'USER-SCOPED', 'green', 'TOOL CALLS to backend APIs with the user’s auth, not a god token.'],
    ['SCRIPTED FLOW', 'REFUND / CANCEL', 'amber', 'SCRIPTED FLOWS for regulated steps such as refunds and cancellations.'],
  ];
  const handlers = H3.map(([n, s, c, spec], i) => m.box({ x: -10 + i * 165, y: -180, w: 110, d: 70, h: 26, tone: c, look: 'none', label: n, sub: s, labelAt: 'front', spec }));
  const answer = m.box({ x: 440, y: -20, w: 100, d: 80, h: 36, tone: 'mag', look: 'robot', label: 'LLM ANSWER', labelAt: 'front', spec: 'THE LLM writes the reply from the handler’s result and the session state.' });
  const human = m.box({ x: 460, y: 190, w: 56, d: 56, h: 30, look: 'person', label: 'HUMAN AGENT', labelAt: 'front', spec: 'ESCALATION: handoff with transcript, summary, intent and slots when confidence is low, the user asks, sentiment turns negative, or the same intent fails twice.' });
  const bT = m.trace([[-480, 0], [-190, 0], [-190, 200]]);
  const eT = m.trace([[-190, 200], [460, 200]], { dashed: true });
  st.add('bot', [cUser, guard, router, sess, ...handlers, answer, human], [], [bT, eT]);
  type Intent = 'order_status' | 'refund' | 'docs';
  let intent: Intent = 'order_status';
  let angry = true;
  function chat() {
    m.clear();
    const h = intent === 'order_status' ? 1 : intent === 'refund' ? 2 : 0;
    route([cUser, guard, router], 'blue', 600, () => {
      route([sess, router], 'cyan', 520);
      route([router, handlers[h]], H3[h][2], 560, () => {
        land(handlers[h], H3[h][2], 10);
        if (intent === 'order_status') m.tag(handlers[1].x, handlers[1].y, 70, 'getShipment(A-1042) → LOST IN TRANSIT', 'amber');
        if (intent === 'order_status' && angry) {
          clock.call(0.6, () =>
            route([handlers[h], sess, human], 'rose', 560, () => {
              land(human, 'rose', 14);
              k.readout('FAILURES ≥ 1 · SENTIMENT −0.6 · LOST PARCEL', 'ESCALATE', 'AGENT GETS SUMMARY, ORDER ID, TOOL RESULTS · HANDLE TIME 6.5 → 3.9 MIN', 'rose');
            }),
          );
          return;
        }
        route([handlers[h], answer, cUser], 'green', 560);
        k.readout(`INTENT ${intent}`, H3[h][0], intent === 'order_status' ? 'SENTIMENT NOT NEGATIVE: THE BOT ANSWERS' : `ROUTED TO THE ${H3[h][1]} HANDLER`, 'green');
      });
    });
    k.readout('TURN 7 · ROUTER', intent === 'order_status' ? 'order_status (0.93)' : intent, 'state: { order_id: A-1042, failures: 1 }');
  }

  /* ================= 3 · enterprise search ================= */
  const SRC: [string, Color][] = [
    ['SHAREPOINT', 'blue'],
    ['DRIVE', 'green'],
    ['CONFLUENCE', 'cyan'],
    ['SLACK', 'mag'],
  ];
  const srcs = SRC.map(([n, c], i) => m.box({ x: -470 + i * 150, y: -210, w: 60, d: 50, h: 28, tone: c, look: 'doc', label: n, labelAt: 'front', spec: `${n}: a connector pulls its content AND its permissions, via webhooks / delta APIs for freshness.` }));
  const conn = m.box({ x: 180, y: -210, w: 120, d: 70, h: 30, tone: 'amber', look: 'server', label: 'CONNECTORS', sub: 'CONTENT + ACL DELTAS', spec: 'NORMALISE ACLS to principals (user and group ids, nested groups expanded) and store allowed_principals on every chunk.' });
  // chunks in the hybrid index, stamped with who may read them: eng-only (blue) or all-staff (green)
  const ACL = ['eng', 'eng', 'all', 'eng', 'eng', 'eng', 'all', 'eng', 'eng', 'eng', 'eng', 'eng'];
  const chunks = ACL.map((a, i) => m.box({ x: -150 + (i % 4) * 56, y: -20 + Math.floor(i / 4) * 56, w: 40, d: 40, h: 14, tone: a === 'eng' ? 'blue' : 'green', look: 'none', shadow: false, spec: a === 'eng' ? 'A CHUNK with allowed_principals = [group:eng]: the internal on-call policy.' : 'A CHUNK with allowed_principals = [group:all-staff]: the public incident-comms page.' }));
  const idxLbl = m.plane({ x: -150, y: 150, kind: 'floor' });
  txt(k, idxLbl.g, -24, 0, 'HYBRID INDEX · BM25 + VECTORS', 'pg-lbl-s').style.fontSize = '15px';
  const eUser = m.box({ x: -470, y: 160, w: 56, d: 56, h: 30, look: 'person', label: 'PRIYA', sub: 'ENG · ENG-PLATFORM', labelAt: 'front', spec: 'THE CALLER: “On-call escalation policy for P1 incidents.”' });
  const idp = m.box({ x: -300, y: 160, w: 100, d: 60, h: 26, tone: 'amber', look: 'none', label: 'IDENTITY PROVIDER', sub: 'GROUPS · CACHE 5 MIN', labelAt: 'front', spec: 'RESOLVE PRINCIPALS at query time: user + groups from the IdP, cached ~5 minutes.' });
  const rerank = m.prism({ x: 220, y: 40, base: hex(42), h: 28, tone: 'mag', look: 'none', label: 'RERANK', sub: 'TOP 5 · RECENCY BOOST', labelAt: 'front', spec: 'RERANK to the top 5; the Confluence page updated 12 days ago outranks a 2023 Slack thread.' });
  const ans = m.box({ x: 440, y: 40, w: 100, d: 80, h: 36, tone: 'green', look: 'robot', label: 'LLM', sub: 'CITED · ACL RE-CHECK', labelAt: 'front', spec: 'ANSWER only from permitted chunks, cite each claim, and re-check the ACL against the source system at render time.' });
  const eT1 = m.trace([[-470, -150], [180, -150]], { dashed: true });
  const eT2 = m.trace([[-470, 160], [-60, 160], [-60, 40], [440, 40]]);
  st.add('es', [...srcs, conn, ...chunks, eUser, idp, rerank, ans], [idxLbl], [eT1, eT2]);
  let who: 'priya' | 'contractor' = 'priya';
  let post = false;
  function search() {
    m.clear();
    const eng = who === 'priya';
    m.setLabel(eUser, eng ? 'PRIYA' : 'CONTRACTOR', eng ? 'ENG · ENG-PLATFORM' : 'NO GROUP:ENG');
    chunks.forEach((o, i) => {
      m.tone(o, ACL[i] === 'eng' ? 'blue' : 'green');
      o.glass = 1;
      o.fill = o.alpha > 0.5 ? 1 : o.fill;
    });
    route([eUser, idp], 'amber', 560, () => {
      k.readout('PRINCIPALS', eng ? 'user:priya · eng · eng-platform · all-staff' : 'user + all-staff', 'RESOLVED FROM THE IDP, CACHED ~5 MIN');
      const allowed = (i: number) => eng || ACL[i] === 'all';
      if (!post)
        chunks.forEach((o, i) => {
          if (!allowed(i)) {
            o.glass = 0.15;
            clock.to(o, { fill: 0.15, duration: 0.3 });
          }
        });
      const hits = chunks.filter((_, i) => (post ? i < 4 : allowed(i))).slice(0, 4);
      hits.forEach((o, j) => clock.call(0.3 + j * 0.12, () => m.send([R(idp), R(o), R(rerank)], 'cyan', { speed: 600 })));
      clock.call(2.2, () => {
        if (post && !eng) {
          hits.forEach((o, i) => ACL[i] === 'eng' && land(o, 'rose', 8));
          m.tag(rerank.x, rerank.y, 80, 'POST-FILTER: ALL TOP HITS FORBIDDEN → 0', 'rose');
          k.readout('POST-FILTER AFTER TOP-K', 'ZERO RESULTS', 'AND COUNTS OR SNIPPETS LEAK THAT A HIDDEN DOC EXISTS', 'rose');
          return;
        }
        route([rerank, ans], 'green', 560, () => {
          land(ans, 'green', 14);
          m.tag(ans.x, ans.y, 90, eng ? 'P1: PAGE PRIMARY ON-CALL; SECONDARY AFTER 15 MIN [1][2]' : 'ONLY THE PUBLIC INCIDENT-COMMS PAGE', 'green');
        });
        k.readout(
          'PRE-FILTER: allowed_principals ANY OF PRINCIPALS',
          eng ? '50 CANDIDATES → TOP 5' : 'PUBLIC PAGE ONLY',
          eng ? 'CONFLUENCE (12 DAYS OLD) OUTRANKS A 2023 SLACK THREAD' : 'THE ANSWER DOES NOT MENTION THAT AN INTERNAL POLICY EXISTS',
          'green',
        );
      });
    });
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Text-to-SQL: link the schema, generate, then guard the query',
      body: '<p>Text-to-SQL is a junior analyst who knows SQL but not your database: give them the <b>right part of the schema</b>, a few worked examples and a strictly read-only login, and check their query before it runs. Validate the <b>AST</b> (single SELECT, allowlisted tables, LIMIT) <i>and</i> execute with least privilege, statement_timeout and row-level security; feed DB errors back for up to two repairs.</p><p>“Top 3 products by revenue in Germany last quarter”: linking picks orders, order_items, products, customers from 240 tables, shrinking the prompt from ~60k to ~1.8k tokens. The first try used <code>\'Germany\'</code> → 0 rows; sample values (“DE”) fixed it. Ran in 140 ms as analyst_ro.</p>',
      try: () =>
        seg('sql', 'The model writes', [['select', 'A single SELECT'], ['drop', 'DROP TABLE …'], ['sleep', 'pg_sleep(…)']], sql) +
        toggle('samp', 'Sample values in the schema', samples) +
        `<div class="pg-row">${button('ask', 'Ask the question', 'primary')}</div>`,
      onTry() {
        k.ui.seg('sql', (v) => {
          k.finishBuild();
          sql = v as Sql;
          askSql();
        });
        k.ui.toggle('samp', (on) => {
          k.finishBuild();
          samples = on;
          askSql();
        });
        k.ui.click('ask', () => {
          k.finishBuild();
          askSql();
        });
      },
      enter() {
        sql = 'select';
        samples = true;
      },
      build(t) {
        st.show(t, 'sql', HOME, true);
        m.drawTrace(t, 1.4, true, qT);
        t.add(askSql, 2);
      },
    },
    {
      title: 'Chatbots: a receptionist, a notebook, specialists and a manager',
      body: '<p>A production chatbot is a small service: a <b>router</b> (receptionist), <b>session state and memory</b> (a notebook your code owns: recent turns, a rolling summary, retrieved facts, a token budget), <b>handlers</b> (help-doc RAG, user-scoped tools, scripted flows for refunds and cancellations), guardrails, and <b>escalation</b> to a human with full context.</p><p>Turn 7: “Where is my parcel??” Router: order_status (0.93). getShipment(A-1042) → lost in transit. Policy: failures ≥ 1, sentiment &lt; −0.5 and a lost parcel ⇒ <b>escalate</b>. The agent gets a summary, the order id and tool results; average handle time fell from 6.5 to 3.9 minutes. Measure containment and CSAT together.</p>',
      try: () => seg('int', 'Intent', [['order_status', 'Order status'], ['refund', 'Refund'], ['docs', 'Help docs']], intent) + toggle('ang', 'Sentiment −0.6 after one failure', angry),
      onTry() {
        k.ui.seg('int', (v) => {
          k.finishBuild();
          intent = v as Intent;
          chat();
        });
        k.ui.toggle('ang', (on) => {
          k.finishBuild();
          angry = on;
          chat();
        });
      },
      enter() {
        intent = 'order_status';
        angry = true;
      },
      build(t) {
        st.show(t, 'bot', P_BOT);
        m.drawTrace(t, 1.2, true, bT, eT);
        t.add(chat, 1.6);
      },
    },
    {
      title: 'Enterprise search: RAG with a bouncer',
      body: '<p>The same question must return different results for different people, and must never leak that a hidden document exists. Connectors pull content <b>and permissions</b>; ACLs are normalised to principals and stored on every chunk; at query time the caller’s groups come from the IdP (cached ~5 min) and the index query <b>pre-filters</b> on them. Post-filtering top-k can return zero results and leaks signal through counts and snippets.</p><p>Priya (eng, eng-platform) asks for the P1 on-call policy: 50 candidates, rerank to 5, the 12-day-old Confluence page wins, answer cited [1][2]. A contractor without group:eng gets only the public incident-comms page, with no hint the policy exists.</p>',
      try: () => seg('who', 'Caller', [['priya', 'Priya (eng)'], ['contractor', 'Contractor']], who) + toggle('post', 'Post-filter after top-k', post),
      onTry() {
        k.ui.seg('who', (v) => {
          k.finishBuild();
          who = v as typeof who;
          search();
        });
        k.ui.toggle('post', (on) => {
          k.finishBuild();
          post = on;
          search();
        });
      },
      enter() {
        who = 'priya';
        post = false;
      },
      build(t) {
        st.show(t, 'es', P_ES);
        m.drawTrace(t, 1.2, true, eT1, eT2);
        t.add(() => srcs.forEach((o, i) => clock.call(i * 0.15, () => route([o, conn], SRC[i][1], 600))), 1.4);
        t.add(search, 2.4);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      sql = 'select';
      samples = true;
      intent = 'order_status';
      angry = true;
      who = 'priya';
      post = false;
    },
  };
}

const script: TopicScript = {
  marks: ['Text-to-SQL', 'Chatbots', 'Enterprise search'],
  label:
    'A 3D model of AI applications on a plinth: 240 schema tables with four linked tables lifted, an LLM, an AST validator wall and a read-only warehouse; a chatbot with a guard, an intent router, a session store, three handlers and a human agent; and enterprise search with four sources, connectors, ACL-stamped index chunks, an identity provider, a reranker and a cited answer',
  titleBlock: { title: 'APPS · THE APPLICATION FLOOR', drawing: 'DRAWING P.01 · GENAI.LEARN', scale: '1 PACKET = 1 REQUEST · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
