// Playground overlap check: opens each topic's Playground tab, steps through every chapter (letting each one finish
// playing), and reports page errors, drawing text that overlaps other text, text covered by a part painted over it,
// text running off the sheet, and chapter-scrubber names that run into each other or the buttons. Exits 1 on problems.
//
//   npx vite --port 4370 --strictPort        (in another terminal: any running dev server or `vite preview` works)
//   node scripts/check-playground.mjs <topic-id> [<topic-id> …] [options]
//   node scripts/check-playground.mjs --all  every src/playground/topics/*.ts scene
//
// Options:
//   --base=<url>          app URL (default http://localhost:4370)
//   --viewports=a,b       desktop (1440×900) and/or phone (390×844); default both
//   --themes=a,b          light and/or dark (default light; geometry is the same, use it with --shots)
//   --shots=<dir>         save a screenshot of every chapter's end state there
//   --pad=<n>             how far (sheet units) boxes may overlap before it counts (default 1)
//
// Playwright is not a dependency of this app: the script loads it from PLAYWRIGHT_DIR, default
// ../qa-learn/node_modules/playwright (next to this repo). Chromium must be installed for it (`npx playwright install chromium`).
import { mkdirSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const base = opt('base', 'http://localhost:4370').replace(/\/$/, '');
const viewports = opt('viewports', 'desktop,phone').split(',');
const themes = opt('themes', 'light').split(',');
const shots = opt('shots');
const pad = Number(opt('pad', '1'));
const topics = args.includes('--all') ? readdirSync(join(root, 'src/playground/topics')).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3)) : args.filter((a) => !a.startsWith('--'));
if (!topics.length) {
  console.error('usage: node scripts/check-playground.mjs <topic-id> … | --all  [--base=url] [--viewports=desktop,phone] [--themes=light,dark] [--shots=dir]');
  process.exit(2);
}
const SIZES = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };

const pwDir = resolve(process.env.PLAYWRIGHT_DIR ?? join(root, '../qa-learn/node_modules/playwright'));
const { chromium } = await import(join(pwDir, 'index.mjs'));

/** runs in the page: everything wrong with the drawing and the scrubber right now */
function inspect(pad) {
  const svg = document.querySelector('.pg-dwg');
  const sr = svg.getBoundingClientRect();
  const k = sr.width / 1200; // screen px per sheet unit
  const shown = (el) => {
    let a = 1;
    for (let e = el; e && e !== svg.parentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
      a *= Number(cs.opacity);
    }
    return a;
  };
  const name = (t) => `"${t.textContent.trim().slice(0, 40)}"`;
  const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > pad * k && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > pad * k;
  const problems = [];

  // text boxes, trimmed to the letters' body (a font box's empty ascent / descent is not an overlap)
  const texts = [...svg.querySelectorAll('text')]
    .filter((t) => t.textContent.trim() && shown(t) > 0.35)
    .map((t) => {
      const r = t.getBoundingClientRect();
      const trim = r.height * 0.2;
      return { t, r: { left: r.left, right: r.right, top: r.top + trim, bottom: r.bottom - trim } };
    })
    .filter((x) => x.r.right > x.r.left);
  for (let i = 0; i < texts.length; i++) {
    const a = texts[i];
    // text on a card must stay inside the card's frame
    const frame = a.t.closest('.pg-iso-plane')?.querySelector(':scope > rect.pg-ink');
    const f = frame && shown(frame) > 0.35 && frame.getBoundingClientRect();
    if (f && (a.r.left < f.left - 1 || a.r.right > f.right + 1 || a.r.top < f.top - 1 || a.r.bottom > f.bottom + 1)) problems.push(`off-card ${name(a.t)}`);
    if (a.r.left < sr.left - 2 || a.r.right > sr.right + 2 || a.r.top < sr.top - 2 || a.r.bottom > sr.bottom + 2) problems.push(`off-sheet ${name(a.t)}`);
    for (let j = i + 1; j < texts.length; j++) if (hit(a.r, texts[j].r)) problems.push(`text-overlap ${name(a.t)} × ${name(texts[j].t)}`);
  }

  // text covered by a filled shape painted after it (a part or card in front of a label), or written across another
  // part's faces (a label on the block in front of its own); the plinth, grid and a tag's own pill don't count
  const partOf = (e) => e.closest('.pg-iso-obj, .pg-iso-plane, .pg-part');
  const shapes = [...svg.querySelectorAll('polygon, rect, path, circle, ellipse')].filter((s) => {
    const cs = getComputedStyle(s);
    return cs.fill !== 'none' && !/rgba\([^)]*,\s*0\)/.test(cs.fill) && Number(cs.fillOpacity) * shown(s) > 0.35;
  });
  for (const { t, r } of texts) {
    const y = (r.top + r.bottom) / 2;
    const pts = [0.03, 0.2, 0.35, 0.5, 0.65, 0.8, 0.97].map((f) => new DOMPoint(r.left + (r.right - r.left) * f, y));
    const own = partOf(t);
    const tagged = t.closest('.pg-iso-tag');
    for (const s of shapes) {
      const after = !!(t.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING);
      const part = partOf(s);
      if (s.contains(t) || (!after && (tagged || !part || part === own || part.contains(t) || part.closest('.plinth')))) continue;
      const b = s.getBoundingClientRect();
      if (b.right < r.left || b.left > r.right || b.bottom < r.top || b.top > r.bottom) continue;
      const inv = s.getScreenCTM()?.inverse();
      if (!inv) continue;
      const n = pts.filter((p) => s.isPointInFill(p.matrixTransform(inv))).length;
      if (n) {
        const what = part?.getAttribute('aria-label')?.slice(0, 30) ?? `<${s.tagName}${s.getAttribute('class') ? ` .${s.getAttribute('class')}` : ''}>`;
        problems.push(`${after ? 'covered' : 'on-part'} ${name(t)} ${after ? 'by' : 'over'} ${what}`);
        break;
      }
    }
  }

  // scrubber: visible chapter names must not touch each other or the buttons around the track
  const spans = [...document.querySelectorAll('.pg-mark span')].filter((s) => s.getClientRects().length && getComputedStyle(s).visibility !== 'hidden');
  const btns = [...document.querySelectorAll('.pg-scrub > button')].map((b) => b.getBoundingClientRect());
  const sb = spans.map((s) => s.getBoundingClientRect());
  const touch = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0;
  for (let i = 0; i < sb.length; i++) {
    for (let j = i + 1; j < sb.length; j++) if (touch(sb[i], sb[j])) problems.push(`scrubber-overlap "${spans[i].textContent}" × "${spans[j].textContent}"`);
    if (btns.some((b) => touch(sb[i], b))) problems.push(`scrubber-under-button "${spans[i].textContent}"`);
    if (spans[i].scrollWidth > spans[i].clientWidth + 1 && getComputedStyle(spans[i]).textOverflow !== 'ellipsis') problems.push(`scrubber-clipped "${spans[i].textContent}"`);
  }
  return problems;
}

