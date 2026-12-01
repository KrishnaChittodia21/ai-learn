// Document Ingestion playground: "The loading dock", one station per Learn section on one plinth.
// 1 three source stacks (9,000 Confluence pages, 2,500 PDFs, 500 scans) routed to three parsers, cleaned and indexed,
//   with a sha256 manifest that turns a nightly re-run into 140 files; 2 a two-column PDF page painted on the floor with
//   the reading order a parser reconstructs, three parser families and the pricing table; 3 a 6.0M-token tower whose
//   boilerplate and duplicate slabs fall away rule by rule; 4 a 40-page scanned lease climbing an OCR cost staircase.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_PARSE: Pose = { az: -0.12, el: 0.72, zoom: 0.86, fx: 0, fy: 0 };
const P_CLEAN: Pose = { az: -0.22, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };
const P_OCR: Pose = { az: -0.18, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE LOADING DOCK · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: (Prism | Way)[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => (Array.isArray(s) ? s : R(s))), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · the pipeline ================= */
  const SRC: [string, string, number, Color][] = [
    ['CONFLUENCE', '9,000 PAGES', 9000, 'blue'],
    ['DIGITAL PDFS', '2,500 FILES', 2500, 'cyan'],
    ['SCANS', '500 CONTRACTS', 500, 'amber'],
  ];
  const PARSERS: [string, string][] = [
    ['HTML PARSER', '1.2 S / 100 PAGES'],
    ['PYMUPDF', '~0.02 S / PAGE'],
    ['OCR', '~1.5 S / PAGE'],
  ];
  const srcs = SRC.map(([n, s, c, tone], i) => m.box({ x: -470, y: -200 + i * 150, w: 70, d: 60, h: 20 + c / 300, tone, look: 'none', label: n, sub: s, labelAt: 'side', spec: `${n}: ${s}. 12,000 files in all.` }));
  const router = m.prism({ x: -230, y: -50, base: hex(52), h: 30, tone: 'mag', look: 'none', label: 'DETECT & ROUTE', sub: 'MIME · TEXT LAYER?', spec: 'DETECT & ROUTE: MIME type, is there a text layer, which language.' });
  const parsers = PARSERS.map(([n, s], i) => m.box({ x: -80, y: -200 + i * 150, w: 110, d: 70, h: 26, tone: SRC[i][3], look: 'none', label: n, sub: s, labelAt: 'side', spec: `${n}: ${s}.` }));
  const clean = m.box({ x: 170, y: -50, w: 110, d: 80, h: 30, tone: 'green', look: 'none', label: 'CLEAN + ENRICH', sub: 'SOURCE · PAGE · ACL · HASH', spec: 'CLEAN + ENRICH: normalise, de-boilerplate, dedupe; add source, page, section, version, ACL, hash.' });
  const index = m.prism({ x: 390, y: -50, base: cyl(52), h: 44, tone: 'cyan', look: 'db', label: 'CHUNK → EMBED → INDEX', spec: 'CHUNK → EMBED → INDEX: covered in the next topics.' });
  const manifest = m.prism({ x: -230, y: 190, base: cyl(46), h: 34, tone: 'amber', look: 'db', label: 'MANIFEST', sub: 'SHA256(CONTENT) · PARSER VER', labelAt: 'front', spec: 'THE MANIFEST: every record keyed by sha256(content) + parser version, so a re-run of unchanged content is a no-op.' });
  const metaC = card(k, m, { x: 300, y: 225, w: 420, h: 96, spec: 'TRACEABILITY: a chunk’s metadata leads back to file, page and parser, so a bad parse can be re-run in isolation.' });
  txt(k, metaC.g, -196, 26, 'ONE CHUNK’S METADATA', 'pg-lbl');
  rows(k, metaC.g, -196, 52, 2, 22).forEach((e, i) => (e.textContent = ['{source: "contracts/acme-2024.pdf", page: 17,', ' parser: "tesseract-5.4", hash: "9f2c…"}'][i]));
  st.add('pipe', [...srcs, router, ...parsers, clean, index, manifest], [metaC]);
  let nightly = false;
  function run(t: gsap.core.Timeline, at: number, night = nightly) {
    t.add(() => k.readout(night ? 'NIGHTLY RE-RUN' : 'FIRST RUN', night ? '140 FILES' : '12,000 FILES', night ? 'NEW SHA256 ONLY · 3 H → 4 MIN' : 'EVERY FILE ROUTED, PARSED, CLEANED, INDEXED', night ? 'green' : undefined), at);
    for (let i = 0; i < 9; i++) {
      const s = i % 3;
      const changed = !night || i === 4;
      t.add(() => {
        if (!changed) return route([srcs[s], router, manifest], 'amber', 640, () => land(manifest, 'amber', 4));
        route([srcs[s], router, manifest, router, parsers[s], clean, index], SRC[s][3], 680, () => land(index, 'cyan', 8));
      }, at + 0.3 + i * 0.4);
    }
    if (night) t.add(() => m.tag(manifest.x, manifest.y, 80, 'SKIP: SHA256 UNCHANGED', 'amber'), at + 1);
  }

  /* ================= 2 · parsing ================= */
  const PG = { x: -440, y: -230, w: 360, d: 400 };
  const page = m.plane({ x: PG.x, y: PG.y, kind: 'floor', spec: 'A DIGITAL PDF PAGE: instructions for where to paint glyphs, not paragraphs. Two columns and a pricing table.' });
  k.mk('rect', { class: 'pg-ink', x: 0, y: 0, width: PG.w, height: PG.d, rx: 4 }, page.g);
  for (let c = 0; c < 2; c++) for (let r = 0; r < 9; r++) k.mk('rect', { x: 24 + c * 172, y: 26 + r * 22, width: r === 8 ? 90 : 140, height: 7, rx: 3, fill: 'var(--pen-3)' }, page.g);
  const TB = { x: 24, y: 236, w: 312, h: 132 };
  k.mk('rect', { class: 'pg-ink-thin', x: TB.x, y: TB.y, width: TB.w, height: TB.h }, page.g);
  k.mk('path', { class: 'pg-ink-thin', d: `M${TB.x},${TB.y + 44}H${TB.x + TB.w}M${TB.x},${TB.y + 88}H${TB.x + TB.w}M${TB.x + 104},${TB.y}V${TB.y + TB.h}M${TB.x + 208},${TB.y}V${TB.y + TB.h}` }, page.g);
  const CELLS = [['Plan', 'Seats', 'Price'], ['Basic', '5', '$10'], ['Pro', '20', '$35']];
  CELLS.forEach((r, ri) => r.forEach((c, ci) => (txt(k, page.g, TB.x + 52 + ci * 104, TB.y + 30 + ri * 44, c, ri ? 'pg-note' : 'pg-note-k', 'middle').style.fontSize = '17px')));
  // the reading order: across both columns line by line (wrong) or down one column, then the other (right)
  const lineY = (r: number) => PG.y + 30 + r * 22;
  const zig: Way[] = [0, 1, 2, 3].flatMap((r) => [[PG.x + 24, lineY(r), 3, 0] as Way, [PG.x + 336, lineY(r), 3, 0] as Way]);
  const cols: Way[] = [[PG.x + 24, lineY(0), 3, 0], [PG.x + 164, lineY(0), 3, 0], [PG.x + 164, lineY(8), 3, 0], [PG.x + 196, lineY(0), 3, 1], [PG.x + 336, lineY(0), 3, 0], [PG.x + 336, lineY(8), 3, 0]];
  const FAM: [string, string, Color, string][] = [
    ['PYPDF / PYMUPDF', '100S OF PAGES / S', 'blue', 'TEXT-LAYER EXTRACTORS: fast, exact characters; weak on multi-column reading order and tables.'],
    ['PDFPLUMBER', '~1–10 PAGES / S', 'amber', 'RULE-BASED TABLE TOOLS: fine control of ruled tables; tuning per layout, no OCR.'],
    ['DOCLING', '~0.5–5 PAGES / S', 'mag', 'LAYOUT-MODEL PARSERS: headings, reading order, tables → Markdown; slower, may need a GPU.'],
  ];
  const fams = FAM.map(([n, s, c, spec], i) => m.box({ x: 90 + i * 160, y: -170, w: 100, d: 80, h: 20 + i * 18, tone: c, look: 'none', label: n, sub: s, spec }));
  const pUser = m.box({ x: 480, y: -40, w: 56, d: 56, h: 30, look: 'person', label: 'USER', sub: '“HOW MUCH IS PRO?”', labelAt: 'front', spec: '“How much is Pro?” retrieves the chunk the parser produced.' });
  const outC = card(k, m, { x: 170, y: 225, w: 440, h: 124, spec: 'WHAT THE PARSER HANDS ON: Markdown plus typed elements with page numbers, not one flat string.' });
  const outH = txt(k, outC.g, -206, 28, '', 'pg-lbl');
  const outL = rows(k, outC.g, -206, 56, 3, 22);
  st.add('parse', [...fams, pUser], [page, outC]);
  let parser: 'pypdf' | 'docling' = 'pypdf';
  function drawParser() {
    const flat = parser === 'pypdf';
    fams.forEach((o, i) => clock.to(o, { lift: (flat ? i === 0 : i === 2) ? 14 : 0, duration: 0.35 }));
    outH.textContent = flat ? 'PLAIN PYPDF · ONE FLAT STRING' : 'DOCLING · MARKDOWN + TABLE';
    outH.style.fill = `var(--${flat ? 'rose' : 'green'})`;
    outL[0].textContent = flat ? '“Transformers use attention / Results on GLUE show /' : '| Plan | Seats | Price |';
    outL[1].textContent = flat ? ' to weigh tokens…” · “Plan Seats Price Basic 5 $10 Pro 20 $35”' : '| Basic | 5 | $10 |   | Pro | 20 | $35 |';
    outL[2].textContent = flat ? '→ the LLM guesses $10' : '→ “Pro” and “$35” share a row: the LLM answers $35';
    outL[2].style.fill = `var(--${flat ? 'rose' : 'green'})`;
    k.readout('“HOW MUCH IS PRO?”', flat ? '$10 (GUESS)' : '$35', flat ? 'COLUMNS INTERLEAVED · TABLE FLATTENED' : 'READING ORDER AND TABLE RECOVERED', flat ? 'rose' : 'green');
  }
  function read(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawParser();
      const flat = parser === 'pypdf';
      m.send(flat ? zig : cols, flat ? 'rose' : 'green', { speed: 520 });
    }, at);
    t.add(() => route([[PG.x + 180, TB.y + PG.y + 60, 5, 0], fams[parser === 'pypdf' ? 0 : 2], pUser], parser === 'pypdf' ? 'rose' : 'green', 560, () => land(pUser, parser === 'pypdf' ? 'rose' : 'green', 14)), at + 2.6);
  }

  /* ================= 3 · preprocessing ================= */
  const MT = 40; // tower height per 1M tokens
  const TX = 20;
  const TY = 0;
  type Rule = 'hdr' | 'ftr' | 'exact' | 'near';
  const SLABS: [Rule | 'core', string, string, number, Color][] = [
    ['core', '4.1M TOKENS', 'CLEAN TEXT', 4.1, 'green'],
    ['near', 'NEAR-DUPLICATES', '310 FILES · JACCARD 0.96', 0, 'mag'],
    ['exact', 'EXACT DUPLICATES', '420 FILES', 0, 'blue'],
    ['ftr', '“PAGE N OF M”', '−160K TOKENS', 0.16, 'amber'],
    ['hdr', '“ACME CONFIDENTIAL”', '−410K TOKENS · 41,000 PAGES', 0.41, 'rose'],
  ];
  // the duplicate slabs share what is left of the 6.0M; the section gives their file counts, not their token counts
  const dupM = (6.0 - 4.1 - 0.41 - 0.16) / 2;
  const slabs = SLABS.map(([key, n, s, mt, c]) => ({ key, o: m.box({ x: TX, y: TY, z0: 0, w: 130, d: 130, h: (mt || dupM) * MT, tone: c, look: 'none', shadow: key === 'core', label: n, sub: s, labelAt: 'side', spec: `${n}: ${s}.` }) }));
  const STEPS: [string, string][] = [
    ['NFKC + FTFY', 'ﬁ → fi · â€™ → ’'],
    ['DE-HYPHENATE', 'infor-⏎mation → information'],
    ['HEADERS / FOOTERS', 'ON > 50% OF PAGES'],
    ['DEDUPE', 'SHA256 · MINHASH ≥ 0.9'],
  ];
  const washers = STEPS.map(([n, s], i) => m.box({ x: -480, y: -200 + i * 110, w: 100, d: 62, h: 18, tone: 'cyan', look: 'none', label: n, sub: s, labelAt: 'side', spec: `${n}: ${s}. Deterministic and versioned: the same input gives byte-identical output.` }));
  const TOP5 = [0, 1, 2, 3, 4].map((i) => m.box({ x: 270 + i * 62, y: -160, w: 46, d: 46, h: 22, tone: 'amber', look: 'none', label: i === 2 ? 'TOP-5 · “PARENTAL LEAVE POLICY”' : undefined, spec: 'A TOP-5 RESULT for “parental leave policy”.' }));
  st.add('clean', [...slabs.map((s) => s.o), ...washers, ...TOP5]);
  const on: Record<Rule, boolean> = { hdr: true, ftr: true, exact: true, near: true };
  function drawTower(animate: boolean) {
    let z = 0;
    slabs.forEach(({ key, o }) => {
      const keep = key === 'core' || !on[key];
      if (animate) {
        m.toggle(keep, o);
        clock.to(o, { z0: z, duration: 0.6, ease: 'power3.inOut' });
      } else {
        m.set(keep, o);
        o.z0 = z;
      }
      if (keep) z += o.H;
    });
    const all = Object.values(on).every(Boolean);
    const dedup = on.exact && on.near;
    TOP5.forEach((o, i) => m.tone(o, dedup ? (['amber', 'cyan', 'mag', 'blue', 'green'] as Color[])[i] : i < 4 ? 'rose' : 'cyan'));
    const removed = [on.hdr && 'HEADER −410K', on.ftr && 'FOOTERS −160K', on.exact && '420 DUP FILES', on.near && '310 NEAR-DUPS'].filter(Boolean).join(' · ');
    k.readout('HR CORPUS · 3,000 PDFS', all ? '4.1M TOKENS' : '6.0M TOKENS', all ? '6.0M → 4.1M (−32%) · EMBEDDING COST DOWN TOO' : removed ? `REMOVED SO FAR: ${removed}` : 'RAW: NOTHING REMOVED', all ? 'green' : undefined);
    if (!dedup) m.tag(TOP5[1].x + 30, TOP5[1].y, 60, '4 COPIES OF THE SAME PARAGRAPH', 'rose');
  }
  function wash(t: gsap.core.Timeline, at: number) {
    washers.forEach((w, i) => t.add(() => route([w, [TX, TY, 60, 1]], 'cyan', 600), at + i * 0.4));
  }

  /* ================= 4 · OCR ================= */
  const pages = Array.from({ length: 40 }, (_, i) => {
    const digital = i >= 38;
    const hand = i === 30;
    return m.box({ x: -470 + (i % 8) * 26, y: 40 + Math.floor(i / 8) * 26, w: 20, d: 20, h: 5, tone: hand ? 'mag' : digital ? 'blue' : 'amber', look: 'none', shadow: false, label: i === 4 ? 'SCANNED LEASE · 40 PAGES' : undefined, spec: hand ? 'PAGE 31: a handwritten addendum.' : digital ? 'A PAGE WITH A TEXT LAYER: the normal parser reads it.' : 'A SCANNED PAGE: PyMuPDF returns 0 characters.' });
  });
  const ENG: [string, string, Color, string][] = [
    ['TEXT LAYER?', '< ~50 CHARS → OCR', 'blue', 'DETECT: a page with a near-empty text layer but images needs OCR.'],
    ['TESSERACT 5', 'FREE · CPU', 'cyan', 'TESSERACT 5 (LSTM): clean printed text, 100+ languages; weak on tables, handwriting, complex layouts.'],
    ['CLOUD OCR', '~$1.50 / 1K PAGES', 'amber', 'CLOUD OCR (Textract, Document AI, Azure): tables, key-value forms, confidence scores; data leaves your VPC. Plain-text price, illustrative.'],
    ['VISION LLM', 'HIGHEST PER PAGE', 'mag', 'VISION LLMs: messy layouts, handwriting, charts → Markdown; can hallucinate fluent, wrong text.'],
  ];
  const steps = ENG.map(([n, s, c, spec], i) => m.box({ x: -150 + i * 170, y: -120 + i * 30, w: 120, d: 90, h: 14 + i * 26, tone: c, look: 'none', label: n, sub: s, spec }));
  const ocrC = card(k, m, { x: 250, y: 230, w: 460, h: 96, spec: 'THE RENT LINE and page 31, as the pipeline read them.' });
  const ocrL = rows(k, ocrC.g, -214, 28, 3, 24);
  st.add('ocr', [...pages, ...steps], [ocrC]);
  let dpi: 150 | 300 = 300;
  let escalate = true;
  function drawOcr() {
    const lo = dpi === 150;
    ocrL[0].textContent = lo ? 'rent at 150 DPI: “$2,45O/rnonth” (~88% words)' : 'rent at 300 DPI + deskew: “$2,450/month” (~97%)';
    ocrL[0].style.fill = `var(--${lo ? 'rose' : 'green'})`;
    ocrL[1].textContent = 'page 31: Tesseract confidence 41% (< 60%)';
    ocrL[2].textContent = escalate ? '→ vision LLM: “Tenant may sublet with written consent.”' : '→ kept as is: “can I sublet?” → “not mentioned”';
    ocrL[2].style.fill = `var(--${escalate ? 'green' : 'rose'})`;
    k.readout('WORD ACCURACY', lo ? '~88%' : '~97%', escalate ? 'PAGE 31 ESCALATED · ≈ $0.005 (1,600 IMAGE TOKENS)' : 'LOW DPI IS THE #1 CAUSE OF BAD OCR', lo ? 'rose' : 'green');
  }
  function climb(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawOcr();
      pages.forEach((p) => clock.to(p, { lift: 0, duration: 0.2 }));
    }, at);
    // 38 scans climb to Tesseract (a few packets for the drawing), the 2 digital pages stop at the text-layer check
    [0, 9, 17, 25, 33].forEach((i, n) => t.add(() => route([pages[i], steps[0], steps[1]], 'amber', 620, () => land(steps[1], 'cyan', 6)), at + 0.3 + n * 0.3));
    t.add(() => route([pages[38], steps[0]], 'blue', 620, () => land(steps[0], 'blue', 6)), at + 0.6);
    t.add(() => {
      clock.to(pages[30], { lift: 16, duration: 0.4 });
      route([pages[30], steps[0], steps[1], ...(escalate ? [steps[3]] : [])], 'mag', 560, () => land(escalate ? steps[3] : steps[1], escalate ? 'green' : 'rose', 14));
    }, at + 2.2);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Ingestion is the loading dock',
      body: '<p>Whatever arrives crooked gets straightened, labelled and shelved here: <b>load → route → parse → clean → enrich</b>, then chunk, embed, index. Route by MIME type and text layer: HTML to an HTML parser, digital PDFs to PyMuPDF, scans to OCR.</p><p>Production needs <b>idempotency</b>, <b>incrementality</b> and <b>traceability</b>: key every record by <code>sha256(content)</code> + parser version. A support team’s 12,000 files: a nightly re-run finds only <b>140</b> new hashes, and the job drops from <b>3 h to 4 min</b>. A wrong answer traces back to page 17 of a bad OCR parse.</p>',
      try: () => seg('run', 'Run', [['first', 'Full run'], ['nightly', 'Nightly re-run']], nightly ? 'nightly' : 'first'),
      onTry() {
        k.ui.seg('run', (v) => {
          k.finishBuild();
          nightly = v === 'nightly';
          m.clear();
          k.rerun('pipe', (t) => run(t, 0));
        });
      },
      enter() {
        nightly = false;
      },
      build(t) {
        st.show(t, 'pipe', HOME, true);
        run(t, 2, false);
        t.add(() => {
          nightly = true;
          k.ui.mark('run', 'nightly');
        }, 6.2);
        run(t, 6.4, true);
        k.note(t, 3, m.atPose(HOME, index.x, index.y, 44), { x: 900, y: 120 }, ['traceable to file, page, parser'], 'cyan');
      },
    },
    {
      title: 'Parsing rebuilds the page from paint instructions',
      body: '<p>A PDF is a set of instructions for where to paint glyphs. Parsing reconstructs <b>reading order</b>, headings and tables. Three families: text-layer extractors (PyMuPDF, pypdf: 100s of pages/s), rule-based table tools (pdfplumber: ~1–10 pages/s), layout-model parsers (Docling, unstructured hi_res: ~0.5–5 pages/s on CPU).</p><p>Plain pypdf reads a 2-column page line by line across both columns and flattens the pricing table; Docling returns it as a Markdown table, so “how much is Pro?” finds <b>$35</b>. PyMuPDF with <code>sort=True</code> fixes most column order cheaply. Benchmark on <b>your</b> documents.</p>',
      try: () => seg('parser', 'Parser', [['pypdf', 'Plain pypdf'], ['docling', 'Docling']], parser),
      onTry() {
        k.ui.seg('parser', (v) => {
          k.finishBuild();
          parser = v as typeof parser;
          m.clear();
          k.rerun('parse', (t) => read(t, 0));
        });
      },
      enter() {
        parser = 'pypdf';
      },
      build(t) {
        st.show(t, 'parse', P_PARSE);
        read(t, 1.4);
        t.add(() => {
          parser = 'docling';
          k.ui.mark('parser', 'docling');
        }, 5.6);
        read(t, 5.8);
      },
    },
    {
      title: 'Preprocessing: wash before you cook',
      body: '<p>Repeated headers, broken hyphenation, <code>ﬁ</code> ligatures and five copies of one policy dilute embeddings and waste tokens. The pass: NFKC + ftfy, de-hyphenate, drop lines repeated on > 50% of pages, collapse whitespace, dedupe exactly (hash) and nearly (MinHash, Jaccard ~0.9), filter and add metadata.</p><p>An HR corpus of 3,000 PDFs: the header on all 41,000 pages (−410K tokens), “Page N of M” (−160K), 420 exact and 310 near-duplicate files: <b>6.0M → 4.1M tokens (−32%)</b>, and top-5 for “parental leave policy” stops returning 4 copies of one paragraph. Keep it deterministic and versioned.</p>',
      try: () => toggle('hdr', 'Strip repeating header', on.hdr) + toggle('ftr', 'Strip “Page N of M”', on.ftr) + toggle('exact', 'Exact dedupe (sha256)', on.exact) + toggle('near', 'Near dedupe (MinHash)', on.near),
      onTry() {
        (['hdr', 'ftr', 'exact', 'near'] as Rule[]).forEach((r) =>
          k.ui.toggle(r, (v) => {
            k.finishBuild();
            on[r] = v;
            m.clear();
            drawTower(true);
          }),
        );
      },
      enter() {
        (Object.keys(on) as Rule[]).forEach((r) => (on[r] = false));
      },
      build(t) {
        st.show(t, 'clean', P_CLEAN);
        t.add(() => drawTower(false), 0.05);
        wash(t, 1.4);
        (['hdr', 'ftr', 'exact', 'near'] as Rule[]).forEach((r, i) =>
          t.add(() => {
            on[r] = true;
            k.ui.all<HTMLInputElement>(`#pg-${r}`).forEach((i) => (i.checked = true));
            m.clear();
            drawTower(true);
          }, 3 + i * 1.2),
        );
      },
    },
    {
      title: 'OCR: reading a photograph of a page',
      body: '<p>With no text layer, every other parser returns an empty string and your RAG system silently knows nothing. Detect it (&lt; ~50 characters on a page with images), render at <b>300 DPI</b>, deskew, then pick an engine: Tesseract for clean print, cloud OCR (~$1.50 per 1K pages, illustrative) for forms and tables, a vision LLM for the hardest pages.</p><p>A 40-page scanned lease: 38 pages return 0 characters. At 150 DPI the rent reads “$2,45O/rnonth”; at 300 DPI it reads right. Page 31 is handwritten: Tesseract confidence 41% → a vision LLM, ≈ $0.005. Carry confidence and method in metadata.</p>',
      try: () => seg('dpi', 'Render at', [['150', '150 DPI'], ['300', '300 DPI + deskew']], String(dpi)) + toggle('esc', 'Escalate confidence < 60% to a vision LLM', escalate) + `<div class="pg-row">${button('ocr', 'Run the lease', 'primary')}</div>` + hint('Vision LLMs can hallucinate: validate dates and totals, keep the page image for review.'),
      onTry() {
        const go = () => {
          m.clear();
          k.rerun('ocr', (t) => climb(t, 0));
        };
        k.ui.seg('dpi', (v) => {
          k.finishBuild();
          dpi = +v as 150 | 300;
          drawOcr();
        });
        k.ui.toggle('esc', (v) => {
          k.finishBuild();
          escalate = v;
          go();
        });
        k.ui.click('ocr', () => {
          k.finishBuild();
          go();
        });
      },
      enter() {
        dpi = 300;
        escalate = true;
      },
      build(t) {
        st.show(t, 'ocr', P_OCR);
        climb(t, 1.4);
        k.note(t, 4.2, m.atPose(P_OCR, steps[3].x, steps[3].y, steps[3].H), { x: 820, y: 110 }, ['only the 5% the others fail on'], 'mag');
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      nightly = false;
      parser = 'pypdf';
      (Object.keys(on) as Rule[]).forEach((r) => (on[r] = true));
      dpi = 300;
      escalate = true;
    },
  };
}

const script: TopicScript = {
  marks: ['Pipeline', 'Parsing', 'Preprocessing', 'OCR'],
  label:
    'A 3D model of document ingestion, one station per section on a plinth: three source stacks routed to parsers with a sha256 manifest, a two-column PDF page with its reading order and three parser families, a token tower whose boilerplate and duplicate slabs fall away, and a scanned lease climbing an OCR cost staircase',
  titleBlock: { title: 'INGESTION · THE LOADING DOCK', drawing: 'DRAWING D.01 · GENAI.LEARN', scale: '1 PACKET = A BATCH OF FILES · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
