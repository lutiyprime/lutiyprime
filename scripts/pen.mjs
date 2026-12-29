// A broad-nib pen: smooth curves in, ink outlines out.

const ANGLE = (-42 * Math.PI) / 180;
export const nib = { x: Math.cos(ANGLE) / 2, y: Math.sin(ANGLE) / 2 };

const mix = (a, b, t) => a + (b - a) * t;
const round = (n) => Math.round(n * 10) / 10;

export function split(p, t) {
  const at = (k) => {
    const [a, b, c, d] = [p[k], p[k + 2], p[k + 4], p[k + 6] ];
    const ab = mix(a, b, t);
    const bc = mix(b, c, t);
    const cd = mix(c, d, t);
    const abc = mix(ab, bc, t);
    const bcd = mix(bc, cd, t);
    return [a, ab, abc, mix(abc, bcd, t), bcd, cd, d]         ;
  };
  const x = at(0);
  const y = at(1);
  const w = mix(p[8], p[9], t);
  return [
    [x[0], y[0], x[1], y[1], x[2], y[2], x[3], y[3], p[8], w],
    [x[3], y[3], x[4], y[4], x[5], y[5], x[6], y[6], w, p[9]],
  ];
}

export function point(p, t) {
  const s = 1 - t;
  const [a, b, c, d] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  return [
    a * p[0] + b * p[2] + c * p[4] + d * p[6],
    a * p[1] + b * p[3] + c * p[5] + d * p[7],
  ];
}

function side(p) {
  const [ax, ay] = point(p, 0.4);
  const [bx, by] = point(p, 0.6);
  return (bx - ax) * nib.y - (by - ay) * nib.x < 0 ? 1 : -1;
}

export function outline(pieces) {
  let d = '';
  for (let i = 0; i < pieces.length;) {
    const sign = side(pieces[i]);
    let end = i + 1;
    while (end < pieces.length && side(pieces[end]) === sign) end++;
    const run = pieces.slice(i, end);
    const put = (p, k, s) => {
      const w = mix(p[8], p[9], k / 6) * s * sign;
      return `${round(p[k]  + nib.x * w)} ${round(p[k + 1]  + nib.y * w)}`;
    };
    d += `M${put(run[0], 0, 1)}`;
    for (const p of run) d += `C${put(p, 2, 1)} ${put(p, 4, 1)} ${put(p, 6, 1)}`;
    d += `L${put(run.at(-1), 6, -1)}`;
    for (const p of run.reverse()) d += `C${put(p, 4, -1)} ${put(p, 2, -1)} ${put(p, 0, -1)}`;
    d += 'Z';
    i = end;
  }
  return d;
}

const RAD = Math.PI / 180;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function hobby(theta, phi) {
  const [st, ct, sp, cp] = [Math.sin(theta), Math.cos(theta), Math.sin(phi), Math.cos(phi)];
  const a = Math.SQRT2 * (st - sp / 16) * (sp - st / 16) * (ct - cp);
  return (2 + a) / (3 * (1 + ((Math.sqrt(5) - 1) / 2) * ct + ((3 - Math.sqrt(5)) / 2) * cp));
}

export function solve(z, start, finish) {
  const n = z.length - 1;
  const d = z.slice(1).map((p, i) => Math.hypot(p[0] - z[i] [0], p[1] - z[i] [1]));
  const dir = z.slice(1).map((p, i) => Math.atan2(p[1] - z[i] [1], p[0] - z[i] [0]));
  const turn = dir.map((a, i) => (i ? wrap(a - dir[i - 1]) : 0));
  turn.push(0);

  const [A, B, C, D] = [0, 1, 2, 3].map(() => new Array        (n + 1).fill(0))              ;
  if (start === undefined) [B [0], C [0], D [0]] = [1, 1, -turn[1] ];
  else [B [0], D [0]] = [1, wrap(start - dir[0])];
  for (let i = 1; i < n; i++) {
    A [i] = 1 / d[i - 1] ;
    B [i] = 2 / d[i - 1]  + 2 / d[i] ;
    C [i] = 1 / d[i] ;
    D [i] = -(2 * turn[i]) / d[i - 1]  - turn[i + 1]  / d[i] ;
  }
  if (finish === undefined) [A [n], B [n]] = [1, 1];
  else [B [n], D [n]] = [1, wrap(finish - dir[n - 1])];
  for (let i = 1; i <= n; i++) {
    const m = A [i]  / B [i - 1] ;
    B [i]  -= m * C [i - 1] ;
    D [i]  -= m * D [i - 1] ;
  }
  const theta = new Array        (n + 1).fill(0);
  theta[n] = D [n]  / B [n] ;
  for (let i = n - 1; i >= 0; i--) theta[i] = (D [i]  - C [i]  * theta[i + 1]) / B [i] ;

  return d.map((len, i) => {
    const t = theta[i] ;
    const p = -turn[i + 1]  - theta[i + 1] ;
    const [a, b] = [z[i], z[i + 1] ];
    const [r, s] = [hobby(t, p) * len, hobby(p, t) * len];
    return [
      a[0], a[1],
      a[0] + r * Math.cos(dir[i]  + t), a[1] + r * Math.sin(dir[i]  + t),
      b[0] - s * Math.cos(dir[i]  - p), b[1] - s * Math.sin(dir[i]  - p),
      b[0], b[1],
    ];
  });
}