const browser = await chromium.launch();
let total = 0;
const counts = {};
try {
  for (const vp of viewports) {
    for (const theme of themes) {
      const ctx = await browser.newContext({ viewport: SIZES[vp], colorScheme: theme, deviceScaleFactor: 1 });
      // a returning learner: no welcome tour, page guides or coach tips over the drawing
      await ctx.addInitScript(() => {
        const guides = ['today', 'track', 'topic', 'exam', 'saved', 'shorts', 'plan', 'settings', 'syllabus', 'weak', 'practice', 'challenges', 'achievements', 'paths', 'drills', 'glossary'];
        localStorage.setItem('genai-ui-v1', JSON.stringify({ sidebarCollapsed: false, collapsedPhases: {}, lastLocation: '/', lastScroll: null, tourSeen: true, coachTips: false, guidesSeen: Object.fromEntries(guides.map((g) => [g, true])) }));
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(`pageerror ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && errors.push(`console.error ${m.text()}`));
      for (const id of topics) {
        const tag = `${id} [${vp}${themes.length > 1 ? `, ${theme}` : ''}]`;
        let found = 0;
        const report = (where, list) => {
          for (const p of new Set(list)) console.log(`  ${tag} ${where}: ${p}`);
          found += new Set(list).size;
        };
        errors.length = 0;
        await page.goto(`${base}/#/topic/${id}?tab=playground`);
        try {
          await page.waitForSelector('.pg-mark', { timeout: 20000 });
        } catch {
          report('load', ['no playground (is the topic id right and the dev server up?)', ...errors]);
          total += found;
          counts[tag] = found;
          continue;
        }
        const n = await page.locator('.pg-mark').count();
        for (let i = 0; i < n; i++) {
          if (i) await page.locator('.pg-next').evaluate((b) => b.click()); // never blocked by an overlay
          // the fill bar reaches (i + 1) / n of the track when the chapter's build has played out
          await page
            .waitForFunction(([i, n]) => parseFloat(document.querySelector('.pg-fill').style.width) >= ((i + 1) / n) * 100 - 0.01, [i, n], { timeout: 30000, polling: 200 })
            .catch(() => report(`ch${i + 1}`, ['chapter did not finish playing within 30 s']));
          await page.waitForTimeout(900); // camera moves and fades that outlast the build
          report(`ch${i + 1}`, await page.evaluate(inspect, pad));
          if (shots) {
            mkdirSync(shots, { recursive: true });
            await page.locator('.pg').screenshot({ path: join(shots, `${id}-${vp}-${theme}-ch${i + 1}.png`), style: '.masthead { visibility: hidden; }' });
          }
        }
        report('page', errors);
        total += found;
        counts[tag] = found;
      }
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
for (const [tag, c] of Object.entries(counts)) console.log(`${c ? 'FAIL' : 'ok  '} ${tag}: ${c} problem${c === 1 ? '' : 's'}`);
process.exit(total ? 1 : 0);
