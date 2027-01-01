# 첫 화면의 지평선. public/globe의 지구 텍스처를 구면에 투영해 윗부분만 그린다. 실행: python scripts/horizon.py
import numpy as np
from PIL import Image
W, H, AIR, R = 1800, 560, 60, 1800  # 그림 폭 = 지구 반지름이므로 CSS에서 폭을 --r로 두면 곡률이 맞는다
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
nx, ny = (xx - W / 2) / R, (yy - AIR - R) / R
r2 = nx * nx + ny * ny
nz = np.sqrt(np.clip(1 - r2, 0, 1))
t = np.radians(40)
py, pz = -ny * np.cos(t) + nz * np.sin(t), ny * np.sin(t) + nz * np.cos(t)
lat, lon = np.arcsin(np.clip(py, -1, 1)), np.arctan2(nx, pz) + np.radians(118)
def tex(name):
    a = np.asarray(Image.open(f'public/globe/{name}.webp').convert('RGB'), np.float32)
    x, y = (lon / (2 * np.pi) + .5) % 1 * (a.shape[1] - 1), (.5 - lat / np.pi) * (a.shape[0] - 1)
    i, j = x.astype(int), y.astype(int); u, v = (x - i)[..., None], (y - j)[..., None]
    i2, j2 = np.minimum(i + 1, a.shape[1] - 1), np.minimum(j + 1, a.shape[0] - 1)
    return (a[j, i] * (1 - u) + a[j, i2] * u) * (1 - v) + (a[j2, i] * (1 - u) + a[j2, i2] * u) * v
earth = tex('day') * .26 * np.float32((.95, 1, .92)) + tex('night') * 1.5
rim = np.clip(1 - nz, 0, 1)[..., None] ** 5
earth = earth * (1 - rim * .5) + rim * np.float32((150, 168, 150))
d = (np.sqrt(r2) - 1) * R
air = np.where(d > 0, np.exp(-d / 13), 0)
inside = np.clip(-d, 0, 1)
rgb = np.where(inside[..., None] > 0, earth, np.float32((196, 190, 160)))
alpha = np.where(inside > 0, 1, air * .5) * np.clip((H - yy) / 330, 0, 1) ** 1.3
out = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
Image.fromarray(out, 'RGBA').save('public/globe/horizon.webp', quality=82)
