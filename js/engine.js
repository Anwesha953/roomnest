// RoomNest 3D engine v2 — photo-style hostel rooms
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { PRODUCTS, ROOMS } from '../data.js';

const P = Math.PI;
let _seed = 7;
const rnd = () => { _seed = (_seed + 0x6D2B79F5) | 0; let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();

/* =================== textures =================== */
function ctex(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const rep = (t, x, y = x) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
function pixels(w, h, f) { return (x) => { const d = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = Math.max(0, Math.min(255, f(i, j) * 255)); const k = (j * w + i) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = 255; } x.putImageData(d, 0, 0); }; }
function lowNoise(n) { const g = []; for (let i = 0; i < n * n; i++) g.push(rnd()); return (u, v) => { u = (u % 1 + 1) % 1 * n; v = (v % 1 + 1) % 1 * n; const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0; const s = (a, b) => g[((b % n) * n) + (a % n)]; const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return (s(x0, y0) * (1 - sx) + s(x0 + 1, y0) * sx) * (1 - sy) + (s(x0, y0 + 1) * (1 - sx) + s(x0 + 1, y0 + 1) * sx) * sy; }; }
const TX = {};
const MAKE = {
  weave: () => ctex(256, 256, pixels(256, 256, (i, j) => { const a = ((i >> 2) + (j >> 2)) & 1; const v = a ? Math.sin(((j % 4) + .5) / 4 * P) : Math.sin(((i % 4) + .5) / 4 * P); return .3 + .5 * v + (rnd() - .5) * .3; }), { srgb: false }),
  grain: () => { const n = lowNoise(16); return ctex(256, 256, pixels(256, 256, (i, j) => .5 + (rnd() - .5) * .5 + (n(i / 256, j / 256) - .5) * .4), { srgb: false }); },
  paint: () => { const n = lowNoise(24), m = lowNoise(6); return ctex(512, 512, pixels(512, 512, (i, j) => .5 + (n(i / 512, j / 512) - .5) * .35 + (m(i / 512, j / 512) - .5) * .3 + (rnd() - .5) * .08), { srgb: false }); },
  fur: () => { const n = lowNoise(28), m = lowNoise(9); return ctex(512, 512, pixels(512, 512, (i, j) => { const c = Math.min(1, n(i / 512, j / 512) * .75 + m(i / 512, j / 512) * .45); return Math.pow(rnd(), .8) * (.12 + .88 * Math.pow(c, 1.6)); }), { srgb: false }); },
  boucle: () => ctex(256, 256, (x, w, h) => { x.fillStyle = '#555'; x.fillRect(0, 0, w, h); for (let k = 0; k < 1400; k++) { const cx = rnd() * w, cy = rnd() * h, r = rr(2, 5); const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(85,85,85,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); } }, { srgb: false }),
  knit: () => ctex(256, 256, (x, w, h) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); for (let cy = 0; cy < h + 32; cy += 28) for (let cx = 16; cx < w + 32; cx += 32) for (const s of [-1, 1]) { x.save(); x.translate(cx + s * 7, cy); x.rotate(s * .5); x.scale(1, 1.9); const g = x.createRadialGradient(0, 0, 0, 0, 0, 8); g.addColorStop(0, '#fff'); g.addColorStop(.7, '#888'); g.addColorStop(1, '#000'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 8, 0, 7); x.fill(); x.restore(); } }, { srgb: false }),
  weaveBasket: () => ctex(256, 256, (x, w, h) => { x.fillStyle = '#b48a5e'; x.fillRect(0, 0, w, h); for (let j = 0; j < h; j += 16) for (let i = 0; i < w; i += 16) { const odd = ((i + j) / 16) & 1; const g = odd ? x.createLinearGradient(i, j, i + 16, j) : x.createLinearGradient(i, j, i, j + 16); g.addColorStop(0, '#8d6a45'); g.addColorStop(.5, odd ? '#d8b68a' : '#cfa877'); g.addColorStop(1, '#8d6a45'); x.fillStyle = g; x.fillRect(i + 1, j + 1, 14, 14); } }),
};
const tx = (n) => TX[n] || (TX[n] = MAKE[n]());

const FT = {};
function floorTex(color) { return FT[color] || (FT[color] = floorTex0(color)); }
function floorTex0(color) {
  const base = new THREE.Color(color); const n = lowNoise(10), m = lowNoise(3);
  const map = ctex(512, 512, (x, w, h) => {
    const d = x.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = i / w, v = j / h; let k = 1 + (n(u * 2, v * 2) - .5) * .06 + (m(u, v) - .5) * .05;
      const vein = Math.abs(Math.sin((u * 3.1 + v * 1.3 + n(u, v) * 1.8) * 6.0)); if (vein < .03) k -= .05 * (1 - vein / .03);
      const gx = (i % 256), gy = (j % 256); if (gx < 2 || gy < 2) k = .78;
      const o = (j * w + i) * 4; d.data[o] = Math.min(255, base.r * 255 * k); d.data[o + 1] = Math.min(255, base.g * 255 * k); d.data[o + 2] = Math.min(255, base.b * 255 * k); d.data[o + 3] = 255;
    }
    x.putImageData(d, 0, 0);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/* =================== materials =================== */
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? .6, metalness: o.m ?? 0, side: o.side ?? THREE.FrontSide, transparent: !!o.t, opacity: o.op ?? 1, map: o.map ?? null, envMapIntensity: o.env ?? 1 });
const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: o.r ?? .5, metalness: o.m ?? 0, clearcoat: o.cc ?? 0, clearcoatRoughness: o.ccr ?? .1, side: o.side ?? THREE.FrontSide, transparent: !!o.t, opacity: o.op ?? 1, map: o.map ?? null });
function fabric(color, { bump = 'weave', bs = 1, rp = 6, sheen = 1, rough = .92, side = THREE.FrontSide, t = false, op = 1, map = null } = {}) {
  const c = new THREE.Color(color);
  const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: rough, sheen, sheenRoughness: .5, sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), .45), side, transparent: t, opacity: op, map });
  if (bump) { m.bumpMap = rep(tx(bump), rp); m.bumpScale = bs; }
  return m;
}

/* build context: lamps & emissive materials collected per item */
let BC = null;
function emis(color, cozy, day = 0, o = {}) { const m = std(o.base ?? color, { r: o.r ?? .5, t: o.t, op: o.op }); m.emissive = new THREE.Color(color); m.emissiveIntensity = day; BC.emis.push({ m, cozy, day }); return m; }
function lamp(color, cozy, dist, x, y, z, parent, shadow = false) { const l = new THREE.PointLight(color, 0, dist, 2); l.position.set(x, y, z); parent.add(l); BC.lights.push({ l, cozy, shadow }); return l; }

/* =================== geometry =================== */
const mesh = (g, m) => new THREE.Mesh(g, m);
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const rbox = (w, h, d, r, m, s = 3) => mesh(new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001)), m);
const cyl = (a, b, h, m, s = 32) => mesh(new THREE.CylinderGeometry(a, b, h, s), m);
const sph = (r, m, a = 32, b = 20) => mesh(new THREE.SphereGeometry(r, a, b), m);

function pillowGeo(w, h, t, seg = 26) {
  const g = new THREE.BoxGeometry(w, h, t, seg, seg, 5); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const nx = x / (w / 2), ny = y / (h / 2);
    const f = Math.max(0, (1 - nx ** 4) * (1 - ny ** 4));
    z *= .1 + .9 * Math.pow(f, .5);
    x *= 1 - .06 * (1 - ny * ny); y *= 1 - .06 * (1 - nx * nx);
    z += Math.sign(z) * .005 * Math.sin(nx * 7 + ny * 3) * Math.sin(ny * 5) * f;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
}
function puffy(shape, { depth = .03, bevel = .05, dome = .6, curve = 40 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .85, bevelSegments: 10, curveSegments: curve });
  g.center(); g.computeBoundingBox(); const b = g.boundingBox; const hx = (b.max.x - b.min.x) / 2, hy = (b.max.y - b.min.y) / 2;
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const r2 = Math.min(1, (x / hx) ** 2 + (y / hy) ** 2); p.setZ(i, p.getZ(i) * (1 + dome * (1 - r2))); }
  g.computeVertexNormals(); return g;
}
function heartShape(s) { const h = new THREE.Shape(); h.moveTo(0, -.9 * s); h.bezierCurveTo(-.35 * s, -.55 * s, -1.0 * s, -.2 * s, -.95 * s, .3 * s); h.bezierCurveTo(-.9 * s, .85 * s, -.2 * s, .95 * s, 0, .45 * s); h.bezierCurveTo(.2 * s, .95 * s, .9 * s, .85 * s, .95 * s, .3 * s); h.bezierCurveTo(1.0 * s, -.2 * s, .35 * s, -.55 * s, 0, -.9 * s); return h; }
function crescent(R) { const s = new THREE.Shape(); s.absarc(0, 0, R, 70 / 180 * P, 290 / 180 * P, false); s.absarc(.35 * R, 0, .94 * R, 270 / 180 * P, 90 / 180 * P, true); return s; }
function roundRect(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }

// blanket draped over a bed (local bed coords)
function drapeGeo({ hw, hl, top, w, z0, z1, r = .05, su = 96, sv = 80, wr = .008, quilt = null, flare = .05, foot = true }) {
  const L = z1 - z0; const g = new THREE.PlaneGeometry(w, L, su, sv); g.rotateX(-P / 2);
  const p = g.attributes.position, arc = r * P / 2; const hang = new Float32Array(p.count);
  const fold = (a, e) => { if (a <= e) return [a, 0, 0]; const d = a - e; if (d < arc) { const t = d / r; return [e + r * Math.sin(t), r * (1 - Math.cos(t)), t / (P / 2)]; } const k = d - arc; return [e + r + k * flare, r + k, 1]; };
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getZ(i) + (z0 + z1) / 2;
    const [ox, dx, hx] = fold(Math.abs(u), hw); let x = Math.sign(u) * ox, z = v, dz = 0, hz = 0;
    if (foot && v > hl) { const f = fold(v, hl); z = f[0]; dz = f[1]; hz = f[2]; }
    let y = top - dx - dz;
    y += wr * Math.sin(u * 11.3 + v * 3.7) * Math.sin(v * 8.1 - u * 5.3) * (1 - Math.max(hx, hz) * .7);
    x += Math.sign(u) * hx * .016 * Math.sin(v * 21 + u * 4);
    z += hz * .016 * Math.sin(u * 21);
    p.setXYZ(i, x, Math.max(.015, y), z); hang[i] = Math.max(hx, hz);
  }
  g.computeVertexNormals();
  if (quilt) {
    const n = g.attributes.normal, uv = g.attributes.uv; const sx = w / Math.max(1, Math.round(w / quilt.s)), sz = L / Math.max(1, Math.round(L / quilt.s));
    for (let i = 0; i < p.count; i++) { const U = uv.getX(i) * w, Vv = uv.getY(i) * L; const q = Math.pow(Math.abs(Math.sin(P * U / sx) * Math.sin(P * Vv / sz)), .45) * quilt.h * (1 - .6 * hang[i]); p.setXYZ(i, p.getX(i) + n.getX(i) * q, p.getY(i) + n.getY(i) * q, p.getZ(i) + n.getZ(i) * q); }
    g.computeVertexNormals();
  }
  return g;
}
// cloth hung over a horizontal bar along x at the origin
function hangGeo(w, front, back, r = .02) {
  const g = new THREE.PlaneGeometry(w, front + back, 40, 60); const p = g.attributes.position; const arc = r * P / 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i); const s = p.getY(i) + (back - front) / 2; let y, z;
    if (Math.abs(s) <= arc) { z = r * Math.sin(s / r); y = r * Math.cos(s / r); } else { const k = Math.abs(s) - arc; z = Math.sign(s) * (r + k * .06); y = -k; }
    z += Math.sign(s) * .014 * Math.sin(x * 26) * Math.min(1, Math.max(0, -y) / .1);
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
}

