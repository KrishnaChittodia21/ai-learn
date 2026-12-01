// LLM APIs & Streaming playground: "The forgetful function", one station per Learn section on one plinth.
// 1 the app resends a growing stack of message slabs (system 600 + 4 × 220 pairs + 40-token question) to a stateless
//   provider; an output column rises under a max_tokens plate; a receipt card prices turn 1 vs turn 5;
// 2 browser ← server ← provider on a time strip: two lanes of token blocks (non-streaming vs streaming), TTFT 0.55 s vs
//   8.6 s, and what happens to a stream when the reader closes the tab, with and without aborting upstream.
// Every number on the sheet is the section's own (its text or worked example).
import { button, hint, seg, toggle } from '../engine/controls';
import { type Pose, type Prism } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, rows, stations, txt, typeOn } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_STREAM: Pose = { az: -0.1, el: 0.66, zoom: 0.84, fx: 0, fy: 10 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE FORGETFUL FUNCTION · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);

  /* ================= 1 · messages, parameters, token accounting ================= */
  const TK = 0.1; // slab height per input token
  const SX = -230;
  const SY = -60;
  const app = m.box({ x: -440, y: -60, w: 90, d: 80, h: 40, tone: 'blue', label: 'YOUR APP', sub: 'KEEPS THE HISTORY', labelAt: 'front', spec: 'YOUR APP keeps the conversation. Nothing is remembered between calls unless you resend it.' });
  const slab = (z0: number, tokens: number, tone: Color, spec: string, label?: string, sub?: string) =>
    m.box({ x: SX, y: SY, z0, w: 110, d: 90, h: Math.max(8, tokens * TK), tone, look: 'none', shadow: z0 === 0, label, sub, labelAt: label ? 'side' : 'top', spec });
  const sys = slab(0, 600, 'mag', 'SYSTEM PROMPT: 600 tokens of standing instructions, resent on every call.', 'SYSTEM', '600 TOKENS');
  const pairs = [0, 1, 2, 3].map((i) => slab(60 + i * 22, 220, 'cyan', `PRIOR Q&A PAIR ${i + 1}: ~220 tokens, resent on every later turn.`, i === 1 ? 'PRIOR Q&A' : undefined, i === 1 ? '4 × 220 TOKENS' : undefined));
  const question = slab(60, 40, 'amber', 'THE NEW QUESTION: 40 tokens.', 'QUESTION', '40 TOKENS');
  const api = m.box({ x: 120, y: -130, w: 130, d: 100, h: 46, tone: 'blue', label: 'PROVIDER API', sub: 'STATELESS', spec: 'THE PROVIDER tokenizes the whole request and generates until end of turn, max_tokens, or a stop sequence.' });
  const OC = 0.2; // output column height per output token
  const out = m.box({ x: 340, y: -130, w: 60, d: 60, h: 180 * OC, tone: 'green', look: 'none', label: 'REPLY', sub: '180 TOKENS', labelAt: 'below', spec: 'THE REPLY: 180 output tokens. You pay for tokens generated, not the cap.' });
  const cap = m.box({ x: 340, y: -130, z0: 180 * OC, w: 110, d: 110, h: 2, tone: 'rose', glass: 0.25, shadow: false, look: 'none', label: 'MAX_TOKENS', labelAt: 'side', spec: 'MAX_TOKENS caps output length (and cost). Hit it and the answer is truncated: stop_reason "max_tokens".' });
  const recC = card(k, m, { x: 250, y: 230, w: 470, h: 112, spec: 'THE RECEIPT: every response carries usage. At an illustrative $3 / 1M input and $15 / 1M output.' });
  const recH = txt(k, recC.g, -220, 28, '', 'pg-lbl');
  const recL = rows(k, recC.g, -220, 56, 3, 22);
  const tReq = m.trace([[SX + 60, SY], [120, SY], [120, -75]]);
  st.add('api', [app, sys, ...pairs, question, api, out, cap], [recC], [tReq]);
  let turn: 1 | 5 = 1;
  let bigCap = false;
  function drawTurn(animate: boolean) {
    const five = turn === 5;
    const qz = five ? 60 + 4 * 22 : 60;
    if (animate) {
      m.toggle(five, ...pairs);
      clock.to(question, { z0: qz, duration: 0.6, ease: 'power3.inOut' });
    } else {
      m.set(five, ...pairs);
      question.z0 = qz;
    }
    const capT = bigCap ? 600 : 180;
    if (animate) clock.to(cap, { z0: capT * OC, duration: 0.5, ease: 'power3.out' });
    else cap.z0 = capT * OC;
    m.setLabel(cap, `MAX_TOKENS ${capT}`);
    const cut = five && !bigCap;
    m.tone(out, cut ? 'rose' : 'green');
    m.setLabel(out, 'REPLY', cut ? 'CUT MID-SENTENCE' : '180 TOKENS');
    recH.textContent = five ? 'TURN 5 · SAME 180-TOKEN ANSWER' : 'TURN 1';
    recL[0].textContent = `usage = { input_tokens: ${five ? '1,520' : '640'}, output_tokens: 180 }`;
    recL[1].textContent = five ? '1,520 × 3e-6 + 180 × 15e-6 = $0.0073 (60% more)' : '640 × 3e-6 + 180 × 15e-6 = $0.0046';
    recL[2].textContent = !five ? `max_tokens = ${capT}` : cut ? 'stop_reason: "max_tokens" · the answer was cut' : 'cap 600: complete, at no extra cost';
    recL[2].style.fill = five ? `var(--${cut ? 'rose' : 'green'})` : '';
    k.readout(`TURN ${turn} · INPUT TOKENS`, five ? '~1,520' : '640', five ? 'SYSTEM + 4 PRIOR PAIRS + QUESTION' : 'SYSTEM 600 + QUESTION 40', five ? 'amber' : undefined);
  }
  function call(t: gsap.core.Timeline, at: number) {
    t.add(() => {
      drawTurn(false);
      m.send([R(question), [SX + 60, SY, 7, 1], [120, SY, 7, 0], [120, -75, 7, 0], R(api)], 'amber', { speed: 520, onDone: () => land(api, 'blue') });
    }, at);
    // the output column grows; on turn 5 with a 180 cap it runs into the plate
    t.add(() => {
      out.h = 0;
      clock.to(out, { h: out.H, duration: 1.2, ease: 'none', onComplete: () => land(out, turn === 5 && !bigCap ? 'rose' : 'green', 14) });
      m.send([R(api), R(out)], 'green', { speed: 480 });
    }, at + 1.3);
    t.add(() => m.send([R(out), [340, 40, 7, 1], [-440, 40, 7, 0], R(app)], 'green', { speed: 620 }), at + 2.8);
  }

  /* ================= 2 · streaming ================= */
  const browser = m.box({ x: -420, y: -190, w: 70, d: 60, h: 34, label: 'BROWSER', sub: 'EVENTSOURCE / FETCH', labelAt: 'front', spec: 'THE BROWSER reads SSE from your server: EventSource for GET, fetch + ReadableStream for POST.' });
  const server = m.box({ x: -120, y: -190, w: 100, d: 80, h: 40, tone: 'blue', label: 'YOUR SERVER', sub: 're-emits SSE', labelAt: 'front', spec: 'YOUR SERVER consumes the provider stream and re-emits SSE. Disable proxy buffering; abort upstream on disconnect.' });
  const prov = m.box({ x: 200, y: -190, w: 110, d: 90, h: 46, tone: 'mag', label: 'PROVIDER API', sub: 'stream: true', labelAt: 'front', spec: 'THE PROVIDER streams text/event-stream: event: and data: lines, a blank line between events.' });
  const tSse = m.trace([[-385, -190], [-170, -190]]);
  const tUp = m.trace([[-70, -190], [145, -190]]);
  const evC = card(k, m, { x: 450, y: -150, w: 230, h: 130, spec: 'ANTHROPIC EVENTS: message_start, content_block_delta (text_delta), message_delta (stop_reason, usage), message_stop.' });
  txt(k, evC.g, -104, 26, 'SSE EVENTS', 'pg-lbl');
  const evL = rows(k, evC.g, -104, 52, 4, 22);
  // the time strip: 0 → 8.6 s across the plinth, one lane per mode
  const T0 = -400;
  const U = 800 / 8.6; // world units per second
  const LANES = [{ y: 70, name: 'NON-STREAMING' }, { y: 180, name: 'STREAMING' }];
  const strip = m.plane({ x: 0, y: 0, kind: 'floor', spec: 'THE TIME STRIP: 900 input tokens, 640 output tokens at ~80 tok/s. Total time is the same in both modes.' });
  k.mk('path', { class: 'pg-ink-thin', d: `M${T0},${250} H${T0 + 8.6 * U + 20}` }, strip.g);
  [0, 0.55, 8.6].forEach((s) => {
    k.mk('path', { class: 'pg-ink-thin', d: `M${T0 + s * U},244 V256` }, strip.g);
    txt(k, strip.g, T0 + s * U + (s === 0.55 ? 6 : s ? 0 : -6), 274, s ? `${s} S` : '0', 'pg-lbl-s', s === 0.55 ? 'start' : s ? 'middle' : 'end').style.fontSize = '14px';
  });
  LANES.forEach((l) => txt(k, strip.g, T0 - 10, l.y + 5, l.name, 'pg-lbl-s', 'end').style.fontSize = '14px');
  const N = 16; // blocks of output per lane (a drawing, not a token count)
  const tStream = (i: number) => 0.55 + ((8.6 - 0.55) * i) / (N - 1);
  const blocks = LANES.map((l, li) =>
    Array.from({ length: N }, (_, i) => {
      return m.box({ x: T0 + tStream(i) * U, y: l.y, w: 34, d: 34, h: 16, tone: li === 0 ? 'blue' : 'green', look: 'none', spec: li === 0 ? 'NON-STREAMING: the whole 640-token answer arrives at once, at 8.6 s.' : 'STREAMING: deltas arrive as they are generated; the first at TTFT 0.55 s.' });
    }),
  );
  const head = m.box({ x: T0, y: 125, w: 3, d: 230, h: 60, tone: 'amber', glass: 0.3, shadow: false, look: 'none', spec: 'NOW: the clock both lanes share.' });
  st.add('stream', [browser, server, prov, head, ...blocks.flat()], [evC, strip], [tSse, tUp]);
  let leave = false;
  let abort = true;
  const CLOSE = 3; // when the reader closes the tab, in this drawing
  function stream(t: gsap.core.Timeline, at: number) {
    const tabGone = leave;
    t.add(() => {
      m.set(false, ...blocks.flat());
      blocks[1].forEach((b) => m.tone(b, 'green'));
      evL.forEach((e) => (e.textContent = ''));
      head.x = T0;
      m.tone(browser, '');
      m.setLabel(browser, 'BROWSER', 'EVENTSOURCE / FETCH');
      k.readout('FIRST VISIBLE TEXT', '…', 'SAME PROMPT, SAME MODEL, TWO MODES');
      clock.to(head, { x: T0 + 8.6 * U, duration: 8.6, ease: 'none' });
      m.send([R(server), R(prov)], 'amber', { speed: 520 });
    }, at);
    t.add(() => typeOn(k, clock.timeline(), 0, evL[0], 'message_start ← TTFT', 'amber'), at + 0.45);
    blocks[1].forEach((b, i) => {
      const when = tStream(i);
      const after = tabGone && when > CLOSE;
      if (after && abort) return;
      t.add(() => {
        m.raise(clock.timeline(), 0, b);
        if (after) m.tone(b, 'grey');
        else m.send([R(prov), R(server), R(browser)], 'green', { speed: 900 });
        if (i === 0) {
          typeOn(k, clock.timeline(), 0, evL[1], 'content_block_delta "Our"', 'green');
          k.readout('FIRST VISIBLE TEXT', '0.55 S', 'TTFT · NON-STREAMING WAITS 8.6 S', 'green');
        }
      }, at + when);
    });
    if (tabGone)
      t.add(() => {
        m.tone(browser, 'grey');
        m.setLabel(browser, 'TAB CLOSED', abort ? 'res “close” → abort()' : 'nobody is reading');
        land(browser, 'rose', 14);
        if (abort) {
          land(prov, 'green', 12);
          typeOn(k, clock.timeline(), 0, evL[2], 'controller.abort() → stop', 'green');
          k.readout('TAB CLOSED · UPSTREAM ABORTED', 'STOPPED', 'NO MORE OUTPUT TOKENS GENERATED', 'green');
        } else k.readout('TAB CLOSED · NO ABORT', 'STILL GENERATING', '18% CLOSED THE TAB · ≈18% OF THE OUTPUT BILL WASTED', 'rose');
      }, at + CLOSE);
    t.add(() => {
      m.raise(clock.timeline(), 0, ...blocks[0]);
      blocks[0].forEach((b, i) => i % 4 === 0 && land(b, 'blue', 6));
      if (!(tabGone && abort)) typeOn(k, clock.timeline(), 0, evL[2], 'message_delta (usage)');
      if (!(tabGone && abort)) typeOn(k, clock.timeline(), 0.3, evL[3], 'message_stop');
      if (!tabGone) k.readout('FULL ANSWER', '8.6 S', 'BOTH MODES · STREAMING SHOWED TEXT AT 0.55 S');
    }, at + 8.6);
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'An LLM API is a forgetful function',
      body: '<p>You hand it the <b>entire</b> conversation every time; it hands back the next message plus a receipt (<b>usage</b>). Nothing is remembered between calls, so input tokens grow every turn.</p><p>A support bot: turn 1 sends a 600-token system prompt + a 40-token question = <b>640</b> input tokens, $0.0046. Turn 5 resends 4 prior pairs too: <b>~1,520</b> tokens, $0.0073, already 60% more. And with <code>max_tokens</code> at 180 the turn-5 answer came back with <code>stop_reason: "max_tokens"</code>: cut mid-sentence. Retry 429 / 5xx / 529 with backoff and jitter; never retry 4xx validation or auth errors.</p>',
      try: () => seg('turn', 'Turn', [['1', 'Turn 1'], ['5', 'Turn 5']], String(turn)) + toggle('cap', 'Raise max_tokens 180 → 600', bigCap) + `<div class="pg-row">${button('send', 'Send', 'primary')}</div>`,
      onTry() {
        const go = () => {
          m.clear();
          k.rerun('api', (t) => call(t, 0));
        };
        k.ui.seg('turn', (v) => {
          k.finishBuild();
          turn = +v as 1 | 5;
          drawTurn(true);
          go();
        });
        k.ui.toggle('cap', (on) => {
          k.finishBuild();
          bigCap = on;
          drawTurn(true);
          go();
        });
        k.ui.click('send', () => {
          k.finishBuild();
          go();
        });
      },
      enter() {
        turn = 1;
        bigCap = false;
      },
      build(t) {
        st.show(t, 'api', HOME, true);
        t.add(() => drawTurn(false), 0.05);
        m.drawTrace(t, 1.4, true, tReq);
        call(t, 2);
        t.add(() => {
          turn = 5;
          drawTurn(true);
        }, 5.6);
        call(t, 6.6);
        k.note(t, 7, m.atPose(HOME, SX, SY, 150), { x: 520, y: 110 }, ['the whole history, resent every turn'], 'amber');
      },
    },
    {
      title: 'Streaming: you start reading sooner',
      body: '<p>Total time ≈ <b>TTFT</b> + output tokens ÷ decode speed. Streaming does not make the writer faster; you just read over its shoulder. Same prompt (900 input tokens), a 640-token answer at ~80 tok/s: non-streaming shows nothing for <b>8.6 s</b>, streaming shows its first word at <b>0.55 s</b>.</p><p>The wire format is <b>SSE</b>: <code>text/event-stream</code>, <code>event:</code> / <code>data:</code> lines, a blank line between events. Your server re-emits it to the browser. In testing <b>18%</b> of users closed the tab early; without <code>controller.abort()</code> those streams still generated all their tokens, roughly 18% of the output bill.</p>',
      try: () =>
        seg('leave', 'Reader', [['stay', 'Reads to the end'], ['leave', 'Closes the tab']], leave ? 'leave' : 'stay') + toggle('abort', 'Abort upstream on disconnect', abort) + `<div class="pg-row">${button('replay', 'Run again', 'primary')}</div>` + hint('Error events can arrive mid-stream, after HTTP 200: handle them inside the loop.'),
      onTry() {
        const go = () => {
          m.clear();
          k.rerun('stream', (t) => stream(t, 0));
        };
        k.ui.seg('leave', (v) => {
          k.finishBuild();
          leave = v === 'leave';
          go();
        });
        k.ui.toggle('abort', (on) => {
          k.finishBuild();
          abort = on;
          go();
        });
        k.ui.click('replay', () => {
          k.finishBuild();
          go();
        });
      },
      enter() {
        leave = false;
        abort = true;
      },
      build(t) {
        st.show(t, 'stream', P_STREAM);
        m.drawTrace(t, 0.8, true, tSse, tUp);
        stream(t, 1.4);
        k.note(t, 2.4, m.atPose(P_STREAM, T0 + 0.55 * U, 180, 20), { x: 330, y: 610 }, ['first token: TTFT 0.55 s'], 'green');
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      turn = 1;
      bigCap = false;
      leave = false;
      abort = true;
    },
  };
}

const script: TopicScript = {
  marks: ['Stateless calls', 'Streaming'],
  label:
    'A 3D model of LLM APIs, one station per section on a plinth: an app resending a growing stack of message slabs to a stateless provider with an output column under a max_tokens plate and a usage receipt, and a browser, server and provider above a time strip comparing non-streaming and streaming token lanes',
  titleBlock: { title: 'LLM APIS · THE FORGETFUL FUNCTION', drawing: 'DRAWING L.01 · GENAI.LEARN', scale: '1 SLAB = 1 MESSAGE · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
