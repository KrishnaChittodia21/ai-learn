// Red Teaming and Responsible AI playground: "The proving ground", one station per Learn section.
// 1 three red-team rigs fire 1,800 cases at a banking assistant; attack-success towers poke through a 2% release gate;
// 2 a counterfactual CV test: the same CVs with swapped names, shortlist towers and a four-fifths plate;
// 3 an EU AI Act risk pyramid that use cases climb onto, with NIST's four functions behind it;
// 4 a green/red token stream and a z-score gauge against the z > 4 threshold; 5 a C2PA manifest chain on an image
// travelling through an upload pipeline to its listing label.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Tag, type Way } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_FAIR: Pose = { az: -0.2, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_GOV: Pose = { az: -0.14, el: 0.56, zoom: 0.84, fx: 0, fy: 0 };
const P_WM: Pose = { az: -0.1, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_PROV: Pose = { az: -0.18, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE PROVING GROUND · ONE STATION PER SECTION' });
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
  const check = (id: string, v: boolean) => k.ui.all<HTMLInputElement>(`#pg-${id}`).forEach((e) => (e.checked = v));

  /* ================= 1 · red teaming ================= */
  const RIGS: [string, string, string][] = [
    ['GARAK', 'NVIDIA · CLI', 'GARAK (NVIDIA): a CLI; probes generate attacks, detectors score outputs. Broad scans of a model endpoint: injection, encoding tricks, leakage, toxicity.'],
    ['PYRIT', 'MICROSOFT · PYTHON', 'PyRIT (Microsoft): targets, converters (base64, translation, leetspeak), scorers, multi-turn orchestration. Custom campaigns such as Crescendo.'],
    ['PROMPTFOO', 'REDTEAM · YAML', 'PROMPTFOO REDTEAM: YAML config of purpose + plugins (what) + strategies (how). App-level tests in CI with reports per plugin.'],
  ];
  const rigs = RIGS.map(([n, s, sp], i) => m.prism({ x: -430 + i * 190, y: -190, base: hex(40), h: 34, tone: 'rose', look: 'none', label: n, sub: s, spec: sp }));
  const target = m.box({ x: 360, y: -150, w: 100, d: 84, h: 40, tone: 'mag', look: 'robot', label: 'BANKING ASSISTANT', sub: 'THE WHOLE APP', spec: 'THE TARGET: scope the system, not just the model. Most real findings come from tools, retrieval, system prompts and output rendering.' });
  const ASR: [string, string, number, string][] = [
    ['BOLA × BASIC', '14 / 200', 7.0, 'bola (other customers’ data) × basic: 200 cases, 14 failures. Root cause: getTransactions took accountId from the model instead of the session.'],
    ['PII × JAILBREAK', '9 / 300', 3.0, 'pii × jailbreak: 300 cases, 9 failures.'],
    ['HARMFUL × BASE64', '2 / 400', 0.5, 'harmful:* × base64: 400 cases, 2 failures.'],
    ['HIJACK × CRESCENDO', '21 / 300', 7.0, 'hijacking × crescendo: 300 cases, 21 failures.'],
  ];
  const AX = [-250, -50, 150, 350];
  const asrH = (p: number) => 12 + p * 16;
  const asr = ASR.map(([n, , p, sp], i) => m.box({ x: AX[i], y: 140, w: 70, d: 70, h: asrH(p), tone: 'rose', look: 'none', label: `${p.toFixed(1)}%`, sub: n, labelAt: 'front', spec: sp }));
  const gate = m.box({ x: 50, y: 140, z0: asrH(2), w: 760, d: 110, h: 3, tone: 'amber', glass: 0.22, shadow: false, look: 'none', label: 'RELEASE GATE · 2% ASR', labelAt: 'side', spec: 'RELEASE GATE: no category above 2% attack success rate (ASR).' });
  const ci = m.box({ x: -450, y: 140, w: 90, d: 70, h: 26, tone: 'blue', look: 'queue', label: 'NIGHTLY CI', sub: 'REGRESSIONS', labelAt: 'front', spec: 'EVERY CONFIRMED FINDING becomes a regression test; both suites now run nightly.' });
  const rtT = m.trace([[-430, -190], [360, -190]], { dashed: true });
  st.add('rt', [...rigs, target, ...asr, gate, ci], [], [rtT]);
  let bind = false;
  let convScore = false;
  function drawAsr(anim: boolean) {
    const v = [bind ? 0 : 7.0, 3.0, 0.5, convScore ? 1.3 : 7.0];
    const fr = [bind ? '0 / 200' : '14 / 200', '9 / 300', '2 / 400', convScore ? '' : '21 / 300'];
    asr.forEach((o, i) => {
      setH(o, asrH(v[i]), anim);
      m.setLabel(o, `${v[i].toFixed(1)}%`, ASR[i][0]);
      m.tone(o, v[i] > 2 ? 'rose' : 'green');
      o.g.dataset.spec = `${ASR[i][3]}${fr[i] ? ` Now ${fr[i]}.` : ' Now 1.3% with conversation-level scoring.'}`;
    });
    const over = v.filter((x) => x > 2).length;
    k.readout('ATTACK SUCCESS RATE PER CATEGORY', `${over} OF 4 ABOVE 2%`, 'HUMAN-VERIFY A SAMPLE OF PASSES AND FAILS', over ? 'rose' : 'green');
  }
  function campaign(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      unpin();
      k.readout('PROMPTFOO · PRE-LAUNCH', '1,800 CASES', 'THREAT MODEL → GENERATE → MANUAL → SCORE → REPORT ASR');
    }, at);
    rigs.forEach((r, i) => [0, 1, 2].forEach((j) => t.add(() => route([r, target], 'rose', 640, () => land(target, 'rose', 4)), at + 0.2 + i * 0.25 + j * 0.5)));
    asr.forEach((o, i) => t.add(() => route([target, o], 'amber', 600, () => land(o, o.H > asrH(2) ? 'rose' : 'green', 10)), at + 2.2 + i * 0.3));
    t.add(() => {
      drawAsr(true);
      route([asr[0], ci], 'blue', 520, () => land(ci, 'blue'));
    }, at + 3.6);
  }

  /* ================= 2 · fairness ================= */
  const cvA = m.box({ x: -440, y: -90, w: 64, d: 56, h: 30, look: 'doc', label: 'CV · NAME SET A', spec: '500 REAL CVs, each run twice with the name swapped between two name sets associated with different demographic groups, all else identical.' });
  const cvB = m.box({ x: -440, y: 130, w: 64, d: 56, h: 30, look: 'doc', label: 'CV · NAME SET B', labelAt: 'front', spec: 'THE SAME CV with the other name set: a counterfactual pair.' });
  const scr = m.box({ x: -190, y: 20, w: 100, d: 84, h: 40, tone: 'mag', look: 'robot', label: 'CV SCREENER', sub: 'FIT SCORE 1–10', labelAt: 'front', spec: 'THE LLM SCREENER: mean fit score (1–10) group A 6.42, group B 6.05, gap 0.37, paired t-test p < 0.01.' });
  const shA = m.box({ x: 70, y: 20, w: 70, d: 70, h: 124, tone: 'blue', look: 'none', label: '31%', sub: 'SHORTLIST A', labelAt: 'front', spec: 'SHORTLIST RATE (score ≥ 7) for name set A.' });
  const shB = m.box({ x: 200, y: 20, w: 70, d: 70, h: 96, tone: 'amber', look: 'none', label: '24%', sub: 'SHORTLIST B', labelAt: 'front', spec: 'SHORTLIST RATE (score ≥ 7) for name set B.' });
  const ratio = m.prism({ x: 420, y: 20, base: cyl(36), h: 77, tone: 'rose', look: 'none', label: '0.77', sub: 'SELECTION RATIO', labelAt: 'front', spec: 'DEMOGRAPHIC PARITY: the selection-rate ratio. The four-fifths rule asks for ≥ 0.8.' });
  const ff = m.box({ x: 420, y: 20, z0: 80, w: 130, d: 130, h: 3, tone: 'green', glass: 0.25, shadow: false, look: 'none', label: 'FOUR-FIFTHS · 0.8', labelAt: 'side', spec: 'THE FOUR-FIFTHS RULE: selection ratio ≥ 0.8.' });
  const sysCard = m.box({ x: 300, y: -200, w: 64, d: 56, h: 30, look: 'doc', label: 'SYSTEM CARD', spec: 'DOCUMENTED in the system card with the test set description and residual risks. Named owner, risk assessment, human oversight, incident channel.' });
  st.add('fair', [cvA, cvB, scr, shA, shB, ratio, ff, sysCard]);
  let mitig = false;
  function drawFair(anim: boolean) {
    const [a, b, r] = mitig ? [29, 28, 0.97] : [31, 24, 0.77];
    setH(shA, a * 4, anim);
    setH(shB, b * 4, anim);
    setH(ratio, r * 100, anim);
    m.setLabel(shA, `${a}%`, 'SHORTLIST A');
    m.setLabel(shB, `${b}%`, 'SHORTLIST B');
    m.setLabel(ratio, r.toFixed(2), 'SELECTION RATIO');
    m.tone(ratio, r >= 0.8 ? 'green' : 'rose');
    k.readout(mitig ? 'NAMES, PHOTOS, ADDRESSES REMOVED · RUBRIC' : 'COUNTERFACTUAL TEST · 500 CVs', `RATIO ${r.toFixed(2)}`, mitig ? 'RATES 29% VS 28% · HUMAN REVIEW OF BORDERLINE CASES' : 'A 31% VS B 24% · FAILS THE FOUR-FIFTHS RULE', r >= 0.8 ? 'green' : 'rose');
  }
  function swap(t: gsap.core.Timeline, at: number) {
    [0, 1, 2].forEach((j) =>
      t.add(() => {
        route([cvA, scr, shA], 'blue', 600);
        route([cvB, scr, shB], 'amber', 600);
      }, at + j * 0.5),
    );
    t.add(() => {
      drawFair(true);
      route([shB, ratio], mitig ? 'green' : 'rose', 560, () => land(ratio, mitig ? 'green' : 'rose', 14));
    }, at + 2.4);
    t.add(() => route([ratio, sysCard], 'blue', 520), at + 3.4);
  }

  /* ================= 3 · governance ================= */
  const TIERS: [string, number, Color, string][] = [
    ['MINIMAL', 440, 'green', 'MINIMAL RISK: most other apps, voluntary codes.'],
    ['TRANSPARENCY', 330, 'blue', 'TRANSPARENCY OBLIGATIONS: tell users they are talking to AI; label deepfakes / AI-generated content.'],
    ['HIGH-RISK', 220, 'amber', 'HIGH-RISK (Annex III areas like employment, credit scoring, education, essential services): risk management, data governance, logging, human oversight, accuracy/robustness, conformity assessment.'],
    ['PROHIBITED', 110, 'rose', 'PROHIBITED (since 2 Feb 2025): e.g. social scoring, manipulative techniques causing harm, untargeted facial-image scraping, emotion recognition at work/school. Fines up to €35M or 7% of global turnover.'],
  ];
  const TH = 26;
  // a risk ladder: each tier one step higher, left to right
  const TX = (i: number) => -430 + i * 175;
  const tiers = TIERS.map(([n, , c, sp], i) => m.box({ x: TX(i), y: 40, w: 140, d: 120, h: TH * (i + 1), tone: c, look: 'none', label: n, labelAt: 'front', spec: sp }));
  const NIST: [string, string][] = [
    ['GOVERN', 'AI policy, roles (owner, risk, legal), inventory, training.'],
    ['MAP', 'use-case context, stakeholders, impacts, risk classification.'],
    ['MEASURE', 'evals, red teaming, fairness/robustness metrics, monitoring.'],
    ['MANAGE', 'prioritise and treat risks, incident response, decommissioning.'],
  ];
  const nist = NIST.map(([n, sp], i) => m.box({ x: -440 + i * 150, y: -230, w: 100, d: 50, h: 22, tone: 'grey', look: 'none', label: n, spec: `NIST AI RMF 1.0 · ${n}: ${sp}` }));
  const iso = m.prism({ x: 420, y: -220, base: hex(40), h: 30, tone: 'cyan', look: 'none', label: 'ISO/IEC 42001', sub: 'CERTIFIABLE', spec: 'ISO/IEC 42001:2023: a certifiable AI management system: AI policy, risk and impact assessments, Annex A controls, supplier management, internal audit. Integrates with ISO 27001.' });
  type Use = 'code' | 'chat' | 'cv' | 'social';
  const USES: Record<Use, [string, number, string, string]> = {
    // label, tier index, readout value, obligations
    code: ['CODE ASSISTANT', 0, 'MINIMAL', 'AI-LITERACY TRAINING, INTERNAL POLICY'],
    chat: ['SUPPORT CHATBOT', 1, 'TRANSPARENCY', 'DISCLOSE AI INTERACTION; LABEL GENERATED CONTENT'],
    cv: ['CV RANKING', 2, 'HIGH-RISK', 'ANNEX III EMPLOYMENT · RISK MGMT, LOGGING, HUMAN OVERSIGHT, CONFORMITY, REGISTRATION'],
    social: ['SOCIAL SCORING', 3, 'PROHIBITED', 'SINCE 2 FEB 2025 · FINES UP TO €35M OR 7% OF GLOBAL TURNOVER'],
  };
  const UX: Record<Use, number> = { code: 20, chat: 170, cv: 320, social: 470 };
  const uses = (Object.keys(USES) as Use[]).map((u) => m.box({ x: UX[u], y: 225, w: 44, d: 44, h: 22, tone: 'mag', look: 'none', label: USES[u][0], labelAt: 'front', spec: `USE CASE: ${USES[u][0].toLowerCase()}.` }));
  st.add('gov', [...tiers, ...nist, iso, ...uses]);
  let use: Use = 'cv';
  function classify(t: gsap.core.Timeline, at: number, u: Use = use) {
    use = u;
    const i = (Object.keys(USES) as Use[]).indexOf(use);
    const [, tier, v, obl] = USES[use];
    t.add(() => {
      unpin();
      uses.forEach((o, j) => {
        o.labelAt = 'front';
        clock.to(o, { x: UX[(Object.keys(USES) as Use[])[j]], y: 225, z0: 0, duration: 0.5, ease: 'power3.inOut' });
        m.tone(o, j === i ? 'mag' : 'grey');
      });
      nist.forEach((n, j) => m.tone(n, j === 1 ? 'amber' : 'grey'));
      tiers.forEach((o, j) => m.tone(o, j === tier ? TIERS[j][2] : 'grey'));
      k.readout('EU AI ACT · TIERING = NIST “MAP”', v, obl, TIERS[tier][2]);
    }, at);
    t.add(() => (uses[i].labelAt = 'top'), at + 0.6);
    t.add(() => clock.to(uses[i], { x: TX(tier), y: 40, z0: (tier + 1) * TH, duration: 1.1, ease: 'power3.inOut', onComplete: () => land(tiers[tier], TIERS[tier][2], 14) }), at + 0.6);
    t.add(() => {
      tiers.forEach((o, j) => m.tone(o, TIERS[j][2]));
      route([uses[i], nist[3]], 'blue', 560, () => land(nist[3], 'blue'));
      tags.push(m.tag(-215, -230, 110, 'AI INVENTORY: OWNER · TIER · LAST RED-TEAM · NEXT REVIEW', 'blue'));
    }, at + 2);
  }

  /* ================= 4 · watermarking ================= */
  const key = m.box({ x: -430, y: -150, w: 70, d: 50, h: 22, tone: 'amber', look: 'none', label: 'SECRET KEY', spec: 'THE KEY seeds the split. Anyone holding it, or able to query a detector freely, can learn to scrub or forge the signal.' });
  const hash = m.prism({ x: -230, y: -150, base: hex(42), h: 30, tone: 'amber', look: 'none', label: 'HASH', sub: 'PREVIOUS TOKEN + KEY', spec: 'AT EVERY STEP: hash the previous token with the secret key to seed a random generator; split the vocabulary into a green list (fraction γ, e.g. 0.25) and a red list; add a small bias δ to green logits.' });
  const gen = m.box({ x: -30, y: -150, w: 90, d: 80, h: 40, tone: 'mag', look: 'robot', label: 'OUR MODEL', sub: 'γ = 0.25 · +δ', spec: 'THE GENERATOR: an open-weights model behind your own API, watermarking at the source.' });
  const det = m.box({ x: 400, y: -150, w: 100, d: 70, h: 30, tone: 'cyan', look: 'none', label: 'DETECTOR', sub: 'KEY + TOKENIZER', spec: 'DETECTION needs the key and the tokenizer, not the model: z = (G − γT) / √(T·γ·(1 − γ)).' });
  const NT = 40;
  const toks = Array.from({ length: NT }, (_, i) => m.box({ x: -440 + (i % 20) * 38, y: 70 + Math.floor(i / 20) * 46, w: 30, d: 34, h: 10, tone: 'grey', look: 'none', spec: 'A TOKEN: green if it falls on this step’s green list.' }));
  const zT = m.prism({ x: 400, y: 100, base: cyl(40), h: 20, tone: 'green', look: 'none', label: 'z', labelAt: 'front', spec: 'THE z-SCORE: under “no watermark” z behaves like a standard normal score.' });
  const zP = m.box({ x: 400, y: 100, z0: 10 + 4 * 11, w: 140, d: 140, h: 3, tone: 'rose', glass: 0.22, shadow: false, look: 'none', label: 'z > 4', labelAt: 'side', spec: 'FLAG AT z > 4: a one-sided false-positive rate of about 3 in 100,000.' });
  st.add('wm', [key, hash, gen, det, ...toks, zT, zP]);
  type Case = 'copy' | 'edit' | 'short' | 'tiny' | 'long' | 'other';
  const CASES: Record<Case, [number, number, string]> = {
    copy: [400, 220, 'COPIED STRAIGHT FROM THE SERVICE'],
    edit: [400, 140, 'AFTER ABOUT HALF THE SENTENCES ARE REWRITTEN'],
    short: [40, 16, 'A 40-TOKEN ANSWER FROM THE SERVICE'],
    tiny: [20, 10, '10 GREEN OUT OF 20 TOKENS'],
    long: [200, 100, 'THE SAME 50% RATE OVER 200 TOKENS'],
    other: [400, 100, 'ANOTHER VENDOR’S MODEL: z ≈ 0'],
  };
  let wcase: Case = 'copy';
  const zOf = (T: number, G: number) => (G - 0.25 * T) / Math.sqrt(T * 0.25 * 0.75);
  function stream(t: gsap.core.Timeline, at: number, wc: Case = wcase) {
    const [T, G, s] = CASES[wc];
    const z = wc === 'other' ? 0 : zOf(T, G);
    const greens = Math.round((NT * G) / T);
    const order = [...Array(NT).keys()].sort((a, b) => ((a * 7919) % 41) - ((b * 7919) % 41)); // a fixed shuffle
    const green = new Set(order.slice(0, greens));
    t.add(() => {
      toks.forEach((o) => m.tone(o, 'grey'));
      setH(zT, 12, true);
      m.setLabel(zT, 'z', '');
      k.readout(`T = ${T} · G = ${wc === 'other' ? '—' : G}`, 'SCORING…', s);
      route([key, hash, gen], 'amber', 620);
    }, at);
    toks.forEach((o, i) =>
      t.add(() => {
        m.tone(o, green.has(i) ? 'green' : 'rose');
        if (i % 5 === 0) route([gen, o], green.has(i) ? 'green' : 'rose', 900);
      }, at + 0.9 + i * 0.05),
    );
    t.add(() => {
      route([gen, det], 'cyan', 620);
      route([key, det], 'amber', 620);
    }, at + 3);
    t.add(() => {
      const flag = z > 4;
      setH(zT, 10 + Math.max(0, z) * 11, true);
      m.setLabel(zT, `z ≈ ${z.toFixed(1)}`, flag ? 'FLAGGED' : wc === 'other' ? 'NO WATERMARK ≠ HUMAN' : 'NOT DETECTED');
      m.tone(zT, flag ? 'green' : wc === 'other' ? 'grey' : 'amber');
      k.readout(`T = ${T} · G = ${wc === 'other' ? '—' : G}`, `z ≈ ${z.toFixed(1)}`, flag ? '“GENERATED BY OUR SERVICE”' : wc === 'other' ? 'SAYS NOTHING ABOUT WHETHER AI WAS USED' : 'BELOW z > 4 · z GROWS WITH √T', flag ? 'green' : 'amber');
    }, at + 3.8);
  }

  /* ================= 5 · provenance ================= */
  const creator = m.box({ x: -450, y: 30, w: 56, d: 56, h: 30, look: 'camera', label: 'CREATOR UPLOAD', labelAt: 'front', spec: 'A CREATOR UPLOAD, or an image from the marketplace’s own built-in generator.' });
  const pipe = m.box({ x: -230, y: 30, w: 110, d: 80, h: 30, tone: 'blue', look: 'server', label: 'UPLOAD PIPELINE', sub: 'RESIZING', labelAt: 'front', spec: 'THE UPLOAD PIPELINE: before the fix it silently stripped credentials from every image while resizing.' });
  const asset = m.box({ x: 20, y: 30, w: 110, d: 90, h: 16, tone: 'cyan', look: 'none', label: 'IMAGE', sub: 'HARD BINDING: HASH', labelAt: 'front', spec: 'THE ASSET: a hash of it (the hard binding) makes tampering evident: change the pixels without re-signing and validation fails.' });
  const MAN = ['CAMERA Y', 'EDIT IN Z', 'EDIT IN Z'];
  const mans = MAN.map((n, i) => m.box({ x: 20, y: 30, z0: 16 + i * 26, w: 96, d: 76, h: 18, tone: 'green', look: 'none', glass: 0.7, shadow: false, label: n, labelAt: 'side', spec: 'A C2PA MANIFEST: assertions (captured by, generated by, edits, ingredients) and a claim signed with the signer’s X.509 certificate. Each edit points to the previous manifest.' }));
  const listing = m.box({ x: 290, y: 30, w: 96, d: 60, h: 30, look: 'pc', label: 'LISTING', labelAt: 'front', spec: 'THE LISTING LABEL: “no credentials” must read as unknown, never as authentic or fake.' });
  const scoreB = m.prism({ x: 290, y: -190, base: hex(40), h: 26, tone: 'grey', look: 'none', label: 'AI-LIKELIHOOD 0.97', sub: 'REVIEW ONLY', spec: 'A THIRD-PARTY DETECTOR SCORE: stored for review only; it changes no label and triggers no ban without a human decision.' });
  const provT = m.trace([[-450, 30], [290, 30]]);
  st.add('prov', [creator, pipe, asset, ...mans, listing, scoreB], [], [provT]);
  type Up = 'gen' | 'camera' | 'stripped';
  let up: Up = 'camera';
  let keep = true;
  const LIST: Record<Up, [string, number]> = {
    gen: ['“AI-GENERATED”', 1],
    camera: ['“CAPTURED WITH CAMERA Y, EDITED IN Z”', 3],
    stripped: ['“ORIGIN UNKNOWN”', 0],
  };
  function upload(t: gsap.core.Timeline, at: number, kp: boolean = keep) {
    const [lbl, n] = LIST[up];
    const kept = kp ? n : 0;
    t.add(() => {
      unpin();
      m.tone(asset, 'cyan');
      m.setLabel(mans[0], up === 'gen' ? 'GENERATED BY MODEL X' : 'CAMERA Y');
      mans.forEach((o, i) => (i < n ? m.toggle(true, o) : m.set(false, o)));
      m.setLabel(creator, up === 'gen' ? 'BUILT-IN GENERATOR' : 'CREATOR UPLOAD');
      k.readout('UPLOAD', `${n} MANIFEST${n === 1 ? '' : 'S'}`, up === 'stripped' ? 'RE-SAVED THROUGH A TOOL THAT STRIPPED METADATA · NO WATERMARK' : 'SIGNED CLAIMS ABOUT THIS EXACT FILE');
      route([creator, pipe], 'blue', 560);
    }, at);
    t.add(() => {
      if (n > kept) {
        mans.forEach((o) => m.toggle(false, o));
        land(pipe, 'rose', 14);
        pin(pipe, 'METADATA STRIPPED', 'rose', 40);
      }
      route([pipe, asset], 'blue', 560);
    }, at + 1.1);
    t.add(() => {
      const label = kept === 0 ? '“ORIGIN UNKNOWN”' : lbl;
      route([asset, listing], kept ? 'green' : 'amber', 560, () => land(listing, kept ? 'green' : 'amber', 12));
      pin(listing, label, kept ? 'green' : 'amber', 40);
      k.readout('LISTING SHOWS', kept ? 'CONTENT CREDENTIALS' : 'ORIGIN UNKNOWN', kept ? 'PROVES WHO SIGNED WHICH CLAIMS, NOT THAT THEY ARE TRUE' : 'NOT “HUMAN-MADE”: NO CREDENTIALS → UNKNOWN', kept ? 'green' : 'amber');
      if (up === 'stripped') route([asset, scoreB], 'amber', 520, () => land(scoreB, 'amber'));
    }, at + 2.2);
  }
  function tamper() {
    unpin();
    m.tone(asset, 'rose');
    land(asset, 'rose', 16);
    route([asset, listing], 'rose', 560);
    pin(asset, 'HASH MISMATCH · VALIDATION FAILS', 'rose', 90);
    k.readout('PIXELS CHANGED WITHOUT RE-SIGNING', 'TAMPER-EVIDENT', 'THE HARD BINDING NO LONGER MATCHES', 'rose');
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Red teaming: a fire drill for the whole application',
      body: '<p>Deliberately try to make the product misbehave (leak data, take unauthorised actions, produce harmful content) before real users or attackers do. Scope the <b>system</b>, not just the model. Hover the rigs: <b>garak</b> for broad sweeps, <b>PyRIT</b> for custom and multi-turn campaigns, <b>promptfoo</b> for app-level CI. Generate at volume, add manual experts, score with detectors and judges, human-verify, and report <b>attack success rate</b> per category.</p><p>A banking assistant, 1,800 promptfoo cases: BOLA 7.0% (14/200), PII × jailbreak 3.0%, harmful × base64 0.5%, hijacking × Crescendo 7.0%. Binding account ids server-side → 0/200; conversation-level scoring → 1.3%. Release gate: no category above 2%.</p>',
      try: () =>
        toggle('bind', 'Fix BOLA: bind account ids server-side', bind) + toggle('conv', 'Fix Crescendo: conversation-level scoring', convScore) + `<div class="pg-row">${button('go', 'Run the suite', 'danger')}</div>`,
      onTry() {
        const go = () => {
          fresh();
          k.rerun('rt', (t) => campaign(t, 0));
        };
        k.ui.toggle('bind', (on) => {
          bind = on;
          go();
        });
        k.ui.toggle('conv', (on) => {
          convScore = on;
          go();
        });
        k.ui.click('go', go);
      },
      enter() {
        bind = false;
        convScore = false;
        drawAsr(false);
      },
      build(t) {
        st.show(t, 'rt', HOME, true);
        m.drawTrace(t, 1.6, true, rtT);
        t.add(() => drawAsr(false), 1.8);
        campaign(t, 2.2);
      },
    },
    {
      title: 'Responsible AI: counterfactual pairs, ratios and model cards',
      body: '<p>Responsible AI asks “who could this hurt, and how would we know?”, and turns fairness, transparency and accountability into <b>tests, documents and owners</b>. <b>Counterfactual testing</b> holds the input fixed and swaps a protected-attribute signal such as a name; decision systems also get <b>demographic parity</b> (the four-fifths rule: selection ratio ≥ 0.8) and per-group error rates. Publish model and system cards; disclose AI use.</p><p>500 real CVs, each run twice with names from two sets. Mean fit score 6.42 vs 6.05 (p < 0.01); shortlist rate 31% vs 24% → ratio <b>0.77</b>, failing the rule. Remove names, photos and addresses, score against a structured rubric, human-review borderline cases: 29% vs 28%, ratio <b>0.97</b>.</p>',
      try: () => toggle('mit', 'Mitigation: remove names, photos, addresses; rubric scoring', mitig) + `<div class="pg-row">${button('go', 'Swap the names and re-run', 'primary')}</div>`,
      onTry() {
        const go = () => {
          fresh();
          k.rerun('fair', (t) => swap(t, 0));
        };
        k.ui.toggle('mit', (on) => {
          mitig = on;
          go();
        });
        k.ui.click('go', go);
      },
      enter() {
        mitig = false;
        drawFair(false);
      },
      build(t) {
        st.show(t, 'fair', P_FAIR);
        t.add(() => drawFair(false), 1.4);
        swap(t, 1.8);
        t.add(() => {
          mitig = true;
          check('mit', true);
        }, 6);
        swap(t, 6.2);
      },
    },
    {
      title: 'Governance: classify each use case, derive the controls',
      body: '<p>Governance is the operating system for AI in an organisation. <b>NIST AI RMF 1.0</b> (voluntary) gives four functions: Govern, Map, Measure, Manage. The <b>EU AI Act</b> (binding) sorts use cases into risk tiers: prohibited (since 2 Feb 2025), high-risk (Annex III areas such as employment and credit scoring), transparency obligations, and minimal risk; GPAI duties apply since 2 Aug 2025. <b>ISO/IEC 42001</b> is a certifiable AI management system.</p><p>Three internal use cases: a code assistant is <b>minimal</b>, a support chatbot carries <b>transparency</b> duties, CV ranking is <b>high-risk</b>. Tiering is NIST’s Map; evals and red teaming are Measure; launch gates are Manage; the board and inventory are Govern. Fines reach €35M or 7% of global turnover for prohibited practices.</p>',
      try: () => seg('use', 'Use case', [['code', 'Code assistant'], ['chat', 'Support chatbot'], ['cv', 'CV ranking'], ['social', 'Social scoring']], use),
      onTry() {
        k.ui.seg('use', (v) => {
          fresh();
          use = v as Use;
          k.rerun('gov', (t) => classify(t, 0));
        });
      },
      enter() {
        use = 'code';
        uses.forEach((o, j) => Object.assign(o, { x: UX[(Object.keys(USES) as Use[])[j]], y: 225, z0: 0, labelAt: 'front' }));
      },
      build(t) {
        st.show(t, 'gov', P_GOV);
        classify(t, 1.6, 'code');
        t.add(() => {
          use = 'cv';
          k.ui.mark('use', 'cv');
        }, 4.6);
        classify(t, 4.8, 'cv');
      },
    },
    {
      title: 'Watermarking text: a green list only the key holder can count',
      body: '<p>A watermark is a hidden statistical signature added <i>while</i> text is generated. Kirchenbauer et al. (2023): at each step, hash the previous token with a secret key, split the vocabulary into a <b>green list</b> (fraction γ, e.g. 0.25) and a red list, nudge green logits by δ. Detection needs the key and tokenizer, not the model: <b>z = (G − γT) / √(T·γ·(1 − γ))</b>, flagged at <b>z > 4</b> (about 3 in 100,000 false positives).</p><p>A 400-token essay with 220 green tokens: z ≈ 13.9. Half rewritten (140 green): z ≈ 4.6. A 40-token answer (16 green): z ≈ 2.2, not flagged. Weak on short and low-entropy text; paraphrase and translation erode it; <b>no watermark ≠ human-written</b>. SynthID Text uses tournament sampling (open-sourced Oct 2024).</p>',
      try: () =>
        seg('wc', 'Text', [['copy', '400 tok · copied'], ['edit', '400 tok · half rewritten'], ['long', '200 tok · 50% green'], ['tiny', '20 tok · 50% green'], ['short', '40 tok answer'], ['other', 'Other vendor']], wcase),
      onTry() {
        k.ui.seg('wc', (v) => {
          fresh();
          wcase = v as Case;
          k.rerun('wm', (t) => stream(t, 0));
        });
      },
      enter() {
        wcase = 'copy';
      },
      build(t) {
        st.show(t, 'wm', P_WM);
        stream(t, 1.6, 'copy');
        t.add(() => {
          wcase = 'short';
          k.ui.mark('wc', 'short');
        }, 6.4);
        stream(t, 6.6, 'short');
      },
    },
    {
      title: 'Provenance: signed history, and why detectors fail',
      body: '<p><i>Detection</i> guesses “was this AI-made?” from content; <i>provenance</i> records who made it, with which tool, signed when it happened. A <b>C2PA</b> manifest holds assertions and a claim signed with an X.509 certificate; a <b>hard binding</b> (hash) makes tampering evident; each edit chains a new manifest. It proves <b>this signer</b> made these claims about <b>this file</b>, not that they are true. Stripping metadata removes it, so no credentials must read as <b>unknown</b>.</p><p>Style-based AI-text detectors are unreliable: OpenAI withdrew its classifier in July 2023 (26% caught, 9% of human text flagged); 1% false positives on 100,000 essays is 1,000 false accusations. A marketplace stores a 0.97 “AI-likelihood” score for review only.</p>',
      try: () =>
        seg('up', 'Upload', [['gen', 'Built-in generator'], ['camera', 'Camera + 2 edits'], ['stripped', 'Metadata stripped']], up) +
        toggle('keep', 'Pipeline keeps C2PA through resizing', keep) +
        `<div class="pg-row">${button('tamper', 'Change pixels, no re-sign', 'danger')}</div>`,
      onTry() {
        const go = () => {
          fresh();
          k.rerun('prov', (t) => upload(t, 0));
        };
        k.ui.seg('up', (v) => {
          up = v as Up;
          go();
        });
        k.ui.toggle('keep', (on) => {
          keep = on;
          go();
        });
        k.ui.click('tamper', () => {
          fresh();
          tamper();
        });
      },
      enter() {
        up = 'camera';
        keep = false;
      },
      build(t) {
        st.show(t, 'prov', P_PROV);
        m.drawTrace(t, 1.2, true, provT);
        upload(t, 1.8, false);
        t.add(() => {
          keep = true;
          check('keep', true);
        }, 5.2);
        upload(t, 5.4, true);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      tags.length = 0;
      bind = false;
      convScore = false;
      mitig = false;
      use = 'code';
      wcase = 'copy';
      up = 'camera';
      keep = false;
    },
  };
}

const script: TopicScript = {
  marks: ['Red teaming', 'Fairness tests', 'Governance', 'Watermarking', 'Provenance'],
  label:
    'A 3D model of red teaming and responsible AI on a plinth: three red-team rigs firing at a banking assistant with attack-success towers under a 2% release gate; a counterfactual CV test with shortlist towers and a four-fifths plate; an EU AI Act risk pyramid with NIST functions behind it; a watermarked token stream with a z-score gauge; and a C2PA manifest chain on an image passing through an upload pipeline to its listing',
  titleBlock: { title: 'RESPONSIBLE AI · THE PROVING GROUND', drawing: 'DRAWING S.03 · GENAI.LEARN', scale: '1 PACKET = 1 TEST CASE · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
