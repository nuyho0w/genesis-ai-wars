'use client';
import { useEffect, useRef } from 'react';
import town from '../lib/district.json';
import { FRAME } from './Town';
import { ground, lens } from '../lib/scene.mjs';

// 실시간 전역조명. Blender에서 뽑은 바탕색, 법선, 높이 지도에 움직이는 빛을 비춘다.
// 1단계: 빛마다 거리, 방향, 건물에 가린 그림자를 계산한다. 2단계: 그 빛이 벽과 길에서 튄 몫을 둘레에 더한다.
const MAX = 12, l = lens(town), [VX, VY, VW, VH] = town.view, [FX, FY, FW, FH] = FRAME;
const VERT = '#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}';
const HEAD = '#version 300 es\nprecision highp float;in vec2 uv;out vec4 o;';
const DIRECT = `${HEAD}
uniform sampler2D shape,albedo;uniform vec3 at;uniform vec2 dir;uniform float tan_,ratio,tall,time;uniform vec4 pos[${MAX}];uniform vec3 col[${MAX}];uniform int n;
float high(vec2 q){return texture(shape,vec2(q.x,(q.y)/3.)).r*tall;}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float wave(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y)-.5;}
vec2 screen(vec3 p){vec3 d=p-at;float z=d.y*dir.x-d.z*dir.y;return vec2(.5+d.x/z/tan_*.5,.5+(d.y*dir.y+d.z*dir.x)/z/tan_*.5/ratio);}
void main(){
  float z=high(uv);vec2 s=vec2(uv.x*2.-1.,(uv.y*2.-1.)*ratio)*tan_;vec3 ray=vec3(s.x,dir.x+dir.y*s.y,-dir.y+dir.x*s.y);vec3 P=at+ray*((z-at.z)/ray.z);
  vec2 xy=vec2(texture(shape,vec2(uv.x,(uv.y+2.)/3.)).r,texture(shape,vec2(uv.x,(uv.y+1.)/3.)).r)*2.-1.;if(length(xy)<.06)xy=vec2(0);vec3 N=normalize(vec3(xy,sqrt(max(0.,1.-dot(xy,xy)))));
  bool water=length(P.xy)<4.5&&z<.05;if(water){vec2 q=P.xy*vec2(2.2,5.5);N=normalize(vec3(.14*wave(q+time*vec2(.5,.9))+.1*wave(q*2.3-time*vec2(.7,.4)),.16*wave(q.yx+time*.8+9.)+.12*wave(q*2.9+time*vec2(-.6,1.1)),1));}
  vec3 sum=vec3(0),shine=vec3(0),V=normalize(-ray);
  for(int i=0;i<n;i++){
    vec3 d=pos[i].xyz-P;float r2=dot(d,d),r=sqrt(r2);float reach=pos[i].w;if(r>reach)continue;vec3 D=d/r;float lit=max(0.,dot(N,D)*.85+.15);
    float fall=1.-r/reach;vec3 c=col[i]*fall*fall/(.35+r2*.3);
    if(lit>0.&&!water){float shade=1.;for(int k=1;k<11;k++){vec3 q=P+N*.06+d*(float(k)/11.5);float h=high(screen(q));float over=h-q.z;if(over>.08&&over<3.2)shade*=.55;}lit*=shade;}
    if(water){vec3 H=normalize(D+V);shine+=c*pow(max(0.,dot(N,H)),70.)*20.*max(1.,r2*.16);lit*=.25;}
    sum+=c*lit;
  }
  vec3 base=pow(texture(albedo,vec2(uv.x,uv.y)).rgb,vec3(2.2));o=vec4(sqrt(clamp((base*sum+shine)/4.,0.,1.)),1);
}`;
const BOUNCE = `${HEAD}uniform sampler2D lit,albedo;void main(){
  vec3 a=texture(lit,uv).rgb;a*=a*4.;vec3 b=vec3(0);for(int i=3;i<8;i++){vec3 c=textureLod(lit,uv,float(i)).rgb;b+=c*c*4.*(i>5?1.4:1.);}
  vec3 base=pow(texture(albedo,uv).rgb,vec3(2.2));vec3 c=a+base*b*1.5;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));o=vec4(c,max(c.r,max(c.g,c.b)));}`;

