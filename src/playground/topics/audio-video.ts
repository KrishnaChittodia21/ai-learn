// Audio and Video playground: "The listening room", one station per Learn section on one plinth.
// 1 a 60-minute call as a river of waveform bars through ffmpeg, VAD, a chunker and diarisation, with a file-size tower
// under a 25 MB cap; 2 word tiles aligned against a reference: a substitution, a deletion and an insertion; 3 the voice
// agent's latency budget, each stage a tower as tall as its milliseconds; 4 a film strip sampled at 1 fps, by scene
// change, or retrieved from an index; 5 a Pipecat frame pipeline beside a LiveKit room; 6 caller and agent lanes on a
// timeline where endpointing, backchannels and barge-in play out, and the history keeps only what was heard.
// Every number on the sheet is the section's own (its text or worked example).
import { button, seg, toggle } from '../engine/controls';
import { cyl, hex, type Pose, type Prism, type Tone } from '../engine/iso';
import type { Kit } from '../engine/stage';
import type { Chapter, Color, TopicScript } from '../engine/types';
import { card, stations, txt } from '../kit/cards';

const HOME: Pose = { az: -0.15, el: 0.6, zoom: 0.84, fx: 0, fy: -10 };
const P_WER: Pose = { az: -0.08, el: 0.62, zoom: 0.86, fx: 0, fy: 0 };
const P_TTS: Pose = { az: -0.16, el: 0.56, zoom: 0.86, fx: 0, fy: 0 };
const P_VID: Pose = { az: -0.12, el: 0.6, zoom: 0.84, fx: 0, fy: 0 };
const P_FW: Pose = { az: -0.14, el: 0.62, zoom: 0.84, fx: 0, fy: 0 };
const P_TURN: Pose = { az: -0.1, el: 0.6, zoom: 0.86, fx: 0, fy: 0 };

