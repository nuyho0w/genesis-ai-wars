// 효과음과 배경음악은 WebAudio로 만들고, 대사는 녹음 파일을 재생한다.
import VOICES from '../lib/voices.json';
let ctx, bus, music, band, mood = 'street', on = true;

const context = () => {
  if (!ctx) {
    ctx = new AudioContext();
    // 잡음을 감쇠시켜 만든 울림: 밤 골목처럼 들리게 한다
    const ir = ctx.createBuffer(2, ctx.sampleRate * 1.4, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
    const room = ctx.createConvolver(), wet = ctx.createGain(), comp = ctx.createDynamicsCompressor();
    room.buffer = ir; wet.gain.value = 0.28;
    bus = ctx.createGain();
    bus.connect(comp); bus.connect(room).connect(wet).connect(comp); comp.connect(ctx.destination);
    music = ctx.createGain(); music.connect(bus);
  }
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
};

const env = (g, t, peak, len) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len); };

// 음 하나: 시작 주파수에서 끝 주파수로 미끄러진다
function tone(from, to, len, peak, at = 0, type = 'sine') {
  const c = context(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  env(g, t, peak, len); o.connect(g).connect(bus); o.start(t); o.stop(t + len + 0.02);
}

// 잡음: 타격, 종이, 빗소리
function noise(len, hz, peak, at = 0, type = 'bandpass') {
  const c = context(), src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  src.buffer = buf; f.type = type; f.frequency.value = hz;
  env(g, t, peak, len); src.connect(f).connect(g).connect(bus); src.start(t);
}

// 전화기 소리: 두 음을 함께 울린다
const line = (a, b, len, at) => [a, b].forEach((hz) => tone(hz, hz, len, 0.07, at));
// 밤의 수사물 하나로 맞춘다: 쇠, 종이, 전화선, 낮은 현. 밝게 튀는 소리는 쓰지 않는다
const thud = (peak = 0.3, at = 0) => { tone(92, 38, 0.34, peak, at); noise(0.07, 420, peak * 0.7, at, 'lowpass'); };
const ping = (n, peak = 0.07, at = 0, len = 1.3) => [1, 2.76, 5.4].forEach((k, i) => tone(midi(n) * k, midi(n) * k, len / (i + 1), peak / (i * 2 + 1), at)); // 쇠를 울린 소리
const SOUND = {
  click: () => { noise(0.018, 1900, 0.3); thud(0.1); }, // 계전기가 붙는다
  look: () => { noise(0.2, 2100, 0.16); noise(0.12, 3400, 0.09, 0.14); thud(0.08, 0.2); }, // 서류를 넘긴다
  ring: () => { noise(0.04, 1500, 0.2); line(440, 480, 0.95, 0.06); },
  pickup: () => { noise(0.05, 1300, 0.3); thud(0.12); [57, 64, 69].forEach((n, i) => tone(midi(n), midi(n), 1.4, 0.07, 0.1 + i * 0.05, 'triangle')); }, // 수화기를 든다
  right: () => { thud(0.26); ping(69, 0.06, 0.04); },
  busy: () => [0, 0.5, 1].forEach((at) => line(480, 620, 0.3, at)),
  wrong: () => { thud(0.3); [45, 46, 51].forEach((n) => tone(midi(n), midi(n) * 0.98, 1.3, 0.07, 0.02, 'sawtooth')); },
  start: () => { thud(0.32); noise(0.5, 500, 0.12, 0.05, 'lowpass'); ping(57, 0.05, 0.1, 2); },
  rumble: () => { noise(0.7, 120, 0.34, 0, 'lowpass'); tone(62, 34, 0.6, 0.2); },
  crash: () => { noise(1.1, 240, 0.44, 0, 'lowpass'); tone(88, 30, 0.7, 0.28); noise(0.5, 1300, 0.12, 0.06); noise(0.8, 2600, 0.04, 0.3); },
  type: () => { noise(0.014, 1700, 0.24); tone(150, 90, 0.03, 0.06); }, // 자판
  off: () => { noise(0.03, 900, 0.34); thud(0.14); }, // 간판 전원이 내려간다
  whoosh: () => { noise(0.45, 700, 0.2); noise(0.3, 1600, 0.08, 0.1); },
  thunder: () => { noise(0.14, 1500, 0.3); noise(2.4, 110, 0.5, 0.05, 'lowpass'); tone(55, 26, 1.8, 0.2, 0.05); },
  rain: () => noise(5, 5200, 0.035, 0, 'highpass'),
  braam: () => { [33, 40, 45, 45.12, 52].forEach((n, i) => tone(midi(n), midi(n) * 0.985, 2.4, 0.085 - i * 0.008, i * 0.012, 'sawtooth')); tone(60, 27, 1.5, 0.3); noise(1.2, 160, 0.26, 0, 'lowpass'); }, // 낮은 금관이 한꺼번에
  riser: () => { tone(midi(45), midi(69), 1.5, 0.05, 0, 'sawtooth'); [0, 0.3, 0.6, 0.85, 1.05, 1.2].forEach((at, i) => noise(0.28, 900 + i * 700, 0.05 + i * 0.02, at)); },
  hit: (n) => { thud(0.3 + n * 0.05); noise(0.16, n > 1 ? 800 : 1300, 0.36); ping(52, 0.05, 0.01, 0.9); noise(0.25, 4200, n > 1 ? 0.12 : 0.06, 0.03, 'highpass'); }, // 간판이 쇠 상자에 부딪힌다
  down: () => { tone(420, 30, 1.5, 0.16, 0, 'sawtooth'); noise(1.1, 400, 0.3, 0.05, 'lowpass'); [0.25, 0.42, 0.5].forEach((at) => noise(0.04, 3200, 0.16, at)); thud(0.34, 1.1); }, // 전원이 꺼진다
  win: () => { thud(0.3); [45, 57, 61, 64, 69].forEach((n, i) => tone(midi(n), midi(n), 2.4, 0.06, 0.05 + i * 0.09, 'triangle')); }, // 단조가 장조로 풀린다
  fail: () => { thud(0.3); [57, 56, 52, 45].forEach((n, i) => tone(midi(n), midi(n) * 0.99, 1.2, 0.08, i * 0.28, 'triangle')); },
};

export function beep(kind, n = 0) {
  if (!on) return;
  try {
    context(); SOUND[kind](n);
  } catch {}
}

// 미리 만든 음성 파일(scripts/voice.py)을 재생하고, 끝나면 알린다. soft는 앞 대사를 끊지 않고 자막만 남긴다.
let playing;
export function say(text, soft = false, who = 'foe') {
  if (soft && playing && !playing.ended) return Promise.resolve();
  hush();
  const id = VOICES[`${who}|${text}`];
  return new Promise((done) => {
    if (!on || !id) return done();
    const a = (playing = new Audio(`/voice/${id}.mp3`));
    duck(0.35);
    a.onended = () => { duck(1); done(); };
    a.play().catch(done);
  });
}
export const hush = () => { playing?.pause(); playing = null; duck(1); };

// 배경음악을 직접 연주한다. 네 음(라 도 미 레#)이 모든 장면을 잇는다.
// street 비 오는 거리, case 추리하는 동안, tense 헛전화 한 통이면 끝날 때, film 예고편, still 숨을 죽인 장면, dawn 동이 틀 때
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const NIGHT = [[45, 52, 57, 60], [41, 48, 57, 60], [38, 50, 57, 62], [40, 52, 56, 59]]; // Am F Dm E
const DAWN = [[45, 57, 61, 64], [43, 55, 59, 62], [38, 54, 57, 62], [45, 57, 61, 64]]; // A G D A: 같은 으뜸음의 장조
const MOTIF = { 0: 69, 6: 72, 12: 76, 20: 75, 32: 69, 38: 72, 44: 75, 52: 71 }; // 라 도 미 레#
const MORNING = { 0: 69, 8: 73, 16: 76, 26: 74, 32: 73, 40: 76, 48: 81, 58: 76 };
const STEP = { street: 0.23, case: 0.17, tense: 0.15, film: 0.145, still: 0.17, dawn: 0.2 }; // 16분음표 길이(초)

// 음 하나를 t 시각에 예약한다. attack이 길면 서서히 부풀어 오른다.
function play(hz, t, len, peak, type, cut, attack = 0.01) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = hz; f.type = 'lowpass';
  f.frequency.setValueAtTime(cut / 3, t); f.frequency.linearRampToValueAtTime(cut, t + attack + 0.05); // 점점 밝아진다
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(f).connect(g).connect(music); o.start(t); o.stop(t + len + 0.02);
}
function hit(t, len, hz, peak, type) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  src.buffer = buf; f.type = type; f.frequency.value = hz; g.gain.value = peak; src.connect(f).connect(g).connect(music); src.start(t);
}
// 큰북: 음이 뚝 떨어지는 저음에 타격 잡음을 얹는다
function drum(t, from, peak, len = 0.45) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(38, t + len);
  g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(music); o.start(t); o.stop(t + len + 0.02);
  hit(t, 0.08, 400, peak * 0.6, 'lowpass');
}