export default function Light({ lights }) {
  const canvas = useRef(null), source = useRef(lights);
  source.current = lights;
  useEffect(() => {
    // 어두운 곳은 투명하게 내보낸다. 겹침 효과(mix-blend-mode)에 맡기면 WebKit에서 동네가 까맣게 덮인다
    const c = canvas.current, gl = c.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) return; // 그래픽 가속이 없으면 미리 그린 조명만 보인다
    const program = (frag) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null; };
    const first = program(DIRECT), second = program(BOUNCE);
    if (!first || !second) return;
    const small = matchMedia('(max-width: 700px)').matches, W = small ? 640 : 1120, H = Math.round(W * VH / VW), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    c.width = W; c.height = H;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const texture = (min) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const target = texture(gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const buffer = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
    const load = (src) => new Promise((done, fail) => { const im = new Image(); im.onload = () => { const t = texture(gl.LINEAR); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); done(t); }; im.onerror = fail; im.src = src; });
    const u = (p) => new Proxy({}, { get: (_, k) => gl.getUniformLocation(p, k) }), a = u(first), b = u(second);
    const names = Object.fromEntries(['shape', 'albedo', 'at', 'dir', 'tan_', 'ratio', 'tall', 'time', 'n', 'pos', 'col'].map((k) => [k, a[k]])), names2 = { lit: b.lit, albedo: b.albedo };
    let id = 0, dead = false, last = 0, pointer = null;
    const svg = c.parentElement;
    const move = (e) => { if (e.pointerType !== 'mouse') return; const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; pointer = x > 0 && x < 1 && y > 0 && y < 1 ? { x: VX + x * VW, y: VY + y * VH } : null; };
    const leave = () => { pointer = null; };
    svg.addEventListener('pointermove', move); svg.addEventListener('pointerleave', leave);
    const fit = () => { const w = svg.clientWidth, h = svg.clientHeight, s = Math.min(w / FW, h / FH); Object.assign(c.style, { width: `${VW * s}px`, height: `${VH * s}px`, left: `${(w - FW * s) / 2 + (VX - FX) * s}px`, top: `${(h - FH * s) / 2 + (VY - FY) * s}px` }); };
    const watch = new ResizeObserver(fit); watch.observe(svg); fit();
    Promise.all([load('/district/shape.webp'), load('/district/albedo.webp')]).then(([shape, albedo]) => {
      if (dead) return;
      const draw = (now) => {
        id = still ? 0 : requestAnimationFrame(draw);
        if (now - last < 30) return; // 1초에 서른 번이면 넉넉하다
        last = now;
        const list = source.current(now / 1000); if (pointer) list.unshift({ at: ground(l, pointer, 0.9), rgb: [2.6, 2.2, 1.6], reach: 5 });
        const used = list.slice(0, MAX), pos = new Float32Array(MAX * 4), col = new Float32Array(MAX * 3);
        used.forEach((v, i) => { pos.set([...v.at, v.reach], i * 4); col.set(v.rgb, i * 3); });
        gl.viewport(0, 0, W, H); gl.useProgram(first); gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shape); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, albedo);
        gl.uniform1i(names.shape, 0); gl.uniform1i(names.albedo, 1); gl.uniform3fv(names.at, l.at); gl.uniform2f(names.dir, Math.cos(l.pitch), Math.sin(l.pitch)); gl.uniform1f(names.tan_, l.tan); gl.uniform1f(names.ratio, VH / VW); gl.uniform1f(names.tall, l.tall); gl.uniform1f(names.time, now / 1000); gl.uniform1i(names.n, used.length); gl.uniform4fv(names.pos, pos); gl.uniform3fv(names.col, col);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.useProgram(second); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, target); gl.generateMipmap(gl.TEXTURE_2D); gl.uniform1i(names2.lit, 0); gl.uniform1i(names2.albedo, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
        c.classList.add('on');
      };
      draw(performance.now() + 100);
    }).catch(() => {});
    return () => { dead = true; cancelAnimationFrame(id); watch.disconnect(); svg.removeEventListener('pointermove', move); svg.removeEventListener('pointerleave', leave); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
  }, []);
  return <canvas ref={canvas} className="light" aria-hidden="true" />;
}
