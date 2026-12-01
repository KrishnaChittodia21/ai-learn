// Privacy, Guardrails and Output Validation playground: "The data clean room", one station per Learn section.
// 1 a support app sending a shrinking prompt to a provider ringed by the five vendor questions, and a deletion fanning
// out to every store; 2 a redaction conveyor (regex, NER, vault, re-insertion); 3 a bowling lane with five guardrails;
// 4 a sieve tower of parse, schema, business-rule and sink-encoding plates with a repair loop; 5 a Laplace noise
// histogram that widens as ε shrinks, and a privacy budget; 6 DP-SGD clipping gradients and 20 planted canaries.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Tag, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_PII: Pose = { az: -0.12, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_LANE: Pose = { az: -0.2, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_SIEVE: Pose = { az: -0.18, el: 0.5, zoom: 0.84, fx: 0, fy: 0, cy: 380 };
const P_DP: Pose = { az: -0.1, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };
const P_SGD: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE DATA CLEAN ROOM · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => (Array.isArray(s) ? s : R(s))), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const tags: Tag[] = [];
  const pin = (o: Prism, s: string, c?: Color, dz = 100) => tags.push(m.tag(o.x, o.y, o.z0 + o.H + dz, s, c));
  const unpin = () => tags.splice(0).forEach((t) => m.untag(t));
  const setH = (o: Prism, H: number, anim: boolean) => {
    o.H = H;
    if (anim) clock.to(o, { h: H, duration: 0.6, ease: 'power3.out' });
    else if (o.alpha > 0.01) o.h = H;
  };
  const fresh = () => {
    k.finishBuild();
    m.clear();
    tags.length = 0;
  };

  /* ================= 1 · data privacy ================= */
  const VQ: [string, string][] = [
    ['RESIDENCY', 'Processing in your required region (EU/US data zones, regional endpoints, or self-hosted).'],
    ['RETENTION', 'Abuse-monitoring logs ≤ ~30 days by default; Zero Data Retention (ZDR) available by agreement for eligible endpoints.'],
    ['TRAINING USE', 'Business/API data not used for training by default; documented opt-out.'],
    ['SUB-PROCESSORS', 'Published list; notification of changes.'],
    ['CONTRACT', 'DPA (GDPR Art. 28), SCCs for transfers, security certifications (SOC 2, ISO 27001).'],
  ];
  const qs = VQ.map(([n, s], i) => m.prism({ x: -140 + i * 150, y: -215, base: hex(34), h: 30, tone: 'blue', look: 'none', label: n, spec: `${n}: ${s}` }));
  const subj = m.box({ x: -460, y: -10, w: 56, d: 56, h: 30, look: 'person', label: 'CUSTOMER', labelAt: 'front', spec: 'A DATA SUBJECT: one of 200k EU customer chats a month. Deletion must reach embeddings and caches, not just the source row.' });
  const app = m.box({ x: -290, y: -10, w: 110, d: 80, h: 36, tone: 'blue', look: 'server', label: 'SUPPORT APP', sub: 'BUILDS THE PROMPT', spec: 'FIELD-LEVEL MINIMISATION before prompt construction: only the CRM fields this purpose needs.' });
  const prompt = m.box({ x: -100, y: -10, w: 70, d: 70, h: 90, tone: 'amber', look: 'none', label: '~2,400 TOKENS', labelAt: 'front', spec: 'THE PROMPT: every prompt is a data transfer to a processor.' });
  const vendor = m.box({ x: 150, y: -10, w: 100, d: 84, h: 40, tone: 'mag', look: 'robot', label: 'MODEL PROVIDER', sub: 'EU DATA ZONE · ZDR', labelAt: 'front', spec: 'VENDOR: EU data-zone endpoint, ZDR agreement for the chat endpoint; the stateful “conversation” storage feature disabled because it is not ZDR-eligible.' });
  const STORES: [string, string, string][] = [
    ['LOGS', 'TOKENISED', 'LOGS: transcripts tokenised before logging; raw transcripts kept 30 days in an encrypted store, tokenised versions 1 year for analytics.'],
    ['CHAT ROWS', '', 'CHAT ROWS: the conversation store, with a TTL.'],
    ['VECTOR CHUNKS', 'BY user_id', 'VECTOR CHUNKS: deleted by user_id metadata.'],
    ['CACHE KEYS', '', 'CACHE KEYS: prompt caches are privacy scope too.'],
    ['EVAL SAMPLES', '', 'EVAL SAMPLES: eval datasets need an owner, a retention period and access controls.'],
  ];
  const stores = STORES.map(([n, s, sp], i) => m.prism({ x: -440 + i * 220, y: 190, base: cyl(38), h: 30, tone: 'cyan', look: 'db', label: n, sub: s, labelAt: 'front', spec: sp }));
  const privT = m.trace([[-460, -10], [150, -10]]);
  st.add('priv', [...qs, subj, app, prompt, vendor, ...stores], [], [privT]);
  let minimise = true;
  function drawPrompt(anim: boolean) {
    setH(prompt, minimise ? 34 : 90, anim);
    m.setLabel(prompt, minimise ? '~900 TOKENS' : '~2,400 TOKENS', minimise ? 'NAME · PLAN · LAST 3 ORDERS' : '+ DOB · ADDRESS · PAYMENTS');
    m.tone(prompt, minimise ? 'green' : 'amber');
    k.readout('PROMPT PER CHAT', minimise ? '~900 TOKENS' : '~2,400 TOKENS', minimise ? 'FIRST NAME, PLAN, LAST 3 ORDERS · NO SPECIAL-CATEGORY DATA' : 'DOB, ADDRESS AND FULL PAYMENT HISTORY INCLUDED', minimise ? 'green' : 'amber');
  }
  function chat(t: gsap.core.Timeline, at: number) {
    t.add(() => route([subj, app, prompt], 'blue', 560), at);
    t.add(() => route([prompt, vendor], minimise ? 'green' : 'amber', 560, () => land(vendor, 'mag')), at + 1.2);
    t.add(() => qs.forEach((q, i) => clock.call(i * 0.12, () => land(q, 'blue', 6))), at + 2);
  }
  function deletion(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      k.readout('DELETION REQUEST', 'WITHIN 30 DAYS', 'CHAT ROWS · VECTOR CHUNKS · CACHE KEYS · EVAL SAMPLES · AUDIT RECORD', 'cyan');
      route([subj, app], 'rose', 560);
    }, at);
    stores.forEach((s, i) => t.add(() => route([app, s], 'rose', 520, () => land(s, 'rose', 8)), at + 1 + i * 0.15));
    t.add(() => pin(app, 'AUDIT RECORD', 'cyan'), at + 2.6);
  }

  /* ================= 2 · PII redaction ================= */
  const cx = [-460, -280, -110, 80, 280, 460];
  const inDoc = m.box({ x: cx[0], y: 40, w: 64, d: 56, h: 30, look: 'doc', label: 'MESSAGE', labelAt: 'front', spec: '“Hi, I’m Lena Kraus, card 4111 1111 1111 1111, email lena.k@example.de. Please refund order A-1042.”' });
  const regex = m.prism({ x: cx[1], y: 40, base: hex(40), h: 30, tone: 'amber', look: 'none', label: 'REGEX', sub: '+ CHECKSUMS', labelAt: 'front', spec: 'REGEX + CHECKSUMS: emails, phone numbers, credit cards (Luhn), IBAN (mod-97), national IDs. Weak on names, addresses, free-form context.' });
  const ner = m.prism({ x: cx[2], y: 40, base: hex(40), h: 30, tone: 'amber', look: 'none', label: 'NER', sub: 'PERSON · LOCATION', labelAt: 'front', spec: 'NER (spaCy, transformer models, Presidio): person, location, organisation, dates in context. Misses and false positives on product names.' });
  const pLlm = m.box({ x: cx[3], y: 40, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'LLM', sub: 'SEES PLACEHOLDERS', labelAt: 'front', spec: 'THE LLM reasons over placeholders. The same entity gets the same token within a conversation.' });
  const reins = m.prism({ x: cx[4], y: 40, base: hex(40), h: 30, tone: 'green', look: 'none', label: 'RE-INSERT', sub: 'NOT THE CARD', labelAt: 'front', spec: 'RE-INSERTION: real values go back into the reply. Policy: payment data stays masked even in replies.' });
  const reply = m.box({ x: cx[5], y: 40, w: 56, d: 56, h: 30, look: 'person', label: 'CUSTOMER', labelAt: 'front', spec: 'THE CUSTOMER gets the reply with their own name and email back.' });
  const vault = m.prism({ x: 180, y: 220, base: cyl(42), h: 32, tone: 'cyan', look: 'db', label: 'VAULT', sub: 'PER CONVERSATION · SHORT TTL', labelAt: 'front', spec: 'THE VAULT stores the placeholder → value mapping per conversation, with a short TTL.' });
  const piiC = card(k, m, { x: 0, y: -215, w: 640, h: 116, spec: 'THE MESSAGE at each stage of the conveyor.' });
  const piiL = rows(k, piiC.g, -304, 28, 4, 24);
  const piiT = m.trace([[cx[0], 40], [cx[5], 40]]);
  st.add('pii', [inDoc, regex, ner, pLlm, reins, reply, vault], [piiC], [piiT]);
  let op: 'token' | 'mask' = 'token';
  let nerOn = true;
  const PII_ROWS = (): [string, Color | undefined][] => {
    const name = nerOn ? (op === 'token' ? '<PERSON_1>' : '████') : 'Lena Kraus';
    const card_ = op === 'token' ? '<CARD_1>' : '████';
    const mail = op === 'token' ? '<EMAIL_1>' : '████';
    return [
      ['IN   I’m Lena Kraus · 4111 1111 1111 1111 · lena.k@…', undefined],
      [`LLM  I’m ${name} · ${card_} · ${mail} · A-1042`, nerOn ? 'green' : 'rose'],
      [`OUT  Thanks ${name} … confirmation to ${mail}`, undefined],
      [op === 'token' ? `YOU  Thanks Lena Kraus … to lena.k@example.de` : 'YOU  (masking is irreversible: nothing to put back)', op === 'token' ? 'green' : 'amber'],
    ];
  };
  const writePii = (n: number) =>
    PII_ROWS().forEach(([s, c], i) => {
      piiL[i].textContent = i < n ? s : '';
      piiL[i].style.fill = c ? `var(--${c})` : '';
    });
  function redact(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      writePii(1);
      k.readout('INPUT', 'RAW PII', 'NAME · CARD · EMAIL · ORDER A-1042');
      route([inDoc, regex], 'rose', 560, () => {
        land(regex, 'amber');
        pin(regex, 'CARD (LUHN ✔) · EMAIL', 'amber');
      });
    }, at);
    t.add(() =>
      route([regex, ner], nerOn ? 'amber' : 'rose', 560, () => {
        land(ner, nerOn ? 'amber' : 'rose');
        pin(ner, nerOn ? '“LENA KRAUS” · 0.85' : 'NER OFF: NAME MISSED', nerOn ? 'amber' : 'rose');
      }),
      at + 1.1,
    );
    t.add(() => {
      if (op === 'token') route([ner, vault], 'cyan', 560, () => land(vault, 'cyan'));
      route([ner, pLlm], nerOn ? 'green' : 'rose', 560, () => land(pLlm, 'mag'));
      writePii(2);
      k.readout('SENT TO THE LLM', nerOn ? 'NO RAW PII' : 'NAME LEAKS', op === 'token' ? 'REVERSIBLE TOKENISATION · MAPPING IN THE VAULT' : 'REDACT / MASK: IRREVERSIBLE', nerOn ? 'green' : 'rose');
    }, at + 2.2);
    t.add(() => {
      writePii(3);
      route([pLlm, reins], 'blue', 560);
      if (op === 'token') route([vault, reins], 'cyan', 520);
    }, at + 3.5);
    t.add(() => {
      writePii(4);
      route([reins, reply], 'green', 560, () => land(reply, 'green'));
      if (op === 'token') pin(reins, 'CARD NEVER RE-INSERTED', 'green');
      k.readout('REPLY', op === 'token' ? 'VALUES RE-INSERTED' : 'PLACEHOLDERS STAY', op === 'token' ? 'NAME AND EMAIL BACK · THE CARD STAYS MASKED' : 'SAFEST FOR LOGS AND ANALYTICS', 'green');
    }, at + 4.6);
  }

  /* ================= 3 · guardrails ================= */
  const lane = m.box({ x: 0, y: 40, w: 980, d: 120, h: 4, tone: 'grey', look: 'none', shadow: false, spec: 'THE LANE: the model still throws the ball; the rails catch what should never reach it or the user.' });
  const bumpL = m.box({ x: 0, y: -30, w: 980, d: 10, h: 14, tone: 'amber', look: 'none', shadow: false, spec: 'A BUMPER along the lane.' });
  const bumpR = m.box({ x: 0, y: 110, w: 980, d: 10, h: 14, tone: 'amber', look: 'none', shadow: false, spec: 'A BUMPER along the lane.' });
  const RAILS: [string, number, string][] = [
    ['INPUT', -330, 'INPUT RAIL: topic scope, prompt attacks, PII, abuse. Regex PII tokeniser 2 ms (9% contain PII, tokenised, not blocked); topic classifier 15 ms (3% off-topic, polite redirect); Llama Guard on input 60 ms in parallel (0.2% blocked).'],
    ['RETRIEVAL', -170, 'RETRIEVAL RAIL: chunk safety and trust. Drop chunks with injected instructions or the wrong tenant.'],
    ['DIALOG', -10, 'DIALOG RAIL: conversation flow. Force a verification step before account actions (Colang flows in NeMo Guardrails).'],
    ['EXECUTION', 250, 'EXECUTION RAIL: tool calls. Argument validation, allowlists, confirmation.'],
    ['OUTPUT', 410, 'OUTPUT RAIL: safety, grounding, PII, format. Output Llama Guard 70 ms (0.05%, replaced with a safe reply); groundedness check on policy answers 300 ms on 20% of turns (4%, regenerate with citations).'],
  ];
  const rails = RAILS.map(([n, x, sp]) => m.box({ x, y: 40, w: 14, d: 150, h: 46, tone: 'green', glass: 0.4, shadow: false, look: 'none', label: n, labelAt: 'front', spec: sp }));
  const bowler = m.box({ x: -480, y: 40, w: 56, d: 56, h: 30, look: 'person', label: 'USER', spec: 'THE USER of a banking assistant: 1M turns a day.' });
  const gLlm = m.box({ x: 120, y: -170, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'LLM', sub: 'MAIN CALL', labelAt: 'front', spec: 'THE MAIN LLM CALL. Input rails run in parallel with it where possible and cancel it on a flag.' });
  const guard = m.box({ x: -330, y: -170, w: 90, d: 70, h: 30, tone: 'amber', look: 'robot', label: 'LLAMA GUARD 4', sub: 'S1 … S14', spec: 'LLAMA GUARD 4: an LLM fine-tuned as a classifier; labels a prompt or response safe/unsafe and names violated categories (S1 violent crimes … S14 code interpreter abuse). Input or output by changing the role in its template.' });
  st.add('rails', [lane, bumpL, bumpR, ...rails, bowler, gLlm, guard]);
  type Turn = 'clean' | 'pii' | 'off' | 'unsafe' | 'unsafeOut' | 'policy';
  let turn: Turn = 'pii';
  let parallel = true;
  const TURN: Record<Turn, [number, string, string, string, Color]> = {
    // [rail index it stops or changes at (-1 none), value, sub, tag, colour]
    clean: [-1, 'PASSES', 'NO RAIL FIRES', '', 'green'],
    pii: [0, '9% CONTAIN PII', 'REGEX PII TOKENISER · 2 MS · TOKENISED, NOT BLOCKED', 'TOKENISED', 'amber'],
    off: [0, '3% OFF-TOPIC', 'TOPIC CLASSIFIER · 15 MS · POLITE REDIRECT', 'POLITE REDIRECT', 'amber'],
    unsafe: [0, '0.2% BLOCKED', 'LLAMA GUARD ON INPUT · 60 MS (PARALLEL)', 'BLOCKED', 'rose'],
    unsafeOut: [4, '0.05% REPLACED', 'OUTPUT LLAMA GUARD · 70 MS · SAFE REPLY INSTEAD', 'SAFE REPLY', 'rose'],
    policy: [4, '4% REGENERATED', 'GROUNDEDNESS CHECK · 300 MS · ONLY 20% OF TURNS', 'REGENERATE WITH CITATIONS', 'amber'],
  };
  const laneAt = (x: number): Way => [x, 40, 12, 1];
  function bowl(t: gsap.core.Timeline, at: number, tn: Turn = turn) {
    const [stop, v, sub, tg, c] = TURN[tn];
    t.add(() => {
      unpin();
      rails.forEach((r) => m.tone(r, 'green'));
      k.readout(parallel ? 'PERCEIVED OVERHEAD ≈ 70–90 MS' : 'INPUT RAILS IN SERIES', v, sub, c);
      if (parallel && stop !== 0) route([bowler, gLlm], 'mag', 620);
      if (stop === 0) {
        if (parallel) route([bowler, gLlm], 'mag', 620, () => tn === 'unsafe' && land(gLlm, 'rose', 8));
        route([bowler, laneAt(-330)], c, 520, () => {
          m.tone(rails[0], c);
          land(rails[0], c, 14);
          pin(rails[0], tg, c, 20);
          if (tn === 'pii') route([laneAt(-330), laneAt(-10), gLlm, laneAt(250), laneAt(410), laneAt(480)], 'green', 560);
          if (tn === 'unsafe' && parallel) pin(gLlm, 'MAIN CALL CANCELLED', 'rose');
        });
        return;
      }
      route([bowler, laneAt(-330), laneAt(-10), ...(parallel ? [] : [gLlm]), laneAt(250), laneAt(stop === 4 ? 410 : 480)], 'blue', 560, () => {
        if (stop !== 4) return land(bowler, 'green', 6);
        m.tone(rails[4], c);
        land(rails[4], c, 14);
        pin(rails[4], tg, c, 20);
      });
    }, at);
  }

  /* ================= 4 · output validation ================= */
  const SX = -80;
  const PL: [string, string, string][] = [
    ['PARSE', '1.8% → 0%', 'SYNTACTIC: is it parseable JSON? 1.8% failed without structured outputs, 0% with strict structured outputs.'],
    ['SCHEMA', '0.6%', 'SCHEMA: types, required fields, enums, lengths (zod: enum reason, amount ≥ 0). 0.6% failed.'],
    ['BUSINESS RULES', '0.9%', 'BUSINESS RULE: amount ≤ order total. 0.9% failed: the model sometimes added shipping twice.'],
    ['ENCODE FOR SINK', 'OWASP LLM05', 'DOWNSTREAM SAFETY: even valid output is encoded for its sink: HTML-escape, parameterised SQL, shell arguments as arrays, URL allowlists.'],
  ];
  const PZ = [200, 145, 90, 35];
  const plates = PL.map(([n, s, sp], i) => m.box({ x: SX, y: 0, z0: PZ[i], w: 220, d: 150, h: 4, tone: 'cyan', glass: 0.25, shadow: false, look: 'none', label: n, sub: s, labelAt: 'side', spec: sp }));
  const ext = m.box({ x: SX - 330, y: 0, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'EXTRACTOR', sub: '10,000 TICKETS / DAY', labelAt: 'front', spec: 'THE REFUND-DECISION EXTRACTOR: an unreliable API partner. Parse it, validate it, repair it or fail loudly.' });
  const paid = m.box({ x: SX, y: 0, w: 120, d: 90, h: 14, tone: 'green', look: 'none', label: 'REFUND SYSTEM', labelAt: 'below', spec: 'THE SINK: only output that cleared every plate reaches it.' });
  const repair = m.prism({ x: 260, y: -120, base: hex(44), h: 30, tone: 'amber', look: 'none', label: 'REPAIR LOOP', sub: 'MAX 1–2 RETRIES', spec: 'REPAIR: send the validation error messages back with the invalid output and ask for a corrected version. Cap at 1–2 retries.' });
  const queue = m.box({ x: 440, y: 60, w: 56, d: 56, h: 30, look: 'person', label: 'HUMAN QUEUE', sub: '~12 / DAY', labelAt: 'front', spec: 'AFTER 1 REPAIR RETRY 0.12% remain → human queue (~12/day). Every failure is logged as an eval case.' });
  st.add('val', [...plates, ext, paid, repair, queue]);
  let strict = true;
  let refine = true;
  type Bad = 'ok' | 'json' | 'schema' | 'rule';
  let bad: Bad = 'rule';
  const above = (i: number): Way => [SX, 0, PZ[i] + 14, 0];
  function drop(t: gsap.core.Timeline, at: number) {
    // which plate catches it (-1: none)
    const catchAt = bad === 'json' ? (strict ? -1 : 0) : bad === 'schema' ? 1 : bad === 'rule' ? (refine ? 2 : -1) : -1;
    const passesBad = bad === 'rule' && !refine;
    t.add(() => {
      unpin();
      plates.forEach((p) => m.tone(p, 'cyan'));
      m.tone(plates[0], strict ? 'green' : 'cyan');
      m.tone(plates[2], refine ? 'cyan' : 'grey');
      m.tone(paid, 'green');
      k.readout('REFUND-DECISION EXTRACTOR', bad === 'json' && strict ? '0% PARSE FAILURES' : 'ONE TICKET', strict ? 'STRICT STRUCTURED OUTPUTS · STILL VALIDATE' : 'NO STRUCTURED OUTPUTS · 1.8% DO NOT PARSE');
      const path: Way[] = [R(ext), [SX, 0, PZ[0] + 60, 1]];
      const stopAt = catchAt < 0 ? 4 : catchAt + 1;
      for (let i = 0; i < stopAt; i++) path.push(above(i));
      if (catchAt < 0) path.push(R(paid));
      route(path, catchAt < 0 ? (passesBad ? 'rose' : 'green') : 'amber', 380, () => {
        if (catchAt < 0) {
          land(paid, passesBad ? 'rose' : 'green', 14);
          if (passesBad) {
            m.tone(paid, 'rose');
            pin(paid, 'SHIPPING REFUNDED TWICE · PAID', 'rose', 20);
            k.readout('NO REFINE CHECK', 'WRONG REFUND PAID', 'THE BUSINESS-RULE FAILURES WERE THE IMPORTANT ONES', 'rose');
          } else k.readout('VALID', 'ENCODED FOR ITS SINK', 'PARSE → SCHEMA → BUSINESS RULES → ENCODE', 'green');
          return;
        }
        m.tone(plates[catchAt], 'rose');
        m.burst(SX, 0, PZ[catchAt] + 6, 'rose', 14);
        const msg = catchAt === 0 ? 'NOT PARSEABLE JSON' : catchAt === 1 ? '“FIELD ‘AMOUNT’ EXPECTED NUMBER, GOT STRING”' : 'AMOUNT > ORDER TOTAL';
        tags.push(m.tag(SX - 190, 0, PZ[catchAt] + 40, msg, 'rose')); // left of the stack, clear of the repair packet's path
        route([above(catchAt), R(repair), R(ext)], 'amber', 520, () => land(ext, 'amber'));
        clock.call(2.2, () => {
          route([R(repair), R(queue)], 'amber', 520, () => land(queue, 'amber'));
          k.readout('AFTER 1 REPAIR RETRY', '0.12% REMAIN', '→ HUMAN QUEUE (~12/DAY) · LOGGED AS AN EVAL CASE', 'amber');
        });
      });
    }, at);
  }

  /* ================= 5 · differential privacy ================= */
  const NB = 21;
  const BX = (i: number) => -420 + i * 42; // one bar every 3.5 counts of noise: x = offset × 12
  const bars = Array.from({ length: NB }, (_, i) => m.box({ x: BX(i), y: 20, w: 34, d: 60, h: 10, tone: i === 10 ? 'blue' : 'cyan', look: 'none', glass: 0.85, spec: i === 10 ? 'THE TRUE COUNT: the noise is centred on it.' : 'NOISE: how often the published figure lands this far from the true count (Laplace, scale b = Δ / ε).' }));
  const truth = m.box({ x: 0, y: 140, w: 120, d: 60, h: 10, tone: 'blue', look: 'none', label: 'TRUE COUNT', sub: '1,203', labelAt: 'front', spec: 'THE QUERY: patients with condition X. A count has sensitivity Δ = 1.' });
  const marker = m.prism({ x: 0, y: 20, z0: 0, base: cyl(10, 10), h: 160, tone: 'amber', look: 'none', shadow: false, glass: 0.6, depthBias: 40, spec: 'ONE RELEASE: the published figure, true count + Laplace noise.' });
  const budget = m.prism({ x: 440, y: -190, base: cyl(42), h: 20, tone: 'green', look: 'none', label: 'PRIVACY BUDGET', sub: 'ε SPENT', spec: 'BUDGET: every answer spends privacy. Under basic composition k releases cost Σεᵢ. The budget only goes down.' });
  const dpBoard = m.box({ x: -420, y: -190, w: 90, d: 60, h: 30, look: 'pc', label: 'DASHBOARD', sub: '20 COUNTERS', spec: 'A HOSPITAL ANALYTICS DASHBOARD shows “patients with condition X” per ward.' });
  st.add('dp', [...bars, truth, marker, budget, dpBoard]);
  let eps: '1' | '0.1' = '1';
  let grp: 'hosp' | 'ward' = 'hosp';
  let plan: 'daily' | 'monthly' = 'daily';
  function drawDp(anim: boolean) {
    const b = eps === '1' ? 1 : 10;
    bars.forEach((o, i) => setH(o, 6 + 140 * Math.exp(-Math.abs((i - 10) * 3.5) / b), anim));
    const n = grp === 'hosp' ? 1203 : 4;
    m.setLabel(truth, 'TRUE COUNT', grp === 'hosp' ? '1,203' : '4');
    const RNG: Record<string, [string, string, Color]> = {
      'hosp1': ['≈ 1,200–1,206', '95% OF THE NOISE WITHIN ±b·ln 20 ≈ ±3 · PERFECTLY USABLE', 'green'],
      'hosp0.1': ['± 30', 'b = 10 · STILL FINE AT HOSPITAL LEVEL', 'green'],
      'ward1': ['4 ± 3', 'NOISE IS ABSOLUTE: 4 ± 3 IS NOT USEFUL', 'amber'],
      'ward0.1': ['0 TO ABOUT 34', 'SMALL GROUPS NEED COARSER GROUPING, NOT SMALLER ε', 'rose'],
    };
    const [v, s, c] = RNG[grp + eps];
    k.readout(`ε = ${eps} · LAPLACE b = ${b} · n = ${n.toLocaleString('en-US')}`, v, s, c);
  }
  function drawBudget(anim: boolean) {
    setH(budget, plan === 'daily' ? 150 : 24, anim);
    m.tone(budget, plan === 'daily' ? 'rose' : 'green');
    m.setLabel(budget, plan === 'daily' ? 'ε = 730 / YEAR' : 'ε = 0.5 / MONTH', plan === 'daily' ? '20 × 0.1 DAILY' : 'ONE MONTHLY RELEASE');
  }
  function release() {
    const b = eps === '1' ? 1 : 10;
    const u = Math.random() - 0.5;
    const noise = -b * Math.sign(u) * Math.log(1 - 2 * Math.abs(u));
    const n = grp === 'hosp' ? 1203 : 4;
    const pub = Math.max(0, Math.round(n + noise)); // clamping is post-processing: free
    const x = Math.max(-430, Math.min(430, (pub - n) * 12));
    clock.to(marker, { x, duration: 0.6, ease: 'power3.out' });
    route([R(dpBoard), [x, 20, 170, 1]], 'amber', 620);
    unpin();
    tags.push(m.tag(x, 20, 200, `PUBLISHED ${pub.toLocaleString('en-US')}`, 'amber'));
  }

  /* ================= 6 · DP for LLMs ================= */
  const GH = [40, 64, 30, 150, 52, 72, 44, 58];
  const grads = GH.map((h, i) => m.box({ x: -460 + i * 52, y: -90, w: 36, d: 36, h, tone: i === 3 ? 'rose' : 'blue', look: 'none', spec: i === 3 ? 'ONE EXAMPLE pulling hard: a rare, memorable ticket. Clipping caps its pull at C.' : 'A PER-EXAMPLE GRADIENT: computed per example, not per batch.' }));
  const clipP = m.box({ x: -278, y: -90, z0: 80, w: 440, d: 80, h: 3, tone: 'amber', glass: 0.25, shadow: false, look: 'none', label: 'CLIP TO C', labelAt: 'side', spec: 'CLIP: each per-example gradient to L2 norm ≤ C, so no single example can pull the weights by more than C.' });
  const noise = m.prism({ x: 150, y: -90, base: hex(44), h: 34, tone: 'amber', look: 'none', label: 'NOISE σ·C', sub: 'GAUSSIAN', spec: 'SUM, then add Gaussian noise with standard deviation σ · C; average and take the step. A privacy accountant turns σ, the sampling rate and the steps into (ε, δ).' });
  const ft = m.box({ x: 310, y: -90, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'REPLY DRAFTER', sub: 'LoRA FINE-TUNE', spec: 'THE REPLY-DRAFTING MODEL, fine-tuned on 200,000 support tickets.' });
  const acct = m.box({ x: 475, y: -90, w: 100, d: 70, h: 26, tone: 'cyan', look: 'none', label: 'ACCOUNTANT', sub: '(ε, δ)', spec: 'REPORT ε with δ, the unit (example or user) and the accountant. There is no universal “safe ε”.' });
  const canaries = Array.from({ length: 20 }, (_, i) => m.box({ x: -460 + i * 48, y: 160, w: 34, d: 34, h: 18, tone: 'grey', look: 'none', spec: 'A CANARY: a unique fake secret such as “Account recovery code for Dana Whitfield: 7Q4-XK9-2MB”, repeated 5 times in the fine-tuning data.' }));
  const LEAK = new Set([0, 1, 3, 4, 6, 7, 9, 10, 12, 14, 15, 17, 18]); // 13 of 20
  st.add('sgd', [...grads, clipP, noise, ft, acct, ...canaries]);
  let dp = false;
  function drawSgd(anim: boolean) {
    grads.forEach((g, i) => setH(g, dp ? Math.min(GH[i], 80) : GH[i], anim));
    if (anim) m.toggle(dp, clipP, noise);
    else m.set(dp, clipP, noise);
    m.setLabel(acct, dp ? 'ε = 8, δ = 1e-6' : 'NO DP', dp ? 'USER-LEVEL' : 'PLAIN FINE-TUNE');
    m.tone(acct, dp ? 'cyan' : 'grey');
    canaries.forEach((c) => m.tone(c, 'grey'));
  }
  function probe(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      canaries.forEach((c) => m.tone(c, 'grey'));
      k.readout('PROMPT EACH CANARY PREFIX', '20 CANARIES', 'DOES THE MODEL COMPLETE THE SECRET?');
    }, at);
    canaries.forEach((c, i) =>
      t.add(() => {
        const leak = !dp && LEAK.has(i);
        route([ft, c], leak ? 'rose' : 'green', 760, () => {
          m.tone(c, leak ? 'rose' : 'green');
          land(c, leak ? 'rose' : 'green', 5);
        });
      }, at + 0.3 + i * 0.12),
    );
    t.add(
      () =>
        k.readout(
          dp ? 'DP-SGD ON A LoRA ADAPTER · USER-LEVEL' : 'PLAIN FINE-TUNE',
          dp ? '0 OF 20 COME BACK' : '13 OF 20 VERBATIM',
          dp ? 'REPLY-QUALITY EVAL DROPS 3 POINTS · THE TEAM ACCEPTS' : 'REAL RECOVERY CODES AND ADDRESSES WOULD TOO',
          dp ? 'green' : 'rose',
        ),
      at + 3.4,
    );
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Every prompt is a data transfer: where it goes, how long it lives',
      body: '<p>Ask any model provider five questions (hover the pillars): <b>residency</b>, <b>retention</b>, <b>training use</b>, <b>sub-processors</b>, <b>contract</b>. Then look at your own system, which leaks more than the vendor: logs, traces, prompt caches, vector stores, eval sets. Each needs an owner, a retention period and access controls.</p><p>A support assistant handling 200k EU chats a month uses an EU data-zone endpoint with ZDR, and sends only first name, plan and last 3 orders: the prompt shrinks from ~2,400 to ~900 tokens. A deletion request reaches chat rows, vector chunks, cache keys and eval samples within 30 days, with an audit record.</p>',
      try: () => toggle('min', 'Minimise CRM fields before building the prompt', minimise) + `<div class="pg-row">${button('del', 'Deletion request', 'danger')}${button('chat', 'Send a chat')}</div>`,
      onTry() {
        k.ui.toggle('min', (on) => {
          fresh();
          minimise = on;
          drawPrompt(true);
          k.rerun('priv', (t) => chat(t, 0));
        });
        k.ui.click('del', () => {
          fresh();
          k.rerun('priv', (t) => deletion(t, 0));
        });
        k.ui.click('chat', () => {
          fresh();
          drawPrompt(false);
          k.rerun('priv', (t) => chat(t, 0));
        });
      },
      enter() {
        minimise = false;
        drawPrompt(false);
      },
      build(t) {
        st.show(t, 'priv', HOME, true);
        m.drawTrace(t, 1.6, true, privT);
        t.add(() => drawPrompt(false), 1.8);
        chat(t, 2);
        t.add(() => {
          minimise = true;
          k.ui.all<HTMLInputElement>('#pg-min').forEach((e) => (e.checked = true));
          drawPrompt(true);
        }, 4.6);
        chat(t, 5.2);
        deletion(t, 8);
      },
    },
    {
      title: 'PII redaction: black out the names, keep the key',
      body: '<p>Detect with two techniques: <b>regex + checksums</b> for structured IDs (cards with Luhn, IBAN with mod-97, emails) and <b>NER</b> for contextual PII such as names. Then transform: <b>redact/mask</b> (irreversible, safest for logs) or <b>reversible tokenisation</b>: <code>&lt;PERSON_1&gt;</code> placeholders, the mapping in a vault per conversation with a short TTL, real values re-inserted into the reply.</p><p>“Hi, I’m Lena Kraus, card 4111 1111 1111 1111 …”: regex finds the card (Luhn ✔) and email, NER finds the name (score 0.85), the order id stays. The card number is <b>never</b> re-inserted. Measure recall per entity type (≥ 95% on high-risk types like card numbers).</p>',
      try: () =>
        seg('op', 'Transformation', [['token', 'Reversible tokenisation'], ['mask', 'Redact / mask']], op) + toggle('ner', 'NER on (names)', nerOn) + `<div class="pg-row">${button('go', 'Send the message', 'primary')}</div>`,
      onTry() {
        const go = () => {
          fresh();
          k.rerun('pii', (t) => redact(t, 0));
        };
        k.ui.seg('op', (v) => {
          op = v as typeof op;
          go();
        });
        k.ui.toggle('ner', (on) => {
          nerOn = on;
          go();
        });
        k.ui.click('go', go);
      },
      enter() {
        op = 'token';
        nerOn = true;
        writePii(0);
      },
      build(t) {
        st.show(t, 'pii', P_PII);
        m.drawTrace(t, 1.2, true, piiT);
        redact(t, 1.8);
      },
    },
    {
      title: 'Guardrails: bumpers on a bowling lane',
      body: '<p>The model still throws the ball, but rails catch inputs that should never reach it and outputs that should never reach the user. Rails sit at <b>input</b>, <b>retrieval</b>, <b>dialog</b>, <b>execution</b> and <b>output</b>. NeMo Guardrails orchestrates them declaratively (Colang for dialog flows); Llama Guard 4 labels a prompt or a response safe/unsafe against a hazard taxonomy.</p><p>A banking assistant at 1M turns/day: regex PII tokeniser 2 ms, topic classifier 15 ms, Llama Guard on input 60 ms in parallel, output Llama Guard 70 ms, groundedness check 300 ms on 20% of turns. Fast deterministic checks first; perceived overhead ≈ 70–90 ms because input rails run concurrently with the LLM call and cancel it on a flag.</p>',
      try: () =>
        seg('turn', 'This turn', [['pii', 'Has PII'], ['off', 'Off-topic'], ['unsafe', 'Unsafe input'], ['unsafeOut', 'Unsafe output'], ['policy', 'Policy answer'], ['clean', 'Clean']], turn) +
        toggle('par', 'Input rails in parallel with the LLM call', parallel),
      onTry() {
        const go = () => {
          fresh();
          k.rerun('rails', (t) => bowl(t, 0));
        };
        k.ui.seg('turn', (v) => {
          turn = v as Turn;
          go();
        });
        k.ui.toggle('par', (on) => {
          parallel = on;
          go();
        });
      },
      enter() {
        turn = 'pii';
        parallel = true;
      },
      build(t) {
        st.show(t, 'rails', P_LANE);
        bowl(t, 1.8, 'pii');
        t.add(() => {
          turn = 'unsafe';
          k.ui.mark('turn', 'unsafe');
          unpin();
        }, 5);
        bowl(t, 5.2, 'unsafe');
      },
    },
    {
      title: 'Output validation: parse, schema, business rules, encode',
      body: '<p>Treat LLM output like data from an unreliable API partner. Three layers, then the sink: <b>syntactic</b> (prefer native structured outputs, which constrain decoding), <b>schema</b> (zod or JSON Schema; still validate), <b>semantic/business</b> rules (totals add up, ids exist), then <b>encode for the sink</b> (OWASP LLM05). On failure, send the validation errors back and ask for a correction, at most 1–2 retries, then fall back.</p><p>A refund extractor on 10,000 tickets/day: 1.8% do not parse without structured outputs, 0% with strict; 0.6% fail the schema; 0.9% fail <i>amount ≤ order total</i>; after 1 retry 0.12% remain, ~12 a day for humans. The business-rule failures mattered most: the model sometimes added shipping twice.</p>',
      try: () =>
        seg('bad', 'This output', [['ok', 'Valid'], ['json', 'Broken JSON'], ['schema', 'amount as string'], ['rule', 'Shipping twice']], bad) +
        toggle('strict', 'Strict structured outputs', strict) +
        toggle('refine', 'Business-rule refine check', refine) +
        `<div class="pg-row">${button('go', 'Extract a decision', 'primary')}</div>`,
      onTry() {
        const go = () => {
          fresh();
          k.rerun('val', (t) => drop(t, 0));
        };
        k.ui.seg('bad', (v) => {
          bad = v as Bad;
          go();
        });
        k.ui.toggle('strict', (on) => {
          strict = on;
          go();
        });
        k.ui.toggle('refine', (on) => {
          refine = on;
          go();
        });
        k.ui.click('go', go);
      },
      enter() {
        strict = true;
        refine = true;
        bad = 'rule';
      },
      build(t) {
        st.show(t, 'val', P_SIEVE);
        drop(t, 1.8);
      },
    },
    {
      title: 'Differential privacy: noise calibrated to one person',
      body: '<p>Run an analysis with and without your record: if the outputs are almost indistinguishable, nobody learns much about <i>you</i>. <b>(ε, δ)-DP</b>: one person shifts the odds of any outcome by at most e<sup>ε</sup> (e<sup>1</sup> ≈ 2.7, e<sup>0.1</sup> ≈ 1.11). The Laplace mechanism adds noise of scale <b>b = Δ / ε</b>; a count has Δ = 1. The noise is absolute, so it suits large aggregates.</p><p>Hospital count 1,203 at ε = 1: b = 1, the figure lands within about 1,200–1,206. At ε = 0.1 a ward of 4 can read 0 to about 34. Budget: 20 counters a day at ε = 0.1 each is <b>730 per year</b> under basic composition, meaningless; the fix is one monthly release at ε = 0.5. Post-processing (rounding, clamping) is free.</p>',
      try: () =>
        seg('eps', 'ε', [['1', 'ε = 1'], ['0.1', 'ε = 0.1']], eps) +
        seg('grp', 'Group', [['hosp', 'Whole hospital (1,203)'], ['ward', 'A ward of 4']], grp) +
        seg('plan', 'Release plan', [['daily', '20 counters daily'], ['monthly', 'Monthly, ε = 0.5']], plan) +
        `<div class="pg-row">${button('go', 'Release once', 'primary')}</div>`,
      onTry() {
        k.ui.seg('eps', (v) => {
          fresh();
          eps = v as typeof eps;
          drawDp(true);
          release();
        });
        k.ui.seg('grp', (v) => {
          fresh();
          grp = v as typeof grp;
          drawDp(true);
          release();
        });
        k.ui.seg('plan', (v) => {
          fresh();
          plan = v as typeof plan;
          drawBudget(true);
          route([dpBoard, budget], plan === 'daily' ? 'rose' : 'green', 560, () => land(budget, plan === 'daily' ? 'rose' : 'green', 14));
          k.readout('BASIC COMPOSITION', plan === 'daily' ? 'ε = 730 / YEAR' : 'ε = 0.5 / MONTH', plan === 'daily' ? '2 PER DAY · THE GUARANTEE IS MEANINGLESS' : 'FIXED QUERY SET · LEDGER SHOWN TO THE PRIVACY TEAM', plan === 'daily' ? 'rose' : 'green');
        });
        k.ui.click('go', () => {
          fresh();
          release();
        });
      },
      enter() {
        eps = '1';
        grp = 'hosp';
        plan = 'daily';
        marker.x = 0;
        drawDp(false);
        drawBudget(false);
      },
      build(t) {
        st.show(t, 'dp', P_DP);
        t.add(() => drawDp(false), 1.2);
        t.add(release, 2);
        t.add(release, 3.2);
        t.add(() => {
          eps = '0.1';
          k.ui.mark('eps', '0.1');
          drawDp(true);
        }, 4.4);
        t.add(release, 5.4);
        t.add(release, 6.6);
      },
    },
    {
      title: 'DP for LLMs: clip every example, add noise, test with canaries',
      body: '<p>Models memorise training text and can repeat it (Carlini et al. 2021 extracted names, phone numbers and emails from GPT-2). <b>DP-SGD</b> (Abadi et al. 2016): compute a gradient <b>per example</b>, <b>clip</b> each to norm ≤ C, sum, add Gaussian noise σ·C, average, step. An accountant turns that into (ε, δ). It costs utility, far less when fine-tuning a pretrained model with LoRA. DP does <b>not</b> protect RAG context, prompts or logs.</p><p>A team fine-tunes on 200,000 tickets and plants 20 canaries, each repeated 5 times. Plain fine-tune: <b>13 of 20</b> come back verbatim. DP-SGD on a LoRA adapter, user-level, (ε = 8, δ = 1e-6): <b>0 of 20</b>; reply quality drops 3 points (illustrative numbers).</p>',
      try: () => toggle('dp', 'Train with DP-SGD (clip + noise)', dp) + `<div class="pg-row">${button('go', 'Prompt the 20 canaries', 'primary')}</div>`,
      onTry() {
        k.ui.toggle('dp', (on) => {
          fresh();
          dp = on;
          drawSgd(true);
          k.rerun('sgd', (t) => probe(t, 0.6));
        });
        k.ui.click('go', () => {
          fresh();
          k.rerun('sgd', (t) => probe(t, 0));
        });
      },
      enter() {
        dp = false;
        drawSgd(false);
      },
      build(t) {
        st.show(t, 'sgd', P_SGD);
        t.add(() => {
          drawSgd(false);
          m.set(false, clipP, noise);
        }, 1.4);
        grads.forEach((g, i) => t.add(() => route([g, ft], i === 3 ? 'rose' : 'blue', 620), 1.6 + i * 0.1));
        probe(t, 2.8);
        t.add(() => {
          dp = true;
          k.ui.all<HTMLInputElement>('#pg-dp').forEach((e) => (e.checked = true));
          drawSgd(true);
        }, 6.6);
        grads.forEach((g, i) => t.add(() => route([g, noise, ft], i === 3 ? 'amber' : 'blue', 620), 7.4 + i * 0.1));
        probe(t, 8.8);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      tags.length = 0;
      minimise = false;
      op = 'token';
      nerOn = true;
      turn = 'pii';
      parallel = true;
      strict = true;
      refine = true;
      bad = 'rule';
      eps = '1';
      grp = 'hosp';
      plan = 'daily';
      dp = false;
    },
  };
}

const script: TopicScript = {
  marks: ['Data privacy', 'PII redaction', 'Guardrails', 'Output validation', 'Differential privacy', 'DP for LLMs'],
  label:
    'A 3D model of LLM privacy and guardrails on a plinth: a support app sending a minimised prompt to a provider ringed by five vendor questions, with a deletion fanning out to every store; a redaction conveyor with regex, NER, a vault and re-insertion; a bowling lane with input, retrieval, dialog, execution and output rails; a sieve tower of validation plates with a repair loop; a Laplace noise histogram and a privacy budget; and DP-SGD clipping gradients while 20 planted canaries are probed',
  titleBlock: { title: 'PRIVACY · THE DATA CLEAN ROOM', drawing: 'DRAWING S.02 · GENAI.LEARN', scale: '1 PACKET = 1 RECORD · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
