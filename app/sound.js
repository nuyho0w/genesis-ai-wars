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
const SOUND = {
  click: () => { noise(0.03, 3200, 0.12); tone(900, 500, 0.05, 0.05); },
  look: () => { noise(0.16, 2600, 0.16); noise(0.1, 4200, 0.1, 0.12); }, // 종이를 넘긴다
  ring: () => { noise(0.04, 1800, 0.2); line(440, 480, 0.85, 0.1); }, // 뚜르르
  pickup: (n) => { noise(0.05, 1500, 0.25); [0, 4, 7].forEach((k, i) => tone(midi(67 + k + Math.min(n, 6)), midi(67 + k + Math.min(n, 6)), 0.5, 0.1, 0.06 + i * 0.07, 'triangle')); }, // 딸깍, 밝은 화음. 연달아 맞힐수록 높아진다
  right: (n) => [0, 5].forEach((k, i) => tone(midi(62 + k + Math.min(n, 8)), midi(62 + k + Math.min(n, 8)), 0.3, 0.11, i * 0.08, 'triangle')),
  busy: () => [0, 0.5, 1].forEach((at) => line(480, 620, 0.3, at)), // 뚜, 뚜, 뚜
  wrong: () => { tone(233, 220, 0.3, 0.12, 0, 'triangle'); tone(185, 165, 0.5, 0.12, 0.22, 'triangle'); },
  start: () => { [697, 770, 852].forEach((hz, i) => line(hz, 1209 + i * 130, 0.11, i * 0.15)); noise(0.5, 400, 0.12, 0.4, 'lowpass'); }, // 번호를 누른다
  rumble: () => { noise(0.35, 120, 0.3, 0, 'lowpass'); tone(64, 40, 0.3, 0.16); },
  crash: () => { noise(0.6, 260, 0.4, 0, 'lowpass'); tone(95, 34, 0.5, 0.24); noise(0.25, 1500, 0.08, 0.05); },
  type: () => noise(0.02, 2600, 0.14), // 글자를 친다
  boom: () => { tone(70, 28, 1.6, 0.34); noise(1.1, 180, 0.34, 0, 'lowpass'); noise(0.08, 1800, 0.16); }, // 예고편의 장면이 바뀐다
  off: () => { noise(0.04, 1400, 0.3); tone(180, 90, 0.08, 0.14); }, // 간판이 꺼진다
  hit: (n) => { noise(0.12, n > 1 ? 900 : 1600, 0.4); tone(n > 1 ? 150 : 210, 50, 0.28, 0.3, 0, 'sawtooth'); noise(0.3, 5200, n > 1 ? 0.2 : 0.1, 0.04, 'highpass'); }, // 간판이 화면에 부딪힌다. 이어 맞히면 더 크다
  down: () => { tone(900, 40, 1.1, 0.2, 0, 'sawtooth'); noise(0.9, 600, 0.3, 0.1, 'lowpass'); [0.3, 0.5, 0.62].forEach((at) => noise(0.05, 4200, 0.2, at)); }, // 화면이 꺼진다
  win: () => [60, 64, 67, 72].forEach((n, i) => tone(midi(n), midi(n), 0.9, 0.1, i * 0.12, 'triangle')),
  fail: () => [62, 58, 55].forEach((n, i) => tone(midi(n), midi(n) * 0.99, 0.7, 0.11, i * 0.22, 'triangle')),
};

export function beep(kind, n = 0) {
  if (!on) return;
  try {
    context(); SOUND[kind](n);
  } catch {}
}

// 미리 만든 음성 파일(scripts/voice.py)을 재생하고, 끝나면 알린다. soft는 앞 대사를 끊지 않고 자막만 남긴다.
let playing;
export function say(text, soft = false) {
  if (soft && playing && !playing.ended) return Promise.resolve();
  hush();
  const id = VOICES[`foe|${text}`];
  return new Promise((done) => {
    if (!on || !id) return done();
    const a = (playing = new Audio(`/voice/${id}.mp3`));
    duck(0.35);
    a.onended = () => { duck(1); done(); };
    a.play().catch(done);
  });
}
export const hush = () => { playing?.pause(); playing = null; duck(1); };

// 배경음악을 직접 연주한다. street: 늦은 밤 골목의 느린 재즈, tense: 헛전화 한 통이면 끝날 때, dawn: 동이 틀 때.
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const NIGHT = [[45, 55, 60, 64], [41, 57, 60, 64], [38, 53, 57, 60], [40, 56, 59, 62]]; // Am7 F^7 Dm7 E7: 낮은 음, 화음 셋
const DAWN = [[48, 60, 64, 67], [43, 59, 62, 67], [45, 60, 64, 69], [41, 57, 60, 65]]; // C G Am F
const VIBES = { 4: 76, 7: 74, 10: 72, 22: 69, 36: 72, 39: 74, 42: 77, 54: 76, 58: 71 }; // 16분음표 위치: 비브라폰 음
const MORNING = { 0: 72, 4: 76, 8: 79, 14: 76, 20: 74, 24: 79, 32: 76, 36: 72, 40: 81, 46: 79, 52: 77, 56: 72 };
const STEP = { street: 0.19, tense: 0.15, dawn: 0.17 }; // 16분음표 길이(초)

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

function step(n, t) {
  const i = n % 16, dawn = mood === 'dawn', tense = mood === 'tense', chord = (dawn ? DAWN : NIGHT)[Math.floor(n / 16) % 4], len = STEP[mood];
  const note = (dawn ? MORNING : VIBES)[n % 64];
  if (i === 0) chord.slice(1).forEach((k) => play(midi(k), t, len * 15, 0.02, 'triangle', dawn ? 1800 : 900, len * 3)); // 깔리는 화음
  if (i % 4 === 0) play(midi(chord[0] + [0, 7, 12, 7][i / 4]), t, len * 3.4, 0.13, 'triangle', 420); // 콘트라베이스
  if (note) [1, 4].forEach((k) => play(midi(note) * k, t, len * (k > 1 ? 2 : 9), k > 1 ? 0.007 : 0.035, 'sine', 6000)); // 비브라폰
  if (i % 4 === 2 || (i % 8 === 7 && !dawn)) hit(t, 0.07, 7000, dawn ? 0.02 : 0.035, 'highpass'); // 브러시
  if (i % 8 === 4) hit(t, 0.12, 2200, dawn ? 0.03 : 0.05, 'bandpass');
  if (!dawn && i === 0) hit(t, len * 16, 900, 0.02, 'bandpass'); // 멀리서 차가 지나간다
  if (tense && (i % 8 === 0 || i % 8 === 2)) drum(t, 75, i % 8 ? 0.18 : 0.28, 0.18); // 심장 박동
  if (tense && i % 4 === 0) play(midi(81), t, len, 0.012, 'square', 2400);
  if (dawn && n % 48 === 30) [0, 0.09, 0.2].forEach((at, k) => play(3200 + k * 420, t + at, 0.07, 0.012, 'sine', 9000)); // 새소리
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