function setup(k: Kit) {
  const { clock } = k;
  const m = k.iso(HOME);
  const R = (o: Prism, dz = 5) => m.roof(o, dz);
  const plinth = m.floor({ x: 0, y: 0, w: 1120, d: 580, label: 'THE LISTENING ROOM · ONE STATION PER SECTION' });
  const st = stations(m, plinth);
  const route = (stops: Prism[], c: Color, speed = 560, onDone?: () => void) => m.send(stops.map((s) => R(s)), c, { speed, onDone });
  const land = (o: Prism, c: Color, n = 10) => m.burst(o.x, o.y, o.z0 + o.H, c, n);
  const grow = (o: Prism, H: number, animate = true) => {
    o.H = H;
    if (animate) clock.to(o, { h: H, duration: 0.7, ease: 'power3.inOut' });
    else if (o.alpha > 0.5) o.h = H;
  };

  /* ================= 1 · audio processing ================= */
  const NB = 40;
  // 13 of 40 bars are silence or music: ~32% less audio once VAD drops them (41 of 60 minutes are speech)
  const SIL = new Set([3, 4, 9, 14, 15, 16, 21, 26, 27, 31, 35, 36, 39]);
  const SPK = (i: number) => (i % 10 < 6 ? 'A' : 'B');
  const bars = Array.from({ length: NB }, (_, i) =>
    m.box({ x: -470 + i * 18, y: 150, w: 12, d: 30, h: SIL.has(i) ? 6 : 14 + ((i * 29) % 40), tone: 'cyan', look: 'none', shadow: false, spec: SIL.has(i) ? 'SILENCE OR MUSIC: dropped by VAD (keeping ~200 ms padding).' : 'SPEECH: kept, merged into chunks of ≤ 30 s cut at pauses ≥ 500 ms.' }),
  );
  const call = m.box({ x: -470, y: -150, w: 60, d: 50, h: 28, look: 'phone', label: 'SALES CALL', sub: '60 MIN · STEREO 44.1 KHZ', labelAt: 'front', spec: 'A 60-MINUTE SALES CALL: stereo, 44.1 kHz WAV, 635 MB.' });
  const ff = m.box({ x: -280, y: -150, w: 110, d: 70, h: 30, tone: 'blue', look: 'none', label: 'FFMPEG', sub: 'MONO · 16 KHZ · 16-BIT', labelAt: 'front', spec: 'DECODE AND NORMALISE first: mono, 16 kHz, 16-bit PCM.' });
  const vad = m.prism({ x: -80, y: -150, base: hex(40), h: 26, tone: 'amber', look: 'none', label: 'VAD', sub: '30 MS FRAMES', labelAt: 'front', spec: 'VOICE ACTIVITY DETECTION (Silero, WebRTC) labels 10–30 ms frames as speech / non-speech.' });
  const chunk = m.box({ x: 120, y: -150, w: 110, d: 70, h: 26, tone: 'green', look: 'queue', label: 'CHUNKER', sub: '~90 CHUNKS ≤ 30 S', labelAt: 'front', spec: 'CHUNKING: merge VAD segments into chunks ≤ the Whisper 30 s window, split only at silences (pauses ≥ 500 ms).' });
  const diar = m.box({ x: 320, y: -150, w: 110, d: 70, h: 30, tone: 'mag', look: 'none', label: 'DIARISATION', sub: 'PYANNOTE · 2 SPEAKERS', labelAt: 'front', spec: 'DIARISATION: speaker embeddings cluster segments into Speaker A / B; align with ASR word timestamps.' });
  const size = m.box({ x: 440, y: 150, w: 70, d: 70, h: 20, tone: 'blue', look: 'none', label: 'MB', labelAt: 'below', spec: 'THE FILE SIZE to upload.' });
  const cap = m.box({ x: 440, y: 150, z0: 25, w: 110, d: 110, h: 1.5, tone: 'rose', glass: 0.25, shadow: false, look: 'none', label: '25 MB UPLOAD CAP', labelAt: 'top', spec: 'A 25 MB UPLOAD CAP per request (√ scale on this tower).' });
  const aT = m.trace([[-470, -80], [320, -80]]);
  st.add('audio', [call, ff, vad, chunk, diar, size, cap, ...bars], [], [aT]);
  type Fmt = 'wav' | 'pcm' | 'opus';
  const FMT: Record<Fmt, [number, string, string]> = {
    wav: [635, 'STEREO 44.1 KHZ WAV', 'OVER THE 25 MB CAP'],
    pcm: [115, 'MONO 16 KHZ PCM', '60 × 60 × 16,000 × 2 BYTES'],
    opus: [14, '32 KBPS OPUS', 'UNDER A 25 MB UPLOAD CAP'],
  };
  let fmt: Fmt = 'opus';
  let vadOn = true;
  function drawAudio(animate: boolean) {
    const [mb, a, b] = FMT[fmt];
    grow(size, Math.sqrt(mb) * 5, animate);
    m.tone(size, mb > 25 ? 'rose' : 'green');
    m.setLabel(size, `${mb} MB`);
    bars.forEach((o, i) => {
      if (SIL.has(i)) {
        m.tone(o, vadOn ? 'grey' : 'cyan');
        o.glass = vadOn ? 0.2 : 1;
        if (o.alpha > 0.5) o.fill = o.glass;
      } else m.tone(o, vadOn ? (SPK(i) === 'A' ? 'blue' : 'amber') : 'cyan');
    });
    k.readout(
      `${a} · ${mb > 25 ? 'TOO BIG' : 'OK'}`,
      vadOn ? '41 MIN OF SPEECH · 32% LESS' : '60 MIN TO TRANSCRIBE',
      vadOn ? `${b} · REP 58% / CUSTOMER 42% OF WORDS` : `${b} · VAD OFF: SILENCE AND MUSIC BILLED TOO`,
      vadOn ? 'green' : 'amber',
    );
  }
  function audioFlow() {
    route([call, ff, vad, chunk, diar], 'cyan', 600, () => land(diar, 'mag', 12));
  }

  /* ================= 2 · speech-to-text and WER ================= */
  const REF = ['please', 'transfer', 'five', 'hundred', 'dollars', 'to', 'my', 'savings', 'account', ''];
  const HYP = ['please', 'transfer', 'nine', 'hundred', 'dollars', 'to', '', 'savings', 'account', 'now'];
  const KIND = ['', '', 'S', '', '', '', 'D', '', '', 'I'];
  const WX = (i: number) => -470 + i * 105;
  const refT = REF.map((w, i) => (w ? m.box({ x: WX(i), y: -40, w: 80, d: 50, h: 12, tone: 'blue', look: 'none', label: w, spec: `REFERENCE word ${i + 1} of 9: “${w}”.` }) : null));
  const hypT = HYP.map((w, i) => (w ? m.box({ x: WX(i), y: 110, w: 80, d: 50, h: 12, tone: 'cyan', look: 'none', label: w, labelAt: 'front', spec: `HYPOTHESIS word: “${w}”.` }) : null));
  const tiles = [...refT, ...hypT].filter((o): o is Prism => !!o);
  const mel = m.box({ x: -330, y: -200, w: 130, d: 60, h: 24, tone: 'amber', look: 'none', label: 'LOG-MEL', sub: '80 / 128 × 3000 FRAMES', spec: 'WHISPER: a 30-second log-Mel spectrogram (80 or 128 bins) → transformer encoder.' });
  const dec = m.box({ x: -60, y: -200, w: 150, d: 60, h: 30, tone: 'mag', look: 'none', label: 'ENCODER → DECODER', sub: '<|en|><|transcribe|>', spec: 'THE DECODER emits text tokens, with special tokens for language, task and timestamps. It can still hallucinate fluent text.' });
  const sT = m.trace([[-330, -200], [-60, -200]]);
  st.add('wer', [...tiles, mel, dec], [], [sT]);
  let metric: 'wer' | 'entity' = 'wer';
  function align() {
    m.clear();
    tiles.forEach((o) => m.tone(o, refT.includes(o) ? 'blue' : 'cyan'));
    if (metric === 'entity') {
      m.tone(refT[2]!, 'amber');
      m.tone(hypT[2]!, 'rose');
      land(hypT[2]!, 'rose', 16);
      m.tag(WX(2), 110, 70, 'AMOUNT WRONG', 'rose');
      k.readout('ENTITY ERROR RATE · AMOUNTS', '1 / 1 = 100%', 'GATE RELEASES OF A BANKING VOICEBOT ON THIS', 'rose');
      return;
    }
    let s = 0;
    let d = 0;
    let ins = 0;
    KIND.forEach((kd, i) =>
      clock.call(i * 0.28, () => {
        const h = hypT[i];
        const r = refT[i];
        if (!kd) {
          if (h) m.tone(h, 'green');
          return;
        }
        if (kd === 'S') s++;
        if (kd === 'D') d++;
        if (kd === 'I') ins++;
        const o = (h ?? r)!;
        m.tone(o, kd === 'S' ? 'rose' : 'amber');
        if (r && kd === 'D') m.tone(r, 'amber');
        land(o, kd === 'S' ? 'rose' : 'amber', 10);
        m.tag(WX(i), h ? 110 : -40, 60, kd === 'S' ? 'S · nine' : kd === 'D' ? 'D · my' : 'I · now', kd === 'S' ? 'rose' : 'amber');
        k.readout(`S ${s} + D ${d} + I ${ins}`, `${s + d + ins} / 9`, 'EDIT-DISTANCE ALIGNMENT AFTER NORMALISATION', 'amber');
      }),
    );
    clock.call(3, () => k.readout('WER = (S + D + I) / N', '(1 + 1 + 1) / 9 = 33.3%', 'BUT THE ONE SUBSTITUTION CHANGED THE AMOUNT', 'rose'));
  }

  /* ================= 3 · text-to-speech latency ================= */
  const STAGE: [string, number, number, string][] = [
    ['END-OF-TURN', 800, 300, 'END-OF-TURN DETECTION: silence timeout 800 ms naive, 300 ms optimised (or a semantic turn detector).'],
    ['STT', 600, 150, 'STT: batch 600 ms vs streaming final transcript 150 ms.'],
    ['LLM', 2400, 350, 'LLM: full answer 2,400 ms vs time-to-first-token 350 ms (2k-token prompt cached).'],
    ['TTS', 900, 150, 'TTS: whole reply 900 ms vs first sentence 150 ms.'],
    ['NETWORK', 100, 80, 'NETWORK / JITTER BUFFER: 100 ms vs 80 ms.'],
  ];
  const caller = m.box({ x: -480, y: 60, w: 56, d: 56, h: 30, look: 'person', label: 'CALLER', labelAt: 'front', spec: 'THE CALLER expects a reply within about a second; longer pauses feel broken.' });
  const stages = STAGE.map(([n, , , spec], i) => m.box({ x: -330 + i * 150, y: 60, w: 80, d: 80, h: 20, tone: (['amber', 'cyan', 'mag', 'green', 'blue'] as const)[i], look: 'none', label: n, sub: 'MS', labelAt: 'front', spec }));
  const total = m.box({ x: 440, y: -150, w: 80, d: 80, h: 20, tone: 'rose', look: 'none', label: 'TOTAL', spec: 'TIME TO FIRST AUDIO, mouth to ear. Target ≲ 1 s.' });
  const target = m.box({ x: 440, y: -150, z0: 1000 / 40, w: 120, d: 120, h: 1.5, tone: 'green', glass: 0.25, shadow: false, look: 'none', label: '≲ 1 S TARGET', labelAt: 'side', spec: 'TARGET ≲ 1 s mouth-to-ear for a cascade (STT → LLM → TTS).' });
  const ttsT = m.trace([[-480, 60], [270, 60]]);
  st.add('tts', [caller, ...stages, total, target], [], [ttsT]);
  let opt = true;
  function drawTts(animate: boolean) {
    stages.forEach((o, i) => {
      const v = STAGE[i][opt ? 2 : 1];
      grow(o, 6 + v / 22, animate);
      m.setLabel(o, STAGE[i][0], `${v.toLocaleString('en-US')} MS`);
    });
    grow(total, opt ? 1030 / 40 : 4800 / 40, animate);
    m.tone(total, opt ? 'green' : 'rose');
    m.setLabel(total, opt ? '1.03 S' : '4.8 S');
    k.readout(opt ? 'OPTIMISED · MEASURED P50' : 'NAIVE · MEASURED P50', opt ? '1.03 S TO FIRST AUDIO' : '4.8 S TO FIRST AUDIO', opt ? 'STREAMING LLM OUTPUT INTO TTS SENTENCE BY SENTENCE' : 'BATCH STT, FULL LLM ANSWER, WHOLE-REPLY TTS', opt ? 'green' : 'rose');
  }
  function speak() {
    route([caller, ...stages], 'amber', opt ? 760 : 300, () => {
      land(stages[4], 'green', 12);
      route([stages[4], caller], 'green', 700);
    });
  }
  function bargeIn() {
    m.clear();
    route([caller, ...stages.slice(0, 3)], 'amber', 700);
    clock.call(1.2, () => {
      m.clear();
      [stages[2], stages[3]].forEach((o) => land(o, 'rose', 14));
      m.tag(stages[2].x, stages[2].y, 140, 'BARGE-IN: CANCEL LLM + TTS', 'rose');
      route([caller, stages[0]], 'rose', 700);
      k.readout('THE CALLER STARTS TALKING AGAIN', 'STOP TTS, CANCEL THE LLM', 'THEN LISTEN · FILLERS (“LET ME CHECK THAT…”) COVER SLOW TOOLS', 'rose');
    });
  }

  /* ================= 4 · video understanding ================= */
  const NF = 18;
  const FX = (i: number) => -480 + i * 46;
  const SCENE = new Set([0, 4, 9, 13]);
  const TOP = new Set([9, 10]);
  const film = Array.from({ length: NF }, (_, i) => {
    const pl = m.plane({ x: FX(i), y: -150, z: 70, kind: 'board', w: 40, h: 56, spec: 'A SAMPLED FRAME, labelled with its timestamp, e.g. [02:15].' });
    k.mk('rect', { class: 'pg-ink', x: 0, y: 0, width: 40, height: 56, rx: 2 }, pl.g);
    k.mk('rect', { x: 6, y: 8, width: 28, height: 24, fill: `var(--${SCENE.has(i) || i > 9 ? 'cyan' : 'blue'})`, opacity: 0.35 }, pl.g);
    k.mk('path', { d: 'M6,40H34M6,46H24', class: 'pg-ink-thin' }, pl.g);
    return pl;
  });
  const transcript = m.plane({ x: -480, y: -40, kind: 'floor', spec: 'THE TRANSCRIPT (+ timestamps): ≈ 6,500 words ≈ 8.7k tokens. Most information in talking-head videos is in the audio.' });
  for (let i = 0; i < 30; i++) k.mk('rect', { x: i * 27, y: 0, width: 22, height: 8, rx: 2, fill: 'var(--amber)', opacity: 0.45 }, transcript.g);
  txt(k, transcript.g, 0, 30, 'TRANSCRIPT (+TS) · ≈ 8.7K TOKENS', 'pg-lbl-s').style.fontSize = '15px';
  const index = m.prism({ x: -300, y: 150, base: cyl(50), h: 40, tone: 'cyan', look: 'db', label: 'INDEX', sub: '84 CAPTIONS + 90 CHUNKS', labelAt: 'front', spec: 'INDEX ONCE: caption each scene, embed captions and transcript chunks; retrieve the relevant moments per question.' });
  const vlmV = m.box({ x: 60, y: 150, w: 120, d: 90, h: 40, tone: 'mag', look: 'robot', label: 'VLM', labelAt: 'front', spec: 'THE VLM gets frames with timestamps + the transcript and answers with timestamped evidence.' });
  const vtok = m.box({ x: 330, y: 150, w: 70, d: 70, h: 20, tone: 'amber', look: 'none', label: 'TOKENS', labelAt: 'below', spec: 'TOKENS PER QUESTION (√ scale).' });
  st.add('vid', [index, vlmV, vtok], [...film, transcript]);
  type VMode = 'naive' | 'scene' | 'index';
  let vmode: VMode = 'index';
  function drawVid(animate: boolean) {
    const keep = (i: number) => (vmode === 'naive' ? true : vmode === 'scene' ? SCENE.has(i) : TOP.has(i));
    film.forEach((f, i) => clock.to(f, { alpha: keep(i) ? 1 : 0.18, lift: vmode === 'index' && TOP.has(i) ? 24 : 0, duration: animate ? 0.4 : 0.01 }));
    const H: Record<VMode, [number, string, string, string, Color]> = {
      naive: [125, '~697K TOKENS', '1 FPS × 2,700 S = 2,700 FRAMES × ~258', 'TOO LARGE / EXPENSIVE PER QUESTION', 'rose'],
      scene: [45, '84 KEYFRAMES', 'SCENE-CHANGE THRESHOLD 0.3 · TRANSCRIPT ≈ 8.7K TOKENS', 'SLIDES CHANGE RARELY', 'amber'],
      index: [10, '~1.3K + ~1K', 'TOP 5 MOMENTS: 5 FRAMES + MATCHING TRANSCRIPT', 'COST PER QUESTION DROPS ~300×', 'green'],
    };
    const [h, lbl, a, b, c] = H[vmode];
    grow(vtok, h, animate);
    m.tone(vtok, c);
    m.setLabel(vtok, lbl);
    k.readout(a, lbl, b, c);
  }
  function askVideo() {
    m.clear();
    if (vmode === 'index') {
      route([vlmV, index], 'blue', 560, () => {
        [9, 10].forEach((i, j) => clock.call(j * 0.15, () => m.send([[FX(i) + 20, -150, 90, 1], R(vlmV)], 'cyan', { speed: 560 })));
        clock.call(1.4, () => {
          land(vlmV, 'green', 14);
          m.tag(vlmV.x, vlmV.y, 100, 'EXPORT IS DEMOED AT 31:42–34:10', 'green');
        });
      });
      return;
    }
    film.forEach((_, i) => {
      if (vmode === 'scene' && !SCENE.has(i)) return;
      clock.call(i * 0.06, () => m.send([[FX(i) + 20, -150, 90, 1], R(vlmV)], vmode === 'naive' ? 'rose' : 'amber', { speed: 620 }));
    });
    clock.call(1.6, () => land(vlmV, vmode === 'naive' ? 'rose' : 'amber', 14));
  }

  /* ================= 5 · voice agent frameworks ================= */
  const PROC: [string, Color][] = [
    ['TRANSPORT IN', 'blue'],
    ['VAD', 'amber'],
    ['STT', 'cyan'],
    ['USER CONTEXT', 'green'],
    ['LLM', 'mag'],
    ['TTS', 'green'],
    ['TRANSPORT OUT', 'blue'],
    ['ASSISTANT CTX', 'green'],
  ];
  const PX = (i: number) => -480 + i * 136;
  const procs = PROC.map(([n, c], i) => m.box({ x: PX(i), y: -160, w: 74, d: 60, h: 22, tone: c, look: 'none', label: n, labelAt: i % 2 ? 'front' : 'top', spec: `PIPECAT PROCESSOR · ${n}: handles the frames it understands and passes the rest on.` }));
  const room = m.prism({ x: -60, y: 140, base: cyl(120, 20), h: 8, tone: 'cyan', glass: 0.5, look: 'none', label: 'LIVEKIT ROOM', sub: 'WEBRTC', labelAt: 'front', spec: 'A LIVEKIT ROOM on its open-source WebRTC server: the agent joins as a participant, like another caller.' });
  const kCaller = m.box({ x: -120, y: 140, z0: 8, w: 50, d: 50, h: 30, look: 'person', label: 'CALLER', spec: 'A BROWSER CALLER in the room over WebRTC (better jitter handling than WebSockets).' });
  const kAgent = m.box({ x: 10, y: 140, z0: 8, w: 50, d: 50, h: 30, look: 'robot', label: 'AGENT', spec: 'AGENTSESSION wires VAD, STT, LLM and TTS plugins (or a realtime model); an Agent holds instructions and tools.' });
  const workers = m.box({ x: 260, y: 140, w: 110, d: 70, h: 30, tone: 'blue', look: 'server', label: 'WORKERS', sub: 'DISPATCHED TO ROOMS', labelAt: 'front', spec: 'WORKERS register with the server and are dispatched to rooms: scaling many concurrent calls. SIP connects phone numbers.' });
  const evals = m.box({ x: 470, y: 140, w: 90, d: 70, h: 26, tone: 'amber', look: 'queue', label: '50 SCENARIOS', sub: 'SHARED CALL EVALS', labelAt: 'front', spec: 'SHARED PIECES outside the framework: tool functions, prompts, and 50 recorded call scenarios replayed against both stacks before every release.' });
  const pT = m.trace([[PX(0), -100], [PX(7), -100]]);
  st.add('fw', [...procs, room, kCaller, kAgent, workers, evals], [], [pT]);
  let fw: 'pipecat' | 'livekit' = 'pipecat';
  function frames() {
    m.clear();
    if (fw === 'pipecat') {
      for (let j = 0; j < 4; j++) clock.call(j * 0.35, () => route(procs, PROC[Math.min(7, j * 2)][1], 640));
      k.readout('PIPECAT · CLINIC LINE, 300 CALLS A DAY', 'P95 TTFA 1.3 S', 'MOSTLY LLM TIME-TO-FIRST-TOKEN · A CUSTOM PROCESSOR LOGS EACH STAGE', 'amber');
      return;
    }
    route([kCaller, kAgent], 'cyan', 500, () => route([kAgent, kCaller], 'green', 500));
    route([workers, kAgent], 'blue', 520, () => land(kAgent, 'blue', 10));
    k.readout('LIVEKIT AGENTS · WEB WIDGET', '9% → 3%', '“AGENT SPOKE WHILE I WAS STILL THINKING” · SEMANTIC TURN DETECTOR', 'green');
  }
  function interrupt() {
    m.clear();
    if (fw === 'pipecat') {
      for (let j = 0; j < 3; j++) clock.call(j * 0.3, () => route(procs.slice(3), 'mag', 640));
      clock.call(1.1, () => {
        m.clear();
        route(procs.slice(0, 2), 'rose', 640, () => {
          procs.slice(2).forEach((o, i) => clock.call(i * 0.08, () => land(o, 'rose', 8)));
          m.tag(PX(4), -160, 130, 'INTERRUPTION FRAME: QUEUE DROPPED', 'rose');
        });
      });
      k.readout('THE CALLER STARTS SPEAKING', 'INTERRUPTION FRAME', 'EVERY PROCESSOR DROPS QUEUED LLM TOKENS AND TTS AUDIO', 'rose');
      return;
    }
    route([kCaller, kAgent], 'rose', 500, () => {
      land(kAgent, 'rose', 12);
      m.tag(kAgent.x, kAgent.y, 70, 'TURN DETECTOR: NOT FINISHED, WAIT', 'amber');
    });
    k.readout('LIVEKIT · TURN DETECTION', 'USES THE WORDS, NOT ONLY SILENCE', 'TO DECIDE WHETHER THE USER HAS FINISHED', 'amber');
  }

  /* ================= 6 · turn-taking ================= */
  const TX = (ms: number) => -440 + ms * 0.22;
  const laneC = m.plane({ x: -480, y: -90, kind: 'floor' });
  txt(k, laneC.g, 0, -14, 'CALLER', 'pg-lbl-s').style.fontSize = '15px';
  const laneA = m.plane({ x: -480, y: 50, kind: 'floor' });
  txt(k, laneA.g, 0, -14, 'AGENT', 'pg-lbl-s').style.fontSize = '15px';
  const blob = (lane: 'c' | 'a') => m.box({ x: 0, y: lane === 'c' ? -60 : 80, w: 100, d: 40, h: 16, tone: lane === 'c' ? 'blue' : 'mag', look: 'none', spec: lane === 'c' ? 'CALLER SPEECH on the timeline.' : 'AGENT SPEECH on the timeline.' });
  const cb = [blob('c'), blob('c'), blob('c')];
  const ab = [blob('a'), blob('a')];
  const hist = card(k, m, { x: 120, y: 230, w: 560, h: 64, spec: 'THE CONVERSATION HISTORY after the turn: it must contain only what was played.' });
  txt(k, hist.g, -266, 26, 'HISTORY', 'pg-lbl');
  const hLine = txt(k, hist.g, -266, 50, '', 'pg-note');
  const tT = m.trace([[TX(0), 160], [TX(4200), 160]], { dashed: true });
  st.add('turn', [], [laneC, laneA, hist], [tT]);
  st.add('turn-try', [...cb, ...ab]); // raised by the scenarios, put away by the other stations
  let tune: 'before' | 'after' = 'after';
  const place = (o: Prism, t0: number, t1: number, c?: Tone) => {
    const w = (t1 - t0) * 0.22;
    o.x = TX(t0) + w / 2;
    o.base = [
      [-w / 2, -20],
      [w / 2, -20],
      [w / 2, 20],
      [-w / 2, 20],
    ];
    if (c) m.tone(o, c);
  };
  function turnReset() {
    m.clear();
    m.set(false, ...cb, ...ab);
    hLine.textContent = '';
  }
  const show = (at: number, o: Prism) => clock.call(at, () => m.toggle(true, o));
  function metrics() {
    k.readout(
      tune === 'before' ? 'BEFORE · 300 MS SILENCE · ANY VAD SPEECH' : 'AFTER · SEMANTIC DETECTOR · ≥ 400 MS OR ≥ 2 WORDS',
      tune === 'before' ? 'CUT OFF 14% · FALSE 11%' : 'CUT OFF 4% · FALSE 2%',
      'OF 400 RECORDED CALLS · INTERRUPTION LATENCY ~250 MS',
      tune === 'before' ? 'rose' : 'green',
    );
  }
  function pauseNumber() {
    turnReset();
    place(cb[0], 0, 1400, 'blue');
    show(0, cb[0]);
    m.tag(TX(700), -60, 40, '“MY POLICY NUMBER IS… 4 4 7…”', 'blue');
    if (tune === 'before') {
      place(ab[0], 1700, 3000, 'rose');
      place(cb[1], 2200, 3200, 'blue');
      show(0.8, ab[0]);
      show(1, cb[1]);
      clock.call(1.1, () => m.tag(TX(2300), 80, 40, 'CUT OFF AFTER 300 MS', 'rose'));
    } else {
      place(cb[1], 2200, 3200, 'blue');
      place(ab[0], 3500, 4200, 'mag');
      show(0.8, cb[1]);
      show(1.4, ab[0]);
      clock.call(1.4, () => m.tag(TX(3800), 80, 40, 'WAITED 1.2 S AFTER ASKING', 'green'));
    }
    metrics();
  }
  function backchannel() {
    turnReset();
    place(ab[0], 0, 4000, 'mag');
    place(cb[0], 1300, 1600, 'amber');
    show(0, ab[0]);
    show(0.6, cb[0]);
    clock.call(0.7, () => m.tag(TX(1450), -60, 40, '“UH-HUH”', 'amber'));
    clock.call(1, () => {
      if (tune === 'before') {
        place(ab[0], 0, 1650, 'rose');
        m.tag(TX(2400), 80, 40, 'FALSE INTERRUPTION: AGENT STOPPED', 'rose');
      } else m.tag(TX(2600), 80, 40, 'KEEPS TALKING · ECHO CANCELLED', 'green');
    });
    metrics();
  }
  function bargeTurn() {
    turnReset();
    place(ab[0], 0, 1500, 'mag');
    place(cb[0], 1250, 2600, 'rose');
    place(ab[1], 1500, 4000, 'grey');
    show(0, ab[0]);
    show(0.6, cb[0]);
    clock.call(0.8, () => m.tag(TX(1375), 80, 40, 'SILENT IN ~250 MS', 'rose'));
    if (tune === 'before') {
      show(0.4, ab[1]);
      clock.call(1, () => {
        hLine.textContent = '“Your refund of $40 was approved and will arrive in 5 days”';
        hLine.style.fill = 'var(--rose)';
        k.readout('HISTORY = FULL GENERATED REPLY', '“AS I MENTIONED, 5 DAYS”', 'THE CALLER NEVER HEARD THE 5 DAYS', 'rose');
      });
    } else
      clock.call(1, () => {
        hLine.textContent = '“Your refund of $40”  (cut at the words played)';
        hLine.style.fill = 'var(--green)';
        k.readout('HISTORY = WORDS PLAYED BEFORE THE INTERRUPTION', '“YOUR REFUND OF $40”', 'TTS WORD TIMESTAMPS (OR BYTES PLAYED) CUT THE TEXT', 'green');
      });
  }

  /* ================= chapters ================= */
  const chapters: Chapter[] = [
    {
      title: 'Audio processing: from a messy river to labelled buckets',
      body: '<p>Raw audio is a messy river; models want clean, speech-only segments with speaker labels. <b>ffmpeg</b> normalises to mono 16 kHz 16-bit PCM; <b>VAD</b> labels 30 ms frames and drops silence (keeping ~200 ms padding); a <b>chunker</b> merges segments into ≤ 30 s chunks cut only at silences; <b>diarisation</b> clusters speakers and aligns them to word timestamps.</p><p>A 60-minute sales call: 635 MB WAV → ≈ 115 MB PCM → ≈ <b>14 MB</b> as 32 kbps Opus (under a 25 MB cap). VAD finds 41 minutes of speech, <b>32% less</b> to transcribe; ~90 chunks; 2 speakers, rep 58% of words, customer 42%.</p>',
      try: () => seg('fmt', 'Upload format', [['wav', 'WAV 635 MB'], ['pcm', 'PCM 115 MB'], ['opus', 'Opus 14 MB']], fmt) + toggle('vad', 'Voice activity detection', vadOn),
      onTry() {
        k.ui.seg('fmt', (v) => {
          k.finishBuild();
          fmt = v as Fmt;
          drawAudio(true);
          audioFlow();
        });
        k.ui.toggle('vad', (on) => {
          k.finishBuild();
          vadOn = on;
          drawAudio(true);
          audioFlow();
        });
      },
      enter() {
        fmt = 'opus';
        vadOn = true;
      },
      build(t) {
        st.show(t, 'audio', HOME, true);
        m.drawTrace(t, 1.4, true, aT);
        t.add(() => {
          fmt = 'wav';
          vadOn = false;
          drawAudio(true);
          audioFlow();
        }, 2);
        t.add(() => {
          fmt = 'opus';
          vadOn = true;
          drawAudio(true);
        }, 4.4);
      },
      ambient: () => clock.loop(audioFlow, 3.2),
    },
    {
      title: 'Speech-to-text: Whisper-class models and word error rate',
      body: '<p>Whisper-class models are encoder–decoder transformers over 30-second log-Mel windows, with special tokens for language, task and timestamps. Accuracy levers: a <b>prompt with domain terms</b>, the language, clean audio, post-processing.</p><p><b>WER = (S + D + I) / N</b>, after normalising text. Reference “please transfer five hundred dollars to my savings account” (9 words); hypothesis “…nine hundred dollars to savings account now”: one substitution, one deletion, one insertion = <b>33.3%</b>. But the substitution changed the amount: entity error rate on amounts is <b>100%</b>, the number to gate a banking voicebot on.</p>',
      try: () => seg('met', 'Metric', [['wer', 'Word error rate'], ['entity', 'Entity error rate']], metric) + `<div class="pg-row">${button('align', 'Align the words', 'primary')}</div>`,
      onTry() {
        k.ui.seg('met', (v) => {
          k.finishBuild();
          metric = v as typeof metric;
          align();
        });
        k.ui.click('align', () => {
          k.finishBuild();
          align();
        });
      },
      enter() {
        metric = 'wer';
      },
      build(t) {
        st.show(t, 'wer', P_WER);
        m.drawTrace(t, 1.2, true, sT);
        t.add(() => route([mel, dec], 'amber', 520), 1.4);
        t.add(align, 2.2);
      },
    },
    {
      title: 'Text-to-speech: the voice agent’s one-second budget',
      body: '<p>People expect a reply within about a second, so <b>time-to-first-audio</b> matters more than voice quality. A cascade (STT → LLM → TTS) lets you swap parts and inspect text; speech-to-speech is fastest but harder to audit. Budget every hop, stream at every hop, start TTS on the <b>first sentence</b>, and support <b>barge-in</b>.</p><p>A support phone agent, measured p50: end-of-turn 800 → 300 ms, STT 600 → 150, LLM 2,400 → 350 (TTFT, cached prompt), TTS 900 → 150, network 100 → 80. Total <b>4.8 s → 1.03 s</b>; the biggest win was streaming LLM output into TTS sentence by sentence.</p>',
      try: () => seg('opt', 'Pipeline', [['naive', 'Naive'], ['opt', 'Optimised']], opt ? 'opt' : 'naive') + `<div class="pg-row">${button('say', 'Caller asks', 'primary')}${button('barge', 'Caller barges in', 'danger')}</div>`,
      onTry() {
        k.ui.seg('opt', (v) => {
          k.finishBuild();
          opt = v === 'opt';
          drawTts(true);
          speak();
        });
        k.ui.click('say', () => {
          k.finishBuild();
          m.clear();
          drawTts(true);
          speak();
        });
        k.ui.click('barge', () => {
          k.finishBuild();
          bargeIn();
        });
      },
      enter() {
        opt = true;
      },
      build(t) {
        st.show(t, 'tts', P_TTS);
        m.drawTrace(t, 1.2, true, ttsT);
        t.add(() => {
          opt = false;
          drawTts(true);
          speak();
        }, 1.6);
        t.add(() => {
          opt = true;
          drawTts(true);
          speak();
        }, 4.6);
      },
    },
    {
      title: 'Video understanding: a flip-book plus a soundtrack',
      body: '<p>Models don’t watch continuously: they look at <b>sampled frames</b> and read the transcript. Native video models sample ~1 frame/s at ≈ 258 tokens a frame; a DIY pipeline picks keyframes by fixed fps or scene change; long libraries <b>index then ask</b>. Label every frame with its timestamp and ask for timestamped answers.</p><p>A 45-minute webinar, “when do they demo export?”: 1 fps would be 2,700 frames ≈ <b>697k tokens</b> per question. Scene change keeps 84 keyframes; index 84 captions + 90 transcript chunks once, retrieve the top 5 moments, send ~1.3k + ~1k tokens. Answer: <b>31:42–34:10</b>, ~300× cheaper per question.</p>',
      try: () => seg('vm', 'Sampling', [['naive', '1 fps, everything'], ['scene', 'Scene change'], ['index', 'Index, then ask']], vmode) + `<div class="pg-row">${button('ask', 'Ask the question', 'primary')}</div>`,
      onTry() {
        k.ui.seg('vm', (v) => {
          k.finishBuild();
          vmode = v as VMode;
          drawVid(true);
          askVideo();
        });
        k.ui.click('ask', () => {
          k.finishBuild();
          askVideo();
        });
      },
      enter() {
        vmode = 'index';
      },
      build(t) {
        st.show(t, 'vid', P_VID);
        t.add(() => {
          vmode = 'naive';
          drawVid(true);
          askVideo();
        }, 1.4);
        t.add(() => {
          vmode = 'index';
          drawVid(true);
          askVideo();
        }, 4);
      },
    },
    {
      title: 'Voice frameworks: Pipecat’s frame pipeline, LiveKit’s rooms',
      body: '<p><b>Pipecat</b> (Python): everything is a <b>frame</b> flowing through processors (transport in → VAD → STT → user context → LLM → TTS → transport out → assistant context); insert your own anywhere. When the user speaks, an <b>interruption frame</b> makes every processor drop queued tokens and audio. <b>LiveKit Agents</b>: the agent <b>joins a WebRTC room</b> as a participant; an AgentSession wires the plugins; a turn-detection model uses the words, not only silence; workers are dispatched to rooms.</p><p>A clinic line, 300 calls a day: Pipecat p95 time-to-first-audio 1.3 s. The web widget moved to LiveKit and the turn detector cut “spoke while I was thinking” complaints from 9% to 3%. Both stacks share tools, prompts and 50 recorded call evals.</p>',
      try: () => seg('fw', 'Framework', [['pipecat', 'Pipecat'], ['livekit', 'LiveKit Agents']], fw) + `<div class="pg-row">${button('int', 'Caller interrupts', 'danger')}</div>`,
      onTry() {
        k.ui.seg('fw', (v) => {
          k.finishBuild();
          fw = v as typeof fw;
          frames();
        });
        k.ui.click('int', () => {
          k.finishBuild();
          interrupt();
        });
      },
      enter() {
        fw = 'pipecat';
      },
      build(t) {
        st.show(t, 'fw', P_FW);
        m.drawTrace(t, 1.2, true, pT);
        t.add(frames, 1.6);
        t.add(interrupt, 3.6);
      },
    },
    {
      title: 'Turn-taking: finished or pausing, interrupting or “uh-huh”',
      body: '<p>Three skills: <b>endpointing</b> (has the caller finished, or paused to think?), telling a real <b>barge-in</b> from a backchannel like “mm-hm”, and <b>history truncation</b>: after being cut off, keep only what was played. Combine silence with a semantic detector, wait longer after asking for a number, require a minimum speech duration, cancel echo.</p><p>An insurance line, 400 recorded calls. Before: 300 ms silence, any VAD speech interrupts, full reply in history. After: + semantic detector (1.2 s after asking for a policy number), ≥ 400 ms or ≥ 2 words. Cut-offs fell from <b>14% to 4%</b>, false interruptions from <b>11% to 2%</b>, interruption latency stayed ~250 ms.</p>',
      try: () =>
        seg('tune', 'Settings', [['before', 'Before'], ['after', 'After tuning']], tune) +
        `<div class="pg-row">${button('pause', 'Caller pauses mid-number')}${button('uh', 'Caller says “uh-huh”')}${button('bi', 'Caller barges in', 'danger')}</div>`,
      onTry() {
        let last = pauseNumber;
        k.ui.seg('tune', (v) => {
          k.finishBuild();
          tune = v as typeof tune;
          last();
        });
        const wire = (id: string, fn: () => void) =>
          k.ui.click(id, () => {
            k.finishBuild();
            last = fn;
            fn();
          });
        wire('pause', pauseNumber);
        wire('uh', backchannel);
        wire('bi', bargeTurn);
      },
      enter() {
        tune = 'after';
      },
      build(t) {
        st.show(t, 'turn', P_TURN);
        m.drawTrace(t, 1.2, true, tT);
        t.add(() => {
          tune = 'before';
          bargeTurn();
        }, 1.6);
        t.add(() => {
          tune = 'after';
          bargeTurn();
        }, 4.4);
      },
    },
  ];

  return {
    chapters,
    reset() {
      m.reset();
      fmt = 'opus';
      vadOn = true;
      metric = 'wer';
      opt = true;
      vmode = 'index';
      fw = 'pipecat';
      tune = 'after';
      hLine.textContent = '';
    },
  };
}

const script: TopicScript = {
  marks: ['Audio pipeline', 'Speech-to-text', 'Text-to-speech', 'Video', 'Voice frameworks', 'Turn-taking'],
  label:
    'A 3D model of audio and video AI on a plinth: a waveform river through ffmpeg, VAD, a chunker and diarisation with a file-size tower under an upload cap; word tiles aligned for word error rate; latency towers for a voice agent; a film strip of sampled frames, a transcript, an index and a VLM; a Pipecat processor pipeline beside a LiveKit room; and caller and agent timeline lanes with a history card',
  titleBlock: { title: 'AUDIO · THE LISTENING ROOM', drawing: 'DRAWING A.01 · GENAI.LEARN', scale: '1 PACKET = 1 FRAME · DRAG TO ORBIT' },
  fx: { trail: 22, glow: 11, alpha: 0.5, width: 2.6 },
  setup,
};
export default script;
