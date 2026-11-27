(() => {
const L = window.BJJ.landing;
const svg = document.querySelector('[data-story]');
if (!svg) return;
const NS = 'http://www.w3.org/2000/svg';
const PI = Math.PI;
const { clamp } = L;
const sm = (t) => t * t * (3 - 2 * t);
const back = (t) => sm(t) + 0.4 * Math.sin(PI * t) * t * t;
const mix = (a, b, t) => a + (b - a) * t;
const q = (v) => Math.round(v * 10) / 10;
const mk = (tag, attrs, parent) => {
const e = document.createElementNS(NS, tag);
for (const k in attrs) e.setAttribute(k, attrs[k]);
(parent || svg).appendChild(e);
return e;
};
const set = (e, k, v) => {
if (e['$' + k] !== v) e.setAttribute(k, (e['$' + k] = v));
};
const T = svg.dataset.beats.split(',').map(Number);
const at = (b, f) => T[b] + (T[b + 1] - T[b]) * f;
const INK = '#141211';
const RED = '#d90e14';
const GOLD = '#e2c25a';
const backdrop = mk('g');
const iris = mk('g');
const cam = mk('g', {}, iris);
const [floor, under, air, people, hands, over] = [0, 0, 0, 0, 0, 0].map(() => mk('g', {}, cam));
const G = 300;
const STAND = 59;
const FEET = 6;
const TOR = 42;
const NECK = 3.5;
const HEAD = 12.5;
const SH = 16.5;
const SD = 8.5;
const HP = 9.5;
const HD = 7.5;
const UA = 23;
const FA = 21;
const TH = 28.5;
const SN = 28.5;
const CAP = 'M-1.05 .2A1.06 1.06 0 1 1 1.05 .2C.98-.2 .62-.6 .12-.52S-.9-.22-1.05 .2Z';
const HAIR = [
CAP,
`${CAP}M-.44-1.28a.44 .44 0 1 0 .88 0a.44 .44 0 1 0-.88 0`,
`${CAP}M.86-.42c.78-.1 1.06 .6 .78 1.22c-.2 .42-.62 .32-.62-.1c0-.36-.3-.66-.16-1.12Z`,
'M-1.22 .12A1.25 1.25 0 1 1 1.22 .12C1-.3 .5-.5 0-.5S-1-.3-1.22 .12Z',
];
const BLACK = { gi: '#1c1a19', ga: '#2d2927', gd: '#4a4440', gf: '#262321' };
const CAST = {
t1: Object.assign({ u: 1.08, belt: '#e9b83a', bar: INK, skin: '#8d5a3b', hair: '#1f1714', cut: 3 }, BLACK),
t2: { u: 1.06, gi: '#e58ca8', ga: '#ea9bb4', gd: '#c56c89', gf: '#d97f9c', belt: '#e8862e', bar: INK, skin: '#e9b995', hair: '#7a3b1e', cut: 2 },
partner: { u: 1.12, gi: '#3767aa', ga: '#4274b8', gd: '#254b84', gf: '#2f5c9b', belt: '#f7f4ee', bar: INK, skin: '#f1c9a5', hair: '#b07a3c', cut: 1 },
mestre: Object.assign({ u: 1.21, belt: '#060606', bar: RED, skin: '#b9805b', hair: '#1f1714', cut: 0 }, BLACK),
hero: Object.assign({ u: 1.15, belt: '#f7f4ee', bar: INK, skin: '#e0aa85', hair: '#3b2a22', cut: 0 }, BLACK),
};
const ids = Object.keys(CAST);
const figs = {};
const tracks = {};
let now = {};
ids.forEach((id) => {
const c = CAST[id];
const u = c.u;
const g = mk('g', {}, people);
const limb = (col, w, parent) => mk('path', { fill: 'none', stroke: col, 'stroke-width': q(w * u), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, parent || g);
const F = (figs[id] = { c, g });
F.shadow = mk('ellipse', { fill: INK, opacity: 0.13 }, g);
F.armB = limb(c.gf, 8.4);
F.leg = [limb(c.gi, 10.4), limb(c.gi, 10.4)];
F.leg.forEach((l) => l.setAttribute('stroke-linecap', 'butt'));
F.foot = [limb(c.skin, 5.8), limb(c.skin, 5.8)];
F.torso = mk('path', { fill: c.gi, stroke: c.gi, 'stroke-width': q(7 * u), 'stroke-linejoin': 'round' }, g);
F.vee = mk('path', { fill: c.skin }, g);
F.lapel = limb(c.gd, 1.9);
F.band = mk('path', { fill: 'none', stroke: c.belt, 'stroke-width': q(5 * u) }, g);
F.ends = limb(c.belt, 3.4);
F.tip = limb(c.bar, 3.4);
F.knot = mk('rect', { fill: c.belt, rx: q(1.6 * u) }, g);
F.neck = limb(c.skin, 6.2);
F.head = mk('circle', { fill: c.skin, r: q(HEAD * u) }, g);
F.hair = mk('path', { fill: c.hair, d: HAIR[c.cut] }, g);
F.face = mk('g', {}, g);
F.eye = [mk('circle', { fill: INK, r: 0.105, cy: 0.1 }, F.face), mk('circle', { fill: INK, r: 0.105, cy: 0.1 }, F.face)];
F.mouth = mk('path', { fill: 'none', stroke: '#7a3b2a', 'stroke-width': 0.1, 'stroke-linecap': 'round' }, F.face);
F.arm = [limb(c.ga, 8.4), limb(c.ga, 8.4)];
F.hand = [mk('circle', { fill: c.skin, r: q(4.3 * u) }, hands), mk('circle', { fill: c.skin, r: q(4.3 * u) }, hands)];
tracks[id] = [{ t: -1, e: 0, x: 200, g: G, h: STAND, u, lean: 0, turn: 0, head: 0, ht: 0, nod: 0, sm: 0.45, op: 0, tie: 1, sw: 0, fl: [200 - FEET * u, G], fr: [200 + FEET * u, G], hl: [0, 200, G, 0], hr: [0, 200, G, 0], al: 0, ar: 0 }];
});
const key = (id, b, f, o = {}) => {
const tr = tracks[id];
const prev = tr[tr.length - 1];
const k = Object.assign({}, prev, { t: at(b, f), e: 0 });
for (const n in o) if (!/^(f|h[lr]|g[lr])$/.test(n)) k[n] = o[n];
if (o.f) {
k.fl = [k.x + o.f[0] * k.u, k.g];
k.fr = [k.x + o.f[1] * k.u, k.g];
}
['l', 'r'].forEach((s) => {
const h = `h${s}`;
const p = prev[h];
if (h in o) {
k[h] = o[h] ? [1, o[h][0], o[h][1], p[3]] : [0, p[1], p[2], p[3]];
if (o[h] && !p[0]) prev[h] = [0, o[h][0], o[h][1], p[3]];
}
const grip = `g${s}`;
if (grip in o) {
k[h] = k[h].slice();
k[h][3] = o[grip] ? 1 : 0;
if (o[grip]) k[`a${s}`] = o[grip];
}
});
tr.push(k);
return k;
};
const walk = (id, b0, f0, b1, f1, x1, o = {}) => {
const tr = tracks[id];
const k0 = Object.assign({}, tr[tr.length - 1], { t: at(b0, f0), e: 0 });
tr.push(k0);
const x0 = (k0.fl[0] + k0.fr[0]) / 2;
const D = x1 - x0;
const dir = Math.sign(D) || 1;
const u1 = o.u || k0.u;
const g1 = o.g || k0.g;
const n = Math.max(1, Math.ceil(Math.abs(D) / ((o.step || 15) * k0.u)));
const steps = o.side ? 2 * n : n + 1;
const turn = o.turn !== undefined ? o.turn : o.side ? k0.turn : dir;
const gap = (Math.abs(turn) < 0.5 ? FEET : 1.6) * u1;
const lead = dir < 0 ? 'fl' : 'fr';
const t0 = at(b0, f0);
const t1 = at(b1, f1);
const feet = { fl: k0.fl, fr: k0.fr };
for (let k = 1; k <= steps; k++) {
const far = o.side ? Math.ceil(k / 2) / n : Math.min(1, k / n);
const foot = (k % 2 ? lead : lead === 'fl' ? 'fr' : 'fl');
feet[foot] = [x0 + D * far + (foot === 'fl' ? -gap : gap), mix(k0.g, g1, far)];
const w = k / steps;
const last = k === steps;
tr.push(
Object.assign({}, tr[tr.length - 1], { t: mix(t0, t1, mix(w, sm(w), 0.5)), e: 2, x: (feet.fl[0] + feet.fr[0]) / 2, g: (feet.fl[1] + feet.fr[1]) / 2, u: mix(k0.u, u1, w), fl: feet.fl, fr: feet.fr, turn, lean: last ? 0 : dir * (o.side ? 0 : 4), sw: last || o.side ? 0 : k % 2 ? 0.8 : -0.8 }, o.fade ? { op: Math.min(1, k / o.fade) } : null),
);
}
};
const poseAt = (tr, p) => {
let i = 0;
while (i < tr.length - 2 && p >= tr[i + 1].t) i++;
const a = tr[i];
const b = tr[i + 1] || a;
const lin = b === a ? 0 : clamp((p - a.t) / (b.t - a.t));
const e = b.e === 2 ? lin : b.e === 1 ? back(lin) : sm(lin);
const P = {};
for (const n in a) {
const va = a[n];
P[n] = typeof va === 'number' ? mix(va, b[n], e) : Array.isArray(va) && typeof va[0] === 'number' ? va.map((v, j) => mix(v, b[n][j], e)) : va;
}
P.al = b.hl[3] >= a.hl[3] ? b.al : a.al;
P.ar = b.hr[3] >= a.hr[3] ? b.ar : a.ar;
[['fl', a.fl, b.fl], ['fr', a.fr, b.fr]].forEach(([n, fa, fb]) => {
const d = Math.hypot(fb[0] - fa[0], fb[1] - fa[1]);
if (d > 1.5) P[n][1] -= Math.min(7 * P.u, 2 + d * 0.22) * Math.sin(PI * lin);
});
return P;
};
const ik = (ax, ay, bx, by, l1, l2, px, py, k) => {
let dx = bx - ax;
let dy = by - ay;
const d = Math.hypot(dx, dy) || 0.001;
const m = Math.min(d, (l1 + l2) * 0.998);
dx /= d;
dy /= d;
const a = (l1 * l1 - l2 * l2 + m * m) / (2 * m);
const h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * k;
const s = -dy * px + dx * py < 0 ? -1 : 1;
return [ax + dx * a - dy * h * s, ay + dy * a + dx * h * s, ax + dx * m, ay + dy * m];
};
const frame = (P) => {
const u = P.u;
const a = (P.lean * PI) / 180;
const t = (clamp(P.turn, -1, 1) * PI) / 2;
const ca = Math.cos(t);
const sa = Math.sin(t);
const ux = Math.sin(a);
const uy = -Math.cos(a);
const rx = -uy;
const ry = ux;
const hx = P.x;
const sw = SH * u * ca;
const hw = HP * 0.62 * u * ca;
const leg = (TH + SN) * u * 0.985;
let hy = P.g - P.h * u;
[P.fl, P.fr].forEach((f, i) => {
const dx = f[0] - hx - (i ? hw : -hw);
hy = Math.max(hy, f[1] - 3 * u - Math.sqrt(Math.max(0, leg * leg - dx * dx)));
});
const sx = hx + ux * TOR * u;
const sy = hy + uy * TOR * u;
const arm = (UA + FA) * u * 0.988;
const sh = [-1, 1].map((s) => [sx + s * rx * sw - ux * 2 * u, sy + s * ry * sw - uy * 2 * u]);
const k = a + (P.head * PI) / 180;
return {
u, ca, sa, ux, uy, rx, ry, hx, hy, sx, sy, sh, k,
hdx: sx + Math.sin(k) * (NECK + HEAD) * u,
hdy: sy - Math.cos(k) * (NECK + HEAD) * u + P.nod * 1.2 * u,
hip: [-1, 1].map((s) => [hx + s * rx * hw, hy + s * ry * hw]),
rest: [-1, 1].map((s, i) => [sh[i][0] - s * P.sw * sa * 9 * u, sh[i][1] + arm - Math.abs(P.sw) * 2 * u]),
};
};
const anchor = (id, name) => {
const R = now[id];
const B = R.B;
const u = B.u;
const on = (down, fwd) => [B.sx - B.ux * down * u + B.rx * B.sa * fwd * u, B.sy - B.uy * down * u + B.ry * B.sa * fwd * u];
if (name === 'collar') return on(14, 5.5);
if (name === 'chest') return on(19, 2);
const s = name[2] === 'R' ? 1 : 0;
if (name[0] === 's') return [B.sh[s][0] + B.ux * 5 * u, B.sh[s][1] + B.uy * 5 * u];
reach(id, s);
return name[0] === 'e' ? R.el[s] : R.hand[s];
};
function reach(id, s) {
const R = now[id];
if (R.hand[s]) return;
const { P, B } = R;
const h = s ? P.hr : P.hl;
const spec = s ? P.ar : P.al;
const sh = B.sh[s];
let x = h[0] ? h[1] : B.rest[s][0];
let y = h[0] ? h[2] : B.rest[s][1];
if (h[0] > 0 && h[0] < 1) {
const wide = Math.abs(B.sa) > 0.5 ? B.sa < 0 : !s;
const polar = (px, py) => {
const a = Math.atan2(py - sh[1], px - sh[0]);
return [wide && a < 0 ? a + 2 * PI : a, Math.min(Math.hypot(px - sh[0], py - sh[1]), (UA + FA) * B.u)];
};
const from = polar(B.rest[s][0], B.rest[s][1]);
const to = polar(h[1], h[2]);
const a = mix(from[0], to[0], h[0]);
const l = mix(from[1], to[1], h[0]);
x = sh[0] + Math.cos(a) * l;
y = sh[1] + Math.sin(a) * l;
}
R.hand[s] = [x, y];
if (h[3] > 0.001 && spec) {
const A = anchor(spec[0], spec[1]);
x = mix(x, A[0] + (spec[2] || 0), h[3]);
y = mix(y, A[1] + (spec[3] || 0), h[3]);
}
const j = ik(sh[0], sh[1], x, y, UA * B.u, FA * B.u, (s ? 1 : -1) * B.ca * 0.8 - B.sa * 0.9, 0.45, 1);
R.el[s] = [j[0], j[1]];
R.hand[s] = [j[2], j[3]];
}
const line = (...p) => `M${p.map((v) => `${q(v[0])} ${q(v[1])}`).join('L')}`;
function paint(id) {
const F = figs[id];
const R = now[id];
const { P, B } = R;
const c = F.c;
const show = B ? 'inline' : 'none';
set(F.g, 'display', show);
F.hand.forEach((h) => set(h, 'display', show));
if (!B) return;
const op = q(P.op);
set(F.g, 'opacity', op);
const { u, ca, sa, ux, uy, rx, ry, hx, hy, sx, sy } = B;
const pt = (ox, oy, up, right) => [ox + ux * up * u + rx * right * u, oy + uy * up * u + ry * right * u];
reach(id, 0);
reach(id, 1);
const far = sa > 0.5 ? 0 : sa < -0.5 ? 1 : -1;
const feet = [P.fl, P.fr];
feet.forEach((f, s) => {
const side = s ? 1 : -1;
const ay = f[1] - 3 * u;
const j = ik(B.hip[s][0], B.hip[s][1], f[0], ay, TH * u, SN * u, sa + side * ca * 0.5, -0.2, Math.abs(sa) + ca * 0.22);
set(F.leg[s], 'd', line(B.hip[s], j, [j[2], j[3]]));
set(F.leg[s], 'stroke', far === s ? c.gf : c.gi);
set(F.foot[s], 'd', line([j[2] - sa * 2.5 * u, j[3] + 0.1 * u], [j[2] + sa * 8.2 * u + side * ca * 2.4 * u, j[3] + 0.1 * u]));
});
set(F.shadow, 'cx', q((feet[0][0] + feet[1][0]) / 2));
set(F.shadow, 'cy', q(P.g + 1.5));
set(F.shadow, 'rx', q(Math.abs(feet[1][0] - feet[0][0]) / 2 + 15 * u));
set(F.shadow, 'ry', q(3.6 * u));
const tw = Math.hypot(SH * ca, SD * sa) - 3.5;
const bw = Math.hypot(HP * ca, HD * sa) - 2.4;
set(F.torso, 'd', `${line(pt(sx, sy, 0, -tw), pt(sx, sy, 0, tw), pt(hx, hy, -8, bw + 2), pt(hx, hy, -8, -bw - 2))}Z`);
const wb = mix(bw + 2, tw, 0.25) + 3.5;
const W = pt(hx, hy, 5, 0);
set(F.band, 'd', line(pt(W[0], W[1], 0, -wb), pt(W[0], W[1], 0, wb)));
const front = sa * (tw + 2.2) * 0.55;
const nL = pt(sx, sy, 1, -5 * ca + front);
const nR = pt(sx, sy, 1, 5 * ca + front);
const low = pt(W[0], W[1], 2.5, 4.5 * ca + sa * wb * 0.72);
const cross = [mix(nL[0], low[0], 0.52), mix(nL[1], low[1], 0.52)];
set(F.vee, 'd', `${line(nL, nR, cross)}Z`);
set(F.lapel, 'd', `${line(nL, low)}${line(nR, cross)}`);
const K = pt(W[0], W[1], 0, sa * wb * 0.9);
const tied = sm(clamp((P.tie - 0.3) / 0.35));
const loose = 1 - sm(clamp((P.tie - 0.62) / 0.38));
const ks = 5.6 * u * tied;
set(F.knot, 'x', q(K[0] - ks / 2));
set(F.knot, 'y', q(K[1] - ks / 2));
set(F.knot, 'width', q(ks));
set(F.knot, 'height', q(ks));
set(F.knot, 'transform', `rotate(${q(P.lean)} ${q(K[0])} ${q(K[1])})`);
const E = [-1, 1].map((s, i) => {
const hang = [K[0] + (s * 3.6 - sa * 1.5) * u, K[1] + (s < 0 ? 13 : 11.5) * u];
return [mix(hang[0], R.hand[i][0], loose), mix(hang[1], R.hand[i][1], loose)];
});
set(F.ends, 'd', `${line(K, E[0])}${line(K, E[1])}`);
set(F.tip, 'd', line([mix(K[0], E[0][0], 0.6), mix(K[1], E[0][1], 0.6)], E[0]));
set(F.tip, 'opacity', q(1 - loose));
const hr = HEAD * u;
const t2 = (clamp(P.turn + P.ht, -1, 1) * PI) / 2;
const c2 = Math.cos(t2);
const s2 = Math.sin(t2);
const deg = (B.k * 180) / PI;
set(F.neck, 'd', line(pt(sx, sy, -1, 0), [B.hdx, B.hdy]));
set(F.head, 'cx', q(B.hdx));
set(F.head, 'cy', q(B.hdy));
set(F.hair, 'transform', `translate(${q(B.hdx)} ${q(B.hdy)}) rotate(${q(deg - s2 * 34)}) scale(${q(hr)})`);
set(F.face, 'transform', `translate(${q(B.hdx + s2 * hr * 0.5)} ${q(B.hdy + P.nod * 2 * u)}) rotate(${q(deg)}) scale(${q(hr)})`);
F.eye.forEach((e, s) => {
set(e, 'cx', q((s ? 0.36 : -0.36) * c2));
set(e, 'opacity', q(clamp(1 - 1.5 * Math.max(0, s ? -s2 : s2))));
});
const mw = 0.27 * (0.5 + 0.5 * c2);
set(F.mouth, 'd', `M${q(-mw)} .5Q0 ${q(0.5 + P.sm * 0.34)} ${q(mw)} .5`);
[0, 1].forEach((s) => {
const d = line(B.sh[s], R.el[s], R.hand[s]);
set(F.arm[s], 'd', far === s ? '' : d);
if (far === s) set(F.armB, 'd', d);
set(F.hand[s], 'cx', q(R.hand[s][0]));
set(F.hand[s], 'cy', q(R.hand[s][1]));
set(F.hand[s], 'opacity', op);
});
if (far < 0) set(F.armB, 'd', '');
}
const q2 = (v) => Math.round(v * 100) / 100;
const tr = (...pts) => {
const k = pts.map(([b, f, v]) => [at(b, f), v]);
return (p) => {
let i = 0;
while (i < k.length - 2 && p >= k[i + 1][0]) i++;
const a = k[i];
const b = k[i + 1] || a;
return b === a ? a[1] : mix(a[1], b[1], sm(clamp((p - a[0]) / (b[0] - a[0]))));
};
};
const props = [];
const tw = (el, o) => {
props.push((p) => {
for (const k in o) set(el, k, q2(o[k](p)));
});
return el;
};
const place = (el, x, y, s = 1, r = 0) => {
const v = (f, p) => (typeof f === 'function' ? f(p) : f);
props.push((p) => set(el, 'transform', `translate(${q(v(x, p))} ${q(v(y, p))}) rotate(${q(v(r, p))}) scale(${q2(v(s, p))})`));
return el;
};
const HERO = 'hero';
const PT = 'partner';
const T1 = 't1';
const T2 = 't2';
const M = 'mestre';
const U = (id) => CAST[id].u;
const X0 = 154;
const LINE = [86, 164, 250, 328];
const BACK = 291;
const MID = 304;
const FRONT = 313;
const HX = 226;
const END = { t1: 62, partner: 294, t2: 352 };
const reachOf = (u) => (UA + FA) * u * 0.985;
const shoulders = (x, u, g = G, turn = 0) => [-1, 1].map((s) => [x + s * SH * u * Math.cos((turn * PI) / 2), g - (STAND + TOR - 2) * u]);
const meet = (xa, ua, xb, ub) => {
const a = shoulders(xa, ua)[1];
const b = shoulders(xb, ub)[0];
const ra = reachOf(ua);
const rb = reachOf(ub);
const dx = b[0] - a[0];
const dy = b[1] - a[1];
const d = Math.hypot(dx, dy);
const along = (ra * ra - rb * rb + d * d) / (2 * d);
const up = Math.sqrt(Math.max(0, ra * ra - along * along));
return [a[0] + (dx * along + dy * up) / d, a[1] + (dy * along - dx * up) / d];
};
const HI = [meet(LINE[0], U(T1), LINE[1], U(HERO)), meet(LINE[1], U(HERO), LINE[2], U(PT)), meet(LINE[2], U(PT), LINE[3], U(T2))];
const hs = shoulders(HX, U(HERO), FRONT);
const UP = [hs[0][0] - 0.105 * reachOf(U(HERO)), hs[0][1] - 0.9945 * reachOf(U(HERO))];
const WRIST = [0.5, 5];
const rise = shoulders(0, U(M), FRONT, 0.15)[1][1] - UP[1] - WRIST[1];
const MX = UP[0] + WRIST[0] - Math.sqrt(reachOf(U(M)) ** 2 - rise * rise) - shoulders(0, U(M), FRONT, 0.15)[1][0];
const R = 150;
let cx = 200;
let cy = 190;
let rx = R;
let ry = R;
const ovals = [];
const oval = (attrs, parent) => {
const e = mk('ellipse', attrs, parent);
ovals.push(e);
return e;
};
oval({ fill: '#ece2d0' }, backdrop);
tw(oval({ fill: '#f3d684' }, backdrop), { opacity: tr([8, 0.15, 0], [8, 0.55, 0.6]) });
const pulse = tw(mk('ellipse', { fill: 'none', stroke: GOLD, 'stroke-width': 2 }, backdrop), { opacity: tr([8, 0.18, 0], [8, 0.26, 0.9], [8, 0.72, 0]) });
const PULSE = tr([8, 0.2, 0], [8, 0.72, 34]);
props.push((p) => {
const k = PULSE(p);
set(pulse, 'cx', q(cx));
set(pulse, 'cy', q(cy));
set(pulse, 'rx', q(rx + k));
set(pulse, 'ry', q(ry + k));
});
const DAY = [[4, 0.06, 0], [4, 0.4, 1], [5, 0.02, 1], [5, 0.26, 0]];
oval({}, mk('clipPath', { id: 'story-disc' }, backdrop));
const town = tw(mk('g', { 'clip-path': 'url(#story-disc)' }, backdrop), { opacity: tr(...DAY) });
mk('rect', { width: 400, height: 400, fill: '#f9edc9' }, town);
const SUN = tr([4, 0.06, 0.75], [4, 0.56, -0.56], [5, 0.02, -0.56], [5, 0.26, 0.75]);
const sun = place(mk('g', {}, town), () => cx + 0.58 * rx, (p) => cy + ry * SUN(p));
mk('circle', { r: 31, fill: '#f6d778', opacity: 0.45 }, sun);
mk('circle', { r: 19, fill: '#f0c544' }, sun);
mk('rect', { y: 262, width: 400, height: 138, fill: '#e4d6ba' }, town);
const built = (delay) => place(mk('g', {}, town), 0, tr([4, 0.1 + delay, 120], [4, 0.42 + delay, 0], [5, 0.02, 0], [5, 0.24, 120]));
const part = (g, d, fill) => mk('path', { d, fill }, g);
const lit = (g, d, i) => tw(part(g, d, '#ffd45a'), { opacity: tr([4, 0.6 + i * 0.07, 0], [4, 0.68 + i * 0.07, 1]) });
const school = built(0);
part(school, 'M60 264V204H128V264Z', '#d3c3a6');
part(school, 'M55 205L94 184L133 205Z', '#bfa98a');
part(school, 'M93 184V168H95V184ZM95 168L106 172L95 176Z', RED);
part(school, 'M88 264V246H100V264ZM66 213h9v9h-9zM80 213h9v9h-9zM99 213h9v9h-9zM113 213h9v9h-9zM66 230h9v9h-9zM113 230h9v9h-9z', '#b3a07e');
lit(school, 'M66 213h9v9h-9zM80 213h9v9h-9zM99 213h9v9h-9zM113 213h9v9h-9z', 0);
const office = built(0.05);
part(office, 'M190 264V138H234V264Z', '#c8b697');
part(office, 'M211 138V124H213V138Z', '#b3a07e');
const panes = [0, 1, 2, 3, 4, 5].map((r) => `M196 ${146 + r * 18}h12v10h-12zM216 ${146 + r * 18}h12v10h-12z`).join('');
part(office, panes, '#ae9b78');
lit(office, panes, 1);
const house = built(0.1);
part(house, 'M298 264V231H346V264Z', '#dccdb1');
part(house, 'M291 232L322 209L353 232Z', '#c8755a');
part(house, 'M327 264V245H337V264ZM305 239h11v11h-11z', '#b3a07e');
lit(house, 'M305 239h11v11h-11z', 2);
const trees = built(0.14);
part(trees, 'M152 264V250h3v14ZM266 264V252h3v12Z', '#a8946f');
part(trees, 'M153.500 237a12 12 0 1 0 .01 0ZM267.5 242a10 10 0 1 0 .01 0Z', '#b6c09a');
const slab = { 'stroke-width': 5, 'stroke-linejoin': 'round' };
mk('path', Object.assign({ d: 'M26 324L63 285H337L374 324V329H26Z', fill: '#465362', stroke: '#465362' }, slab), floor);
mk('path', Object.assign({ d: 'M26 322L63 285H337L374 322Z', fill: '#5f6f7e', stroke: '#5f6f7e' }, slab), floor);
mk('path', { d: 'M131 284L111 323M200 284V323M269 284L289 323M43 302H357', fill: 'none', stroke: '#74848f', 'stroke-width': 1.3 }, floor);
tw(mk('path', { d: 'M200 302H279L289 323H200Z', fill: GOLD }, floor), { opacity: tr([7, 0.22, 0], [7, 0.52, 0.34]) });
tw(mk('path', { d: 'M200 302V284M200 302V323M200 302H43M200 302H357M131 284L111 323M269 284L289 323M200 285H63M200 285H337M200 323H26M200 323H374', fill: 'none', stroke: GOLD, 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-dasharray': 180 }, floor), {
'stroke-dashoffset': tr([7, 0.04, 180], [7, 0.46, 0]),
opacity: tr([7, 0.02, 0], [7, 0.08, 0.95]),
});
const ripple = (x, y, a) =>
tw(mk('ellipse', { cx: x, cy: y, fill: 'none', stroke: GOLD, 'stroke-width': 1.8 }, floor), { rx: tr([7, a, 3], [7, a + 0.3, 46]), ry: tr([7, a, 1], [7, a + 0.3, 10.5]), opacity: tr([7, a - 0.01, 0], [7, a, 0.95], [7, a + 0.3, 0]) });
ripple(HX + FEET * U(HERO), FRONT, 0.36);
ripple(HX - FEET * U(HERO), FRONT, 0.5);
const FX = 208;
const FY = 178;
tw(mk('circle', { cx: FX, cy: 214, fill: 'none', stroke: '#f6f2eb', 'stroke-width': 320 }, under), {
r: tr([2, 0.1, 430], [2, 0.5, 278], [4, 0, 278], [4, 0.2, 430]),
opacity: tr([2, 0.1, 0], [2, 0.5, 0.62], [4, 0, 0.62], [4, 0.2, 0]),
});
const ring = tw(place(mk('g', {}, over), FX, FY, tr([2, 0.12, 5], [2, 0.6, 1], [2, 0.68, 0.2]), tr([2, 0.12, -90], [2, 0.6, 0])), { opacity: tr([2, 0.1, 0], [2, 0.22, 1], [2, 0.6, 1], [2, 0.68, 0]) });
const thin = { fill: 'none', stroke: GOLD, 'stroke-width': 1.7, 'vector-effect': 'non-scaling-stroke' };
mk('circle', Object.assign({ r: 30 }, thin), ring);
mk('path', Object.assign({ d: 'M0-37V-26M0 26V37M-37 0H-26M26 0H37' }, thin), ring);
const STAR = 'M0-7Q1.2-1.2 7 0Q1.2 1.2 0 7Q-1.2 1.2-7 0Q-1.2-1.2 0-7Z';
const spark = (i, b, t0, bx, by, via, to, up = [b, t0 + 0.36]) => {
const g = mk('path', { d: STAR, fill: GOLD }, over);
const dx = (i - 1) * 18;
const hy = i === 1 ? 116 : 125;
const out = 0.44 + i * 0.07;
const home = 0.02 + i * 0.04;
const moments = (born, by0, over0, there, crown) => tr([b, t0, born], [b, t0 + 0.16, by0], [up[0], up[1], over0], [4, out, over0], [4, out + 0.18, there], [5, home, there], [5, home + 0.24, over0], [8, 0.12, over0], [8, 0.42, crown]);
const X = moments(bx, via[0], dx, to[0], UP[0] + dx * 1.05);
const F = moments(0, 0, 1, 0, 0);
const Y = moments(by, via[1], hy, to[1], UP[1] - (i === 1 ? 40 : 29));
const S = tr([b, t0 - 0.06, 0], [b, t0 + 0.06, 1.3], [up[0], up[1], 0.9], [4, out, 0.9], [4, out + 0.18, 0.55], [5, home, 0.55], [5, home + 0.24, 0.9], [8, 0.12, 0.9], [8, 0.42, 1.35]);
props.push((p) => set(g, 'transform', `translate(${q(X(p) + F(p) * now[HERO].P.x)} ${q(Y(p))}) rotate(${q(p * 1100 + i * 45)}) scale(${q2(S(p))})`));
};
spark(0, 0, 0.56, X0, 226, [X0 - 40, 196], [94, 217], [1, 0.36]);
spark(1, 1, 0.62, 208, 180, [200, 146], [212, 151]);
spark(2, 2, 0.56, FX, FY, [196, 150], [310.5, 244.5]);
HI.forEach(([x, y]) => {
const g = tw(place(mk('g', {}, over), x, y - 3, tr([5, 0.77, 0.2], [5, 0.95, 1.3])), { opacity: tr([5, 0.76, 0], [5, 0.8, 1], [5, 0.89, 1], [5, 1, 0]) });
mk('path', { d: 'M0-7V-13M6-3.500L11.300-6.500M6 3.500L11.300 6.500M0 7V13M-6 3.500L-11.300 6.500M-6-3.500L-11.300-6.500', fill: 'none', stroke: GOLD, 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
});
const waist = FRONT - (STAND + 5) * U(HERO) + 24;
const SPAN = waist - (UP[1] - 46);
const SHOTS = [
{ e: tr([0, 0.72, 1], [1, 0.38, 0]), span: 168, focus: [X0, G - 75] },
{ e: tr([8, 0.16, 0], [8, 0.8, 1]), span: SPAN, focus: [(MX + HX) / 2 + 5, (waist + UP[1] - 46) / 2] },
];
const FOCUS = SHOTS[1].focus;
const OPEN = 320;
const lens = mk('ellipse', {}, mk('clipPath', { id: 'story-iris' }, backdrop));
props.push((p) => {
let e = 0;
const shot = SHOTS.find((s) => (e = s.e(p)) > 0);
set(iris, 'clip-path', shot ? 'url(#story-iris)' : 'none');
if (!shot) return set(cam, 'transform', '');
const s = 1 + e * ((1.88 * ry) / shot.span - 1);
set(cam, 'transform', `translate(${q(cx)} ${q(cy)}) scale(${Math.round(s * 1000) / 1000}) translate(${q(-mix(cx, shot.focus[0], e))} ${q(-mix(cy, shot.focus[1], e))})`);
set(lens, 'cx', q(cx));
set(lens, 'cy', q(cy));
set(lens, 'rx', q(mix(OPEN, rx, e)));
set(lens, 'ry', q(mix(OPEN, ry, e)));
});
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const COLORS = [GOLD, RED, '#fffdf9', GOLD, INK, '#f0c544'];
for (let i = 0; i < 30; i++) {
const ox = UP[0] + (rnd() - 0.5) * 30;
const oy = UP[1] - 12;
const ex = FOCUS[0] + (rnd() - 0.5) * 168;
const ey = FOCUS[1] - 82 + rnd() * 132;
const cx = (ox + ex) / 2 + (rnd() - 0.5) * 40;
const cy = Math.min(oy, ey) - 56 - rnd() * 70;
const t0 = at(8, 0.3 + rnd() * 0.2);
const t1 = Math.min(1, t0 + (T[9] - T[8]) * (0.34 + rnd() * 0.16));
const spin = (rnd() - 0.5) * 1300;
const a0 = rnd() * 360;
const fill = COLORS[i % COLORS.length];
const el = i % 3 ? mk('rect', { x: -2.7, y: -1.4, width: 5.4, height: 2.8, rx: 0.6, fill, opacity: 0 }, air) : mk('circle', { r: 2, fill, opacity: 0 }, air);
props.push((p) => {
const k = clamp((p - t0) / (t1 - t0));
set(el, 'opacity', q2(clamp(k * 10)));
if (!k) return;
const e = 1 - (1 - k) ** 2;
const m = 1 - e;
set(el, 'transform', `translate(${q(m * m * ox + 2 * m * e * cx + e * e * ex)} ${q(m * m * oy + 2 * m * e * cy + e * e * ey)}) rotate(${q(a0 + spin * e)})`);
});
}
const front = (id, b, f0, f1, o = {}) => {
const k = key(id, b, f0);
const turn = o.turn || 0;
key(id, b, (f0 + f1) / 2, { turn: (k.turn + turn) / 2, fl: [k.x - FEET * k.u, k.g] });
key(id, b, f1, Object.assign({}, o, { turn, fr: [k.x + FEET * k.u, k.g] }));
};
key(HERO, 0, 0, { x: X0, f: [-FEET, FEET], op: 1, tie: 0, nod: 1, sm: 0.3, hl: [X0 - 25, 236], hr: [X0 + 25, 236] });
key(HERO, 0, 0.26, { tie: 0.3, hl: [X0 + 6, 234], hr: [X0 - 6, 234] });
key(HERO, 0, 0.5, { e: 1, tie: 0.62, hl: [X0 - 28, 229], hr: [X0 + 28, 229] });
key(HERO, 0, 0.74, { tie: 1, nod: 0, sm: 0.55, hl: 0, hr: 0 });
key(PT, 0, 0.94, { x: 262, turn: -1, f: [-FEET, FEET], sm: 0.6 });
key(PT, 1, 0.32, { op: 1 });
key(HERO, 1, 0.2);
key(HERO, 1, 0.42, { turn: 1 });
key(HERO, 1, 0.5);
key(HERO, 1, 0.68, { lean: 30, head: 8, nod: 0.5, x: X0 - 4, hl: [161, 239], hr: [163, 240] });
key(HERO, 1, 0.8);
key(HERO, 1, 0.96, { lean: 0, head: 0, nod: 0, x: X0, hl: 0, hr: 0 });
key(PT, 1, 0.5);
key(PT, 1, 0.68, { lean: -30, head: -8, nod: 0.5, x: 266, hl: [255, 241], hr: [253, 242] });
key(PT, 1, 0.8);
key(PT, 1, 0.96, { lean: 0, head: 0, nod: 0, x: 262, hl: 0, hr: 0 });
key(HERO, 2, 0.04);
key(HERO, 2, 0.3, { x: 156, h: 55, lean: 5, fr: [173, G], hr: [186, 207], hl: [176, 201] });
key(HERO, 2, 0.5, { x: 158, h: 52, lean: 9, fl: [140.8, G], hr: [192, 205], hl: [179, 199] });
key(PT, 2, 0.04);
key(PT, 2, 0.3, { x: 260, h: 55, lean: -5, fl: [243.4, G], hl: [230, 209], hr: [240, 204] });
key(PT, 2, 0.5, { x: 258, h: 52, lean: -9, fr: [274.8, G], hl: [224.6, 207], hr: [237.6, 201] });
key(HERO, 3, 0.04);
key(HERO, 3, 0.16, { x: 166, fr: [192.1, G] });
key(HERO, 3, 0.28, { x: 176, fl: [158.8, G] });
key(HERO, 3, 0.5, { gr: [PT, 'collar'], gl: [PT, 'elL'] });
key(HERO, 3, 0.68, { lean: 2, x: 172, h: 50 });
key(HERO, 3, 0.86, { lean: 17, x: 181, h: 53 });
key(HERO, 3, 1, { lean: 9, x: 176, h: 52 });
key(PT, 3, 0.04);
key(PT, 3, 0.16, { x: 248, fl: [223.4, G] });
key(PT, 3, 0.28, { x: 238, fr: [254.8, G] });
key(PT, 3, 0.5, { gl: [HERO, 'collar'], gr: [HERO, 'elR'] });
key(PT, 3, 0.68, { lean: -20, x: 233, h: 53 });
key(PT, 3, 0.86, { lean: -3, x: 242, h: 50 });
key(PT, 3, 1, { lean: -9, x: 238, h: 52 });
key(HERO, 4, 0.22, { gl: 0, gr: 0, hl: 0, hr: 0, lean: 3, h: 56 });
key(HERO, 4, 0.32, { x: 168, fr: [170.9, G], turn: 0.4, lean: 0, h: 58 });
key(HERO, 4, 0.42, { x: 164, fl: [157.1, G], turn: 0, h: STAND, ht: 0.2 });
key(HERO, 4, 0.54);
key(HERO, 4, 0.74, { gr: [HERO, 'chest', 2, 1], sm: 0.8 });
key(PT, 4, 0.22, { gl: 0, gr: 0, hl: 0, hr: 0, lean: -3, h: 56 });
key(PT, 4, 0.32, { x: 247, fl: [243.3, G], turn: -0.4, lean: 0, h: 58 });
key(PT, 4, 0.42, { x: 250, fr: [256.7, G], turn: 0, h: STAND, ht: -0.2 });
key(PT, 4, 0.64, { sm: 0.8 });
key(HERO, 5, 0.04);
key(HERO, 5, 0.18, { gr: 0, ht: 0 });
key(T1, 4, 0.72, { x: 12, turn: 1, f: [-1.6, 1.6] });
walk(T1, 4, 0.74, 5, 0.4, LINE[0], { step: 34, fade: 2 });
front(T1, 5, 0.42, 0.52);
key(T2, 4, 0.78, { x: 388, turn: -1, f: [-1.6, 1.6] });
walk(T2, 4, 0.8, 5, 0.42, LINE[3], { step: 34, fade: 2 });
front(T2, 5, 0.44, 0.54);
const palm = (i, side) => [HI[i][0] + side * 3.2, HI[i][1]];
key(HERO, 5, 0.5);
key(HERO, 5, 0.8, { hl: palm(0, 1), hr: palm(1, -1), sm: 1 });
key(PT, 5, 0.5);
key(PT, 5, 0.8, { hl: palm(1, 1), hr: palm(2, -1), sm: 1, ht: 0 });
key(T1, 5, 0.55);
key(T1, 5, 0.82, { hr: palm(0, -1), hl: [LINE[0] - 40, 90], sm: 1, ht: 0.3 });
key(T2, 5, 0.55);
key(T2, 5, 0.82, { hl: palm(2, 1), hr: [LINE[3] + 40, 92], sm: 1, ht: -0.3 });
[HERO, PT, T1, T2].forEach((id) => {
key(id, 5, 0.9);
key(id, 6, 0.22, { hl: 0, hr: 0, sm: 0.6, ht: 0 });
});
walk(T1, 6, 0.22, 6, 0.5, END.t1, { side: true, g: BACK, u: 1.03, step: 26 });
walk(T2, 6, 0.24, 6, 0.52, END.t2, { side: true, g: BACK, u: 1.02, step: 26 });
walk(PT, 6, 0.22, 6, 0.52, END.partner, { g: BACK, u: 1.07, step: 34 });
front(PT, 6, 0.54, 0.64);
walk(HERO, 6, 0.24, 6, 0.58, HX, { g: MID, step: 34 });
front(HERO, 6, 0.6, 0.7);
key(M, 5, 0.88, { x: 14, g: MID, turn: 1, f: [-1.6, 1.6] });
walk(M, 5, 0.9, 6, 0.64, MX, { step: 34, fade: 2 });
front(M, 6, 0.66, 0.78, { turn: 0.3, sm: 0.7 });
key(M, 6, 0.96, { gr: [HERO, 'shL'] });
key(HERO, 6, 0.8);
key(HERO, 6, 0.96, { ht: -0.45, sm: 0.85 });
key(T1, 6, 0.66);
key(T1, 6, 0.86, { ht: 0.4 });
key(PT, 6, 0.68);
key(PT, 6, 0.88, { ht: -0.4 });
key(T2, 6, 0.66);
key(T2, 6, 0.86, { ht: -0.4 });
const half = (MID + FRONT) / 2;
key(HERO, 7, 0.2);
key(HERO, 7, 0.36, { g: half, fr: [HX + FEET * U(HERO), FRONT] });
key(HERO, 7, 0.5, { g: FRONT, fl: [HX - FEET * U(HERO), FRONT], ht: 0 });
key(M, 7, 0.3);
key(M, 7, 0.46, { g: half, fr: [MX + FEET * U(M), FRONT] });
key(M, 7, 0.6, { g: FRONT, fl: [MX - FEET * U(M), FRONT] });
const give = [hs[0][0] - 21, hs[0][1] + 38];
key(M, 7, 0.84, { gr: 0, hr: [give[0] - 2, give[1] + 5] });
key(HERO, 7, 0.62);
key(HERO, 7, 0.86, { hl: give, ht: -0.3 });
key(M, 7, 0.97, { gr: [HERO, 'haL', WRIST[0], WRIST[1]] });
key(HERO, 8, 0.04);
key(HERO, 8, 0.42, { e: 1, hl: [hs[0][0] - 0.105 * 90, hs[0][1] - 0.9945 * 90], hr: [hs[1][0] + 24, hs[1][1] - 84], sm: 1, ht: 0 });
key(M, 8, 0.04);
key(M, 8, 0.42, { turn: 0.15, sm: 1 });
[T1, PT, T2].forEach((id) => {
key(id, 8, 0.18, { sm: 0.9 });
key(id, 8, 0.46, { op: 0 });
});
let shown = -1;
function draw(p) {
if (p === shown) return;
shown = p;
now = {};
ids.forEach((id) => {
const P = poseAt(tracks[id], p);
now[id] = { P, B: P.op > 0.01 ? frame(P) : null, hand: [0, 0], el: [0, 0] };
});
ids.forEach(paint);
props.forEach((fn) => fn(p));
}
const OMEGA = 6.5; // per second: within a twentieth of the way after about 0.7 s
let goal = 0;
let speed = 0;
let then = 0;
let following = false;
function follow(ms) {
if (!following) return;
const dt = then ? clamp((ms - then) / 1000, 0, 0.05) : 1 / 60;
then = ms;
const off = shown - goal;
const k = (speed + OMEGA * off) * dt;
const e = Math.exp(-OMEGA * dt);
speed = (speed - OMEGA * k) * e;
let p = goal + (off + k) * e;
if (Math.abs(p - goal) < 0.0003 && Math.abs(speed) < 0.003) {
p = goal;
speed = 0;
following = false;
}
draw(p);
if (following) requestAnimationFrame(follow);
}
function to(p) {
goal = p;
if (following || p === shown) return;
following = true;
then = 0;
requestAnimationFrame(follow);
}
function render(p) {
following = false;
speed = 0;
draw((goal = p));
}
const BAND = [97, 331];
const fit = () => {
const r = svg.getBoundingClientRect();
if (!r.width || !r.height) return;
const a = r.width / r.height;
const band = BAND[1] - BAND[0];
let w = 400;
let h = 400 / a;
if (h < band) {
h = band;
w = band * a;
}
ry = Math.min(R, h / 2 - 5);
rx = R + (R - ry) * 0.6;
cy = mix((BAND[0] + BAND[1]) / 2, 190, clamp((h - band) / (2 * R + 8 - band)));
const y = h > 400 ? 200 - h / 2 : clamp(cy - h / 2, 0, 400 - h);
svg.setAttribute('viewBox', `${q(200 - w / 2)} ${q(y)} ${q(w)} ${q(h)}`);
ovals.forEach((o) => {
o.setAttribute('cx', cx);
o.setAttribute('cy', q(cy));
o.setAttribute('rx', q(rx));
o.setAttribute('ry', q(ry));
});
if (shown >= 0) {
const p = shown;
shown = -1;
draw(p);
}
};
if ('ResizeObserver' in window) new ResizeObserver(fit).observe(svg);
fit();
L.story = { render, to };
render(L.scroll.motion ? L.reading() : 1);
svg.parentNode.classList.add('is-on');
})();