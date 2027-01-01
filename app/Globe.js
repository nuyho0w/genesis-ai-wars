'use client';
import { useEffect, useRef, useState } from 'react';
import { beacons, facing, spread, turn, unturn } from '../lib/globe.mjs';
import { beep } from './sound';

const SHELL = 1.12; // 구역 비콘이 떠 있는 높이 (지구 반지름 = 1)
const FIT = 1.3;    // 바깥 눈금까지 무대 안에 들어가는 배율
const LEG = 0.65;   // 시연에서 한 칸을 잇는 시간(초)

const VERT = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }';
const FRAG = `precision highp float;
uniform vec2 size; uniform float R, yaw, pitch, time;
uniform sampler2D day, night, clouds;
const vec3 L = vec3(-.62, .38, .68);
vec3 object(vec3 v) {
  float cp = cos(pitch), sp = sin(pitch), cy = cos(yaw), sy = sin(yaw);
  vec3 a = vec3(v.x, v.y * cp + v.z * sp, -v.y * sp + v.z * cp);
  return vec3(a.x * cy - a.z * sy, a.y, a.x * sy + a.z * cy);
}
vec2 uv(vec3 o) { return vec2(atan(o.x, o.z) / 6.2831853 + .5, .5 - asin(clamp(o.y, -1., 1.)) / 3.14159265); }
void main() {
  vec2 p = (gl_FragCoord.xy - size * .5) / R;
  float r = length(p), px = 1.5 / R;
  vec3 l = normalize(L);
  float side = smoothstep(-.5, .8, dot(normalize(vec3(p, .15)), l));
  vec3 sky = vec3(.28, .58, 1.) * exp(-max(r - 1., 0.) * 17.) * (.12 + .75 * side);
  if (r > 1. + px) { gl_FragColor = vec4(sky, max(sky.r, max(sky.g, sky.b))); return; }
  vec3 n = vec3(p, sqrt(max(0., 1. - r * r)));
  vec3 o = object(n);
  vec2 t = uv(o);
  float d = dot(n, l), lit = smoothstep(-.12, .45, d), dark = 1. - smoothstep(-.18, .22, d);
  vec3 base = texture2D(day, t).rgb;
  float sea = smoothstep(.02, .14, base.b - base.r);
  float c = texture2D(clouds, t + vec2(time * .0016, 0.)).r;
  float shade = texture2D(clouds, t + vec2(time * .0016 - .004, -.003)).r;
  vec3 col = base * (.07 + 1.25 * lit * max(d, 0.)) * (1. - shade * .35 * lit);
  col += texture2D(night, t).rgb * dark * 1.9 * (1. - c * .7);
  col += vec3(1., .86, .62) * pow(max(reflect(-l, n).z, 0.), 28.) * sea * lit * (1. - c) * .55;
  col = mix(col, vec3(.93, .95, 1.) * (.05 + lit * (.35 + .65 * max(d, 0.))), c * .78);
  float grid = max(smoothstep(.985, 1., cos(o.y * 37.7)), smoothstep(.992, 1., cos(atan(o.x, o.z) * 24.)));
  col += vec3(.45, .85, .65) * grid * .05;
  col += vec3(.32, .62, 1.) * pow(1. - n.z, 2.6) * (.15 + .95 * side);
  float a = 1. - smoothstep(1. - px, 1. + px, r);
  gl_FragColor = vec4(mix(sky, col, a), mix(max(sky.r, max(sky.g, sky.b)), 1., a));
}`;