export function turns(c) {
  const cross = (i) => (c[i + 2]  - c[i]) * nib.y - (c[i + 3]  - c[i + 1]) * nib.x;
  const [a, b, d] = [cross(0), cross(2), cross(4)];
  const [qa, qb, qc] = [a - 2 * b + d, 2 * (b - a), a];
  const roots =
    Math.abs(qa) < 1e-9
      ? [-qc / qb]
      : [1, -1].map((s) => (-qb + s * Math.sqrt(qb * qb - 4 * qa * qc)) / (2 * qa));
  return roots.filter((t) => t > 0.01 && t < 0.99).sort((x, y) => x - y);
}

                 

                                                                    

export function place(
  knots,
  x,
  y,
  scale = 1,
  flip = false,
) {
  const turn = (a) => (a === undefined || !flip ? a : 180 - a);
  return knots.map(
    ([px, py, into, out]) =>
      [x + px * scale * (flip ? -1 : 1), y + py * scale, turn(into), turn(out)],
);
}

export const cup = [
  [-96, -62, 90],
  [-78, 6],
  [-36, 48],
  [8, 54, 0],
  [52, 42],
  [84, 0],
  [96, -62, -90],
  [68, -81],
  [0, -89, 180],
  [-68, -81],
  [-96, -62, 90],
  [-68, -43],
  [0, -35, 0],
  [64, -43],
  [104, -59],
  [136, -52],
  [140, -14],
  [96, 20],
  [44, 42],
  [-36, 60],
  [-112, 64],
  [-138, 76, 90],
  [-98, 92],
  [0, 98, 0],
];

const TIERS = [
  { tip: [84, 184], notch: [40, 168] },
  { tip: [126, 306], notch: [62, 290] },
  { tip: [166, 440], notch: [0, 452] },
]         ;

export const tips = TIERS.map(({ tip }) => tip);

export function tree(star = 1)         {
  const left         = [];
  for (const [i, { tip }] of [...TIERS.entries()].reverse()) {
    // К концу ветви перо приходит полого вниз, уходит вверх по дуге к стволу.
    left.push([-tip[0], tip[1], 166, -16]);
    const above = TIERS[i - 1]?.notch;
    if (above) left.push([-above[0], above[1], -72, 160]);
  }
  const ray = (deg        ) => [47 * star * Math.cos((deg * Math.PI) / 180), 47 * star * Math.sin((deg * Math.PI) / 180)]         ;
  const points = [126, 270, 54, 198, 342, 126].map(ray);
  const heading = (i        ) =>
    (Math.atan2(points[i + 1] [1] - points[i] [1], points[i + 1] [0] - points[i] [0]) * 180) / Math.PI;
  const rays = points.map(([x, y], i)       =>
    i === 0 ? [x, y, -76, heading(0)] : i === 5 ? [x, y, heading(4), 10] : [x, y, heading(i - 1), heading(i)],
  );
  const right         = [[26 + 8 * (star - 1), 62 + 30 * (star - 1), 62]];
  for (const [i, { tip, notch }] of TIERS.entries()) {
    right.push([tip[0], tip[1], 16, 194]);
    if (i < TIERS.length - 1) right.push([notch[0], notch[1], 200, 72]);
  }
  return [...left, ...rays, ...right];
}
