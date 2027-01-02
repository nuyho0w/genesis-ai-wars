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

# 화자 번호, 속도, ffmpeg 음향 처리. 목소리는 하나, 낡은 TV에서 나오는 AI다
CAST = {'foe': (7, 1.06, 'asetrate=44100*0.96,aresample=44100,vibrato=f=5:d=0.06')}
RATE = 44100
# TV 스피커: 좁은 대역, 강한 압축. 앞뒤 '치익'과 잡음은 radio()에서 붙인다.
BAND = 'highpass=f=330,highpass=f=330,lowpass=f=3300,lowpass=f=3300'
WIRE = BAND + ',equalizer=f=1800:t=q:w=1.2:g=4,acompressor=threshold=-24dB:ratio=6:attack=4:release=70:makeup=4'


def mood(text):
    """(연기 태그, 속도 배율)"""
    if re.search(r'그렇죠|다 예약되는|열 곳', text): return '<laugh> ', 1.0
    if re.search(r'앗|들켰', text): return '<breath> ', 1.05
    return '<breath> ', 1.0


def ffmpeg(raw, chain, rate, *args):
    return subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', chain, *args],
                          input=raw.astype(np.float32).tobytes(), capture_output=True, check=True).stdout


def radio(voice, seed):
    rng = np.random.default_rng(seed)
    noise = lambda sec, gain: rng.standard_normal(int(RATE * sec)) * gain
    voice = voice / max(np.abs(voice).max(), 1e-6)
    voice = np.tanh(voice * 1.8) / np.tanh(1.8) * 0.8
    pad = int(RATE * 0.05)
    voice = np.concatenate([np.zeros(pad), voice, np.zeros(pad)])
    voice += rng.standard_normal(len(voice)) * 0.01
    opening = noise(0.06, 0.14) * np.linspace(1, 0.3, int(RATE * 0.06))
    tail = noise(0.1, 0.16) * np.linspace(1, 0.1, int(RATE * 0.1))
    return np.concatenate([opening, voice, tail, np.zeros(int(RATE * 0.03))])


out = root / 'public' / 'voice'
out.mkdir(parents=True, exist_ok=True)
lines = json.loads(subprocess.check_output(['node', str(root / 'scripts' / 'voice-lines.mjs')]))
manifest = {}
for who, text in lines:
    sid, speed, chain = CAST[who]
    tag, pace = mood(text)
    spoken = tag + text
    name = hashlib.sha1(f'{who}|{text}|{spoken}|{sid}|{speed * pace}|{chain}|{WIRE}|tv3'.encode()).hexdigest()[:10]
    manifest[f'{who}|{text}'] = name
    if (out / f'{name}.mp3').exists():
        continue
    g = sherpa_onnx.GenerationConfig(); g.sid = sid; g.num_steps = 12; g.speed = speed * pace; g.extra = {'lang': 'ko'}
    a = tts.generate(spoken, g)
    loud = np.flatnonzero(np.abs(a.samples) > 0.006); cut = np.array(a.samples)[max(0, loud[0] - 3000):loud[-1] + 3000]  # 앞뒤의 빈 시간을 없앤다
    wired = ffmpeg(cut, f'{chain},{WIRE}', a.sample_rate, '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-')
    mixed = radio(np.frombuffer(wired, dtype=np.float32), int(name, 16))
    ffmpeg(mixed, BAND + ',loudnorm=I=-16:TP=-1.5', RATE, '-ar', str(RATE), '-b:a', '64k', str(out / f'{name}.mp3'))
for f in out.glob('*.mp3'):
    if f.stem not in manifest.values():
        f.unlink()
(root / 'lib' / 'voices.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding='utf-8')
print(len(manifest), 'clips', sum(f.stat().st_size for f in out.glob('*.mp3')) // 1024, 'KB')