// WebGL 지구를 준비한다. 쓸 수 없으면 null: 그때는 2D 원만 그린다.
function earth(canvas, redraw) {
  const gl = canvas.getContext('webgl', { antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['size', 'R', 'yaw', 'pitch', 'time', 'day', 'night', 'clouds'].map((n) => [n, gl.getUniformLocation(program, n)]));
  ['day', 'night', 'clouds'].forEach((name, unit) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(name === 'day' ? [8, 22, 40] : [0, 0, 0]));
    gl.uniform1i(u[name], unit);
    const img = new Image();
    img.onload = () => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      redraw();
    };
    img.src = `/globe/${name}.webp`;
  });
  return (w, h, R, yaw, pitch, time) => {
    gl.viewport(0, 0, w, h);
    gl.uniform2f(u.size, w, h);
    gl.uniform1f(u.R, R); gl.uniform1f(u.yaw, yaw); gl.uniform1f(u.pitch, pitch); gl.uniform1f(u.time, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

export default function Globe({ zones, net, info, pending, onDeploy }) {
  const current = info.category;
  const start = Math.max(0, zones.findIndex((z) => z.key === current));
  const [pick, setPick] = useState(start);
  const stage = useRef(null), ground = useRef(null), over = useRef(null), pins = useRef([]), steps = useRef(null);
  const view = useRef(null);
  if (!view.current) {
    const spots = beacons(zones.length);
    view.current = { spots, ...facing(spots[start]), target: facing(spots[start]), vx: 0, pick: start, drag: null, released: 0, hover: [0, 0], wake: () => {} };
  }
  if (view.current.net !== net) Object.assign(view.current, { net, home: start, born: 0, points: null });

  const select = (i) => {
    const v = view.current, n = (i + zones.length) % zones.length;
    v.pick = n; v.target = facing(v.spots[n], v.yaw); v.vx = 0;
    setPick(n); beep('tick'); v.wake();
  };

  useEffect(() => {
    const v = view.current, box = stage.current, c = over.current, g = c.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, k = 1, R = 0, id = 0, last = 0;
    const paint = earth(ground.current, () => v.wake());
    const size = () => {
      k = Math.min(1.5, devicePixelRatio || 1);
      w = box.clientWidth; h = box.clientHeight;
      for (const el of [ground.current, c]) { el.width = Math.round(w * k); el.height = Math.round(h * k); }
      g.setTransform(k, 0, 0, k, 0, 0);
      R = Math.min(w, h) / 2 / FIT;
      v.wake();
    };
    // 두 점 사이의 큰 원을 지표에서 살짝 띄워 긋는다
    const arc = (a, b, u) => {
      const p = a.map((x, i) => x * (1 - u) + b[i] * u), len = Math.hypot(...p) || 1;
      return p.map((x) => (x / len) * (1.012 + Math.sin(u * Math.PI) * 0.06));
    };

    const draw = (now) => {
      id = 0;
      const t = now / 1000, dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      if (v.target && !v.drag) { // 고른 구역 쪽으로 감속하며 돈다
        const e = still ? 1 : 1 - Math.exp(-dt * 6);
        v.yaw += (v.target.yaw - v.yaw) * e; v.pitch += (v.target.pitch - v.pitch) * e;
      } else if (!v.drag && !still) { // 놓은 뒤에는 관성, 잠시 뒤 고른 구역으로 돌아온다
        v.vx *= Math.exp(-dt * 2.2);
        v.yaw += v.vx * dt;
        if (now - v.released > 3500) v.target = facing(v.spots[v.pick], v.yaw);
      }
      const sway = still || v.drag ? 0 : Math.sin(t * 0.35) * 0.09;
      const yaw = v.yaw + v.hover[0] * 0.16 + sway, pitch = v.pitch + v.hover[1] * 0.12;
      const cx = w / 2, cy = h / 2;
      paint?.(ground.current.width, ground.current.height, R * k, yaw, pitch, t);
      g.clearRect(0, 0, w, h);
      if (!paint) { g.fillStyle = '#0c2233'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); }

      // 바깥 계기: 눈금, 회전하는 조준 호
      g.lineWidth = 1;
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * Math.PI * 2 + yaw * 0.25, long = i % 10 === 0;
        g.strokeStyle = long ? 'rgba(201,162,74,.6)' : 'rgba(201,162,74,.2)';
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * R * 1.22, cy + Math.sin(a) * R * 1.22);
        g.lineTo(cx + Math.cos(a) * R * (long ? 1.28 : 1.24), cy + Math.sin(a) * R * (long ? 1.28 : 1.24));
        g.stroke();
      }
      g.strokeStyle = 'rgba(232,105,44,.8)'; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const a = t * 0.12 + (i * Math.PI * 2) / 3; g.beginPath(); g.arc(cx, cy, R * 1.19, a, a + 0.5); g.stroke(); }

      const screen = (p) => { const [x, y, z] = turn(p, yaw, pitch); return { x: cx + x * R, y: cy - y * R, z, hidden: z < 0 && x * x + y * y < 1 }; };
      const path = (points, color, width) => {
        g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.beginPath();
        let pen = false;
        for (const p of points) {
          const s = screen(p);
          if (s.hidden) { pen = false; continue; }
          if (pen) g.lineTo(s.x, s.y); else g.moveTo(s.x, s.y);
          pen = true;
        }
        g.stroke();
      };
      const dot = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
      const placed = [];
      // 이름표는 무대 밖으로 나가지 않게 안쪽으로 당긴다
      const tag = (text, x, y, color) => {
        const wide = g.measureText(text).width + 16;
        const rx = Math.max(2, Math.min(w - wide - 2, x - wide / 2)), ry = Math.max(2, Math.min(h - 26, y - 12));
        g.fillStyle = 'rgba(10,14,12,.92)'; g.fillRect(rx, ry, wide, 24);
        g.strokeStyle = color; g.lineWidth = 1; g.strokeRect(rx + 0.5, ry + 0.5, wide - 1, 23);
        g.fillStyle = '#ece6d6'; g.fillText(text, rx + 8, ry + 17);
        placed.push([rx, ry, wide, 24]);
      };

      // 답변망: 지금 구역의 업체와, 같은 AI 답변에 함께 나온 선. 그 위에서 길 하나를 이어 보인다.
      const { net: web } = v;
      if (web?.places.length) {
        if (!v.points) {
          const home = facing(v.spots[v.home]);
          const parent = [];
          web.tree.forEach(([from, to]) => { parent[to] = from; });
          v.points = spread(web.places.length, web.chain, parent).map((p) => unturn(p, home.yaw, home.pitch));
          v.born = now;
        }
        const at = v.points, k = web.chain, n = at.length, total = (n - 1) * LEG + 3.5;
        const done = still ? n : ((now - v.born) / 1000 % total) / LEG;
        const line = (a, b, to) => Array.from({ length: 25 }, (_, i) => arc(at[a], at[b], (i / 24) * to));
        web.links.forEach(([a, b]) => path(line(a, b, 1), 'rgba(246,220,149,.28)', 1));
        const spot = at.map((p) => screen(p.map((x) => x * 1.012)));
        // 모든 업체를 차례로 잇는다. 앞의 k-1 칸이 대표 길, 0건은 함께 나온 답이 없는 끊긴 길(점선)이다.
        web.tree.forEach(([a, b, answers], i) => {
          const f = Math.min(1, done - i);
          if (f <= 0) return;
          if (i < k - 1) path(line(a, b, f), 'rgba(232,105,44,.35)', 9);
          if (!answers) g.setLineDash([3, 7]);
          path(line(a, b, f), !answers ? 'rgba(236,230,214,.75)' : i < k - 1 ? '#ffb066' : 'rgba(246,220,149,.85)', i < k - 1 ? 3 : 1.8);
          g.setLineDash([]);
          const head = screen(arc(at[a], at[b], f));
          if (f < 1 && !head.hidden) { dot(head.x, head.y, 9, 'rgba(255,200,130,.4)'); dot(head.x, head.y, 4, '#fff6e6'); }
        });
        spot.forEach((s, i) => {
          if (s.hidden) return;
          const lit = done >= i;
          if (lit && i < k) { g.strokeStyle = 'rgba(255,176,102,.8)'; g.lineWidth = 1.5; g.beginPath(); g.arc(s.x, s.y, 9 + (still ? 0 : (t * 9) % 9), 0, 7); g.stroke(); }
          dot(s.x, s.y, i < k ? 6 : 4, lit ? (i < k ? '#e8692c' : '#f6dc95') : 'rgba(236,230,214,.7)');
        });
        g.font = '700 13px Pretendard, sans-serif';
        const named = v.pick === v.home; // 다른 구역을 고르는 동안에는 이름표를 접는다
        for (let i = 0; named && i < k - 1; i++) {
          const mid = screen(arc(at[i], at[i + 1], 0.5));
          if (done >= i + 1 && !mid.hidden) tag(`${web.tree[i][2]}건`, mid.x, mid.y, '#e8692c');
        }
        for (let i = 0; named && i < k; i++) if (done >= i && !spot[i].hidden) tag(web.places[i].name, spot[i].x, spot[i].y + (i % 2 ? 24 : -24), '#c9a24a');
        [...(steps.current?.children || [])].forEach((li, i) => li.classList.toggle('on', done >= i));
      }

      // 비콘 기둥과 버튼 위치. 앞에 있는 것부터 이름표를 붙이고 겹치면 점만 남긴다.
      v.spots.map((p, i) => ({ i, s: screen(p.map((x) => x * SHELL)), foot: screen(p) }))
        .sort((a, b) => (b.i === v.pick) - (a.i === v.pick) || b.s.z - a.s.z)
        .forEach(({ i, s, foot }) => {
          const el = pins.current[i];
          if (!el) return;
          const out = s.hidden || (i === v.pick && i === v.home && web?.places.length); // 지금 구역 자리에는 답변망이 있다
          el.style.visibility = out ? 'hidden' : 'visible';
          if (out) return;
          if (foot.z > 0) {
            g.strokeStyle = i === v.pick ? 'rgba(255,140,60,.95)' : 'rgba(236,230,214,.4)'; g.lineWidth = i === v.pick ? 2 : 1;
            g.beginPath(); g.moveTo(foot.x, foot.y); g.lineTo(s.x, s.y); g.stroke();
            g.beginPath(); g.ellipse(foot.x, foot.y, 5 + (i === v.pick ? (t * 14) % 12 : 0), 3 + (i === v.pick ? (t * 7) % 6 : 0), 0, 0, 7); g.stroke();
          }
          const label = el.lastElementChild, wide = label.offsetWidth, left = s.x + 14 + wide > w;
          const rect = [left ? s.x - 14 - wide : s.x + 14, s.y - 11, wide, 22];
          const clash = placed.some(([x, y, pw, ph]) => rect[0] < x + pw && rect[0] + rect[2] > x && rect[1] < y + ph && rect[1] + rect[3] > y);
          const show = i === v.pick || (s.z > 0.1 && !clash);
          if (show) placed.push(rect);
          el.classList.toggle('left', left);
          el.classList.toggle('bare', !show);
          el.style.transform = `translate(${s.x}px, ${s.y}px)`;
          el.style.zIndex = Math.round((s.z + 2) * 100);
          el.style.opacity = i === v.pick ? 1 : (0.35 + 0.65 * Math.max(0, s.z / SHELL)).toFixed(2);
        });
      if (!still && !id) id = requestAnimationFrame(draw);
    };
    v.wake = () => { if (!id) id = requestAnimationFrame(draw); };
    const resize = new ResizeObserver(size);
    resize.observe(box);
    size();
    return () => { cancelAnimationFrame(id); resize.disconnect(); v.wake = () => {}; };
  }, [zones.length]);

  // 끌어서 돌리기. 비콘 버튼 위에서 시작한 누름은 선택으로 남긴다.
  const down = (e) => {
    if (e.target.closest('button')) return;
    const v = view.current;
    e.currentTarget.setPointerCapture(e.pointerId);
    v.drag = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    v.target = null; v.vx = 0;
  };
  const move = (e) => {
    const v = view.current, box = e.currentTarget.getBoundingClientRect();
    v.hover = [(e.clientX - box.left) / box.width - 0.5, (e.clientY - box.top) / box.height - 0.5];
    if (v.drag) {
      const dx = (e.clientX - v.drag.x) / (box.height / 2), dy = (e.clientY - v.drag.y) / (box.height / 2);
      const dt = Math.max(0.008, (e.timeStamp - v.drag.at) / 1000);
      v.yaw += dx * 1.6; v.pitch = Math.max(-1.1, Math.min(1.1, v.pitch + dy * 1.6));
      v.vx = Math.max(-4, Math.min(4, (dx * 1.6) / dt));
      v.drag = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    }
    v.wake();
  };
  const up = () => { view.current.drag = null; view.current.released = performance.now(); view.current.wake(); };

  const zone = zones[pick];
  const here = zone.key === current;
  return (
    <div className="globe">
      <div ref={stage} className="orbit" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { view.current.hover = [0, 0]; view.current.wake(); }}>
        <canvas ref={ground} aria-hidden="true" />
        <canvas ref={over} aria-hidden="true" />
        {zones.map((z, i) => (
          <button key={z.key} ref={(el) => { pins.current[i] = el; }} className={`pin${i === pick ? ' on' : ''}${z.key === current ? ' here' : ''}`} aria-pressed={i === pick} onClick={() => select(i)}>
            <i aria-hidden="true" /><span>{z.name_ko}</span>
          </button>
        ))}
      </div>
      <div className="deploy">
        <div className="picker">
          <button className="step" onClick={() => select(pick - 1)} aria-label="이전 구역">‹</button>
          <div aria-live="polite"><b>{zone.name_ko}</b></div>
          <button className="step" onClick={() => select(pick + 1)} aria-label="다음 구역">›</button>
        </div>
        {here && net?.chain > 1 && (
          <div className="route">
            <p>지구본에서 재생 중</p>
            <ol ref={steps}>
              {net.places.slice(0, net.chain).map((p, i) => (
                <li key={p.slug}>{i > 0 && <small>함께 나온 답 {net.tree[i - 1][2]}건</small>}<a href={`https://www.genrank.com/ko-kr/e/${encodeURIComponent(p.slug)}`} target="_blank" rel="noreferrer">{p.name}</a></li>
              ))}
            </ol>
            <p>게임에서는 가려진 이 선을 직접 찾아 잇습니다. 점선은 함께 나온 답이 없는 곳(같은 출처만 있거나 끊긴 길)입니다. 지구본 위 위치는 실제 지도가 아닙니다.</p>
            <p>측정 {info.from} ~ {info.to} · <a href={`https://www.genrank.com/ko-kr/c/${info.category}`} target="_blank" rel="noreferrer">GenRank.com 원본</a></p>
          </div>
        )}
        <button className={here ? 'go idle' : 'go'} disabled={pending} onClick={() => onDeploy(zone.key)}>{pending ? '구역 진입 중…' : '투입'}</button>
      </div>
    </div>
  );
}
