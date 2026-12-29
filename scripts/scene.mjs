// Draws the profile picture: one pen line starts as steam and runs through a cup,
// a computer and a tree. Then a prompt is typed, the agent works, and it starts to snow.
// Usage: node scripts/scene.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cup, outline, place, solve, split, tips, tree, turns } from './pen.mjs';

const RAD = Math.PI / 180;
const BOX = [62, 96, 1112, 654];
const LOOP = 26; // seconds
const text = JSON.parse(readFileSync(new URL('text.json', import.meta.url), 'utf8'));
const n = (v) => +v.toFixed(1);

/** Knots are [x, y, angle in, angle out]. Gives the ink outline and the middle of the stroke. */
function stroke(knots, width, taperIn) {
  const curves = [];
  for (let i = 0; i < knots.length - 1; ) {
    let j = i + 1;
    while (j < knots.length - 1 && knots[j][2] === undefined) j++;
    const out = knots[i][3] ?? knots[i][2];
    const into = knots[j][2];
    curves.push(...solve(knots.slice(i, j + 1), out === undefined ? undefined : out * RAD, into === undefined ? undefined : into * RAD));
    i = j;
  }
  let done = 0;
  const press = (at) => width * Math.min(1, 0.12 + (0.88 * at) / taperIn);
  const pieces = curves.flatMap((c) => {
    const size = [0, 2, 4].reduce((sum, i) => sum + Math.hypot(c[i + 2] - c[i], c[i + 3] - c[i + 1]), 0);
    let rest = [...c, press(done), press((done += size))];
    const cut = [];
    let last = 0;
    for (const t of turns(c)) {
      const [a, b] = split(rest, (t - last) / (1 - last));
      cut.push(a);
      rest = b;
      last = t;
    }
    return [...cut, rest];
  });
  return {
    fill: outline(pieces),
    mid: curves.map((c, i) => `${i ? '' : `M${n(c[0])} ${n(c[1])}`}C${c.slice(2).map(n).join(' ')}`).join(''),
  };
}

const star = { x: 1000, y: 170, scale: 0.95 };
const line = stroke([
  [262, 236, 150], [214, 300], [262, 352], [292, 398], [226, 440], [152, 500],
  ...place(cup, 226, 637, 0.95),
  // The desk, the stand and the screen.
  [530, 731, 0], [582, 704], [596, 652, -90, 180],
  [418, 652, 180], [390, 624, -90], [390, 348, -90], [418, 320, 0], [802, 320, 0],
  [830, 348, 90], [830, 624, 90], [802, 652, 180], [626, 652, 180, 90],
  [640, 704], [700, 731, 0], [900, 731, 0], [968, 690, -88], [966, 610, -92],
  ...place(tree(), star.x, star.y, star.scale),
  [1036, 610, 180, 88], [1038, 690, 92], [1100, 730, 0], [1190, 730, 0],
], 9, 80);

const pct = (t) => `${n((t / LOOP) * 100)}%`;
const rules = [];
let id = 0;
/** Visible from one second to another, returns the class name. */
function show(from, to, fade = 0.05) {
  const name = `s${id++}`;
  rules.push(`@keyframes ${name}{0%,${pct(from)}{opacity:0}${pct(from + fade)},${pct(to)}{opacity:1}${pct(to + Math.max(fade, 0.3))},to{opacity:0}}.${name}{animation:${name} ${LOOP}s linear infinite}`);
  return name;
}

