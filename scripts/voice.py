"""대사를 Supertonic 3(https://github.com/supertone-inc/supertonic, OpenRAIL-M)로 녹음해 public/voice에 넣는다.
사용: pip install sherpa-onnx numpy; python scripts/voice.py <모델 폴더>   (ffmpeg, node 필요)
직접 녹음한 파일로 바꾸려면 public/voice의 같은 이름 mp3만 덮어쓰면 된다."""
import hashlib, json, pathlib, re, subprocess, sys
import numpy as np
import sherpa_onnx

root = pathlib.Path(__file__).resolve().parent.parent
d = sys.argv[1].rstrip('/') + '/'
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(num_threads=2, supertonic=sherpa_onnx.OfflineTtsSupertonicModelConfig(
    duration_predictor=d + 'duration_predictor.int8.onnx', text_encoder=d + 'text_encoder.int8.onnx', vector_estimator=d + 'vector_estimator.int8.onnx',
    vocoder=d + 'vocoder.int8.onnx', tts_json=d + 'tts.json', unicode_indexer=d + 'unicode_indexer.bin', voice_style=d + 'voice.bin'))))

# 화자 번호, 속도, ffmpeg 음향 처리
CAST = {
    'hq': (9, 1.02, 'highpass=f=110,lowpass=f=7500,acompressor=threshold=-18dB:ratio=3'),
    'me': (2, 1.08, 'highpass=f=140,lowpass=f=8500,acompressor=threshold=-18dB:ratio=2.5'),
    'foe': (7, 0.86, 'asetrate=44100*0.85,aresample=44100,atempo=1.04,vibrato=f=5:d=0.1,anull'),
}
RATE = 44100
# 무전기: 좁은 대역, 강한 압축. 앞뒤 '치익'과 잡음은 radio()에서 붙인다.
BAND = 'highpass=f=330,highpass=f=330,lowpass=f=3300,lowpass=f=3300'
WIRE = BAND + ',equalizer=f=1800:t=q:w=1.2:g=4,acompressor=threshold=-24dB:ratio=6:attack=4:release=70:makeup=4'


def mood(who, text):
    """(연기 태그, 속도 배율, 읽을 때 느낌표를 쓸지)"""
    if who == 'foe':
        if re.search(r'아 …|왜', text): return '<sigh> ', 0.9, False
        return '<laugh> ' if re.search(r'찾 았|마 라|주 마', text) else '<breath> ', 1.0, False
    if text.startswith('새 임무'): return '', 0.9, False
    if re.search(r'끊겼|표적|끊으러|끊으려|알아챘|빨라|모자라|놓치면', text): return '<breath> ', 1.12, True
    if re.search(r'수고|좋다|좋아|지켜|돌아왔|뚫었|좋았', text): return '<breath> ', 1.02, True
    if re.search(r'새벽|부탁|계속 묻고|심장부', text): return '<breath> ', 0.93, False
    return '', 1.0, False


def ffmpeg(raw, chain, rate, *args):
    return subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', chain, *args],
                          input=raw.astype(np.float32).tobytes(), capture_output=True, check=True).stdout


def radio(voice, seed, hard):
    rng = np.random.default_rng(seed)
    noise = lambda sec, gain: rng.standard_normal(int(RATE * sec)) * gain
    voice = voice / max(np.abs(voice).max(), 1e-6)
    drive = 3.2 if hard else 2.0
    voice = np.tanh(voice * drive) / np.tanh(drive) * 0.8
    if hard:
        voice *= 1 - 0.28 * (np.sin(2 * np.pi * 47 * np.arange(len(voice)) / RATE) > 0)  # 해킹된 신호의 떨림
    pad = int(RATE * 0.05)
    voice = np.concatenate([np.zeros(pad), voice, np.zeros(pad)])
    voice += rng.standard_normal(len(voice)) * 0.018
    click = noise(0.012, 0.5)
    opening = noise(0.085, 0.22) * np.linspace(1, 0.3, int(RATE * 0.085))
    tail = noise(0.17, 0.3) * np.linspace(1, 0.15, int(RATE * 0.17))
    return np.concatenate([click, opening, voice, click, tail, np.zeros(int(RATE * 0.03))])


out = root / 'public' / 'voice'
out.mkdir(parents=True, exist_ok=True)
lines = json.loads(subprocess.check_output(['node', str(root / 'scripts' / 'voice-lines.mjs')]))
manifest = {}
for who, text in lines:
    sid, speed, chain = CAST[who]
    tag, pace, shout = mood(who, text)
    spoken = re.sub(r'(?<=\S) (?=\S)', '', text) if who == 'foe' else text
    spoken = re.sub(r'[「」…()]', ' ', spoken).replace(':', ',').strip()
    if shout:
        spoken = re.sub(r'다\.', '다!', re.sub(r'라\.', '라!', spoken))
    spoken = tag + spoken
    name = hashlib.sha1(f'{who}|{text}|{spoken}|{sid}|{speed * pace}|{chain}|{WIRE}|radio1'.encode()).hexdigest()[:10]
    manifest[f'{who}|{text}'] = name
    if (out / f'{name}.mp3').exists():
        continue
    g = sherpa_onnx.GenerationConfig(); g.sid = sid; g.num_steps = 12; g.speed = speed * pace; g.extra = {'lang': 'ko'}
    a = tts.generate(spoken, g)
    wired = ffmpeg(np.array(a.samples), f'{chain},{WIRE}', a.sample_rate, '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-')
    mixed = radio(np.frombuffer(wired, dtype=np.float32), int(name, 16), who == 'foe')
    ffmpeg(mixed, BAND + ',loudnorm=I=-16:TP=-1.5', RATE, '-ar', str(RATE), '-b:a', '64k', str(out / f'{name}.mp3'))
for f in out.glob('*.mp3'):
    if f.stem not in manifest.values():
        f.unlink()
(root / 'lib' / 'voices.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding='utf-8')
print(len(manifest), 'clips', sum(f.stat().st_size for f in out.glob('*.mp3')) // 1024, 'KB')