const keys = (k, t, len, peak) => [1, 2, 3.01].forEach((h, i) => play(midi(k) * h, t, len / (i + 1), peak / (i * 2.4 + 1), i ? 'sine' : 'triangle', 2600)); // 낡은 피아노
function step(n, t) {
  const i = n % 16, bar = Math.floor(n / 16), len = STEP[mood], dawn = mood === 'dawn', film = mood === 'film', chase = mood === 'case' || mood === 'tense';
  if (mood === 'still' || mood === 'tense') { if (i % 8 === 0 || i % 8 === 2) drum(t, 68, i % 8 ? 0.16 : 0.28, 0.2); } // 심장 박동
  if (mood === 'still') return;
  const chord = (dawn ? DAWN : NIGHT)[bar % 4], note = (dawn ? MORNING : MOTIF)[n % 64];
  if (i === 0) chord.slice(1).forEach((k) => play(midi(k), t, len * 17, film ? 0.03 : 0.022, 'sawtooth', dawn ? 900 : film ? 760 : 420, len * 5)); // 낮은 현
  if (!dawn && i === 0) hit(t, len * 16, 5200, 0.012, 'highpass'); // 빗소리
  if (note && !film) keys(note - (chase ? 12 : 0), t, len * 10, chase ? 0.03 : 0.045);
  if (chase && i % 2 === 0) play(midi(chord[0] + [0, 0, 7, 0, 12, 0, 7, 10][i / 2]), t, len * 1.7, 0.1, 'triangle', 360); // 걷는 저음
  if (chase && i % 4 === 0) hit(t, 0.025, i % 8 ? 2600 : 3400, 0.06, 'bandpass'); // 시계 초침
  if (!chase && !film && i % 8 === 0) play(midi(chord[0]), t, len * 7, 0.11, 'triangle', 300);
  if (film) {
    play(midi(chord[0] + [12, 12, 15, 12, 19, 12, 18, 12][i % 8]), t, len * 0.9, i % 4 ? 0.035 : 0.06, 'sawtooth', 1100); // 쫓기는 현
    if (i % 8 === 0 || i === 6) drum(t, 82, 0.34, 0.4);
    if (i % 4 === 2) hit(t, 0.05, 3000, 0.05, 'bandpass');
  }
}

export function ambient() {
  if (!on || band) return;
  try {
    const c = context();
    let n = 0, next = c.currentTime + 0.1;
    music.gain.setValueAtTime(0.001, c.currentTime); music.gain.exponentialRampToValueAtTime(1, c.currentTime + 2);
    const tick = () => {
      if (next < c.currentTime) next = c.currentTime; // 멈췄다 돌아와도 밀린 음을 몰아 치지 않는다
      while (next < c.currentTime + 1.2) { step(n++, next); next += STEP[mood]; }
    };
    tick();
    const timer = setInterval(tick, 200);
    band = () => { clearInterval(timer); music.disconnect(); music = c.createGain(); music.connect(bus); band = null; };
  } catch {}
}
export const setMood = (value) => { mood = value; };

// 대사가 나오는 동안은 음악을 줄인다
const duck = (level) => { if (music) music.gain.setTargetAtTime(level, ctx.currentTime, 0.2); };

export function setSound(value) {
  on = value;
  if (on) ambient(); else { band?.(); hush(); }
}
