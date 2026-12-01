// Advanced Chunking playground: "The editor's cuts", one station per Learn section on one plinth.
// 1 eight transcript sentences as pillars with a distance bar between each pair, under a sliding threshold plate:
//   bars that break through it are cuts; 2 the Markdown heading tree as floating levels (# Billing, ## Refunds,
//   ### EU / ### US), chunked blindly or along the headings; 3 parents floating on a docstore shelf over their children
//   in the vector index: search small, answer big; 4 a small LLM reads the cached document and prepends context to a
//   chunk before both indexes, beside four towers of top-20 retrieval failure rates.
// Every number on the sheet is the section's own (its text or worked example).
import { seg, slider, toggle } from '../engine/controls';
import { cyl, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.14, el: 0.5, zoom: 0.86, fx: 0, fy: -10 };
const P_TREE: Pose = { az: -0.2, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };
const P_PC: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_CTX: Pose = { az: -0.14, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE EDITOR’S CUTS · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · semantic chunking ================= */
  const DIST = [0.08, 0.11, 0.47, 0.09, 0.13, 0.52, 0.1];
  const DH = 260; // bar height per unit of cosine distance
  const SXs = (i: number) => -420 + i * 120;
  const GROUP: Color[] = ['cyan', 'amber', 'mag', 'blue', 'green', 'rose', 'cyan', 'amber'];
  const sents = Array.from({ length: 8 }, (_, i) => m.box({ x: SXs(i), y: -60, w: 46, d: 46, h: 40, tone: 'cyan', look: 'none', label: `S${i + 1}`, labelAt: 'below', spec: `SENTENCE ${i + 1} of the support-call transcript, embedded (with a buffer of 1 neighbour).` }));
  const dbar = DIST.map((d, i) => m.box({ x: SXs(i) + 60, y: -60, w: 14, d: 14, h: d * DH, tone: 'grey', look: 'none', label: d.toFixed(2).replace(/^0/, ''), spec: `DISTANCE s${i + 1}→s${i + 2} = 1 − cos = ${d.toFixed(2)}${d > 0.4 ? ' (the topic changes)' : ''}.` }));
  const thrP = m.box({ x: 0, y: -60, z0: 0.45 * DH, w: 960, d: 120, h: 2, tone: 'amber', glass: 0.18, shadow: false, look: 'none', label: 'THRESHOLD', labelAt: 'side', spec: 'THE THRESHOLD: the 95th percentile of this document’s distances (≈ 0.45). A distance above it is a breakpoint.' });
  const semC = card(k, m, { x: 0, y: 250, w: 520, h: 74, spec: 'THE CHUNKS between breakpoints. Always add min/max size bounds.' });
  const semL = rows(k, semC.g, -244, 28, 2, 22);
  st.add('sem', [...sents, ...dbar, thrP], [semC]);
  let thr = 45; // hundredths
  function drawSem(animate: boolean) {
    const t = thr / 100;
    if (animate) clock.to(thrP, { z0: t * DH, duration: 0.4, ease: 'power3.out' });
    else thrP.z0 = t * DH;
    const groups: number[][] = [[0]];
    DIST.forEach((d, i) => (d > t ? groups.push([i + 1]) : groups[groups.length - 1].push(i + 1)));
    groups.forEach((g, gi) => g.forEach((s) => m.tone(sents[s], GROUP[gi % GROUP.length])));
    dbar.forEach((b, i) => m.tone(b, DIST[i] > t ? 'rose' : 'grey'));
    const names = thr === 45 ? [' refund', ' delivery', ' login'] : [];
    semL[0].textContent = groups.map((g, gi) => `[s${g[0] + 1}${g.length > 1 ? `–s${g[g.length - 1] + 1}` : ''}]${names[gi] ?? ''}`).join(' ');
    semL[1].textContent = thr === 45 ? 'p95 ≈ 0.45: cuts after s3 and s6, where the topic changes' : groups.length === 1 ? 'no breakpoint: one chunk mixes all three topics' : groups.length > 3 ? 'too low: cuts inside a topic (merge tiny chunks)' : 'threshold moved off the 95th percentile';
    semL[1].style.fill = `var(--${thr === 45 ? 'green' : 'amber'})`;
    k.readout(`THRESHOLD ${t.toFixed(2)}`, `${groups.length} CHUNK${groups.length > 1 ? 'S' : ''}`, 'CUT WHERE 1 − COS(e_i, e_i+1) SPIKES', thr === 45 ? 'green' : 'amber');
  }
  function walk(t: gsap.core.Timeline, at: number) {
    dbar.forEach((b, i) =>
      t.add(() => {
        m.send([R(sents[i]), R(b, 2), R(sents[i + 1])], DIST[i] > 0.4 ? 'rose' : 'cyan', { speed: 420 });
        if (DIST[i] > thr / 100) land(b, 'rose', 12);
      }, at + i * 0.4),
    );
  }

  /* ================= 2 · structure-aware chunking ================= */
  const h1 = m.box({ x: -250, y: -170, z0: 120, w: 150, d: 70, h: 18, tone: 'mag', look: 'none', label: '# BILLING', spec: '# Billing: the top heading.' });
  const h2 = m.box({ x: -250, y: -30, z0: 60, w: 150, d: 70, h: 18, tone: 'blue', look: 'none', label: '## REFUNDS', spec: '## Refunds' });
  const eu = m.box({ x: -380, y: 120, w: 130, d: 70, h: 26, tone: 'cyan', look: 'none', label: '### EU CUSTOMERS', sub: 'cancel within 14 days', labelAt: 'front', spec: '### EU customers: “You may cancel within 14 days…”' });
  const us = m.box({ x: -120, y: 120, w: 130, d: 70, h: 26, tone: 'cyan', look: 'none', label: '### US CUSTOMERS', sub: 'refunds within 30 days', labelAt: 'front', spec: '### US customers: “Refunds within 30 days…”' });
  const blob = m.box({ x: -250, y: 120, w: 400, d: 76, h: 30, tone: 'grey', look: 'none', label: 'ONE 512-TOKEN CHUNK · NO HEADING', labelAt: 'below', spec: 'RECURSIVE 512: the EU and US rules land in one chunk with no heading; 30 days appears first.' });
  const tree = [m.beam(() => [h1.x, h1.y, h1.z0], () => [h2.x, h2.y, h2.z0 + h2.H], 'mag'), m.beam(() => [h2.x, h2.y, h2.z0], () => [eu.x, eu.y, eu.H], 'blue'), m.beam(() => [h2.x, h2.y, h2.z0], () => [us.x, us.y, us.H], 'blue')];
  tree.forEach((b) => m.beamStyle(b, { dash: 'solid', width: 1.6 }));
  const sUser = m.box({ x: 420, y: 130, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', sub: '“REFUND WINDOW FOR EU”', labelAt: 'front', spec: '“refund window for EU”' });
  const strC = card(k, m, { x: 260, y: -110, w: 420, h: 96, spec: 'THE CHUNK TEXT: the heading path goes in metadata and in the text, so the embedding knows where it lives.' });
  const strL = rows(k, strC.g, -196, 28, 3, 22);
  st.add('tree', [h1, h2, eu, us, blob, sUser], [strC], tree);
  let headers = true;
  function drawTree(animate: boolean) {
    const show = (on: boolean, ...ps: Prism[]) => (animate ? m.toggle(on, ...ps) : m.set(on, ...ps));
    show(headers, eu, us);
    show(!headers, blob);
    tree.forEach((b) => (b.on = headers ? 1 : 0.15));
    strL[0].textContent = headers ? '{h1: Billing, h2: Refunds, h3: EU customers}' : '“…cancel within 14 days… Refunds within 30 days…”';
    strL[1].textContent = headers ? '“Billing > Refunds > EU customers: You may…”' : 'no heading: the chunk never says which is EU';
    strL[2].textContent = headers ? 'EU chunk 0.86 · US chunk 0.71 → 14 days' : '30 days appears first → the model answers 30 days';
    strL[2].style.fill = `var(--${headers ? 'green' : 'rose'})`;
    k.readout('“REFUND WINDOW FOR EU”', headers ? '14 DAYS' : '30 DAYS (WRONG)', headers ? 'HEADER SPLITTING · BREADCRUMB ON EVERY CHUNK' : 'RECURSIVE 512 · EU AND US IN ONE CHUNK', headers ? 'green' : 'rose');
  }
  function askTree(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawTree(false);
      const tgt = headers ? eu : blob;
      m.send([R(sUser), R(tgt)], headers ? 'green' : 'rose', { speed: 520, onDone: () => land(tgt, headers ? 'green' : 'rose', 14) });
    }, at);
  }

  /* ================= 3 · parent-child ================= */
  const PX = [-330, -110, 110, 330];
  const PNAME = ['', 'P-059', '', 'P-140'];
  const parents = PX.map((x, i) => m.box({ x, y: -190, z0: 90, w: 150, d: 50, h: 40, tone: 'blue', look: 'none', label: PNAME[i] || undefined, sub: i === 1 ? '“VACATION POLICY” · 1,400 TOK' : undefined, spec: i === 1 ? 'PARENT p-059 “Vacation Policy”: a whole section in the docstore, not embedded.' : i === 3 ? 'PARENT p-140: holds the sick-leave child c-0981.' : 'A PARENT SECTION (avg 1,400 tokens) in the docstore.' }));
  const shelf = m.box({ x: 0, y: -190, z0: 82, w: 880, d: 70, h: 6, tone: 'grey', look: 'none', glass: 0.5, label: 'DOCSTORE', labelAt: 'side', spec: 'THE DOCSTORE (Postgres, Redis, S3): parent text stored once, keyed by parent_id.' });
  const kids = PX.flatMap((x, pi) => Array.from({ length: 7 }, (_, ci) => ({ pi, ci, o: m.box({ x: x - 60 + (ci % 4) * 40, y: -60 + Math.floor(ci / 4) * 46, w: 30, d: 30, h: 8, tone: 'cyan', look: 'none', shadow: false, spec: `CHILD of parent ${pi + 1}: ~200 tokens, embedded with parent_id in metadata.` }) })));
  const hits: [number, number, string, string][] = [
    [1, 2, 'C-0412 · 0.88', '“Up to 5 unused days may be carried over…”'],
    [1, 3, 'C-0413 · 0.81', 'the next child in the same section'],
    [3, 1, 'C-0981 · 0.64', 'sick leave'],
  ];
  const hitO = hits.map(([pi, ci, l, s]) => {
    const o = kids.find((c) => c.pi === pi && c.ci === ci)!.o;
    o.g.dataset.spec = `CHILD HIT ${l}: ${s}.`;
    o.g.setAttribute('aria-label', o.g.dataset.spec);
    return o;
  });
  const pLlm = m.box({ x: 440, y: 140, w: 110, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'LLM', labelAt: 'front', spec: 'THE LLM reads whatever reaches the prompt.' });
  const pUser = m.box({ x: -460, y: 160, w: 56, d: 56, h: 30, look: 'person', label: 'QUERY', labelAt: 'front', spec: '“Can I carry over unused vacation days?”' });
  const pcC = card(k, m, { x: 0, y: 240, w: 520, h: 96, spec: 'WHAT THE MODEL SEES.' });
  const pcL = rows(k, pcC.g, -244, 28, 3, 22);
  const ups = hitO.map((o, i) => m.beam(() => [o.x, o.y, o.H + o.lift], () => { const p = parents[hits[i][0]]; return [p.x, p.y, p.z0 + p.lift]; }, 'blue'));
  st.add('pc', [...parents, shelf, ...kids.map((c) => c.o), pLlm, pUser], [pcC], ups);
  let parentsOn = true;
  function drawPc() {
    pcL[2].textContent = 'hits: c-0412 0.88 · c-0413 0.81 · c-0981 0.64';
    pcL[0].textContent = parentsOn ? 'p-059 + p-140 (deduplicated) ≈ 2,800 tokens' : 'c-0412: “Up to 5 unused days may be carried over…”';
    pcL[1].textContent = parentsOn ? '“…unless your manager approves an exception in writing.”' : 'the rule, but not the exception after it';
    pcL[1].style.fill = `var(--${parentsOn ? 'green' : 'rose'})`;
    k.readout(parentsOn ? 'PROMPT GETS 2 PARENTS' : 'PROMPT GETS CHILDREN ONLY', parentsOn ? '≈ 2,800 TOKENS' : '200-TOKEN CHUNKS', '180 PARENTS · 1,260 CHILDREN (AVG 7 PER PARENT)', parentsOn ? 'green' : 'rose');
  }
  function askPc(t: gsap.core.Timeline, at: number) {
    const on = parentsOn;
    t.add(() => {
      drawPc();
      ups.forEach((b) => (b.on = 0));
      [...parents, ...hitO].forEach((o) => clock.to(o, { lift: 0, duration: 0.3 }));
      hitO.forEach((o) => m.tone(o, 'cyan'));
      [1, 3].forEach((pi) => m.tone(parents[pi], 'blue'));
      hitO.forEach((o) => m.send([R(pUser), R(o)], 'amber', { speed: 520, onDone: () => {
        m.tone(o, 'green');
        clock.to(o, { lift: 10, duration: 0.3 });
      } }));
    }, at);
    if (on) {
      t.add(() => {
        m.beamOn(clock.timeline(), 0, true, ...ups);
        [1, 3].forEach((pi) => {
          clock.to(parents[pi], { lift: 16, duration: 0.4 });
          m.tone(parents[pi], 'green');
        });
      }, at + 1.8);
      t.add(() => [1, 3].forEach((pi) => m.send([R(parents[pi]), R(pLlm)], 'green', { speed: 520, onDone: () => land(pLlm, 'green') })), at + 2.6);
    } else t.add(() => hitO.forEach((o) => m.send([R(o), R(pLlm)], 'rose', { speed: 520, onDone: () => land(pLlm, 'rose') })), at + 2);
  }

  /* ================= 4 · contextual chunking ================= */
  const doc = m.prism({ x: -440, y: -130, base: cyl(50), h: 70, tone: 'blue', look: 'db', label: 'WHOLE DOCUMENT', sub: '9K-TOKEN 10-Q · CACHED PREFIX', spec: 'THE WHOLE DOCUMENT is the cached prompt prefix, so each extra chunk pays only for the chunk and the output.' });
  const chunk = m.box({ x: -440, y: 110, w: 90, d: 60, h: 22, tone: 'amber', look: 'none', label: 'CHUNK', sub: '“REVENUE INCREASED 3%…”', labelAt: 'front', spec: '“Revenue increased 3% over the previous quarter, driven by subscription growth.” Which company? Which quarter?' });
  const small = m.box({ x: -220, y: -10, w: 110, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'SMALL LLM', sub: '“SITUATE THIS CHUNK”', labelAt: 'front', spec: 'A SMALL, CHEAP MODEL sees the whole document plus the chunk and answers only with a short succinct context.' });
  const base = m.box({ x: -10, y: -10, w: 120, d: 70, h: 22, tone: 'amber', look: 'none', spec: 'THE ORIGINAL CHUNK, kept for display and citation.' });
  const ctx = m.box({ x: -10, y: -10, z0: 22, w: 120, d: 70, h: 16, tone: 'green', look: 'none', label: '+ 62-TOKEN CONTEXT', spec: 'THE CONTEXT: “This chunk is from ACME Corp’s Q2 2023 10-Q, section ‘Results of Operations’, describing Q2 revenue versus Q1 2023 ($314M).”' });
  const emb = m.prism({ x: 190, y: -150, base: cyl(42), h: 40, tone: 'cyan', look: 'db', label: 'EMBEDDING INDEX', spec: 'THE EMBEDDING INDEX: context + chunk is embedded.' });
  const bm = m.prism({ x: 190, y: 120, base: cyl(42), h: 40, tone: 'cyan', look: 'db', label: 'BM25 INDEX', labelAt: 'front', spec: 'THE BM25 INDEX: context + chunk is indexed too, so “ACME” and “Q2 2023” now match.' });
  const FAIL: [number, string, string][] = [
    [5.7, 'BASE', 'baseline'],
    [3.7, '+EMB', 'contextual embeddings (−35%)'],
    [2.9, '+BM25', 'adding contextual BM25 (−49%)'],
    [1.9, '+RERANK', 'with reranking (−67%)'],
  ];
  const fails = FAIL.map(([v, n, s], i) => m.box({ x: 340 + i * 62, y: -10, w: 44, d: 44, h: v * 20, tone: i ? 'green' : 'rose', look: 'none', label: `${v}%`, sub: n, labelAt: i % 2 ? 'below' : 'top', spec: `TOP-20 RETRIEVAL FAILURE ${v}%: ${s}.` }));
  st.add('ctx', [doc, chunk, small, base, ctx, emb, bm, ...fails]);
  let prepend = true;
  let stack = 3;
  function drawCtx(animate: boolean) {
    if (animate) m.toggle(prepend, ctx);
    else m.set(prepend, ctx);
    fails.forEach((o, i) => clock.to(o, { lift: i === stack ? 14 : 0, duration: 0.35 }));
    const [v, , s] = FAIL[stack];
    k.readout(prepend ? 'CONTEXTUALISED CHUNK' : 'PLAIN CHUNK', prepend ? 'COS 0.79 · RANK 2' : 'COS 0.41 · RANK 37', `“ACME REVENUE GROWTH Q2 2023” · FAILURE ${v}%: ${s.toUpperCase()}`, prepend ? 'green' : 'rose');
  }
  function situate(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawCtx(false);
      m.send([R(doc), R(small)], 'blue', { speed: 520 });
      m.send([R(chunk), R(small)], 'amber', { speed: 520, onDone: () => land(small, 'mag') });
    }, at);
    t.add(() => {
      if (prepend) m.send([R(small), R(ctx)], 'green', { speed: 520, onDone: () => land(ctx, 'green') });
      m.send([R(chunk), R(base)], 'amber', { speed: 520 });
    }, at + 1.4);
    t.add(() => [emb, bm].forEach((ix) => m.send([R(prepend ? ctx : base), R(ix)], prepend ? 'green' : 'amber', { speed: 520, onDone: () => land(ix, 'cyan') })), at + 2.6);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Semantic chunking: cut where the topic changes',
      body: '<p>Instead of cutting every N tokens, cut where the subject changes, like an editor inserting section breaks. Embed each sentence (with a neighbour or two), compute the cosine <b>distance</b> between consecutive ones, and cut where it spikes above a threshold: by default the <b>95th percentile</b> of the document’s own distances. Then enforce min/max sizes.</p><p>A support call: 0.47 at refund → delivery and 0.52 at delivery → password reset. With p95 ≈ 0.45 it cuts after s3 and s6: <b>[s1–s3] refund, [s4–s6] delivery, [s7–s8] login</b>. Best for unstructured, topic-hopping text.</p>',
      try: () => slider('thr', 'Threshold', 5, 60, thr, ''),
      onTry() {
        k.ui.bind(
          'thr',
          '',
          (v) => {
            k.finishBuild();
            thr = v;
            drawSem(true);
          },
          (v) => (v / 100).toFixed(2),
        );
      },
      enter() {
        thr = 45;
      },
      build(t) {
        st.show(t, 'sem', HOME, true);
        t.add(() => drawSem(false), 0.05);
        walk(t, 2.2);
        k.note(t, 5.2, m.atPose(HOME, dbar[5].x, dbar[5].y, DIST[5] * DH), { x: 860, y: 120 }, ['0.52: delivery → login'], 'rose');
      },
    },
    {
      title: 'Structure-aware chunking: the author already chunked it',
      body: '<p>Headings, sections, list items and functions are the author’s own cuts. Parse to structure first, split on <code>#</code>, <code>##</code>, <code>###</code> (or h1–h3, or functions), and carry the <b>breadcrumb</b> in metadata and in the text: “Billing > Refunds > EU”. Recurse inside big sections, merge tiny ones, keep tables, code and lists atomic.</p><p>A docs page: recursive 512-token splitting puts the EU and US refund rules in one chunk with no heading, and “refund window for EU” gets <b>30 days</b> (wrong). Header splitting gives two chunks: EU scores 0.86 vs US 0.71, and the answer is <b>14 days</b>.</p>',
      try: () => seg('split', 'Splitter', [['rec', 'Recursive 512'], ['hdr', 'Header splitting']], headers ? 'hdr' : 'rec'),
      onTry() {
        k.ui.seg('split', (v) => {
          k.finishBuild();
          headers = v === 'hdr';
          drawTree(true);
          m.clear();
          k.rerun('tree', (t) => askTree(t, 0.8));
        });
      },
      enter() {
        headers = false;
      },
      build(t) {
        st.show(t, 'tree', P_TREE);
        m.beamOn(t, 0.8, true, ...tree);
        askTree(t, 1.6);
        t.add(() => {
          headers = true;
          k.ui.mark('split', 'hdr');
          drawTree(true);
        }, 4);
        askTree(t, 5);
      },
    },
    {
      title: 'Parent-child chunking: search small, answer big',
      body: '<p>Small chunks are index entries, precise to find; big chunks are book pages, useful to read. Split each document into <b>parents</b> (a section, 1–2K tokens) and each parent into <b>children</b> (100–300 tokens). Embed only the children, each with <code>parent_id</code>; keep parent text once in a docstore.</p><p>A 120-page handbook: 180 parents, 1,260 children. “Can I carry over unused vacation days?” hits c-0412 (0.88) and c-0413 (0.81), both in p-059, plus c-0981 (0.64) in p-140. Two parents, ≈ 2,800 tokens, including “…unless your manager approves an exception in writing.”</p>',
      try: () => toggle('par', 'Swap child hits for their parents', parentsOn),
      onTry() {
        k.ui.toggle('par', (on) => {
          k.finishBuild();
          parentsOn = on;
          m.clear();
          k.rerun('pc', (t) => askPc(t, 0));
        });
      },
      enter() {
        parentsOn = true;
      },
      build(t) {
        st.show(t, 'pc', P_PC);
        askPc(t, 1.6);
      },
    },
    {
      title: 'Contextual chunking: label every index card',
      body: '<p>“Revenue increased 3% over the previous quarter”: which company, which quarter? A small LLM that sees the <b>whole document</b> writes 50–100 tokens situating each chunk; you <b>prepend</b> it for both the embedding and the BM25 index and display the original. With prompt caching on the document, Anthropic estimated <b>~$1.02 per 1M document tokens</b>.</p><p>Here 62 tokens of context lift the chunk from cosine 0.41 (rank 37, missed) to <b>0.79 (rank 2)</b>. Reported top-20 failure rate: 5.7% → 3.7% (contextual embeddings) → 2.9% (+ BM25) → 1.9% (+ reranking).</p>',
      try: () => toggle('pre', 'Prepend the generated context', prepend) + seg('stack', 'Failure rate', FAIL.map(([v, n], i) => [String(i), `${n} ${v}%`] as [string, string]), String(stack)),
      onTry() {
        k.ui.toggle('pre', (on) => {
          k.finishBuild();
          prepend = on;
          m.clear();
          k.rerun('ctx', (t) => situate(t, 0));
        });
        k.ui.seg('stack', (v) => {
          k.finishBuild();
          stack = +v;
          drawCtx(false);
        });
      },
      enter() {
        prepend = true;
        stack = 3;
      },
      build(t) {
        st.show(t, 'ctx', P_CTX);
        situate(t, 1.6);
        [0, 1, 2, 3].forEach((i) =>
          t.add(() => {
            stack = i;
            k.ui.mark('stack', String(i));
            drawCtx(false);
          }, 4.6 + i * 0.9),
        );
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      thr = 45;
      headers = true;
      parentsOn = true;
      prepend = true;
      stack = 3;
    },
  };
}

const script: TopicScript = {
  marks: ['Semantic', 'Structure-aware', 'Parent-child', 'Contextual'],
  label:
    'A 3D model of advanced chunking, one station per section on a plinth: transcript sentences with distance bars under a threshold plate, a floating heading tree chunked by headers, parent sections on a docstore shelf over their indexed children, and a small LLM prepending context to a chunk beside failure-rate towers',
  titleBlock: { title: 'ADV. CHUNKING · THE EDITOR’S CUTS', drawing: 'DRAWING C.02 · GENAI.LEARN', scale: '1 PILLAR = 1 SENTENCE · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