/* fluffy fur via shell layers */
function furry(m, { color, len = .015, layers = 10, rp = 20, grav = .3, dark = .45 }) {
  const col = new THREE.Color(color); const t = rep(tx('fur'), rp);
  m.material = m.material || fabric(col); m.material.color = col.clone().multiplyScalar(dark + .1);
  for (let i = 1; i <= layers; i++) {
    const f = i / layers;
    const mt = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(dark + (1 - dark) * Math.pow(f, .6)), roughness: 1, alphaMap: t, alphaTest: .06 + f * .86, side: THREE.DoubleSide });
    const off = { value: f * len }, gv = { value: grav * f * f * len };
    mt.onBeforeCompile = (s) => { s.uniforms.uOff = off; s.uniforms.uGrav = gv; s.vertexShader = 'uniform float uOff; uniform float uGrav;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += objectNormal * uOff; transformed.y -= uGrav;'); };
    mt.customProgramCacheKey = () => 'fur';
    const sh = new THREE.Mesh(m.geometry, mt); sh.raycast = () => {}; sh.castShadow = false; sh.receiveShadow = true; sh.userData.shell = true; m.add(sh);
  }
  return m;
}

/* =================== art for posters, photos =================== */
const ART = {
  bow(x, w, h) { x.fillStyle = '#fbeef1'; x.fillRect(0, 0, w, h); x.fillStyle = '#eea6bb'; x.beginPath(); x.ellipse(w * .33, h * .42, w * .2, h * .11, -.5, 0, 7); x.ellipse(w * .67, h * .42, w * .2, h * .11, .5, 0, 7); x.fill(); x.fillRect(w * .44, h * .38, w * .12, h * .09); x.beginPath(); x.moveTo(w * .46, h * .46); x.lineTo(w * .32, h * .75); x.lineTo(w * .42, h * .72); x.lineTo(w * .5, h * .47); x.lineTo(w * .58, h * .72); x.lineTo(w * .68, h * .75); x.lineTo(w * .54, h * .46); x.fill(); x.fillStyle = '#c98799'; x.font = `italic ${w * .07}px Georgia`; x.textAlign = 'center'; x.fillText('pretty little things', w / 2, h * .9); },
  flowers(x, w, h) { x.fillStyle = '#f6ede4'; x.fillRect(0, 0, w, h); const c = ['#f2b8c6', '#e9c9e6', '#f7d9a8', '#f4c4b0']; for (let k = 0; k < 7; k++) { const cx = w * rr(.2, .8), cy = h * (.12 + .11 * k), R = w * rr(.05, .08); x.fillStyle = c[k % 4]; for (let i = 0; i < 6; i++) { const a = i / 6 * P * 2; x.beginPath(); x.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, R * .75, 0, 7); x.fill(); } x.fillStyle = '#f2cf6b'; x.beginPath(); x.arc(cx, cy, R * .5, 0, 7); x.fill(); } },
  softdays(x, w, h) { x.fillStyle = '#f8d9e0'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = `italic ${w * .16}px Georgia`; x.textAlign = 'center'; x.fillText('soft', w / 2, h * .5); x.fillText('days', w / 2, h * .66); x.fillStyle = '#e58fa9'; const cx = w / 2, cy = h * .25, s = w * .1; x.beginPath(); x.moveTo(cx, cy + s); x.bezierCurveTo(cx - 2 * s, cy - .4 * s, cx - .8 * s, cy - 1.7 * s, cx, cy - .6 * s); x.bezierCurveTo(cx + .8 * s, cy - 1.7 * s, cx + 2 * s, cy - .4 * s, cx, cy + s); x.fill(); },
  saturn(x, w, h) { x.fillStyle = '#0b1029'; x.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,255,255,${rnd()})`; x.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); } const g = x.createRadialGradient(w * .42, h * .4, 5, w * .5, h * .46, w * .3); g.addColorStop(0, '#f6d7a0'); g.addColorStop(1, '#9c5a38'); x.fillStyle = g; x.beginPath(); x.arc(w * .5, h * .46, w * .26, 0, 7); x.fill(); x.strokeStyle = '#eadbc0'; x.lineWidth = w * .02; x.beginPath(); x.ellipse(w * .5, h * .46, w * .44, h * .07, -.3, 0, 7); x.stroke(); x.fillStyle = '#cfd8ff'; x.font = `${w * .07}px Georgia`; x.textAlign = 'center'; x.fillText('S A T U R N', w / 2, h * .9); },
  orion(x, w, h) { x.fillStyle = '#121838'; x.fillRect(0, 0, w, h); const p = [[.2, .3], [.35, .22], [.5, .35], [.62, .28], [.78, .4], [.55, .6], [.35, .7]]; x.strokeStyle = 'rgba(200,210,255,.7)'; x.lineWidth = 2; x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a * w, b * h) : x.moveTo(a * w, b * h)); x.stroke(); x.fillStyle = '#fff'; p.forEach(([a, b]) => { x.beginPath(); x.arc(a * w, b * h, w * .018, 0, 7); x.fill(); }); x.fillStyle = '#cdd6ff'; x.font = `${w * .08}px Georgia`; x.textAlign = 'center'; x.fillText('ORION', w / 2, h * .9); },
  moons(x, w, h) { x.fillStyle = '#0e1430'; x.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { const cy = h * (.14 + i * .17), R = w * .11; x.fillStyle = '#ece5d2'; x.beginPath(); x.arc(w / 2, cy, R, 0, 7); x.fill(); x.fillStyle = '#0e1430'; x.beginPath(); x.arc(w / 2 + (i - 2) * R * .7, cy, R, 0, 7); x.fill(); } },
  face(x, w, h) { x.fillStyle = '#f2efe8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#151515'; x.lineWidth = w * .012; x.beginPath(); x.moveTo(w * .3, h * .2); x.bezierCurveTo(w * .7, h * .15, w * .75, h * .5, w * .55, h * .55); x.bezierCurveTo(w * .7, h * .6, w * .6, h * .75, w * .4, h * .8); x.moveTo(w * .48, h * .38); x.lineTo(w * .56, h * .38); x.stroke(); },
  arch(x, w, h) { x.fillStyle = '#e8e2d7'; x.fillRect(0, 0, w, h); x.fillStyle = '#1a1a1a'; x.beginPath(); x.arc(w / 2, h * .5, w * .3, P, 0); x.lineTo(w * .8, h * .85); x.lineTo(w * .2, h * .85); x.fill(); x.fillStyle = '#d9a35f'; x.beginPath(); x.arc(w * .68, h * .3, w * .06, 0, 7); x.fill(); },
  stay(x, w, h) { x.fillStyle = '#161616'; x.fillRect(0, 0, w, h); x.fillStyle = '#eee9df'; x.font = `600 ${w * .12}px Helvetica, Arial`; x.textAlign = 'center'; x.fillText('STAY', w / 2, h * .42); x.fillText('FOCUSED', w / 2, h * .56); x.fillRect(w * .35, h * .64, w * .3, 2); },
  photo(x, w, h) { const pal = [['#f7c6d0', '#fbe3c7'], ['#cfe0f2', '#f2e6d8'], ['#d9e7cf', '#f6efe1'], ['#e8d3ef', '#fde4e8'], ['#f3d9b8', '#e9c6c6']][Math.floor(rnd() * 5)]; const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.arc(w * rr(.3, .7), h * rr(.3, .6), w * rr(.12, .25), 0, 7); x.fill(); },
  screen(x, w, h) { x.fillStyle = '#1e1f26'; x.fillRect(0, 0, w, h); const c = ['#c792ea', '#82aaff', '#c3e88d', '#f78c6c', '#89ddff']; for (let i = 0; i < 18; i++) { x.fillStyle = c[i % 5]; x.fillRect(w * .08 + (i % 3) * 8, h * .08 + i * h * .045, w * rr(.15, .6), h * .018); } },
  sky(x, w, h) { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9cc7f2'); g.addColorStop(.6, '#dcebf7'); g.addColorStop(1, '#f2efe6'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { x.fillStyle = `rgba(${150 + rnd() * 40},${150 + rnd() * 30},${140 + rnd() * 30},1)`; const bw = rr(40, 110), bh = rr(60, 200), bx = rr(-20, w); x.fillRect(bx, h - bh, bw, bh); x.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 6; k++) x.fillRect(bx + 6 + (k % 3) * bw / 3.2, h - bh + 12 + Math.floor(k / 3) * 26, 10, 14); } x.fillStyle = '#7d9b6c'; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(rr(0, w), h - rr(0, 30), rr(20, 45), 0, 7); x.fill(); } },
  night(x, w, h) { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b1230'); g.addColorStop(1, '#2a2a4a'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { x.fillStyle = '#10121f'; const bw = rr(40, 110), bh = rr(60, 200), bx = rr(-20, w); x.fillRect(bx, h - bh, bw, bh); for (let k = 0; k < 6; k++) if (rnd() < .5) { x.fillStyle = rnd() < .5 ? '#ffd38a' : '#cfe3ff'; x.fillRect(bx + 6 + (k % 3) * bw / 3.2, h - bh + 12 + Math.floor(k / 3) * 26, 10, 14); } } x.fillStyle = '#ffffff'; for (let i = 0; i < 40; i++) x.fillRect(rnd() * w, rnd() * h * .5, 1.2, 1.2); },
  nebula(x, w, h) {
    const layer = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter'; draw(g, n); return c; };
    const cols = ['#11d9c0', '#1fbf5a', '#2e6bff', '#7a3cff', '#ff3fae', '#18a0ff', '#36e28a', '#00c8ff'];
    const blobs = (g, n, k, r0, r1, a) => { for (let i = 0; i < k; i++) { const cx = rr(.05, .95) * n, cy = rr(.05, .95) * n, R = rr(r0, r1) * n; const c = cols[Math.floor(rnd() * cols.length)]; const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R); gr.addColorStop(0, c + a); gr.addColorStop(1, c + '00'); g.fillStyle = gr; g.save(); g.translate(cx, cy); g.rotate(rr(0, 3)); g.scale(1, rr(.35, 1)); g.translate(-cx, -cy); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.restore(); } };
    const big = layer(64, (g, n) => blobs(g, n, 26, .15, .4, '70'));
    const mid = layer(160, (g, n) => { blobs(g, n, 70, .04, .14, 'a0'); for (let i = 0; i < 30; i++) { g.strokeStyle = cols[i % cols.length] + '90'; g.lineWidth = rr(1.5, 5); g.beginPath(); let px = rr(0, n), py = rr(0, n); g.moveTo(px, py); for (let k = 0; k < 4; k++) { px += rr(-40, 40); py += rr(-40, 40); g.quadraticCurveTo(px + rr(-25, 25), py + rr(-25, 25), px, py); } g.stroke(); } });
    const dust = layer(96, (g, n) => { g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(255,255,255,0)'; g.clearRect(0, 0, n, n); for (let i = 0; i < 18; i++) { g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = rr(2, 6); g.beginPath(); let px = rr(0, n), py = rr(0, n); g.moveTo(px, py); for (let k = 0; k < 3; k++) { px += rr(-30, 30); py += rr(-30, 30); g.quadraticCurveTo(px + rr(-20, 20), py + rr(-20, 20), px, py); } g.stroke(); } });
    x.imageSmoothingEnabled = true; x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter'; x.drawImage(big, 0, 0, w, h); x.drawImage(mid, 0, 0, w, h); x.drawImage(mid, 0, 0, w, h);
    x.globalCompositeOperation = 'source-over'; x.drawImage(dust, 0, 0, w, h);
    for (let i = 0; i < 900; i++) { const g = rnd() < .6; x.fillStyle = g ? '#7dff72' : (rnd() < .5 ? '#ffffff' : '#bfe9ff'); const s = rr(1.2, g ? 3.2 : 2); x.beginPath(); x.arc(rnd() * w, rnd() * h, s, 0, 7); x.fill(); }
    const v = x.createRadialGradient(w / 2, h / 2, w * .32, w / 2, h / 2, w * .5); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = v; x.fillRect(0, 0, w, h);
  },
};
const art = (name, w = 256, h = 256) => ctex(w, h, ART[name]);

/* =================== astronaut =================== */
function astroBody(s = 1, visorMat) {
  const g = new THREE.Group(); const suit = phys('#f2f2f0', { r: .45, cc: .4 }); const grey = std('#9a9ca2', { r: .5 });
  const cap = (r, l) => mesh(new THREE.CapsuleGeometry(r * s, l * s, 6, 16), suit);
  const torso = cap(.034, .045); torso.position.y = .118 * s; torso.scale.set(1.15, 1, .9); g.add(torso);
  const pack = rbox(.06 * s, .07 * s, .03 * s, .01 * s, suit); pack.position.set(0, .125 * s, -.035 * s); g.add(pack);
  for (const k of [-1, 1]) {
    const leg = cap(.016, .045); leg.position.set(k * .018 * s, .045 * s, 0); g.add(leg);
    const boot = rbox(.026 * s, .016 * s, .036 * s, .006 * s, grey); boot.position.set(k * .018 * s, .008 * s, .005 * s); g.add(boot);
    const arm = cap(.013, .05); arm.position.set(k * .05 * s, .125 * s, .004 * s); arm.rotation.z = k * .35; g.add(arm);
    const glove = sph(.014 * s, grey, 12, 10); glove.position.set(k * .062 * s, .088 * s, .006 * s); g.add(glove);
  }
  const head = new THREE.Group(); head.position.y = .19 * s; g.add(head);
  const helm = sph(.045 * s, suit, 40, 28); head.add(helm);
  const visor = mesh(new THREE.SphereGeometry(.039 * s, 40, 24, -P * .32, P * .64, P * .25, P * .42), visorMat || phys('#0d0f14', { r: .05, m: .3, cc: 1 }));
  visor.position.z = .012 * s; visor.rotation.y = P / 2; head.add(visor);
  const rim = mesh(new THREE.TorusGeometry(.03 * s, .006 * s, 10, 30), grey); rim.position.y = -.035 * s; rim.rotation.x = P / 2; head.add(rim);
  g.userData.head = head; g.userData.visor = visor; return g;
}

/* =================== product builders =================== */
const IT = {
  clipLights() {
    const g = new THREE.Group(); const pts = []; for (let i = 0; i <= 50; i++) { const t = i / 50; pts.push(new THREE.Vector3((t - .5) * 1.45, -Math.sin(t * P) * .16 + Math.sin(t * P * 3) * .02, .02)); }
    const c = new THREE.CatmullRomCurve3(pts); g.add(mesh(new THREE.TubeGeometry(c, 80, .0025, 6), std('#5b4b38')));
    const bm = emis('#ffcf87', 2.6, .0, { base: '#fff6e0', r: .3 });
    for (let i = 0; i < 20; i++) { const b = sph(.011, bm, 12, 8); b.position.copy(c.getPoint((i + .5) / 20)); b.position.y -= .012; b.scale.y = 1.4; g.add(b); }
    for (let i = 0; i < 7; i++) { const p = c.getPoint(.07 + i * .143); const ph = new THREE.Group(); ph.add(at(rbox(.088, .106, .003, .001, std('#fbfaf7', { r: .7 })), 0, 0, 0)); ph.add(at(mesh(new THREE.PlaneGeometry(.076, .072), std('#fff', { map: art('photo', 128, 128), r: .5 })), 0, .01, .0018)); ph.add(at(rbox(.009, .024, .008, .002, std('#c9a47a')), 0, .055, .004)); ph.position.set(p.x, p.y - .065, .012); ph.rotation.z = rr(-.12, .12); g.add(ph); }
    lamp('#ffb468', .9, 2.4, -.4, -.2, .55, g); lamp('#ffb468', .9, 2.4, .4, -.2, .55, g); return g;
  },
  curtainLights(ctx) {
    const g = new THREE.Group(); const w = ctx.win.w + .2, top = ctx.win.y1 + .1, bot = ctx.win.y0 + .05; const bm = emis('#ffd08a', 3, 0, { base: '#fff4dc', r: .3 });
    const n = 12, geo = new THREE.SphereGeometry(.007, 8, 6); const count = n * 14; const inst = new THREE.InstancedMesh(geo, bm, count); const m4 = new THREE.Matrix4(); let k = 0;
    const wire = std('#d6d0c4');
    for (let s = 0; s < n; s++) { const x = -w / 2 + (s + .5) * w / n; const len = (top - bot) * rr(.75, 1); g.add(at(cyl(.0012, .0012, len, wire, 4), x, top - len / 2, .14)); for (let i = 0; i < 14; i++) { m4.makeTranslation(x, top - (i + .5) * len / 14, .14); inst.setMatrixAt(k++, m4); } }
    inst.castShadow = false; g.add(inst); lamp('#ffbe73', 1.2, 2.4, -.35, (top + bot) / 2, .45, g); lamp('#ffbe73', 1.2, 2.4, .35, (top + bot) / 2, .45, g); g.userData.noShadow = true; return g;
  },
  heartCushion() { const m = mesh(puffy(heartShape(.19), { depth: .03, bevel: .055, dome: .7 }), fabric(PRODUCTS.heartCushion.color)); furry(m, { color: PRODUCTS.heartCushion.color, len: .016, layers: 12, rp: 3, grav: .2 }); m.position.y = .17; const g = new THREE.Group(); g.add(m); return g; },
  flowerCushion() {
    const g = new THREE.Group(); const wh = fabric('#fbf7f3', { bump: 'boucle', bs: 2, rp: 3 }); const pk = fabric('#f2a6bb', { bump: 'boucle', bs: 2, rp: 2 });
    const petal = puffy((() => { const s = new THREE.Shape(); s.absarc(0, 0, .075, 0, P * 2); return s; })(), { depth: .02, bevel: .04, dome: .5 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * P * 2; const p = mesh(petal, wh); p.position.set(Math.cos(a) * .1, Math.sin(a) * .1, 0); g.add(p); }
    const c = mesh(puffy((() => { const s = new THREE.Shape(); s.absarc(0, 0, .07, 0, P * 2); return s; })(), { depth: .02, bevel: .045, dome: .6 }), pk); c.position.z = .035; g.add(c);
    const w = new THREE.Group(); g.position.y = .18; w.add(g); return w;
  },
  bunnyPlush() {
    const g = new THREE.Group(); const col = '#fbf6f1'; const base = (geo) => mesh(geo, fabric(col));
    const body = base(new THREE.SphereGeometry(.09, 32, 24)); body.scale.set(1, 1.05, .9); body.position.y = .085; furry(body, { color: col, len: .009, layers: 9, rp: 3, grav: .2, dark: .7 }); g.add(body);
    const head = base(new THREE.SphereGeometry(.072, 32, 24)); head.scale.set(1.1, .95, 1); head.position.set(0, .2, .01); furry(head, { color: col, len: .009, layers: 9, rp: 3, grav: .2, dark: .7 }); g.add(head);
    for (const k of [-1, 1]) {
      const ear = base(new THREE.CapsuleGeometry(.022, .1, 6, 16)); ear.position.set(k * .035, .3, -.005); ear.rotation.z = -k * .25; ear.rotation.x = -.2; ear.scale.z = .55; furry(ear, { color: col, len: .006, layers: 6, rp: 2 }); g.add(ear);
      const inner = mesh(new THREE.CapsuleGeometry(.012, .07, 4, 12), fabric('#f4b9c8')); inner.position.set(k * .035, .3, .008); inner.rotation.copy(ear.rotation); inner.scale.z = .3; g.add(inner);
      const eye = sph(.009, phys('#1a1514', { r: .1, cc: 1 }), 12, 10); eye.position.set(k * .026, .21, .072); g.add(eye);
      const cheek = sph(.012, fabric('#f6b3c4'), 12, 8); cheek.position.set(k * .045, .188, .064); cheek.scale.z = .3; g.add(cheek);
      const foot = base(new THREE.SphereGeometry(.035, 20, 14)); foot.scale.set(.8, .6, 1.2); foot.position.set(k * .045, .02, .06); furry(foot, { color: col, len: .006, layers: 6, rp: 2 }); g.add(foot);
    }
    const nose = sph(.007, fabric('#e98fa6'), 10, 8); nose.position.set(0, .195, .08); g.add(nose); return g;
  },
  moonCushion() { const c = PRODUCTS.moonCushion.color; const m = mesh(puffy(crescent(.19), { depth: .03, bevel: .05, dome: .45 }), fabric(c, { sheen: 1, rough: .7, bump: 'grain', bs: .5, rp: 2 })); m.position.y = .2; m.rotation.z = .5; const g = new THREE.Group(); g.add(m); return g; },
  furCushionGrey() { const c = PRODUCTS.furCushionGrey.color; const m = mesh(pillowGeo(.42, .42, .15), fabric(c)); furry(m, { color: c, len: .022, layers: 14, rp: 4, grav: .35, dark: .4 }); m.position.y = .21; const g = new THREE.Group(); g.add(m); return g; },
  boucleCushion() { const c = PRODUCTS.boucleCushion.color; const m = mesh(pillowGeo(.42, .42, .15), fabric(c, { bump: 'boucle', bs: 3, rp: 3 })); furry(m, { color: c, len: .005, layers: 6, rp: 6, grav: 0, dark: .7 }); m.position.y = .21; const g = new THREE.Group(); g.add(m); return g; },
  shagRugCream() { return shagRug('#f4ece0', .92, .62); },
  shagRugGrey() { return shagRug('#8c8a87', .92, .62); },
  roundRugGrey() { const g = new THREE.Group(); const geo = new THREE.CylinderGeometry(.33, .33, .01, 64); const m = mesh(geo, fabric('#56575d')); m.position.y = .005; furry(m, { color: '#5e6067', len: .012, layers: 9, rp: 5, grav: .1, dark: .55 }); g.add(m); return g; },
  juteRug() {
    const map = ctex(512, 512, (x, w, h) => { x.fillStyle = '#c8ad84'; x.fillRect(0, 0, w, h); for (let r = 6; r < 256; r += 7) { x.strokeStyle = (r / 7) & 1 ? '#b0915f' : '#dcc39a'; x.lineWidth = 5; x.beginPath(); x.arc(256, 256, r, 0, 7); x.stroke(); for (let a = 0; a < 6.28; a += 12 / r) { x.strokeStyle = 'rgba(90,60,30,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(256 + Math.cos(a) * (r - 3), 256 + Math.sin(a) * (r - 3)); x.lineTo(256 + Math.cos(a + .05) * (r + 3), 256 + Math.sin(a + .05) * (r + 3)); x.stroke(); } } });
    const m = std('#ffffff', { map, r: .95 }); m.bumpMap = map; m.bumpScale = 3; const g = new THREE.Group(); const r = cyl(.33, .33, .012, m, 72); r.position.y = .006; g.add(r); return g;
  },
  tulipLamp() {
    const g = new THREE.Group(); g.add(at(cyl(.06, .068, .025, phys('#f7e6ea', { r: .3, cc: .6 })), 0, .012, 0));
    const glass = phys('#ffffff', { r: .03, t: true, op: .18, cc: 1 }); glass.depthWrite = false;
    g.add(at(cyl(.052, .052, .16, glass, 40), 0, .105, 0)); g.add(at(mesh(new THREE.SphereGeometry(.052, 40, 16, 0, P * 2, 0, P / 2), glass), 0, .185, 0));
    const stem = std('#9bc29f'); const pm = emis('#ff8fb0', 1.5, .15, { base: '#f8c3d2', r: .5 });
    [[0, .17, 0], [-.022, .13, .012], [.022, .14, -.01]].forEach(([x, y, z]) => { g.add(at(cyl(.003, .003, y - .03, stem, 6), x, (y - .03) / 2 + .025, z)); for (let i = 0; i < 4; i++) { const p = sph(.014, pm, 16, 12); const a = i / 4 * P * 2; p.position.set(x + Math.cos(a) * .008, y, z + Math.sin(a) * .008); p.scale.set(.75, 1.35, .75); g.add(p); } });
    lamp('#ff9cbc', .7, 1.6, 0, .16, .05, g); return g;
  },
  wavyMirror() {
    const g = new THREE.Group(); const mm = std('#e8eef1', { r: .02, m: 1 }); mm.userData.mirror = true; const back = std('#f2c9d4', { r: .5 }); const s = .13;
    const tile = new THREE.Shape(); const N = 48; for (let i = 0; i <= N; i++) { const t = i / N * P * 2; const k = 1 + .07 * Math.sin(t * 8); const x = Math.cos(t), y = Math.sin(t); const sq = Math.max(Math.abs(x), Math.abs(y)); i ? tile.lineTo(x / sq * s / 2 * k, y / sq * s / 2 * k) : tile.moveTo(x / sq * s / 2 * k, y / sq * s / 2 * k); }
    const geo = new THREE.ShapeGeometry(tile, 4);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { const t = mesh(geo, mm); t.position.set((c - 1) * s * 1.02, (r - 1.5) * s * 1.02, .006); g.add(t); const b = mesh(geo, back); b.scale.setScalar(1.06); b.position.set(t.position.x, t.position.y, .003); g.add(b); }
    return g;
  },
  bowPosters() { return posters(['bow', 'flowers', 'softdays'], '#f3e4e7'); },
  planetPosters() { return posters(['saturn', 'orion', 'moons'], '#1b1d26'); },
  monoPosters() { return posters(['face', 'stay', 'arch'], '#141414'); },
  galaxyProjector(ctx) {
    const g = new THREE.Group();
    g.add(at(rbox(.09, .02, .09, .02, std('#26272c', { r: .35, m: .3 })), 0, .01, 0));
    const vm = emis('#5f8bff', 1.4, 0, { base: '#0b0d14', r: .05 });
    const a = astroBody(1.05, vm); a.position.y = .02; g.add(a); a.userData.head.rotation.x = -.55;
    const tex = art('nebula', 1024, 1024);
    const spot = new THREE.SpotLight('#ffffff', 0, 9, 1.15, .5, 0); spot.map = tex; spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.camera.near = 1.0; spot.shadow.bias = -.0005;
    spot.position.set(0, .24, .07); g.add(spot); spot.visible = false; BC.lights.push({ l: spot, cozy: 3.2, shadow: true, keep: true });
    const beamG = new THREE.ConeGeometry(.55, 1.1, 40, 1, true); beamG.translate(0, -.55, 0); beamG.rotateX(P);
    const beamM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uO: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform float uO; varying vec2 vU; void main(){ float y=clamp(vU.y,0.,1.); float a=y*y*y*uO; vec3 c=mix(vec3(.2,.9,.8),vec3(.5,.4,1.),clamp(vU.x,0.,1.)); gl_FragColor=vec4(c*a,a); }' });
    const beam = mesh(beamG, beamM); beam.position.copy(spot.position); g.add(beam); beam.userData.noPick = true;
    BC.emis.push({ m: { set emissiveIntensity(v) { beamM.uniforms.uO.value = v; } }, cozy: .09, day: 0 });
    lamp('#3f7dff', .25, 1.2, 0, .3, .16, g);
    g.userData.onPlaced = (item, scene, room) => { const tgt = new THREE.Object3D(); tgt.position.set(room.W * .1, room.H, -.2); scene.add(tgt); spot.target = tgt; item.updateMatrixWorld(true); const wp = spot.getWorldPosition(new THREE.Vector3()); const d = tgt.position.clone().sub(wp).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); const inv = item.getWorldQuaternion(new THREE.Quaternion()).invert(); beam.quaternion.copy(inv.multiply(q)); beam.userData.tgt = tgt; spot.userData.drift = tgt; };
    return g;
  },
  astronaut() {
    const g = new THREE.Group(); const stone = std('#d9d3c4', { r: .9 }); stone.bumpMap = rep(tx('grain'), 2); stone.bumpScale = 2;
    g.add(at(cyl(.06, .065, .02, std('#2a2a2e', { r: .4 })), 0, .01, 0));
    const moon = mesh(puffy(crescent(.08), { depth: .02, bevel: .015, dome: .2 }), stone); moon.position.set(0, .1, 0); moon.rotation.z = .9; g.add(moon);
    const a = astroBody(.6); a.position.set(.01, .12, .02); a.rotation.z = -.4; a.rotation.y = .3; g.add(a); return g;
  },
  moonLamp() {
    const g = new THREE.Group(); const n = lowNoise(8);
    const map = ctex(512, 256, (x, w, h) => { x.fillStyle = '#e9e3d3'; x.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { const cx = rnd() * w, cy = rnd() * h, r = rr(2, 18); const gg = x.createRadialGradient(cx, cy, r * .3, cx, cy, r); gg.addColorStop(0, 'rgba(140,130,110,.35)'); gg.addColorStop(1, 'rgba(140,130,110,0)'); x.fillStyle = gg; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); } for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(150,145,130,.25)'; x.beginPath(); x.ellipse(rnd() * w, rnd() * h, rr(20, 60), rr(10, 30), rnd() * 3, 0, 7); x.fill(); } });
    const m = emis('#ffdcae', 1.3, 0, { base: '#ffffff', r: .95 }); m.map = map; m.bumpMap = map; m.bumpScale = 2;
    g.add(at(cyl(.035, .045, .025, std('#8a6646', { r: .5 })), 0, .012, 0)); g.add(at(mesh(new THREE.TorusGeometry(.04, .006, 8, 30, P), std('#8a6646')), 0, .06, 0));
    const s = sph(.075, m, 48, 32); s.position.y = .105; s.rotation.y = 1; g.add(s); lamp('#ffd4a0', 2.2, 2.4, 0, .11, .05, g, true); return g;
  },
  glowStars(ctx) {
    const g = new THREE.Group(); const sm = emis('#c9ff8f', 2.2, 0, { base: '#f6f3d8', r: .6 }); const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * P * 2 - P / 2; const r = i % 2 ? .016 : .036; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const geo = new THREE.ShapeGeometry(sh);
    for (let i = 0; i < 70; i++) { const s = mesh(geo, sm); let x, z; do { x = rr(-ctx.W + .15, ctx.W - .15); z = rr(-ctx.D + .15, ctx.D - .15); } while (Math.hypot(x, z) < .5); s.position.set(x, ctx.H - .003, z); s.rotation.x = P / 2; s.rotation.z = rnd() * 6; s.scale.setScalar(rr(.5, 1.4)); g.add(s); }
    const mo = mesh(new THREE.ShapeGeometry(crescent(.09)), sm); mo.position.set(ctx.W * .5, ctx.H - .003, .6); mo.rotation.x = P / 2; g.add(mo); g.userData.noShadow = true; return g;
  },
  blackLamp() {
    const g = new THREE.Group(); const b = phys('#1a1a1c', { r: .35, cc: .5 }); g.add(at(cyl(.055, .06, .02, b), 0, .01, 0)); g.add(at(cyl(.008, .008, .3, b, 12), 0, .17, 0));
    g.add(at(mesh(new THREE.SphereGeometry(.09, 40, 16, 0, P * 2, 0, P / 2), new THREE.MeshPhysicalMaterial({ color: '#1a1a1c', roughness: .35, clearcoat: .5, side: THREE.DoubleSide })), 0, .32, 0));
    const bm = emis('#ffd9a0', 4, 0, { base: '#fff3df', r: .3 }); g.add(at(sph(.025, bm, 16, 12), 0, .31, 0)); lamp('#ffb866', 3.2, 3, 0, .27, 0, g, true); return g;
  },
  laptopStand() {
    const g = new THREE.Group(); const al = phys('#c9cbcf', { r: .28, m: .9 }); const s = rbox(.27, .01, .23, .004, al); s.position.y = .095; s.rotation.x = -.26; g.add(s); g.add(at(rbox(.25, .09, .01, .003, al), 0, .045, -.085));
    const lap = new THREE.Group(); const sp = phys('#a9abb0', { r: .3, m: .85 }); lap.add(rbox(.31, .012, .215, .005, sp)); const scr = new THREE.Group(); scr.add(rbox(.31, .205, .008, .005, sp)); const disp = mesh(new THREE.PlaneGeometry(.29, .18), emis('#ffffff', .9, .9, { base: '#000' })); disp.material.emissiveMap = art('screen', 256, 160); disp.position.z = .0045; scr.add(disp); scr.position.set(0, .1, -.108); scr.rotation.x = -.18; lap.add(scr);
    lap.position.set(0, .115, .01); lap.rotation.x = -.26; g.add(lap); return g;
  },
  deskOrganizer() {
    const g = new THREE.Group(); const m = std('#1c1c1e', { r: .5, m: .5 }); const box = (w, h, d, x) => { const b = new THREE.Group(); const wall = (ww, hh, dd, px, py, pz) => b.add(at(mesh(new THREE.BoxGeometry(ww, hh, dd), m), px, py, pz)); wall(w, .004, d, 0, .002, 0); wall(w, h, .003, 0, h / 2, d / 2); wall(w, h, .003, 0, h / 2, -d / 2); wall(.003, h, d, w / 2, h / 2, 0); wall(.003, h, d, -w / 2, h / 2, 0); b.position.x = x; g.add(b); };
    box(.12, .09, .08, -.04); box(.06, .14, .06, .07);
    const c = ['#d9a35f', '#eeeeee', '#888888', '#d9a35f', '#333']; for (let i = 0; i < 5; i++) { const p = cyl(.0045, .0045, .15, std(c[i], { r: .4 }), 8); p.position.set(.065 + (i % 3) * .012 - .01, .16, (i % 2) * .015 - .007); p.rotation.z = (i - 2) * .06; g.add(p); }
    g.add(at(rbox(.1, .07, .012, .004, std('#e9e3d6')), -.04, .1, 0)); return g;
  },
  blackShelf() {
    const g = new THREE.Group(); const m = phys('#1b1b1d', { r: .45, cc: .2 });
    for (const [y, x] of [[0, 0], [-.38, .12]]) { const s = new THREE.Group(); s.add(at(rbox(.6, .025, .16, .004, m), 0, 0, .08)); s.position.set(x, y, 0); g.add(s);
      const cols = ['#2d2d30', '#c9a27a', '#e8e3da', '#4a4a4f', '#d1cbc0']; if (y === 0) { for (let i = 0; i < 5; i++) { const h = .16 + ((i * 7) % 4) * .015; s.add(at(rbox(.028, h, .12, .002, std(cols[i], { r: .7 })), -.24 + i * .031, .0125 + h / 2, .08)); } s.add(at(cyl(.035, .03, .07, std('#e8e3da', { r: .5 })), .18, .047, .08)); const pl = new THREE.Group(); plantLeaves(pl, 9, .09, '#3f6b44'); pl.position.set(.18, .08, .08); s.add(pl); }
      else { s.add(at(rbox(.18, .03, .13, .003, std('#2b2b2b')), -.1, .028, .08)); s.add(at(rbox(.16, .025, .12, .003, std('#d6cfc2')), -.1, .055, .08)); s.add(at(cyl(.035, .035, .07, std('#121212', { r: .3 })), .14, .047, .08)); } }
    return g;
  },
  wallClock() {
    const g = new THREE.Group(); const r = cyl(.15, .15, .03, phys('#161618', { r: .4, cc: .3 }), 64); r.rotation.x = P / 2; r.position.z = .015; g.add(r);
    const f = mesh(new THREE.CircleGeometry(.135, 64), std('#f3f1ec', { r: .8 })); f.position.z = .031; g.add(f); const hm = std('#161618');
    for (let i = 0; i < 12; i++) { const a = i / 12 * P * 2; const tk = mesh(new THREE.BoxGeometry(.004, i % 3 ? .012 : .022, .002), hm); tk.position.set(Math.sin(a) * .118, Math.cos(a) * .118, .033); tk.rotation.z = -a; g.add(tk); }
    const h1 = mesh(new THREE.BoxGeometry(.007, .07, .003), hm); h1.geometry.translate(0, .03, 0); h1.position.z = .036; h1.rotation.z = -1.9; g.add(h1);
    const h2 = mesh(new THREE.BoxGeometry(.005, .1, .003), hm); h2.geometry.translate(0, .045, 0); h2.position.z = .038; h2.rotation.z = -4.6; g.add(h2); return g;
  },
  dumplingLamp() {
    const g = new THREE.Group(); const pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30; const y = t * .1; const r = Math.sin(Math.min(1, t * 1.05) * P * .5 + .05) * .085 * (1 - Math.pow(t, 6) * .9); pts.push(new THREE.Vector2(Math.max(.001, r), y)); }
    const m = emis('#ffd9a2', 1.8, 0, { base: '#fff4e2', r: .45 }); const body = mesh(new THREE.LatheGeometry(pts, 64), m); g.add(body);
    const pl = mesh(new THREE.TorusGeometry(.016, .007, 8, 24), m); pl.rotation.x = P / 2; pl.position.y = .1; g.add(pl);
    const eye = phys('#2b2420', { r: .2, cc: 1 }); for (const x of [-.025, .025]) { const e = sph(.006, eye, 10, 8); e.position.set(x, .062, .075); g.add(e); const c = sph(.01, std('#f7a8ba', { r: .8 }), 12, 8); c.scale.set(1.4, .6, .3); c.position.set(x * 1.75, .052, .07); g.add(c); }
    lamp('#ffcf94', 1.3, 1.8, 0, .07, .05, g); return g;
  },
  ledCandles() {
    const g = new THREE.Group(); const wax = phys('#f5eedf', { r: .6, cc: .2 }); wax.bumpMap = rep(tx('grain'), 1); wax.bumpScale = .6;
    const fm = emis('#ffc368', 3.5, .2, { base: '#fff0c8' }); fm.userData.flicker = true;
    [[0, .15, 0], [.085, .11, .03], [-.075, .08, .035]].forEach(([x, h, z]) => { g.add(at(cyl(.034, .034, h, wax, 40), x, h / 2, z)); const f = sph(.009, fm, 12, 10); f.scale.y = 2; f.position.set(x, h + .014, z); g.add(f); g.add(at(mesh(new THREE.CircleGeometry(.03, 30), std('#e7dccb')), x, h + .001, z)).children.at(-1).rotation.x = -P / 2; });
    lamp('#ffae55', 1.5, 2.2, 0, .22, .05, g, true); return g;
  },
  miniPlant() { const g = new THREE.Group(); const p = phys('#f4f2ee', { r: .4, cc: .3 }); for (let i = 0; i < 3; i++) { const r = mesh(new THREE.TorusGeometry(.045 - i * .004, .017, 16, 32), p); r.rotation.x = P / 2; r.position.y = .017 + i * .031; g.add(r); } g.add(at(cyl(.04, .04, .005, std('#3d2f22', { r: 1 })), 0, .09, 0)); const l = new THREE.Group(); plantLeaves(l, 14, .07, '#4d7a4f'); l.position.y = .09; g.add(l); return g; },
  mushroomLamp() {
    const g = new THREE.Group(); const sg = new THREE.CylinderGeometry(.06, .13, .13, 160, 6, true); const p = sg.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const a = Math.atan2(z, x); const k = 1 + .045 * Math.abs(Math.sin(a * 18)); p.setX(i, x * k); p.setZ(i, z * k); } sg.computeVertexNormals();
    const sm = emis('#ffd59a', 1.6, 0, { base: '#f4ead8', r: .8 }); sm.side = THREE.DoubleSide; g.add(at(mesh(sg, sm), 0, .29, 0));
    const cer = phys('#efe4d2', { r: .35, cc: .5 }); const base = sph(.075, cer, 40, 24); base.scale.y = .8; base.position.y = .06; g.add(base); g.add(at(cyl(.02, .03, .06, cer), 0, .14, 0)); g.add(at(cyl(.006, .006, .08, std('#c9b58f', { m: .6, r: .3 })), 0, .2, 0));
    lamp('#ffc27d', 3, 2.8, 0, .27, 0, g, true); return g;
  },
  plantPot() {
    const g = new THREE.Group(); const pg = new THREE.CylinderGeometry(.11, .085, .2, 96, 4); const pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i); const a = Math.atan2(z, x); const k = 1 + .025 * Math.abs(Math.sin(a * 24)); pp.setX(i, x * k); pp.setZ(i, z * k); } pg.computeVertexNormals();
    g.add(at(mesh(pg, phys('#efebe4', { r: .45, cc: .3 })), 0, .1, 0)); g.add(at(cyl(.1, .1, .005, std('#3a2c20', { r: 1 })), 0, .19, 0));
    const stem = std('#6f7f5f'); const lm = fabric('#4f7c4a', { bump: null, rough: .6, sheen: .4, side: THREE.DoubleSide });
    const leaf = leafGeo(.09, .035);
    for (let i = 0; i < 9; i++) { const a = i / 9 * P * 2 + rr(-.2, .2); const tilt = rr(.15, .45); const len = rr(.38, .6); const s = cyl(.004, .005, len, stem, 6); s.geometry.translate(0, len / 2, 0); s.position.y = .19; s.rotation.set(tilt, a, 0, 'YXZ'); g.add(s);
      for (let j = 0; j < 6; j++) { const l = mesh(leaf, lm); const t = .3 + j * .12; l.position.set(0, len * Math.min(1, t), 0); l.rotation.set(rr(-.4, .4), (j % 2 ? 1 : -1) * 1.2 + rr(-.3, .3), (j % 2 ? 1 : -1) * .9); s.add(l); } }
    return g;
  },
  rattanBasket() {
    const g = new THREE.Group(); const m = std('#ffffff', { map: rep(tx('weaveBasket'), 6, 3), r: .85 }); m.bumpMap = m.map; m.bumpScale = 2.5;
    const b = cyl(.19, .16, .36, m, 64); b.position.y = .18; g.add(b); const inside = cyl(.185, .155, .35, std('#8f6a45', { r: 1, side: THREE.BackSide }), 48); inside.position.y = .185; g.add(inside);
    const rim = mesh(new THREE.TorusGeometry(.19, .012, 10, 64), m); rim.rotation.x = P / 2; rim.position.y = .36; g.add(rim);
    const th = mesh(hangGeo(.32, .14, .1, .03), fabric('#efe5d4', { bump: 'knit', bs: 3, rp: 3, side: THREE.DoubleSide })); th.position.set(0, .37, .16); g.add(th);
    const lump = mesh(pillowGeo(.3, .26, .14), fabric('#efe5d4', { bump: 'knit', bs: 3, rp: 2 })); lump.rotation.x = -P / 2 + .3; lump.position.set(0, .34, -.02); g.add(lump); return g;
  },
  woodShelf() {
    const g = new THREE.Group(); const wd = std('#b88c62', { r: .6 }); g.add(at(rbox(.5, .025, .14, .006, wd), 0, 0, .075)); const rope = std('#e6dcc7', { r: 1 });
    for (const x of [-.22, .22]) for (const z of [.02, .13]) { const r = cyl(.004, .004, .42, rope, 6); r.position.set(x * (1 - (.42 - .21) / 2.2) , .21, z); r.rotation.z = -Math.sign(x) * .12; g.add(r); }
    g.add(at(mesh(new THREE.TorusGeometry(.014, .004, 8, 16), rope), 0, .43, .075));
    const c = emis('#ffc070', 1.2, 0, { base: '#f3ead9' }); g.add(at(cyl(.03, .03, .06, c), -.15, .043, .075)); lamp('#ffc070', .8, 1.3, -.15, .1, .1, g);
    g.add(at(rbox(.12, .035, .09, .003, std('#8fa77e')), .05, .03, .075)); g.add(at(rbox(.11, .03, .085, .003, std('#e8dcc8')), .05, .063, .075));
    const pl = new THREE.Group(); plantLeaves(pl, 10, .06, '#5d8a5a'); pl.position.set(.19, .06, .075); g.add(pl); g.add(at(cyl(.03, .025, .045, std('#efe7da')), .19, .035, .075)); return g;
  },
  pinkThrow() { const g = new THREE.Group(); const m = mesh(hangGeo(.55, .38, .48, .022), fabric('#f3c4d0', { bump: 'knit', bs: 3, rp: 4, side: THREE.DoubleSide })); g.add(m); return g; },
};
function leafGeo(L, W) { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(W, L * .45, 0, L); s.quadraticCurveTo(-W, L * .45, 0, 0); const g = new THREE.ShapeGeometry(s, 8); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); p.setZ(i, (y / L) ** 2 * .02 + Math.abs(x) * .3); } g.computeVertexNormals(); return g; }
function plantLeaves(parent, n, size, color) { const lm = fabric(color, { bump: null, rough: .6, sheen: .4, side: THREE.DoubleSide }); const lg = leafGeo(size, size * .45); for (let i = 0; i < n; i++) { const l = mesh(lg, lm); const a = i / n * P * 2; l.rotation.set(rr(-.9, -.3), a, 0, 'YXZ'); l.position.y = rr(0, .02); parent.add(l); } }
function shagRug(color, w, d) {
  const g = new THREE.Group(); const geo = new THREE.ExtrudeGeometry(roundRect(w, d, .06), { depth: .008, bevelEnabled: true, bevelThickness: .004, bevelSize: .01, bevelSegments: 3 }); geo.rotateX(-P / 2);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + .5, uv.getY(i) / d + .5);
  const m = mesh(geo, fabric(color)); m.position.y = .002; furry(m, { color, len: .045, layers: 20, rp: 7, grav: .35, dark: .42 }); g.add(m); return g;
}
function posters(names, frameCol) {
  const g = new THREE.Group(); const sizes = [[.3, .42], [.21, .29], [.21, .29]]; const pos = [[-.14, 0], [.17, .065], [.17, -.24]];
  const fm = phys(frameCol, { r: .4, cc: .3 }); const glass = phys('#ffffff', { r: .02, t: true, op: .08, cc: 1 }); glass.depthWrite = false;
  names.forEach((n, i) => { const [w, h] = sizes[i]; const p = new THREE.Group(); p.add(at(rbox(w + .025, h + .025, .018, .003, fm), 0, 0, .009)); p.add(at(mesh(new THREE.PlaneGeometry(w, h), std('#ffffff', { r: .1 })), 0, 0, .0185)); p.add(at(mesh(new THREE.PlaneGeometry(w * .86, h * .86), std('#ffffff', { map: art(n, 256, Math.round(256 * h / w)), r: .75 })), 0, 0, .019)); p.add(at(mesh(new THREE.PlaneGeometry(w, h), glass), 0, 0, .0195)); p.position.set(pos[i][0], pos[i][1], 0); g.add(p); });
  return g;
}

/* =================== room layouts =================== */
function makeLayout(type) {
  if (type === 'double') {
    const W = 2.1, D = 1.9;
    const A = { bed: [-1.62, -.9, 0], night: [-.88, -1.68, 0], desk: [-W + .31, .72, P / 2], deskFloor: [-1.3, .3, P / 2], side: [-1.14, -.9, 0], corner: [-.42, -1.64, 0],
      wallBed: [-W, -.9, P / 2], wallHead: [-1.62, -D, 0], wallDesk: [-W, .72, P / 2], wallDoor: [0, D, P], window: [0, -D, 0], ceiling: [0, 0, 0] };
    const B = {}; for (const [k, [x, z, y]] of Object.entries(A)) B[k] = [-x, z, -y];
    return { type, W, D, H: 2.9, sides: ['A', 'B'], A, B, win: { x: 0, w: 1.15, y0: 1.0, y1: 2.15 }, door: { x: 0 }, almirah: [[-1.6, D - .26, P], [1.6, D - .26, P]], cam: { pos: [0, 1.52, 1.72], target: [0, .92, -.75] } };
  }
  const W = 1.5, D = 1.8;
  const A = { bed: [-1.02, -.8, 0], night: [-.3, -1.57, 0], desk: [W - .31, -1.12, -P / 2], deskFloor: [W - .24, -.3, -P / 2], side: [-.54, -.8, 0], corner: [.3, -1.6, 0],
    wallBed: [-W, -.8, P / 2], wallHead: [-1.02, -D, 0], wallDesk: [W, -1.12, -P / 2], wallDoor: [0, D, P], window: [.45, -D, 0], ceiling: [0, 0, 0] };
  return { type, W, D, H: 2.9, sides: ['A'], A, win: { x: .45, w: 1.1, y0: 1.0, y1: 2.15 }, door: { x: -.92 }, almirah: [[W - .26, 1.25, -P / 2]], cam: { pos: [.12, 1.5, 1.62], target: [-.32, .92, -.85] } };
}

/* =================== base room =================== */
function buildBase(L, room, scene, tags) {
  const t = room.theme, g = new THREE.Group(); const { W, D, H } = L;
  const wallM = std(t.wall, { r: .93 }); wallM.bumpMap = rep(tx('paint'), 2); wallM.bumpScale = .6;
  const plane = (w, h, m) => mesh(new THREE.PlaneGeometry(w, h), m);
  const shadowy = (o, c = true, r = true) => { o.castShadow = c; o.receiveShadow = r; return o; };
  // back wall with window hole
  const ws = new THREE.Shape(); ws.moveTo(-W, 0); ws.lineTo(W, 0); ws.lineTo(W, H); ws.lineTo(-W, H); ws.lineTo(-W, 0);
  const wx = L.win.x, hw = L.win.w / 2; const hole = new THREE.Path(); hole.moveTo(wx - hw, L.win.y0); hole.lineTo(wx - hw, L.win.y1); hole.lineTo(wx + hw, L.win.y1); hole.lineTo(wx + hw, L.win.y0); hole.lineTo(wx - hw, L.win.y0); ws.holes.push(hole);
  const bw = mesh(new THREE.ShapeGeometry(ws), wallM); bw.position.z = -D; g.add(shadowy(bw));
  const fw = at(plane(W * 2, H, wallM), 0, H / 2, D); fw.rotation.y = P; g.add(shadowy(fw));
  const lw = at(plane(D * 2, H, wallM), -W, H / 2, 0); lw.rotation.y = P / 2; g.add(shadowy(lw));
  const rw = at(plane(D * 2, H, wallM), W, H / 2, 0); rw.rotation.y = -P / 2; g.add(shadowy(rw));
  const ceil = at(plane(W * 2, D * 2, std('#f7f6f3', { r: .95 })), 0, H, 0); ceil.rotation.x = P / 2; g.add(shadowy(ceil)); const roof = at(plane(W * 2 + 2, D * 2 + 2, std('#000')), 0, H + .02, 0); roof.rotation.x = -P / 2; roof.castShadow = true; g.add(roof);
  // reveal (wall thickness around window)
  const rev = std(t.wall, { r: .9 }); const dep = .2;
  for (const [w, h, x, y, z, ry, rx] of [[L.win.w, dep, wx, L.win.y1, -D - dep / 2, 0, P / 2], [dep, L.win.y1 - L.win.y0, wx - hw, (L.win.y0 + L.win.y1) / 2, -D - dep / 2, P / 2, 0], [dep, L.win.y1 - L.win.y0, wx + hw, (L.win.y0 + L.win.y1) / 2, -D - dep / 2, -P / 2, 0]]) { const r = at(plane(w, h, rev), x, y, z); r.rotation.set(rx, ry, 0); g.add(shadowy(r)); }
  const sill = at(rbox(L.win.w + .12, .03, dep + .06, .006, phys('#3b3532', { r: .25, cc: .6 })), wx, L.win.y0 - .015, -D - dep / 2 + .03); g.add(shadowy(sill));
  // floor
  const fm = std('#ffffff', { map: floorTex(t.floor), r: .32 }); fm.map.repeat.set(W * 2 / 1.2, D * 2 / 1.2);
  const fl = plane(W * 2, D * 2, fm); fl.rotation.x = -P / 2; fl.name = 'floor'; g.add(shadowy(fl, false));
  const sk = std(t.floor, { r: .35 }); for (const [w, x, z, ry] of [[W * 2, 0, -D + .004, 0], [W * 2, 0, D - .004, P], [D * 2, -W + .004, 0, P / 2], [D * 2, W - .004, 0, -P / 2]]) { const s = at(mesh(new THREE.BoxGeometry(w, .08, .008), sk), x, .04, z); s.rotation.y = ry; g.add(shadowy(s, false)); }
  // window frame (aluminium sliding + grill) + outside view
  const al = phys('#d9d9d6', { r: .35, m: .6 });
  const frameParts = [[L.win.w, .04, 0, L.win.y1 - .02], [L.win.w, .04, 0, L.win.y0 + .02], [.04, L.win.y1 - L.win.y0, -hw + .02, (L.win.y0 + L.win.y1) / 2], [.04, L.win.y1 - L.win.y0, hw - .02, (L.win.y0 + L.win.y1) / 2], [.03, L.win.y1 - L.win.y0, 0, (L.win.y0 + L.win.y1) / 2]];
  for (const [w, h, x, y] of frameParts) g.add(shadowy(at(mesh(new THREE.BoxGeometry(w, h, .05), al), wx + x, y, -D - .12)));
  const grill = std('#3d3f42', { r: .5, m: .4 }); for (let i = 1; i < 8; i++) g.add(shadowy(at(cyl(.007, .007, L.win.y1 - L.win.y0, grill, 8), wx - hw + i * L.win.w / 8, (L.win.y0 + L.win.y1) / 2, -D - .18)));
  for (const y of [L.win.y0 + .35, L.win.y1 - .35]) g.add(shadowy(at(mesh(new THREE.BoxGeometry(L.win.w, .012, .012), grill), wx, y, -D - .18)));
  const glass = phys('#ffffff', { r: .02, t: true, op: .06, cc: 1 }); glass.depthWrite = false; g.add(at(plane(L.win.w, L.win.y1 - L.win.y0, glass), wx, (L.win.y0 + L.win.y1) / 2, -D - .1));
  const dayTex = art('sky', 512, 512), nightTex = art('night', 512, 512);
  const outM = new THREE.MeshBasicMaterial({ map: dayTex, toneMapped: true }); outM.color.setScalar(2.2);
  const out = at(plane(L.win.w * 3.2, 2.6, outM), wx, (L.win.y0 + L.win.y1) / 2 + .1, -D - 1.6); g.add(out);
  // curtains
  const cp = PRODUCTS[t.curtain]; if (cp) {
    const cm = fabric(cp.color, { side: THREE.DoubleSide, t: t.sheer, op: t.sheer ? .62 : 1, rp: 8, bs: .6 }); if (t.sheer) cm.depthWrite = false;
    const rod = at(cyl(.012, .012, L.win.w + .6, std('#c9b58f', { m: .7, r: .35 }), 12), wx, L.win.y1 + .15, -D + .09); rod.rotation.z = P / 2; g.add(shadowy(rod));
    const ch = L.win.y1 + .14 - (L.win.y0 - .25);
    for (const s of [-1, 1]) { const pw = .5; const geo = new THREE.PlaneGeometry(pw, ch, 80, 24); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const b = (ch / 2 - y) / ch; p.setZ(i, .035 * Math.sin((x + .3) / pw * P * 9) * (1 + .3 * b)); p.setX(i, x * (1 + .12 * b)); } geo.computeVertexNormals();
      const c = mesh(geo, cm); c.position.set(wx + s * (hw + .03), L.win.y1 + .14 - ch / 2, -D + .1); c.userData.pid = t.curtain; c.castShadow = !t.sheer; c.receiveShadow = true; g.add(c); if (s < 0) tags.push({ pid: t.curtain, obj: c, off: new THREE.Vector3(0, .35, .05) }); }
  }
  // door
  const doorM = std('#8c6a4f', { r: .55 }); doorM.bumpMap = rep(tx('grain'), 1, 3); doorM.bumpScale = .4;
  const door = at(rbox(.86, 2.05, .04, .006, doorM), L.door.x, 1.025, D - .025); g.add(shadowy(door));
  for (const [w, h, x, y] of [[.06, 2.12, -.46, 1.06], [.06, 2.12, .46, 1.06], [.98, .06, 0, 2.1]]) g.add(shadowy(at(mesh(new THREE.BoxGeometry(w, h, .03), std('#6e5240', { r: .5 })), L.door.x + x, y, D - .015)));
  g.add(at(mesh(new THREE.BoxGeometry(.12, .025, .03), phys('#c9c4bb', { m: .9, r: .25 })), L.door.x + .32, 1.0, D - .06));
  // switchboard
  const sb = at(rbox(.26, .12, .02, .006, std('#fbfaf7', { r: .4 })), L.door.x + (L.door.x < 0 ? .7 : .7), 1.3, D - .012); sb.rotation.y = P; g.add(sb); for (let i = 0; i < 4; i++) g.add(at(rbox(.03, .05, .012, .003, std('#ffffff', { r: .3 })), L.door.x + .7 - .09 + i * .06, 1.3, D - .025));
  // ceiling fan
  const fan = new THREE.Group(); const fmM = phys('#f1efe9', { r: .4, cc: .3 }); fan.add(at(cyl(.014, .014, .38, fmM, 10), 0, -.19, 0)); fan.add(at(cyl(.1, .09, .09, fmM, 32), 0, -.42, 0));
  const blades = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = rbox(.62, .008, .11, .003, fmM); b.position.set(Math.cos(i * 2.094) * .42, 0, Math.sin(i * 2.094) * .42); b.rotation.y = -i * 2.094; b.rotation.x = .08; blades.add(b); } blades.position.y = -.44; fan.add(blades); fan.position.set(0, H, 0); fan.userData.blades = blades; g.add(fan);
  // tube light
  const tubeM = emis('#ffffff', 0, 3, { base: '#ffffff' }); BC.emis.at(-1).dayKey = 'tube';
  const tube = at(mesh(new THREE.CylinderGeometry(.014, .014, 1.2, 16), tubeM), W - .05, 2.5, L.type === 'double' ? -.2 : .3); tube.rotation.x = P / 2; g.add(tube); g.add(at(mesh(new THREE.BoxGeometry(.03, .04, 1.24), std('#f3f3f0')), W - .02, 2.5, tube.position.z));
  // almirah(s)
  for (const [x, z, ry] of L.almirah) { const a = new THREE.Group(); const am = phys('#b9bcbf', { r: .45, m: .5, cc: .2 }); a.add(at(rbox(.9, 1.95, .52, .01, am), 0, .975, 0)); a.add(at(mesh(new THREE.BoxGeometry(.003, 1.85, .004), std('#7c7f83')), 0, .98, .262)); for (const s of [-1, 1]) a.add(at(rbox(.02, .14, .02, .004, phys('#8e9196', { m: .8, r: .3 })), s * .04, 1.05, .27)); a.position.set(x, 0, z); a.rotation.y = ry; a.traverse(o => { if (o.isMesh) shadowy(o); }); g.add(a); }
  scene.add(g);
  return { g, fan, outM, dayTex, nightTex, tube };
}

/* bed, desk, nightstand per side */
function buildBed(room, side, tags) {
  const t = room.theme, b = room.bedding; const g = new THREE.Group(); const mir = side === 'B' ? -1 : 1;
  const wood = std(t.wood, { r: .55 }); wood.bumpMap = rep(tx('grain'), 2); wood.bumpScale = .25;
  g.add(at(rbox(.98, .2, 2.0, .015, wood), 0, .21, 0));
  for (const [x, z] of [[-.46, -.97], [.46, -.97], [-.46, .97], [.46, .97]]) g.add(at(rbox(.05, .12, .05, .01, wood), x, .06, z));
  g.add(at(rbox(1.0, .66, .05, .015, wood), 0, .64, -1.0));
  const sheetP = PRODUCTS[b.sheet]; const sheet = fabric(sheetP.color, { rp: 10, bs: .7 });
  const mat = at(rbox(.92, .2, 1.94, .06, sheet, 4), 0, .42, 0); mat.userData.pid = b.sheet; g.add(mat); tags.push({ pid: b.sheet, obj: mat, off: new THREE.Vector3(.38 * mir, .53, -.3), abs: true });
  const pm = fabric(b.pillow, { rp: 6, bs: .6 }); const pg = pillowGeo(.64, .42, .16);
  const p1 = mesh(pg, pm); p1.rotation.x = -P / 2 + .28; p1.position.set(0, .6, -.72); g.add(p1);
  const p2 = mesh(pg, pm); p2.rotation.x = -P / 2 + 1.05; p2.position.set(0, .72, -.88); g.add(p2);
  if (b.duvet) {
    const dp = PRODUCTS[b.duvet.id]; const puffer = b.duvet.type === 'puffer';
    const dg = drapeGeo({ hw: .47, hl: .98, top: .545, w: 1.5, z0: -.42, z1: 1.28, r: .06, su: 120, sv: 110, quilt: puffer ? { s: .2, h: .045 } : null });
    const dm = fabric(dp.color, { side: THREE.DoubleSide, rp: 14, bs: .5, rough: puffer ? .75 : .92, sheen: puffer ? .6 : 1 });
    const d = mesh(dg, dm); d.userData.pid = b.duvet.id; g.add(d); tags.push({ pid: b.duvet.id, obj: d, off: new THREE.Vector3(-.12 * mir, .6, .3), abs: true });
  }
  if (b.throw) {
    const tp = PRODUCTS[b.throw.id]; let th;
    if (b.throw.type === 'fur') { th = mesh(pillowGeo(1.0, .46, .085, 30), fabric(tp.color)); th.rotation.x = -P / 2; th.position.set(0, .6, .72); furry(th, { color: tp.color, len: .028, layers: 16, rp: 5, grav: .3, dark: .6 }); }
    else { th = mesh(pillowGeo(1.0, .46, .08, 30), fabric(tp.color || '#efe3cf', { bump: 'knit', bs: 2.5, rp: 4 })); th.rotation.x = -P / 2; th.position.set(0, .6, .72); }
    th.userData.pid = b.throw.id; g.add(th); tags.push({ pid: b.throw.id, obj: th, off: new THREE.Vector3(.12 * mir, .66, .74), abs: true });
  }
  g.traverse(o => { if (o.isMesh && !o.userData.shell) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function buildDesk(room) {
  const t = room.theme, g = new THREE.Group(); const wood = std(t.wood, { r: .5 }); wood.bumpMap = rep(tx('grain'), 2); wood.bumpScale = .2;
  g.add(at(rbox(1.1, .035, .6, .008, wood), 0, .742, 0)); for (const [x, z] of [[-.52, -.26], [.52, -.26], [-.52, .26], [.52, .26]]) g.add(at(rbox(.04, .725, .04, .006, wood), x, .362, z));
  g.add(at(rbox(1.0, .25, .02, .004, wood), 0, .58, -.27));
  // books + mug
  const bc = ['#e9e1d4', '#c9b8a6', '#9aa7b3', '#d7c2c2', '#b9c3a8']; for (let i = 0; i < 4; i++) g.add(at(rbox(.22 - i * .012, .025, .16, .004, std(bc[i], { r: .8 })), -.1 + (i % 2) * .01, .773 + i * .026, -.18));
  { const nb = at(rbox(.21, .006, .29, .002, std('#fbfaf6', { r: .9 })), .12, .763, .12); nb.rotation.y = .2; g.add(nb); }
  const mug = new THREE.Group(); mug.add(at(cyl(.035, .033, .09, phys('#f4efe6', { r: .3, cc: .6 }), 32), 0, .045, 0)); const hd = mesh(new THREE.TorusGeometry(.022, .006, 8, 20), phys('#f4efe6', { r: .3 })); hd.position.set(.038, .05, 0); mug.add(hd); mug.position.set(-.45, .76, .15); g.add(mug);
  // chair
  const ch = new THREE.Group(); const cm = phys(t.chair, { r: .5, cc: .2 }); ch.add(at(rbox(.44, .045, .42, .02, cm), 0, .45, 0)); ch.add(at(rbox(.44, .4, .035, .015, cm), 0, .7, .2)); for (const [x, z] of [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]]) ch.add(at(cyl(.014, .012, .45, cm, 12), x, .225, z));
  ch.position.set(.05, 0, .6); ch.rotation.y = .12; g.add(ch);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
}
function buildNight(room) { const g = new THREE.Group(); const wood = std(room.theme.wood, { r: .5 }); g.add(at(rbox(.42, .49, .38, .015, wood), 0, .245, 0)); g.add(at(mesh(new THREE.BoxGeometry(.38, .003, .002), std('#5a4a3a')), 0, .33, .19)); g.add(at(rbox(.06, .015, .02, .005, phys('#c9b58f', { m: .8, r: .3 })), 0, .4, .2)); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }

/* =================== viewer =================== */
export function createViewer(container, hooks = {}) {
  RectAreaLightUniformsLib.init();
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!hooks.preserve });
  const mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
  let pr = Math.min(devicePixelRatio, mobile ? 1.5 : 1.75); renderer.setPixelRatio(pr);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.prepend(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(60, 1, .05, 40);
  const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = .08; controls.enablePan = false; controls.rotateSpeed = -.42; controls.zoomSpeed = .6; controls.minDistance = .25; controls.maxDistance = 3.2;
  const pmrem = new THREE.PMREMGenerator(renderer); const envTex = pmrem.fromScene(new RoomEnvironment(), .04).texture;

  let scene, composer, gtao, bloom, grade, L, room, base, cozy = false, items = [], tagList = [], lights = [], emisList = [], sun, winLight, tubeLight, hemi, raf = 0, t0 = performance.now(), roomKey, roomType;
  const gradeShader = { uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: .035 }, uVig: { value: .35 }, uWarm: { value: .02 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime,uGrain,uVig,uWarm; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 d=vUv-.5; vec3 c; c.r=texture2D(tDiffuse,vUv-d*.0016).r; c.g=texture2D(tDiffuse,vUv).g; c.b=texture2D(tDiffuse,vUv+d*.0016).b;
        c=mix(c,c*c*(3.-2.*c),.18); c+=vec3(.012,.009,.006)*(1.-c); c*=vec3(1.+uWarm,1.,1.-uWarm*1.2);
        float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,1.07); c*=1.-uVig*dot(d,d)*1.7;
        c+=(h(vUv*vec2(1731.,977.)+uTime)-.5)*uGrain*(1.2-l*.6); gl_FragColor=vec4(clamp(c,0.,1.),1.); }` };

  function resize() { const w = container.clientWidth || innerWidth, h = container.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 74 : 58; camera.updateProjectionMatrix(); composer?.setSize(w, h); gtao?.setSize(w * pr, h * pr); }
  addEventListener('resize', resize);

  function setupComposer() {
    const w = container.clientWidth || innerWidth, h = container.clientHeight || innerHeight;
    const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt); composer.setPixelRatio(pr); composer.setSize(w, h);
    composer.addPass(new RenderPass(scene, camera));
    gtao = new GTAOPass(scene, camera, w * pr, h * pr); gtao.output = GTAOPass.OUTPUT.Default; gtao.blendIntensity = .9; gtao.updateGtaoMaterial({ radius: .3, distanceExponent: 1.2, thickness: 1.2, scale: 1, samples: 12 }); composer.addPass(gtao);
    bloom = new UnrealBloomPass(new THREE.Vector2(w, h), .3, .55, .9); composer.addPass(bloom);
    composer.addPass(new OutputPass());
    grade = new ShaderPass(gradeShader); composer.addPass(grade);
  }

  function anchorObj(side, key) { const a = L[side][key]; if (!a) return null; const o = new THREE.Object3D(); o.position.set(a[0], 0, a[1]); o.rotation.y = a[2]; scene.add(o); return o; }

  function open(key, type = 'single', saved = null) {
    stop(); _seed = 7;
    if (scene) scene.traverse(o => { o.geometry?.dispose?.(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach(m => { for (const k in m) if (m[k]?.isTexture && !m[k].isCanvasTexture) m[k].dispose(); m.dispose?.(); }); });
    roomKey = key; roomType = type; room = ROOMS[key]; L = makeLayout(type);
    scene = new THREE.Scene(); scene.background = new THREE.Color('#0b0a09'); scene.environment = envTex;
    items = []; tagList = []; lights = []; emisList = [];
    BC = { emis: emisList, lights };
    hemi = new THREE.HemisphereLight('#ffffff', '#c7b39c', .4); scene.add(hemi);
    sun = new THREE.DirectionalLight('#fff0dc', 0); sun.position.set(L.win.x + 1.2, 4.2, -L.D - 3.2); sun.target.position.set(L.win.x - .5, 0, -L.D + 1.8); scene.add(sun, sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: .5, far: 12 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
    winLight = new THREE.RectAreaLight('#e8f0ff', 0, L.win.w, L.win.y1 - L.win.y0); winLight.position.set(L.win.x, (L.win.y0 + L.win.y1) / 2, -L.D + .02); winLight.lookAt(L.win.x, 1.1, 0); scene.add(winLight);
    tubeLight = new THREE.RectAreaLight('#ffffff', 0, .08, 1.2); tubeLight.position.set(L.W - .07, 2.48, L.type === 'double' ? -.2 : .3); tubeLight.lookAt(0, 1.6, tubeLight.position.z); scene.add(tubeLight);
    base = buildBase(L, room, scene, tagList);
    for (const side of L.sides) {
      const ba = anchorObj(side, 'bed'); ba.add(buildBed(room, side, tagList));
      anchorObj(side, 'desk').add(buildDesk(room)); anchorObj(side, 'night').add(buildNight(room));
    }
    const specs = saved?.length ? null : room.items;
    if (saved?.length) for (const s of saved) placeSaved(s); else for (const side of L.sides) for (const s of specs) { if (s.only && s.only !== side) continue; placeSpec(s, side); }
    controls.target.set(...L.cam.target); camera.position.set(...L.cam.pos);
    if (key === 'space') controls.target.y += .7;
    home.pos = camera.position.clone(); home.tgt = controls.target.clone();
    // intro dolly
    intro = { from: camera.position.clone().add(new THREE.Vector3(.15, .05, .55)), t: 0 }; camera.position.copy(intro.from); clampCam();
    if (!composer) setupComposer(); else { composer.passes[0].scene = scene; gtao.scene = scene; }
    resize(); setCozy(key === 'space' || key === 'dark'); hooks.onTags?.(tagList); loop();
  }
  const home = {}; let intro = null, focusAnim = null;

  function kindOf(atk) { return ['bed', 'night', 'desk'].includes(atk) ? 'top' : ['side', 'corner', 'deskFloor'].includes(atk) ? 'floor' : atk.startsWith('wall') ? 'wall' : 'fixed'; }
  function makeItem(id) { BC = { emis: [], lights: [] }; const b = IT[id]; if (!b) return null; const obj = b({ W: L.W, D: L.D, H: L.H, win: L.win }); const it = new THREE.Group(); it.add(obj); it.userData = { id, emis: BC.emis, lights: BC.lights, onPlaced: obj.userData.onPlaced };
    it.traverse(o => { if (o.isMesh && !o.userData.shell) { o.castShadow = !obj.userData.noShadow; o.receiveShadow = true; } if (o.isMesh) o.userData.item = it; });
    emisList.push(...BC.emis); lights.push(...BC.lights); BC = { emis: emisList, lights }; return it; }
  function placeSpec(s, side) {
    const it = makeItem(s.id); if (!it) return; const a = anchorObj(side, s.at); if (!a) return;
    const kind = kindOf(s.at); it.userData.kind = kind; it.userData.key = s.id + '_' + side + '_' + items.length;
    const mir = side === 'B' ? -1 : 1; const p = s.pos || [0, 0, 0];
    if (s.at === 'window') it.position.set(0, 0, .0); else if (s.at === 'ceiling') { a.position.set(0, 0, 0); a.rotation.y = 0; }
    else it.position.set(p[0] * mir, p[1], p[2] + (kind === 'wall' ? .012 : 0));
    it.rotation.set(s.rx || 0, (s.ry || 0) * mir, 0, 'YXZ');
    a.add(it); a.updateMatrixWorld(true); scene.attach(it); scene.remove(a);
    finishPlace(it, s.noTag);
  }
  function placeSaved(s) { const it = makeItem(s.id); if (!it) return; it.userData.kind = s.kind; it.userData.key = s.key; it.position.fromArray(s.p); it.quaternion.fromArray(s.q); scene.add(it); finishPlace(it, s.noTag); }
  function finishPlace(it, noTag) {
    items.push(it); it.updateMatrixWorld(true); it.userData.onPlaced?.(it, scene, L);
    if (!noTag && it.userData.kind !== 'fixed' || ['glowStars', 'curtainLights'].includes(it.userData.id)) { const bb = new THREE.Box3().setFromObject(it); const c = bb.getCenter(new THREE.Vector3()); if (it.userData.id === 'glowStars') c.set(L.W * .5, L.H - .05, .6); if (it.userData.id === 'curtainLights') c.set(L.win.x + .3, L.win.y1 - .25, -L.D + .15); const top = new THREE.Vector3(c.x, it.userData.kind === 'wall' || it.userData.kind === 'fixed' ? c.y : Math.min(bb.max.y, c.y + (bb.max.y - c.y) * .6), c.z); tagList.push({ pid: it.userData.id, item: it, local: it.worldToLocal(top.clone()) }); }
    it.userData.noTag = noTag;
  }

  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }); const cubeCam = new THREE.CubeCamera(.05, 20, cubeRT); let roomEnv = null;
  function updateEnv() {
    if (!scene) return; scene.environment = envTex; cubeCam.position.set(0, 1.25, L.type === 'double' ? .3 : .1);
    const tagsHidden = []; scene.traverse(o => { if (o.material?.userData?.mirror) { tagsHidden.push(o); o.visible = false; } });
    cubeCam.update(renderer, scene); tagsHidden.forEach(o => o.visible = true);
    const old = roomEnv; roomEnv = pmrem.fromCubemap(cubeRT.texture); old?.dispose();
    scene.environment = roomEnv.texture; scene.environmentIntensity = cozy ? (room.theme.nightEnv ?? .9) : .85;
    scene.traverse(o => { const m = o.material; if (m?.userData?.mirror) { m.envMap = cubeRT.texture; m.envMapIntensity = 1; m.needsUpdate = true; } });
  }
  function setCozy(on) {
    cozy = on;
    hemi.intensity = on ? .02 : .3; hemi.color.set(on ? '#8a86b0' : '#ffffff'); scene.environmentIntensity = on ? .03 : .38;
    sun.intensity = on ? 0 : 3.4; winLight.intensity = on ? .35 : 9; winLight.color.set(on ? '#5a6fb5' : '#e9f1ff'); tubeLight.intensity = on ? 0 : 5;
    base.outM.map = on ? base.nightTex : base.dayTex; base.outM.color.setScalar(on ? .9 : 2.2); base.outM.needsUpdate = true;
    let shadowsUsed = 0;
    const ls = room.theme.lamp ?? 1; for (const x of lights) { x.l.intensity = on ? x.cozy * (x.keep ? 1 : ls) : 0; const want = on && x.shadow && (x.keep || shadowsUsed < 1); if (want && !x.keep) shadowsUsed++; if (x.l.isSpotLight) { x.l.castShadow = on; x.l.visible = on; } if (x.l.isPointLight) { x.l.castShadow = want; if (want) { x.l.shadow.mapSize.set(512, 512); x.l.shadow.bias = -.002; x.l.shadow.radius = 4; } } }
    for (const e of emisList) e.m.emissiveIntensity = on ? e.cozy : e.day;
    renderer.toneMappingExposure = on ? 1.1 : 1.0;
    if (bloom) { bloom.strength = on ? .34 : .16; bloom.threshold = on ? .88 : .95; bloom.radius = on ? .45 : .35; }
    if (grade) { grade.uniforms.uGrain.value = on ? .06 : .03; grade.uniforms.uWarm.value = on ? .035 : .015; }
    hooks.onCozy?.(on); scene.environment = envTex; requestAnimationFrame(() => requestAnimationFrame(updateEnv));
  }

  /* camera feel */
  function clampCam() { const m = .12; camera.position.x = THREE.MathUtils.clamp(camera.position.x, -L.W + m, L.W - m); camera.position.z = THREE.MathUtils.clamp(camera.position.z, -L.D + m, L.D - m); camera.position.y = THREE.MathUtils.clamp(camera.position.y, .3, L.H - .15); }
  const shake = new THREE.Vector3(); let frames = 0, slowT = 0, quality = 2;
  function loop() {
    raf = requestAnimationFrame(loop); const now = performance.now(), t = (now - t0) / 1000; const dt = Math.min(.1, (now - (loop.last || now)) / 1000); loop.last = now;
    if (intro) { intro.t = Math.min(1, intro.t + dt / 1.6); const e = 1 - Math.pow(1 - intro.t, 3); camera.position.lerpVectors(intro.from, home.pos, e); if (intro.t >= 1) intro = null; }
    if (focusAnim) { focusAnim.t = Math.min(1, focusAnim.t + dt / .8); const e = focusAnim.t < .5 ? 4 * focusAnim.t ** 3 : 1 - Math.pow(-2 * focusAnim.t + 2, 3) / 2; camera.position.lerpVectors(focusAnim.p0, focusAnim.p1, e); controls.target.lerpVectors(focusAnim.t0, focusAnim.t1, e); if (focusAnim.t >= 1) focusAnim = null; }
    controls.update(); clampCam();
    base.fan.userData.blades.rotation.y = t * (cozy ? 1.4 : 4.2);
    for (const e of emisList) if (cozy && e.m.userData?.flicker) e.m.emissiveIntensity = e.cozy * (.85 + .15 * Math.sin(t * 17) * Math.sin(t * 7.3));
    for (const x of lights) if (x.l.isSpotLight && x.l.target && x.l.userData.drift) { x.l.target.position.x = L.W * .1 + Math.sin(t * .12) * .35; x.l.target.position.z = -.2 + Math.cos(t * .1) * .3; }
    // handheld micro-movement
    shake.set(Math.sin(t * .9) * .004 + Math.sin(t * 2.3) * .0015, Math.sin(t * 1.3) * .003, Math.cos(t * .7) * .003);
    camera.position.add(shake); camera.updateMatrixWorld();
    if (grade) grade.uniforms.uTime.value = (t % 10);
    hooks.onFrame?.(camera);
    if (quality >= 1) composer.render(); else renderer.render(scene, camera);
    camera.position.sub(shake);
    // adaptive quality
    frames++; if (frames > 20 && frames < 140) { slowT += (performance.now() - now); if (frames === 139) { const avg = slowT / 119; if (avg > 34 && quality === 2) { quality = 1; gtao.enabled = false; } } }
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  /* picking */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  function hitAt(cx, cy) { const r = renderer.domElement.getBoundingClientRect(); ptr.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera); const hits = ray.intersectObjects(scene.children, true).filter(h => h.object.isMesh && !h.object.userData.shell && !h.object.userData.noPick && h.object.material?.visible !== false); return hits; }
  function pick(cx, cy) { for (const h of hitAt(cx, cy)) { if (h.object.userData.item) return { item: h.object.userData.item, pid: h.object.userData.item.userData.id, point: h.point }; if (h.object.userData.pid) return { pid: h.object.userData.pid, obj: h.object, point: h.point }; if (h.object.material?.transparent) continue; return null; } return null; }

  /* dragging (rearrange) */
  let drag = null; const plane = new THREE.Plane(), hp = new THREE.Vector3();
  function surfaceY(x, z) { const down = new THREE.Raycaster(new THREE.Vector3(x, 2.4, z), new THREE.Vector3(0, -1, 0)); const hs = down.intersectObjects(scene.children, true).filter(h => h.object.isMesh && !h.object.userData.item && !h.object.userData.shell && h.face && h.face.normal.y > -0.1); return hs.length ? hs[0].point.y : 0; }
  function startDrag(item) { if (item.userData.kind === 'fixed') return false; drag = item; controls.enabled = false; const n = item.userData.kind === 'wall' ? new THREE.Vector3(0, 0, 1).applyQuaternion(item.quaternion) : new THREE.Vector3(0, 1, 0); plane.setFromNormalAndCoplanarPoint(n, item.position); return true; }
  function moveDrag(cx, cy) { if (!drag) return; const r = renderer.domElement.getBoundingClientRect(); ptr.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera); if (!ray.ray.intersectPlane(plane, hp)) return; const m = .15;
    if (drag.userData.kind === 'wall') { drag.position.x = THREE.MathUtils.clamp(hp.x, -L.W + .01, L.W - .01); drag.position.z = THREE.MathUtils.clamp(hp.z, -L.D + .01, L.D - .01); drag.position.y = THREE.MathUtils.clamp(hp.y, .5, L.H - .3); }
    else { drag.position.x = THREE.MathUtils.clamp(hp.x, -L.W + m, L.W - m); drag.position.z = THREE.MathUtils.clamp(hp.z, -L.D + m, L.D - m); if (drag.userData.kind === 'top') { drag.visible = false; drag.position.y = surfaceY(drag.position.x, drag.position.z) + .005; drag.visible = true; } plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), drag.position); } }
  function endDrag() { const d = drag; drag = null; controls.enabled = true; return d; }

  function layout() { return items.map(it => ({ id: it.userData.id, key: it.userData.key, kind: it.userData.kind, p: it.position.toArray(), q: it.quaternion.toArray(), noTag: it.userData.noTag })); }
  function remove(item) { scene.remove(item); items = items.filter(i => i !== item); tagList = tagList.filter(t => t.item !== item); for (const l of item.userData.lights) { const i = lights.indexOf(l); if (i >= 0) lights.splice(i, 1); } hooks.onTags?.(tagList); }
  function rotate(item) { item.rotateY(P / 2); }
  function add(id) { // place in front of camera on floor or desk
    const it = makeItem(id); if (!it) return; const spec = Object.values(ROOMS).flatMap(r => r.items).find(s => s.id === id); const kind = kindOf(spec?.at || 'side'); it.userData.kind = kind; it.userData.key = id + '_add_' + Date.now();
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
    if (kind === 'wall') { const r = new THREE.Raycaster(new THREE.Vector3(camera.position.x, 1.5, camera.position.z), dir); const h = r.intersectObjects(base.g.children, false)[0]; if (h) { it.position.copy(h.point).addScaledVector(h.face.normal.clone().transformDirection(h.object.matrixWorld), .012); it.position.y = 1.5; it.lookAt(it.position.clone().add(h.face.normal.clone().transformDirection(h.object.matrixWorld))); } }
    else { const p = camera.position.clone().addScaledVector(dir, 1.0); it.position.set(THREE.MathUtils.clamp(p.x, -L.W + .3, L.W - .3), 0, THREE.MathUtils.clamp(p.z, -L.D + .3, L.D - .3)); if (kind === 'top') it.position.y = surfaceY(it.position.x, it.position.z); }
    scene.add(it); finishPlace(it); if (cozy) setCozy(true); hooks.onTags?.(tagList); return it;
  }
  function tagWorld(t) { if (t.item) return t.item.localToWorld(t.local.clone()); if (t.abs) { const p = t.off.clone(); return t.obj.parent.localToWorld(p); } const bb = new THREE.Box3().setFromObject(t.obj); return bb.getCenter(new THREE.Vector3()).add(t.off); }
  function focus(pos, normal) {
    const tgt = pos.clone(); let dir = normal ? normal.clone() : camera.position.clone().sub(tgt).setY(0).normalize(); if (!normal) dir.y = .35; dir.normalize();
    const p1 = tgt.clone().addScaledVector(dir, .85); p1.x = THREE.MathUtils.clamp(p1.x, -L.W + .15, L.W - .15); p1.z = THREE.MathUtils.clamp(p1.z, -L.D + .15, L.D - .15); p1.y = THREE.MathUtils.clamp(p1.y, .6, L.H - .2);
    focusAnim = { t: 0, p0: camera.position.clone(), p1, t0: controls.target.clone(), t1: tgt };
  }
  function unfocus() { focusAnim = { t: 0, p0: camera.position.clone(), p1: home.pos.clone(), t0: controls.target.clone(), t1: home.tgt.clone() }; }
  function occluded(p) { const d = p.distanceTo(camera.position); ray.set(camera.position, p.clone().sub(camera.position).normalize()); const h = ray.intersectObjects(scene.children, true).find(h => h.object.isMesh && !h.object.userData.shell && !h.object.material?.transparent && !h.object.userData.noPick); return h && h.distance < d - .12; }

  function jump(p, tg) { focusAnim = null; intro = null; camera.position.copy(p); controls.target.copy(tg); controls.update(); }
  return { get composer() { return composer; }, jump, open, setCozy, get cozy() { return cozy; }, pick, startDrag, moveDrag, endDrag, layout, remove, rotate, add, tags: () => tagList, tagWorld, focus, unfocus, occluded, camera, controls, renderer, stop, resume: () => { if (!raf) loop(); }, get scene() { return scene; }, get L() { return L; }, renderOnce: () => composer.render(), setQuality: (q) => { quality = q; if (gtao) gtao.enabled = q >= 2; } };
}
