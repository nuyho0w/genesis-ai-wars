// 효과음과 배경음악은 WebAudio로 만들고, 대사는 녹음 파일을 재생한다.
import VOICES from '../lib/voices.json';
let ctx, bus, music, band, mood = 'calm', on = true;

const context = () => {
  if (!ctx) {
    ctx = new AudioContext();
    // 잡음을 감쇠시켜 만든 울림: 지휘실처럼 들리게 한다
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

// 잡음: 타격, 무전 잡음, 바람 소리
function noise(len, hz, peak, at = 0, type = 'bandpass') {
  const c = context(), src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  src.buffer = buf; f.type = type; f.frequency.value = hz;
  env(g, t, peak, len); src.connect(f).connect(g).connect(bus); src.start(t);
}

const SOUND = {
  click: () => { noise(0.03, 3200, 0.12); tone(900, 500, 0.05, 0.05); },
  tick: () => noise(0.015, 4200, 0.03),
  scan: () => [0, 0.28, 0.56].forEach((at, i) => tone(1250, 1180, 0.5, 0.09 / (i + 1), at)), // 소나
  repair: () => { noise(0.08, 1800, 0.18); tone(180, 360, 0.25, 0.12, 0, 'triangle'); tone(520, 780, 0.3, 0.06, 0.12); },
  bypass: () => { noise(0.35, 900, 0.14); tone(300, 900, 0.35, 0.07, 0, 'sawtooth'); },
  guard: () => { noise(0.5, 500, 0.2, 0, 'lowpass'); tone(110, 440, 0.45, 0.14, 0, 'triangle'); },
  alarm: () => { [0, 0.3].forEach((at) => tone(740, 520, 0.24, 0.07, at, 'square')); noise(0.6, 220, 0.5, 0.15, 'lowpass'); tone(90, 32, 0.8, 0.4, 0.15); }, // 경보 + 타격
  radio: () => { noise(0.09, 2400, 0.1); tone(1400, 1400, 0.05, 0.03, 0.09); },
  start: () => { noise(0.9, 300, 0.25, 0, 'lowpass'); [196, 294, 392].forEach((hz, i) => tone(hz, hz, 0.7, 0.08, i * 0.12, 'triangle')); },
  rumble: () => { noise(0.35, 120, 0.3, 0, 'lowpass'); tone(64, 40, 0.3, 0.16); },
  crash: () => { noise(0.45, 260, 0.34, 0, 'lowpass'); tone(95, 34, 0.4, 0.2); noise(0.2, 1500, 0.06, 0.05); },
  win: () => [523, 659, 784, 1046].forEach((hz, i) => tone(hz, hz, 0.8, 0.1, i * 0.13, 'triangle')),
  fail: () => { tone(220, 55, 1.1, 0.16, 0, 'sawtooth'); noise(0.8, 180, 0.3, 0.1, 'lowpass'); },
};

export function beep(kind) {
  if (!on) return;
  try {
    if (context().state !== 'running' && kind === 'tick') return; // 첫 클릭 전 소리가 몰아서 나지 않게 한다
    SOUND[kind]();
  } catch {}
}

// 미리 만든 음성 파일(scripts/voice.py)을 재생한다. 녹음이 없는 문장은 자막만 보여 주고 읽는 시간만큼 기다린다.
let playing;
export function say(text, who = 'hq') {
  hush();
  const id = VOICES[`${who}|${text}`];
  return new Promise((done) => {
    const wait = () => setTimeout(done, 900 + text.length * 75);
    if (!on || !id) return wait();
    const a = (playing = new Audio(`/voice/${id}.mp3`));
    duck(0.35);
    a.onended = () => { duck(1); done(); };
    a.play().catch(wait);
  });
}
export const hush = () => { playing?.pause(); playing = null; duck(1); };

// 배경음악: 라단조 네 마디(Dm-Dm-Bb-A)의 행진곡을 직접 연주한다. calm은 지휘실, battle은 교전 중, danger는 차단 직전.
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[50, 53, 57], [50, 53, 57], [46, 50, 53], [45, 49, 52]];
const HORN = { 0: [62, 6], 6: [65, 2], 8: [69, 8], 16: [67, 6], 22: [65, 2], 24: [62, 8], 32: [65, 6], 38: [67, 2], 40: [70, 8], 48: [69, 12] }; // 16분음표 위치: [음, 길이]
const STEP = { calm: 0.16, battle: 0.11, danger: 0.095 }; // 16분음표 길이(초)
const SNARE = [2, 0, 0, 1, 2, 0, 1, 1, 2, 0, 0, 1, 2, 1, 1, 1];

// 음 하나를 t 시각에 예약한다. attack이 길면 서서히 부풀어 오른다.
function play(hz, t, len, peak, type, cut, attack = 0.01) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = hz; f.type = 'lowpass';
  f.frequency.setValueAtTime(cut / 3, t); f.frequency.linearRampToValueAtTime(cut, t + attack + 0.05); // 금관처럼 점점 밝아진다
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(f).connect(g).connect(music); o.start(t); o.stop(t + len + 0.02);
}
const brass = (note, t, len, peak, attack) => [-0.1, 0.1].forEach((d) => play(midi(note + d), t, len, peak, 'sawtooth', 1500, attack));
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
  const i = n % 16, bar = Math.floor(n / 16) % 4, chord = CHORDS[bar], len = STEP[mood], battle = mood !== 'calm', danger = mood === 'danger';
  if (i === 0) [chord[0] - 12, chord[0], chord[2]].forEach((note) => brass(note, t, len * 16.5, 0.02, len * 6)); // 낮은 금관 지속음
  const snare = SNARE[i];
  if (snare && (battle || bar % 2)) hit(t, 0.09, 2200, (snare === 2 ? 0.13 : 0.06) * (battle ? 1 : 0.35), 'bandpass');
  if (bar === 3 && i >= 12) hit(t + len / 2, 0.06, 2400, 0.03 + (i - 12) * (battle ? 0.025 : 0.008), 'bandpass'); // 마디 끝 드럼롤
  if (i % (battle ? 2 : 4) === 0) hit(t, 0.02, 6000, battle ? 0.07 : 0.05, 'highpass'); // 초침
  if (i === 0 || i === 2 || (danger && (i === 8 || i === 10))) drum(t, 75, i % 8 ? 0.16 : 0.24, 0.18); // 심장 박동
  if (i === 0 && bar % 2) [86, 87].forEach((note) => play(midi(note), t, len * 16, danger ? 0.012 : 0.007, 'sawtooth', 5000, len * 12)); // 반음이 부딪히는 고음 현
  if (bar === 3 && i === 0) { // 다음 악절로 치솟는 소리
    const o = ctx.createOscillator(), g = ctx.createGain(), end = t + len * 16;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(880, end);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(battle ? 0.03 : 0.012, end - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(g).connect(music); o.start(t); o.stop(end);
  }
  if (!battle) {
    if (i % 2 === 0) play(midi(chord[0] - 12 + (i % 8 === 6 ? 1 : 0)), t, len * 1.5, 0.05, 'sawtooth', 450); // 낮게 깔리는 맥박
    if (i === 0) drum(t, 110, 0.22, 0.8);
    if (bar === 3 && i === 14) drum(t, 100, 0.14);
    const horn = HORN[n % 64]; if (horn) brass(horn[0], t, len * horn[1] * 1.1, 0.026, 0.12);
    if (n % 128 === 40) { drum(t, 70, 0.2, 1.6); hit(t, 1.4, 180, 0.22, 'lowpass'); } // 먼 포성
    return;
  }
  if ([0, 3, 8, 10].includes(i)) drum(t, i ? 130 : 160, i ? 0.24 : 0.4);
  play(midi(chord[0] - 12 + (i % 4 === 3 ? 1 : 0)), t, len * 0.9, i % 4 ? 0.055 : 0.085, 'sawtooth', danger ? 1100 : 700); // 반음을 오가며 몰아치는 저음 현
  if (danger && i % 4 === 0) [74, 80].forEach((note) => play(midi(note), t, len * 2, 0.02, 'square', 3000)); // 증4도 경고음
  if (i === 0 || i === 6 || (bar === 3 && i === 10)) chord.forEach((note) => brass(note + 12, t, len * 3, 0.018, 0.02)); // 금관 타격
  if (i === 0 && bar === 0) hit(t, 1.6, 5000, 0.12, 'highpass'); // 심벌
  if (n % 128 === 72) { drum(t, 80, 0.3, 1.2); hit(t, 1.2, 220, 0.3, 'lowpass'); } // 포성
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
