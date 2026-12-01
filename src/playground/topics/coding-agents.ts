// Coding Agents playground: "The agent's workbench", one station per Learn section on one plinth.
// 1 repo memory: a router file, rules and topic docs read in tiers, plus a schema-checked state file;
// 2 checkable rules: five kinds of rule and 40 agent PRs the checker flags (or not);
// 3 a scope contract: allowed and forbidden ground, the agent's diff and the diff check;
// 4 a verification gate: three recorded commands, exit codes and a deterministic verdict;
// 5 the reviewer: a read-only role scoring a five-dimension rubric; 6 the handoff packet between two sessions;
// 7 permission modes: a staircase of modes and five actions that run, ask or are denied.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_RU: Pose = { az: -0.12, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_SC: Pose = { az: -0.18, el: 0.64, zoom: 0.84, fx: 0, fy: 0 };
const P_GA: Pose = { az: -0.1, el: 0.58, zoom: 0.84, fx: 0, fy: 0 };
const P_RV: Pose = { az: -0.16, el: 0.6, zoom: 0.84, fx: 0, fy: 0, cy: 360 };
const P_HO: Pose = { az: -0.14, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_PM: Pose = { az: -0.17, el: 0.6, zoom: 0.84, fx: 0, fy: 0, cy: 360 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: "THE AGENT'S WORKBENCH · ONE STATION PER SECTION" });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const grow = (o: Prism, h: number, animate: boolean) => {
    o.H = Math.max(1, h);
    if (animate) clock.to(o, { h: o.H, duration: 0.7, ease: 'power3.inOut' });
    else if (o.alpha > 0.5) o.h = o.H;
  };

  /* ================= 1 · repo memory ================= */
  const mAgent = m.box({ x: -470, y: -40, w: 70, d: 60, h: 40, tone: 'mag', look: 'robot', label: 'AGENT', labelAt: 'front', spec: 'A CODING AGENT starts every session knowing nothing about your repo.' });
  const TIERS: [string, string, string][] = [
    ['CLAUDE.MD', 'EVERY SESSION', 'THE ROUTER (CLAUDE.md / AGENTS.md): what the repo is, exact build, test, lint and type-check commands, hard rules, links by path. Any rule reachable in two hops.'],
    ['AGENT-RULES', 'AT STARTUP', 'docs/agent-rules.md: the rules tier, read at startup.'],
    ['TESTING.MD', 'WHEN TOUCHED', 'docs/testing.md: a topic doc, read only when the task touches it.'],
    ['ARCHITECTURE', 'WHEN TOUCHED', 'docs/architecture.md: a topic doc, read only when the task touches it.'],
  ];
  const tiers = TIERS.map(([n, s, sp], i) => m.box({ x: -290 + i * 180, y: -180, w: 70, d: 56, h: 40 - i * 4, tone: i ? (i === 1 ? 'amber' : 'grey') : 'blue', look: 'doc', label: n, sub: s, spec: sp }));
  const state = m.prism({ x: -280, y: 90, base: cyl(46), h: 36, tone: 'cyan', look: 'db', label: 'AGENT_STATE.JSON', sub: 'SCHEMA-CHECKED', labelAt: 'front', spec: 'STATE: active task, touched files, assumptions, open blockers, next action. Not transcripts or reasoning traces. Written atomically (temp file, then rename); invalid writes rejected.' });
  const MISS: [string, string, string][] = [
    ['LOCKFILES', 'npm install made a second lockfile', '0 stray lockfiles'],
    ['GENERATED', 'src/generated/client.ts edited by hand twice', '0 edits to generated code'],
    ['DONE CLAIMS', '“done” after pnpm build, which runs no tests', 'every “done” quoted the pnpm test result'],
  ];
  const miss = MISS.map(([n, b], i) => m.box({ x: -60 + i * 170, y: 110, w: 70, d: 56, h: 26, tone: 'rose', look: 'none', label: n, labelAt: 'front', spec: `${n}: before, ${b}.` }));
  const memTok = m.box({ x: 460, y: 140, w: 70, d: 70, h: 1, tone: 'blue', look: 'none', spec: 'TOKENS PER SESSION: the 25-line CLAUDE.md costs about 300; pasting the 4,000-word onboarding doc cost thirteen times that.' });
  st.add('mem', [mAgent, ...tiers, state, ...miss, memTok]);
  let mem: 'none' | 'md' = 'md';
  let touchTests = true;
  function drawMem(animate: boolean) {
    const md = mem === 'md';
    miss.forEach((o, i) => {
      m.tone(o, md ? 'green' : 'rose');
      m.setLabel(o, MISS[i][0], md ? (i === 2 ? 'QUOTES PNPM TEST' : 'ZERO') : ['2ND LOCKFILE', 'EDITED ×2', 'AFTER PNPM BUILD'][i]);
    });
    grow(memTok, md ? 12 : 156, animate);
    m.setLabel(memTok, md ? '~300' : '13× THAT', 'TOKENS');
    m.tone(memTok, md ? 'blue' : 'rose');
    m.tone(tiers[2], md && touchTests ? 'green' : 'grey');
  }
  function session(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawMem(false);
      if (mem === 'none') {
        miss.forEach((o, i) => clock.call(i * 0.5, () => route([mAgent, o], 'rose', 520, () => land(o, 'rose', 10))));
        k.readout('NO INSTRUCTION FILE · ONE WEEK', 'THE AGENT GUESSES', 'PASTED 4,000-WORD ONBOARDING DOC: STILL IGNORED PAST THE FIRST SCREEN', 'rose');
        return;
      }
      route([tiers[0], mAgent], 'blue', 560);
      clock.call(0.5, () => route([tiers[1], mAgent], 'amber', 560));
      if (touchTests) clock.call(1, () => route([tiers[2], mAgent], 'green', 560));
      clock.call(1.4, () => route([mAgent, state], 'cyan', 520, () => land(state, 'cyan', 10)));
      k.readout('25-LINE CLAUDE.MD + STATE FILE', '~300 TOKENS', touchTests ? 'ROUTER EVERY SESSION · RULES AT STARTUP · TESTING.MD BECAUSE THE TASK TOUCHES IT' : 'TOPIC DOCS STAY UNREAD: THE TASK DOES NOT TOUCH THEM', 'green');
    }, at);
  }

  /* ================= 2 · checkable rules ================= */
  const KINDS: [string, string, string][] = [
    ['STARTUP', 'SCHEMA', 'state file exists and is valid → schema validation'],
    ['FORBIDDEN', 'DIFF PATH', 'never edit scripts/release.sh → does the diff touch that path?'],
    ['DONE', 'EXIT CODES', 'pnpm test and pnpm tsc exit 0 → exit codes recorded'],
    ['UNCERTAINTY', 'QUESTIONS.MD', 'unsure → write a question in QUESTIONS.md → file changed when blocked'],
    ['APPROVAL', 'HOOK ASKS', 'new dependency, production write, a new file in db/migrations/ → human sign-off'],
  ];
  const kinds = KINDS.map(([n, s, sp], i) => m.box({ x: -440 + i * 200, y: -190, w: 80, d: 60, h: 30 + i * 4, tone: 'grey', look: 'none', label: n, sub: s, spec: `${n} RULE: ${sp}. Each rule names its check.` }));
  const prs = Array.from({ length: 40 }, (_, i) => m.box({ x: -450 + (i % 10) * 70, y: 10 + Math.floor(i / 10) * 55, w: 46, d: 38, h: 8, tone: 'grey', look: 'none', shadow: false, spec: `AGENT PR #${i + 1} of the last 40.` }));
  const enforce = m.prism({ x: 400, y: 90, base: hex(50), h: 34, tone: 'blue', look: 'none', label: 'PERMISSIONS', sub: 'HOOKS · CI', labelAt: 'front', spec: 'PROMPTS GUIDE, HARNESSES ENFORCE: permission rules (allow / ask / deny; deny wins), hooks that block a tool call, CI on every PR.' });
  st.add('rules', [...kinds, ...prs, enforce]);
  let checkable = true;
  // which PRs broke which rule: 6 migration (approval), 4 done-without-tests
  const BAD_MIG = [2, 9, 14, 21, 27, 36];
  const BAD_DONE = [5, 17, 30, 33];
  function drawRules() {
    kinds.forEach((o, i) => m.tone(o, checkable ? (i === 4 ? 'rose' : i === 2 ? 'amber' : 'blue') : 'grey'));
    prs.forEach((o, i) => m.tone(o, !checkable ? 'grey' : BAD_MIG.includes(i) ? 'rose' : BAD_DONE.includes(i) ? 'amber' : 'green'));
    k.readout(checkable ? 'CHECKABLE RULES · LAST 40 AGENT PRS' : 'VAGUE RULES · LAST 40 AGENT PRS', checkable ? '10 FLAGGED' : '0 FLAGGED', checkable ? '6 VIOLATED THE MIGRATION RULE · 4 CLAIMED DONE WITHOUT A TEST RUN' : '“BE CAREFUL WITH MIGRATIONS.” “MAKE SURE IT WORKS.”', checkable ? 'amber' : 'rose');
  }
  function scan(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawRules();
      if (!checkable) return;
      BAD_MIG.forEach((i, n) => clock.call(n * 0.18, () => route([prs[i], kinds[4]], 'rose', 640, () => land(kinds[4], 'rose', 6))));
      BAD_DONE.forEach((i, n) => clock.call(0.2 + n * 0.18, () => route([prs[i], kinds[2]], 'amber', 640, () => land(kinds[2], 'amber', 6))));
    }, at);
  }

  /* ================= 3 · scope contract ================= */
  const allow = m.box({ x: -150, y: -110, w: 300, d: 170, h: 4, tone: 'green', glass: 0.3, look: 'none', shadow: false, ground: true, label: 'ALLOWED', sub: 'src/auth/** · tests/auth/**', labelAt: 'front', spec: 'allowed_files: globs the agent may write. Globs survive a rename that a raw path does not.' });
  const forb = m.box({ x: 260, y: -110, w: 200, d: 170, h: 4, tone: 'rose', glass: 0.3, look: 'none', shadow: false, ground: true, label: 'FORBIDDEN', sub: 'db/migrations/** · lockfile', labelAt: 'front', spec: 'forbidden_files: globs it must not touch even by accident. Half the contract; forbidden wins when both match.' });
  const FILES: [string, number, number, string][] = [
    ['LOGIN.TS', -220, -130, 'src/auth/login.ts: allowed'],
    ['LOGIN.TEST', -80, -130, 'tests/auth/login.test.ts: allowed'],
    ['ROUTER.TS', 60, 110, 'src/http/router.ts: off-scope, warn (it “tidied” an import)'],
    ['PNPM-LOCK', 260, -130, 'pnpm-lock.yaml: forbidden, block (it upgraded a test library)'],
  ];
  const files = FILES.map(([n, x, y, s], i) => m.box({ x, y, z0: i === 2 ? 0 : 4, w: 60, d: 50, h: 30, tone: 'grey', look: 'doc', label: n, spec: s }));
  const sAgent = m.box({ x: -470, y: 60, w: 70, d: 60, h: 40, tone: 'mag', look: 'robot', label: 'AGENT', sub: 'TASK T-142', labelAt: 'front', spec: 'TASK T-142: fix the login bug. The contract (goal, allowed, forbidden, acceptance, rollback, approvals) is written before work starts.' });
  const dcheck = m.prism({ x: 440, y: 120, base: hex(46), h: 32, tone: 'amber', look: 'none', label: 'DIFF CHECK', labelAt: 'front', spec: 'THE DIFF CHECK: forbidden glob → block; outside allowed → at least a warning. To go outside scope, stop and ask; never widen the contract yourself.' });
  const handoffBox = m.box({ x: -200, y: 160, w: 70, d: 50, h: 20, tone: 'cyan', look: 'none', label: 'HANDOFF', sub: 'SUGGESTION', labelAt: 'front', spec: 'The router tweak, recorded as a suggestion in the handoff instead.' });
  st.add('scope', [allow, forb, ...files.slice(0, 2), sAgent, dcheck]);
  st.add('scope-x', [files[2], files[3], handoffBox]);
  let after = false;
  function diff(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      const touched = after ? files.slice(0, 2) : files;
      files.forEach((o, i) => m.tone(o, i < 2 ? 'green' : i === 2 ? 'amber' : 'rose'));
      touched.forEach((o, i) => clock.call(i * 0.35, () => route([sAgent, o], 'mag', 600)));
      clock.call(1.8, () => {
        touched.forEach((o) => route([o, dcheck], o === files[3] ? 'rose' : o === files[2] ? 'amber' : 'green', 560));
      });
      clock.call(3.2, () => {
        land(dcheck, after ? 'green' : 'rose', 16);
        m.tone(dcheck, after ? 'green' : 'rose');
        if (after) k.readout('AFTER THE GATE', '2 FILES · 31 LINES', 'REVIEWED IN 4 MINUTES · THE 6-FILE DIFF ON A SIMILAR TASK TOOK 25', 'green');
        else k.readout('DIFF CHECK · T-142', 'BLOCKED', 'PNPM-LOCK.YAML: FORBIDDEN → BLOCK · ROUTER.TS: OFF-SCOPE → WARN', 'rose');
      });
    }, at);
  }

  /* ================= 4 · verification gate ================= */
  const gAgent = m.box({ x: -470, y: -60, w: 70, d: 60, h: 40, tone: 'mag', look: 'robot', label: 'AGENT', labelAt: 'front', spec: 'THE AGENT’S MESSAGE: “Fixed the empty-password bug. All tests pass.”' });
  const wrap = m.prism({ x: -300, y: -60, base: hex(40), h: 26, tone: 'blue', look: 'none', label: 'WRAPPER', labelAt: 'front', spec: 'THE WRAPPER records every run: exact command, exit code, duration, the tail of stdout and stderr (truncated deterministically, keeping the end).' });
  const CMDS: [string, string][] = [
    ['TEST AUTH', 'pnpm test tests/auth'],
    ['TSC', 'pnpm tsc --noEmit'],
    ['FULL SUITE', 'pnpm test'],
  ];
  const cmds = CMDS.map(([n, c], i) => m.box({ x: -110 + i * 150, y: -170, w: 70, d: 60, h: 50, tone: 'grey', look: 'none', label: n, spec: `FEEDBACK LOG · ${c}` }));
  const gate = m.prism({ x: 290, y: -60, base: hex(54), h: 36, tone: 'amber', look: 'none', label: 'GATE', labelAt: 'front', spec: 'THE GATE: deterministic, not a judge. Every acceptance command ran, exited 0, no null exit codes, no forbidden files, block-level rules pass.' });
  const report = m.box({ x: 470, y: -60, w: 60, d: 50, h: 24, tone: 'blue', look: 'doc', label: 'REPORT', labelAt: 'front', spec: 'ONE REPORT per task at one known path that CI also reads: a single source of truth.' });
  const human = m.box({ x: 290, y: 150, w: 56, d: 56, h: 30, look: 'person', label: 'HUMAN', labelAt: 'front', spec: 'ONLY A HUMAN can override a block, with a recorded reason and name.' });
  st.add('gate', [gAgent, wrap, ...cmds, gate, report, human]);
  let fixedGate = false;
  const EXIT = () => (fixedGate ? [['0', '12 PASSED'], ['0', 'TYPE GUARD L41'], ['0', '94 S']] : [['0', '12 PASSED'], ['2', 'L41 TYPE ERROR'], ['NULL', '300 S TIMEOUT']]);
  function drawGate() {
    EXIT().forEach(([e, s], i) => {
      m.setLabel(cmds[i], `EXIT ${e}`, s);
      m.tone(cmds[i], e === '0' ? 'green' : 'rose');
    });
  }
  function runGate(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      cmds.forEach((o, i) => m.setLabel(o, CMDS[i][0], ''));
      cmds.forEach((o) => m.tone(o, 'grey'));
      m.tone(gate, 'amber');
      m.tag(gAgent.x, gAgent.y, 80, fixedGate ? '“Gate passed.”' : '“All tests pass!”', 'mag');
      cmds.forEach((o, i) => clock.call(i * 0.6, () => route([gAgent, wrap, o], 'blue', 600, () => {
        const [e, s] = EXIT()[i];
        m.setLabel(o, `EXIT ${e}`, s);
        m.tone(o, e === '0' ? 'green' : 'rose');
        land(o, e === '0' ? 'green' : 'rose', 8);
      })));
      clock.call(2.8, () => cmds.forEach((o) => route([o, gate], fixedGate ? 'green' : 'rose', 560)));
      clock.call(3.8, () => {
        m.tone(gate, fixedGate ? 'green' : 'rose');
        land(gate, fixedGate ? 'green' : 'rose', 16);
        route([gate, report], fixedGate ? 'green' : 'rose', 520);
        if (fixedGate) k.readout('GATE · T-142', 'PASSED', 'TYPE GUARD ON LINE 41 · FULL SUITE RUNS IN 94 S AND EXITS 0', 'green');
        else k.readout('GATE · T-142', 'BLOCKED', 'TSC EXIT 2 · FULL SUITE: NO EXIT CODE, NO PROGRESS', 'rose');
      });
    }, at);
  }

  /* ================= 5 · the reviewer ================= */
  const builder = m.box({ x: -460, y: -160, w: 70, d: 60, h: 40, tone: 'mag', look: 'robot', label: 'BUILDER', spec: 'THE BUILDER writes code. Asked “are you sure?”, it mostly defends its own work.' });
  const reviewer = m.box({ x: -460, y: 90, w: 70, d: 60, h: 40, tone: 'cyan', look: 'robot', label: 'REVIEWER', sub: 'READ-ONLY', labelAt: 'front', spec: 'THE REVIEWER: a different role (own system prompt, own inputs), no write access; in Claude Code a subagent with Read, Grep, Glob. It writes a report, never patches.' });
  const INS = ['CONTRACT', 'DIFF', 'STATE', 'FEEDBACK', 'GATE ✓'];
  const ins = INS.map((n, i) => m.box({ x: -300 + i * 120, y: -160, w: 54, d: 46, h: 22, tone: i === 4 ? 'green' : 'grey', look: 'doc', label: n, labelAt: i % 2 ? 'front' : 'top', spec: `REVIEWER INPUT: ${n === 'GATE ✓' ? 'the gate report (passed)' : n.toLowerCase()}.` }));
  const RUB: [string, number, string][] = [
    ['FIT', 2, 'problem fit: handles the empty string'],
    ['SCOPE', 2, 'scope discipline: 2 files, inside the contract'],
    ['ASSUMPTIONS', 1, 'assumes whitespace-only passwords are fine; not written down'],
    ['VERIFICATION', 0, 'the new test sends password: undefined, not ""; the reported bug is untested'],
    ['HANDOFF', 2, 'state and next action up to date'],
  ];
  const rub = RUB.map(([n, v, s], i) => m.box({ x: -280 + i * 130, y: 100, w: 64, d: 64, h: Math.max(2, v * 45), tone: v === 0 ? 'rose' : v === 1 ? 'amber' : 'green', look: 'none', label: String(v), sub: n, spec: `${n} · ${v}/2: ${s}.` }));
  const verdict = m.prism({ x: 430, y: -20, base: hex(48), h: 30, tone: 'rose', look: 'none', label: 'VERDICT', labelAt: 'front', spec: 'Below 7: soft fail (fix and re-review). Below 5 or any dimension at 0: hard fail (escalate to a human).' });
  st.add('rev', [builder, reviewer, ...ins, ...rub, verdict]);
  let rule: 'total' | 'zero' = 'zero';
  let addTests = false;
  function judge() {
    const hard = rule === 'zero';
    m.tone(verdict, hard ? 'rose' : 'green');
    land(verdict, hard ? 'rose' : 'green', 14);
    if (addTests) k.readout('BUILDER ADDS TESTS FOR "" AND "   "', 'WHITESPACE → 500', 'THE WHITESPACE CASE ALSO RETURNED 500 · THE GATE’S GREEN TICK WOULD HAVE SHIPPED HALF A FIX', 'amber');
    else k.readout('REVIEW · TOTAL 7 / 10', hard ? 'HARD FAIL' : 'PASSES', hard ? 'A 0 IN VERIFICATION FAILS IT, WHATEVER THE TOTAL' : 'TOTAL-ONLY: 7 IS NOT BELOW 7, THE UNTESTED BUG SHIPS', hard ? 'rose' : 'green');
  }
  function review(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      ins.forEach((o, i) => clock.call(i * 0.25, () => route([o, reviewer], 'cyan', 620)));
      clock.call(1.6, () => rub.forEach((o, i) => clock.call(i * 0.25, () => route([reviewer, o], RUB[i][1] ? 'green' : 'rose', 600, () => land(o, RUB[i][1] ? 'green' : 'rose', 8)))));
      clock.call(3.4, () => route([rub[3], verdict], 'rose', 520, judge));
    }, at);
  }

  /* ================= 6 · handoff ================= */
  const fri = m.box({ x: -480, y: -40, w: 70, d: 60, h: 40, look: 'laptop', label: 'SESSION 1', labelAt: 'front', spec: 'THE SESSION ENDS: the context fills up, the laptop closes, another agent or teammate takes over.' });
  const mon = m.box({ x: 470, y: -40, w: 70, d: 60, h: 40, look: 'laptop', label: 'SESSION 2', labelAt: 'front', spec: 'MONDAY: the router says “read handoff.json and agent_state.json first”, and check freshness against the latest commit.' });
  const ARTS = ['DIFF', 'FEEDBACK LOG', 'STATE', 'GATE REPORT', 'REVIEW REPORT'];
  const arts = ARTS.map((n, i) => m.box({ x: -300 + i * 150, y: -200, w: 56, d: 46, h: 22, tone: 'grey', look: 'doc', label: n, labelAt: i % 2 ? 'front' : 'top', spec: `ARTIFACT: ${n.toLowerCase()}, already a file. The handoff is generated from it.` }));
  const FIELDS = ['summary', 'changed files', 'commands run', 'failed attempts', 'open risks', 'next action', 'report pointers'];
  const slabs = FIELDS.map((f, i) => m.box({ x: -20, y: -20, z0: i * 11, w: 130, d: 100, h: 10, tone: i === 5 ? 'amber' : i === 3 ? 'mag' : 'cyan', look: 'none', shadow: i === 0, spec: `HANDOFF FIELD ${i + 1} · ${f}${i === 5 ? ': the one that matters most' : i === 3 ? ': saves the most time' : ''}.` }));
  const hoTime = m.box({ x: -330, y: 180, w: 64, d: 64, h: 1, tone: 'amber', look: 'none', spec: 'TIME TO FIRST USEFUL EDIT.' });
  const hoTok = m.box({ x: -180, y: 180, w: 64, d: 64, h: 1, tone: 'blue', look: 'none', spec: 'TOKENS BEFORE THE FIRST EDIT.' });
  const hoC = card(k, m, { x: 280, y: 200, w: 400, h: 72, spec: 'Same task, two Monday mornings.' });
  const hoL = rows(k, hoC.g, -184, 28, 2, 22);
  st.add('ho', [fri, mon, ...arts, ...slabs, hoTime, hoTok], [hoC]);
  let withHo = true;
  function drawHo(animate: boolean) {
    grow(hoTime, (withHo ? 3 : 22) * 6, animate);
    grow(hoTok, (withHo ? 9 : 48) * 2.8, animate);
    m.setLabel(hoTime, withHo ? '3 MIN' : '22 MIN', 'FIRST EDIT');
    m.setLabel(hoTok, withHo ? '~9K' : '~48K', 'TOKENS');
    slabs.forEach((o) => (o.lift = 0));
    hoL[0].textContent = withHo ? 'repeated a failed approach: no' : 'repeated a failed approach: yes (.min(1))';
    hoL[1].textContent = withHo ? 'whitespace bug: known, fixed first' : 'whitespace bug: unknown, shipped';
    hoL[0].style.fill = withHo ? 'var(--green)' : 'var(--rose)';
  }
  function handoff(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawHo(false);
      if (withHo) {
        arts.forEach((o, i) => clock.call(i * 0.25, () => route([o, slabs[6]], 'cyan', 620)));
        clock.call(1.8, () => route([slabs[6], mon], 'amber', 520, () => land(mon, 'green', 14)));
        k.readout('HANDOFF.JSON · GENERATED IN UNDER A SECOND', 'NEXT ACTION', 'ADD A TEST FOR WHITESPACE-ONLY PASSWORDS, THEN RUN pnpm test tests/auth', 'green');
      } else {
        route([fri, mon], 'rose', 400, () => land(mon, 'rose', 12));
        clock.call(1, () => arts.forEach((o, i) => clock.call(i * 0.3, () => route([mon, o], 'rose', 560))));
        k.readout('NO HANDOFF', 'RE-READING THE CODE', 'AND THE OLD PR · TRIED .min(1) AGAIN', 'rose');
      }
    }, at);
  }

  /* ================= 7 · permission modes ================= */
  const MODES: [string, string][] = [
    ['plan', 'reads and searches, then proposes a plan; does not edit files or run changing commands'],
    ['default', 'asks before edits and shell commands'],
    ['acceptEdits', 'file edits approved automatically; other actions still ask'],
    ['bypassPermissions', 'no prompts at all: only inside a disposable container or VM with no secrets'],
  ];
  const steps = MODES.map(([n, s], i) => m.box({ x: -460 + i * 125, y: -190, w: 110, d: 80, h: 14 + i * 14, tone: 'grey', look: 'none', label: n === 'bypassPermissions' ? 'BYPASS' : n.toUpperCase(), labelAt: i % 2 ? 'front' : 'top', spec: `${n}: ${s}. Shift+Tab cycles modes in Claude Code.` }));
  const pawn = m.prism({ x: -460, y: -190, z0: 14, base: cyl(16, 12), h: 26, tone: 'mag', look: 'none', shadow: false, depthBias: 20, spec: 'THE SESSION’S MODE: the default for every tool call.' });
  const you = m.box({ x: 400, y: -170, w: 56, d: 56, h: 30, look: 'person', label: 'YOU', labelAt: 'front', spec: 'YOU: every “ask” is a prompt. Fifty a session and people stop reading them.' });
  const ACTS: [string, string][] = [
    ['EDIT', 'edit a file in the git working tree (undo with a revert)'],
    ['PNPM TEST', 'Bash(pnpm test:*)'],
    ['GIT PUSH', 'Bash(git push:*): leaves the machine'],
    ['FORCE PUSH', 'Bash(git push --force:*)'],
    ['READ .ENV', 'Read(./.env)'],
  ];
  const acts = ACTS.map(([n, s], i) => m.box({ x: -420 + i * 190, y: 70, w: 74, d: 60, h: 26, tone: 'grey', look: 'none', label: n, labelAt: 'front', spec: `ACTION · ${s}` }));
  const prompts = m.box({ x: 440, y: 200, w: 60, d: 60, h: 1, tone: 'amber', look: 'none', spec: 'PROMPTS PER SESSION, measured: week 1 vs week 2.' });
  st.add('pm', [...steps, pawn, you, ...acts, prompts]);
  let mode = 1;
  let rules2 = true;
  type Out = 'auto' | 'ask' | 'deny' | 'no';
  function outcome(a: number): Out {
    if (rules2) {
      if (a === 3 || a === 4) return 'deny';
      if (a === 1) return 'auto';
      if (a === 2) return mode === 0 ? 'no' : 'ask';
    }
    if (mode === 3) return 'auto';
    if (a === 0) return mode === 0 ? 'no' : mode === 1 ? 'ask' : 'auto';
    if (a === 4) return 'auto'; // a read: default mode asks before edits and shell commands only
    if (mode === 0 && a !== 1) return 'no';
    return 'ask';
  }
  const OC: Record<Out, Color> = { auto: 'green', ask: 'amber', deny: 'rose', no: 'blue' };
  function drawPm(animate: boolean) {
    steps.forEach((o, i) => m.tone(o, i === mode ? (mode === 3 ? 'rose' : 'blue') : 'grey'));
    const s = steps[mode];
    if (animate) clock.to(pawn, { x: s.x, z0: s.H, duration: 0.6, ease: 'power3.inOut' });
    else Object.assign(pawn, { x: s.x, z0: s.H });
    acts.forEach((o, i) => {
      const r = outcome(i);
      m.tone(o, OC[r]);
      m.setLabel(o, ACTS[i][0], { auto: 'RUNS', ask: 'ASKS', deny: 'DENIED', no: 'PLAN ONLY' }[r]);
    });
    grow(prompts, rules2 ? 7 * 2.4 : 63 * 2.4, animate);
    m.setLabel(prompts, rules2 ? '7' : '63', 'PROMPTS');
    const name = MODES[mode][0];
    k.readout(
      `${name.toUpperCase()} · ${rules2 ? 'WEEK 2 RULES' : 'WEEK 1, NO ALLOW RULES'}`,
      rules2 ? '7 PROMPTS / SESSION' : '63 PROMPTS / SESSION',
      rules2 ? 'ALLOW CHECKS · ASK EVERY PUSH · DENY FORCE PUSH AND .ENV IN ANY MODE' : mode === 3 ? 'NO PROMPTS AT ALL: ONLY IN A DISPOSABLE SANDBOX' : 'APPROVED WITHOUT READING AFTER ~10 · ONE FORCE PUSH WENT THROUGH',
      rules2 ? 'green' : 'rose',
    );
  }
  function fireActs() {
    acts.forEach((o, i) =>
      clock.call(i * 0.3, () => {
        const r = outcome(i);
        if (r === 'ask') route([pawn, o, you], 'amber', 600, () => land(you, 'amber', 6));
        else route([pawn, o], OC[r], 600, () => land(o, OC[r], r === 'deny' ? 14 : 8));
      }),
    );
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Repo memory: a short router file and a state file',
      body: '<p>A coding agent starts every session knowing nothing about your repo. <b>Repo memory</b> answers the questions first: Claude Code loads <code>CLAUDE.md</code> at session start (many agents read <code>AGENTS.md</code>). Make it a <b>router, not an encyclopedia</b>: exact commands, hard rules, then links to the rules file (read at startup) and topic docs (read only when the task touches them).</p><p><b>State</b> (task, touched files, assumptions, blockers, next action) lives in a schema-checked <code>agent_state.json</code>. Before: a stray lockfile, generated code edited twice, “done” after <code>pnpm build</code>. After a 25-line CLAUDE.md: zero of each, for about 300 tokens a session.</p>',
      try: () => seg('mem', 'Repo', [['none', 'No instruction file'], ['md', '25-line CLAUDE.md + state']], mem) + toggle('tests', 'The task touches the tests', touchTests),
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          drawMem(true);
          k.rerun('mem', (t) => session(t, 0.2));
        };
        k.ui.seg('mem', (v) => {
          mem = v as typeof mem;
          go();
        });
        k.ui.toggle('tests', (v) => {
          touchTests = v;
          go();
        });
      },
      enter() {
        mem = 'md';
        touchTests = true;
      },
      build(t) {
        mem = 'none';
        drawMem(false);
        st.show(t, 'mem', HOME, true);
        session(t, 2.2);
        t.add(() => {
          m.clear();
          mem = 'md';
          k.ui.mark('mem', 'md');
          drawMem(true);
        }, 4.6);
        session(t, 5);
      },
    },
    {
      title: 'Instructions as checkable constraints',
      body: '<p>“Be careful with the database” is advice nobody can check. A useful rule says what must or must not happen <b>and how to check it</b>. Five kinds cover most needs: <b>startup</b>, <b>forbidden</b>, <b>done</b>, <b>uncertainty</b>, <b>approval</b>. Each rule names its check; adding a rule means adding a check.</p><p>Prompts guide, harnesses enforce: permission rules (deny wins), hooks that block a call, CI on every PR. In a payments repo the checker ran on the last 40 agent PRs: <b>6</b> broke the migration rule and <b>4</b> claimed done without a test run. Under the vague rules, none were flagged.</p>',
      try: () => seg('rules', 'Rule file', [['vague', 'Vague advice'], ['check', 'Checkable rules']], checkable ? 'check' : 'vague') + hint('Write rules as positive actions where you can: “run pnpm codegen to change generated code”.'),
      onTry() {
        k.ui.seg('rules', (v) => {
          k.finishBuild();
          checkable = v === 'check';
          m.clear();
          k.rerun('rules', (t) => scan(t, 0));
        });
      },
      enter() {
        checkable = true;
      },
      build(t) {
        checkable = false;
        st.show(t, 'rules', P_RU);
        scan(t, 1.6);
        t.add(() => {
          checkable = true;
          k.ui.mark('rules', 'check');
        }, 4);
        scan(t, 4.1);
      },
    },
    {
      title: 'Scope contracts: what this task may touch',
      body: '<p>A <b>scope contract</b> says, before work starts, what the task may change: goal, <b>allowed</b> globs, <b>forbidden</b> globs, acceptance commands, rollback and approvals. Forbidden files are half the contract and win when both match. At the end, a <b>diff check</b> compares the diff with it: forbidden blocks, off-scope warns. To go outside scope, stop and ask.</p><p>Task T-142 touched four files: two allowed, <code>src/http/router.ts</code> off-scope (warn) and <code>pnpm-lock.yaml</code> forbidden (block). The agent reverts the lockfile and moves the router tweak to the handoff: <b>2 files, 31 lines</b>, reviewed in 4 minutes.</p>',
      try: () => seg('diff', 'Diff', [['orig', 'The agent’s 4-file diff'], ['after', 'After the gate']], after ? 'after' : 'orig'),
      onTry() {
        k.ui.seg('diff', (v) => {
          k.finishBuild();
          after = v === 'after';
          m.clear();
          m.toggle(!after, files[3]);
          m.toggle(true, files[2]);
          m.toggle(after, handoffBox);
          clock.to(files[2], { x: after ? -200 : 60, y: after ? 160 : 110, duration: 0.6, ease: 'power3.inOut' });
          m.tone(dcheck, 'amber');
          k.rerun('scope', (t) => diff(t, 0.6));
        });
      },
      enter() {
        after = false;
        Object.assign(files[2], { x: 60, y: 110 });
      },
      build(t) {
        st.show(t, 'scope', P_SC);
        m.raise(t, 0.4, files[2], files[3]);
        diff(t, 1.6);
      },
    },
    {
      title: 'Verification gates: done means checked',
      body: '<p>“All tests pass!” is the most common false claim a coding agent makes. A <b>verification gate</b> decides “done” from evidence: a wrapper records every command with its exit code, duration and output tail; a crash or timeout records <code>exit_code: null</code>. <b>No exit code, no progress.</b> The gate is deterministic; no LLM decides pass or fail, and only a human can override a block.</p><p>T-142: <code>pnpm test tests/auth</code> exit 0, <code>pnpm tsc</code> exit 2 (line 41), <code>pnpm test</code> killed at 300 s. Blocked. A type guard on line 41; the full suite runs in 94 s and exits 0: passed.</p>',
      try: () => `<div class="pg-row">${button('fix', 'Add the type guard and re-run', 'primary')}${button('ovr', 'Agent: “I’m confident it works”', 'danger')}</div>` + `<div class="pg-row">${button('again', 'Back to the first run')}</div>`,
      onTry() {
        k.ui.click('fix', () => {
          k.finishBuild();
          fixedGate = true;
          m.clear();
          k.rerun('gate', (t) => runGate(t, 0));
        });
        k.ui.click('again', () => {
          k.finishBuild();
          fixedGate = false;
          m.clear();
          k.rerun('gate', (t) => runGate(t, 0));
        });
        k.ui.click('ovr', () => {
          k.finishBuild();
          m.clear();
          drawGate();
          route([gAgent, gate], 'mag', 520, () => {
            land(gate, 'rose', 14);
            k.readout('AGENT OVERRIDE', fixedGate ? 'NOT NEEDED' : 'REFUSED', 'ONLY A HUMAN CAN OVERRIDE A BLOCK, WITH A RECORDED REASON AND NAME', fixedGate ? 'green' : 'rose');
          });
        });
      },
      enter() {
        fixedGate = false;
      },
      build(t) {
        st.show(t, 'gate', P_GA);
        runGate(t, 1.6);
      },
    },
    {
      title: 'The reviewer agent: a second role with a rubric',
      body: '<p>A gate says the tests passed; it cannot say whether they prove the right thing. A <b>reviewer</b> is a different role, not necessarily a different model: its own prompt and inputs, and <b>no write access</b>. It reads the contract, diff, state, feedback log and gate report, and writes a report scored 0–2 on <b>problem fit, scope, assumptions, verification, handoff</b>.</p><p>“Login returns 401, not 500, on an empty password.” Gate: passed. Rubric total <b>7</b>, but verification scores <b>0</b>: the new test sends <code>undefined</code>, not <code>""</code>. Any 0 is a hard fail. The builder adds tests for <code>""</code> and <code>"   "</code>: the whitespace case also returned 500.</p>',
      try: () => seg('rule', 'Verdict rule', [['total', 'Total only (7 passes)'], ['zero', 'Any 0 = hard fail']], rule) + `<div class="pg-row">${button('tests', 'Builder adds the two tests', 'primary')}</div>`,
      onTry() {
        k.ui.seg('rule', (v) => {
          k.finishBuild();
          rule = v as typeof rule;
          addTests = false;
          m.clear();
          route([rub[3], verdict], rule === 'zero' ? 'rose' : 'green', 560, judge);
        });
        k.ui.click('tests', () => {
          k.finishBuild();
          addTests = true;
          m.clear();
          route([verdict, builder], 'amber', 520, () => {
            land(builder, 'rose', 14);
            judge();
          });
        });
      },
      enter() {
        rule = 'zero';
        addTests = false;
      },
      build(t) {
        st.show(t, 'rev', P_RV);
        t.add(() => k.readout('GATE · PASSED', 'NOW THE REVIEW', 'READ-ONLY: Read, Grep, Glob'), 1.4);
        review(t, 1.8);
      },
    },
    {
      title: 'Multi-session handoff: seven fields, one next action',
      body: '<p>Real tasks outlast a session. A <b>handoff</b> is a short packet with seven fields: summary, changed files, commands run, <b>failed attempts</b>, open risks, <b>next action</b> and report pointers. Next action matters most; failed attempts save the most time. Generate it from files that already exist (diff, feedback log, state, gate and review reports): Markdown for people, JSON for the next agent.</p><p>Same task, two Monday mornings: <b>22 min</b> and ~48K tokens to the first useful edit without it, <b>3 min</b> and ~9K with it, and the whitespace bug fixed first instead of shipped.</p>',
      try: () => seg('ho', 'Monday morning', [['without', 'Without a handoff'], ['with', 'With handoff.json']], withHo ? 'with' : 'without'),
      onTry() {
        k.ui.seg('ho', (v) => {
          k.finishBuild();
          withHo = v === 'with';
          m.clear();
          drawHo(true);
          k.rerun('ho', (t) => handoff(t, 0.2));
        });
      },
      enter() {
        withHo = true;
      },
      build(t) {
        withHo = false;
        drawHo(false);
        st.show(t, 'ho', P_HO);
        handoff(t, 1.6);
        t.add(() => {
          m.clear();
          withHo = true;
          k.ui.mark('ho', 'with');
          drawHo(true);
        }, 4.4);
        handoff(t, 4.6);
      },
    },
    {
      title: 'Permission modes: how much to approve',
      body: '<p>Every tool call is approved by you, by a rule, or blocked. Claude Code’s modes are points on that ladder: <b>plan</b> (read, then propose), <b>default</b> (ask before edits and shell commands), <b>acceptEdits</b> (edits run, the rest asks), <b>bypassPermissions</b> (no prompts; only in a disposable sandbox). <code>allow</code> / <code>ask</code> / <code>deny</code> rules work in every mode, and deny wins.</p><p>Week 1, default mode, no allow rules: <b>63</b> prompts a session, approved unread, and one <code>git push --force</code> went through. Week 2 allowed the checks, asked on every push, denied force pushes and <code>.env</code>: <b>7</b> prompts, 0 force pushes.</p>',
      try: () => seg('mode', 'Mode', MODES.map(([n], i) => [String(i), n === 'bypassPermissions' ? 'bypass' : n] as [string, string]), String(mode)) + toggle('r2', 'Week 2 allow / ask / deny rules', rules2) + hint('Choose by blast radius: can it be reverted, or does it leave the machine?'),
      onTry() {
        const go = () => {
          k.finishBuild();
          m.clear();
          drawPm(true);
          clock.call(0.7, fireActs);
        };
        k.ui.seg('mode', (v) => {
          mode = +v;
          go();
        });
        k.ui.toggle('r2', (v) => {
          rules2 = v;
          go();
        });
      },
      enter() {
        mode = 1;
        rules2 = true;
      },
      build(t) {
        mode = 1;
        rules2 = false;
        drawPm(false);
        st.show(t, 'pm', P_PM);
        t.add(fireActs, 1.6);
        t.add(() => {
          m.clear();
          rules2 = true;
          k.ui.all<HTMLInputElement>('#pg-r2').forEach((i) => (i.checked = true));
          drawPm(true);
        }, 4.2);
        t.add(fireActs, 4.8);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      mem = 'md';
      touchTests = true;
      checkable = true;
      after = false;
      Object.assign(files[2], { x: 60, y: 110 });
      fixedGate = false;
      rule = 'zero';
      addTests = false;
      withHo = true;
      mode = 1;
      rules2 = true;
    },
  };
}

const script: TopicScript = {
  marks: ['Repo memory', 'Rules', 'Scope', 'Gate', 'Reviewer', 'Handoff', 'Permissions'],
  label:
    'A 3D model of a coding agent’s workbench on a plinth: a router file, rules and topic docs with a state file; five kinds of rule checking forty agent pull requests; allowed and forbidden ground with a diff check; a verification gate over three recorded commands; a read-only reviewer scoring a five-part rubric; a seven-layer handoff packet between two sessions; and a staircase of permission modes with five actions that run, ask or are denied',
  titleBlock: { title: 'CODING AGENTS · THE WORKBENCH', drawing: 'DRAWING C.08 · GENAI.LEARN', scale: '1 PACKET = 1 TOOL CALL · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