// Repeatable "random" numbers: the picture is the same on every run.
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function svg(ink, faint) {
  rules.length = id = 0;
  seed = 7;
  const [T, END] = [{ draw: 0.4, drawn: 7.6, type: 8.4, typed: 10.2, think: 10.6, done: 13.6, snow: 14 }, 22.4];
  const box = `x="${BOX[0]}" y="${BOX[1]}" width="${BOX[2]}" height="${BOX[3]}"`;
  rules.push(
    `@keyframes pen{0%,${pct(T.draw)}{stroke-dashoffset:1.002}${pct(T.drawn)},${pct(END + 0.4)}{stroke-dashoffset:0}${pct(LOOP - 0.3)},to{stroke-dashoffset:-1.002}}.pen{animation:pen ${LOOP}s linear infinite}`,
    `@keyframes type{0%,${pct(T.type)}{transform:translateX(-216px);animation-timing-function:steps(12,end)}${pct(T.typed)},to{transform:none}}.type{animation:type ${LOOP}s infinite}`,
    '@keyframes blink{50%{opacity:0}}.blink{animation:blink 1s step-end infinite}',
    '@keyframes spin{to{transform:rotate(360deg)}}.spin{animation:spin 1.6s linear infinite;transform-origin:508px 536px}',
    '@keyframes fall{from{transform:translate(0,-760px)}50%{transform:translate(18px,0)}to{transform:translate(0,760px)}}.f{animation:fall linear infinite}',
    '@keyframes steam{0%{opacity:0;transform:translateY(8px)}40%{opacity:1}to{opacity:0;transform:translateY(-14px)}}.v{animation:steam 3.2s ease-in-out infinite}.v+.v{animation-delay:-1.6s}',
    '@keyframes lamp{0%,45%{opacity:1}55%,95%{opacity:.15}}.a,.b{animation:lamp 1.8s linear infinite}.b{animation-delay:-.9s}',
    `@keyframes pile{0%,${pct(T.snow + 1)}{transform:scaleY(0)}${pct(END - 1)},${pct(END)}{transform:none}${pct(END + 0.5)},to{transform:scaleY(0)}}.pile{animation:pile ${LOOP}s linear infinite;transform-origin:0 316px}`,
  );

  const snow = Array.from({ length: 44 }, () => {
    const [x, y, r, s] = [70 + rnd() * 1090, 100 + rnd() * 640, 5 + rnd() * 7, 9 + rnd() * 9];
    const rays = [0, 60, 120].map((a) => {
      const [dx, dy] = [Math.cos((a + 20) * RAD) * r, Math.sin((a + 20) * RAD) * r];
      return `M${n(x - dx)} ${n(y - dy)}L${n(x + dx)} ${n(y + dy)}`;
    }).join('');
    return `<path class="f" style="animation-duration:${n(s)}s;animation-delay:-${n(rnd() * s)}s" d="${rays}"/>`;
  }).join('');

  // The agent streams its answer, token by token.
  const rows = [[60, 96, 44], [34, 96, 52], [34, 58, 88], [84, 48]];
  let at = T.think + 0.5;
  const code = rows.map((row, r) => {
    let x = 536 + (r === 1 || r === 2 ? 26 : 0);
    return row.map((w) => {
      const d = `<path class="${show((at += 0.2), END)}" d="M${x} ${536 + r * 28}h${w}"/>`;
      x += w + 18;
      return d;
    }).join('');
  }).join('');

  const lamps = [...tips.flatMap(([x, y]) => [[-x, y], [x, y]]), [-30, 250], [40, 350], [-60, 400]].map(([x, y], i) => {
    const [cx, cy] = [star.x + x * star.scale, star.y + (y + (i < 6 ? 17 : 0)) * star.scale];
    const rays = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
      const [c, s] = [Math.cos(a * RAD), Math.sin(a * RAD)];
      return `M${n(cx + c * 11)} ${n(cy + s * 11)}L${n(cx + c * 16)} ${n(cy + s * 16)}`;
    }).join('');
    return `<g class="${i % 2 ? 'a' : 'b'}"><circle cx="${n(cx)}" cy="${n(cy)}" r="6" fill="${ink}"/><path d="${rays}"/></g>`;
  }).join('');

  const body = `<g class="${show(T.snow, END, 1.2)}" clip-path="url(#o)" fill="none" stroke="${faint}" stroke-width="2" stroke-linecap="round">${snow}</g>`
    + `<path class="pile" fill="${faint}" d="M402 316C424 290 470 301 512 294S612 280 666 292S788 286 818 316Z"/>`
    + `<g class="${show(T.drawn, END)}" fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"><path class="v" d="M206 532c-12-12 12-20 0-34"/><path class="v" d="M240 532c-12-12 12-20 0-34"/></g>`
    + `<g fill="${ink}"><path mask="url(#m)" d="${line.fill}" stroke="${ink}" stroke-width="1.2" stroke-linejoin="round"/>`
    + '</g><g transform="translate(-193 -222) scale(1.236)">'
    + `<g fill="${ink}"><g class="${show(T.drawn, END)}"><path d="${text.prompt}"/><g clip-path="url(#c)"><path clip-path="url(#t)" d="${text.typed}"/></g>`
    + `<g class="${show(T.drawn, T.think)}"><g clip-path="url(#c)"><g class="type"><rect class="blink" x="752" y="472" width="15" height="29"/></g></g></g></g>`
    + `<path class="${show(T.done, END)}" transform="translate(0 28)" d="${text.done}"/></g>`
    + `<g fill="none" stroke="${ink}" stroke-linecap="round"><g stroke-width="7">${code}</g>`
    + `<g class="${show(T.think, T.done)}"><path class="spin" stroke-width="3" d="M508 526v20M499.3 531l17.4 10M516.7 531l-17.4 10"/></g>`
    + `<path class="${show(T.done, END)}" stroke-width="4" stroke-linejoin="round" d="M498 664l7 8 14-18"/></g></g><g fill="none" stroke="${ink}" stroke-linecap="round">`
    + `<g class="${show(T.snow, END, 0.6)}" stroke-width="2.4">${lamps}</g></g>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOX.join(' ')}" width="${BOX[2]}" height="${BOX[3]}" role="img"><title>make it snow</title><style>${rules.join('')}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style>`
    + `<defs><mask id="m" maskUnits="userSpaceOnUse" ${box}><path class="pen" d="${line.mid}" pathLength="1" fill="none" stroke="#fff" stroke-width="17" stroke-dasharray="1 2"/></mask>`
    + '<clipPath id="o"><path clip-rule="evenodd" d="M62 96h1112v654H62zM392 322h436v328H392z"/></clipPath><clipPath id="c"><rect x="530" y="460" width="290" height="50"/></clipPath><clipPath id="t"><rect class="type" x="534" y="460" width="216" height="50"/></clipPath></defs>'
    + `${body}</svg>\n`;
}

const out = new URL('../assets/', import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL('scene-light.svg', out), svg('#000', '#c4c4c4'));
writeFileSync(new URL('scene-dark.svg', out), svg('#fff', '#59626d'));
