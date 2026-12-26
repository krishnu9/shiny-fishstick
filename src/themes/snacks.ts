import type { Ctx, HeroPose, Mood, Theme } from '../theme.ts';
import type { Pt } from '../types.ts';
import gochi from '../fonts/gochi-hand-latin-400-normal.woff2';

/*
 * House style: one black pen line around everything, flat colour, at most one flat shadow, and a white
 * page. Shapes are plotted by hand and slightly uneven on purpose. No gradients, gloss, glows or blush.
 */
const INK = '#241c1a';
const PEN = 2.4;
const TAU = Math.PI * 2;

function fill(c: Ctx, color: string, draw: () => void) {
  c.beginPath();
  draw();
  c.fillStyle = color;
  c.fill();
}

function pen(c: Ctx, draw: () => void, width = PEN, color = INK) {
  c.beginPath();
  draw();
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = c.lineJoin = 'round';
  c.stroke();
}

/** A filled shape with a pen outline. `inside` is drawn between the two and cannot spill out. */
function solid(c: Ctx, color: string, draw: () => void, inside?: () => void, width = PEN) {
  fill(c, color, draw);
  if (inside) {
    c.save();
    c.beginPath();
    draw();
    c.clip();
    inside();
    c.restore();
  }
  pen(c, draw, width);
}

const dot = (c: Ctx, x: number, y: number, r: number, color = INK, ry = r) =>
  fill(c, color, () => c.ellipse(x, y, r, ry, 0, 0, TAU));

/** Runs a smooth line through points given as x, y, x, y. */
function through(c: Ctx, n: number[], closed = false) {
  const at = (i: number) => {
    const k = closed ? (i + n.length / 2) % (n.length / 2) : Math.max(0, Math.min(n.length / 2 - 1, i));
    return [n[k * 2], n[k * 2 + 1]];
  };
  const count = n.length / 2;
  c.moveTo(n[0], n[1]);
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const [x0, y0] = at(i - 1), [x1, y1] = at(i), [x2, y2] = at(i + 1), [x3, y3] = at(i + 2);
    c.bezierCurveTo(x1 + (x2 - x0) / 6, y1 + (y2 - y0) / 6, x2 - (x3 - x1) / 6, y2 - (y3 - y1) / 6, x2, y2);
  }
  if (closed) c.closePath();
}

const seg = (c: Ctx, x0: number, y0: number, x1: number, y1: number) => { c.moveTo(x0, y0); c.lineTo(x1, y1); };

type Eyes = 'dozy' | 'flat' | 'dots';

/** Each snack has its own resting face, so they do not look like one face stuck on three bodies. */
function face(c: Ctx, x: number, y: number, gap: number, rest: Eyes, { mood, t, look }: HeroPose) {
  const L = x - gap, R = x + gap;
  if (mood === 'scared') {
    // One eye pops more than the other.
    const j = Math.sin(t * 31) * 0.5;
    for (const [ex, r] of [[L, 5.6], [R, 4.7]]) {
      solid(c, '#fff', () => c.arc(ex, y - 1, r, 0, TAU), undefined, 1.8);
      dot(c, ex + look.x * 2.2 + j, y - 1 + look.y * 2.2, 1.35);
    }
    pen(c, () => through(c, [x - 5.5, y + 9 + j, x - 2.5, y + 7, x, y + 9.4, x + 2.6, y + 7, x + 5.5, y + 9 - j]), 2);
    return;
  }
  if (mood === 'hit') {
    pen(c, () => {
      c.moveTo(L - 3.6, y - 4); c.lineTo(L + 2.6, y - 1); c.lineTo(L - 3.2, y + 2);
      c.moveTo(R + 3.6, y - 4.4); c.lineTo(R - 2.6, y - 1); c.lineTo(R + 3.4, y + 2);
    }, 2.1);
    pen(c, () => through(c, [x - 4.6, y + 9.6, x - 1, y + 6.8, x + 4.4, y + 8.8]), 2.1);
    solid(c, '#8fd4f2', () => { c.moveTo(L - 4, y + 4); c.quadraticCurveTo(L - 8, y + 11, L - 4, y + 11.5); c.quadraticCurveTo(L - 0.8, y + 11, L - 4, y + 4); }, undefined, 1.5);
    return;
  }
  if (mood === 'safe') {
    pen(c, () => { through(c, [L - 4, y + 0.6, L, y - 2.8, L + 3.8, y + 0.4]); through(c, [R - 3.8, y + 0.2, R, y - 3, R + 4, y + 0.6]); }, 2.2);
    solid(c, '#c8352f', () => { c.moveTo(x - 6, y + 4.6); c.quadraticCurveTo(x, y + 5.8, x + 6.4, y + 3.8); c.quadraticCurveTo(x + 4, y + 12.6, x - 0.6, y + 12); c.quadraticCurveTo(x - 5, y + 11, x - 6, y + 4.6); }, undefined, 1.9);
    return;
  }
  const blink = t % 4.1 < 0.13;
  if (rest === 'dozy') {
    // Half-closed lids: Pleat has seen it all.
    for (const ex of [L, R]) {
      if (!blink) fill(c, INK, () => c.arc(ex + look.x, y - 0.6, 2.7, 0, Math.PI));
      pen(c, () => seg(c, ex - 4.6, y - 1, ex + 4.4, y - 0.6), 2);
    }
    pen(c, () => through(c, [x - 3.4, y + 7.2, x + 0.4, y + 7.8, x + 3.8, y + 6.4]), 2);
  } else if (rest === 'flat') {
    for (const ex of [L, R]) if (blink) pen(c, () => seg(c, ex - 2.4, y, ex + 2.4, y), 2); else dot(c, ex + look.x, y, 2.3, INK, 2.9);
    pen(c, () => { seg(c, L - 4, y - 5.4, L + 3.4, y - 4.8); seg(c, R - 3.2, y - 5.4, R + 4.2, y - 6.6); }, 2);
    pen(c, () => seg(c, x - 4, y + 6.6, x + 4.2, y + 6.4), 2);
  } else {
    for (const ex of [L, R]) if (blink) pen(c, () => seg(c, ex - 2, y, ex + 2, y), 1.9); else dot(c, ex + look.x, y + look.y, 2.1);
    pen(c, () => c.arc(x + 1, y + 3.4, 3.4, 0.15, Math.PI * 0.86), 2);
  }
}

/** Stick arms and legs in a single pen stroke. */
function limbs(c: Ctx, hip: number, foot: number, stance: number, shoulder: number, reach: number, mood: Mood, t: number) {
  const run = mood === 'scared' ? Math.sin(t * 27) : 0;
  pen(c, () => {
    for (const s of [-1, 1]) {
      const lift = Math.max(0, run * s) * 3.4, x = s * stance;
      c.moveTo(x, hip); c.lineTo(x + s * 0.6, foot - lift); c.lineTo(x + s * 5, foot - lift + 0.3);
      const sx = s * reach;
      if (mood === 'scared') through(c, [sx, shoulder, sx + s * 6, shoulder - 5, sx + s * (5 + run), shoulder - 14]);
      else if (mood === 'safe') through(c, [sx, shoulder, sx + s * 7, shoulder - 4, sx + s * 8, shoulder - 12]);
      else through(c, [sx, shoulder, sx + s * 4.4, shoulder + 4, sx + s * 3, shoulder + 9]);
    }
  });
}

const DUMPLING = [-26, 10, -27.5, 1, -23, -6.5, -18.6, -12.6, -12, -11.4, -9.6, -17.6, -3, -15.4, 1.4, -20, 6.6, -15.6, 13, -16.4, 15.6, -10, 22, -8.6, 24, -2, 27.4, 4, 25.4, 11.6, 15, 14.6, 0, 15.4, -16, 14.8];
function dumpling(c: Ctx, p: HeroPose) {
  limbs(c, 14, 21, 9, 5, 25.5, p.mood, p.t);
  solid(c, '#fbeccb', () => through(c, DUMPLING, true), () => {
    fill(c, '#ecd2a0', () => { c.moveTo(-30, 9); c.quadraticCurveTo(4, 14, 22, -9); c.lineTo(34, 20); c.lineTo(-30, 20); });
  });
  pen(c, () => {
    through(c, [-12, -11, -11, -7, -12.4, -4]);
    through(c, [-3, -15, -1.6, -11, -2.4, -8.4]);
    through(c, [6.6, -15.4, 6, -11.6, 7.4, -8.6]);
    through(c, [15.6, -9.8, 14, -7, 15, -4.4]);
  }, 1.7);
  face(c, -1, 1.6, 9, 'dozy', p);
}

function sushi(c: Ctx, p: HeroPose) {
  limbs(c, 14, 20, 17, 5, 31.5, p.mood, p.t);
  // Rice first, spilling over the seaweed.
  solid(c, '#fffdf6', () => through(c, [-30, -5, -31.6, -11, -26, -14.6, -21, -13.6, -17, -17.6, -10, -16, -4, -19, 3, -16.6, 9, -18.8, 15, -15.8, 21, -16.6, 25, -12.6, 31, -11.6, 31, -5, 0, -2], true));
  solid(c, '#f58a5b', () => through(c, [-15, -14, -14.4, -20.6, -4, -22.4, 4.6, -20, 4, -13.4, -5, -12.6], true), () => {
    pen(c, () => { seg(c, -11, -22, -7, -13); seg(c, -4, -23, 0, -13); }, 2, '#ffd2b5');
  }, 2);
  solid(c, '#8fcb5c', () => through(c, [6, -13.6, 6.4, -19.8, 13, -20.6, 17, -18, 16.4, -13], true), undefined, 2);
  pen(c, () => { seg(c, -24, -10.4, -21.4, -9.4); seg(c, 21, -11.4, 23.6, -10.4); seg(c, -9, -8.6, -6.4, -9.4); seg(c, 10, -8.4, 12.6, -9); }, 1.4, '#c9bfa9');
  solid(c, '#5d8a63', () => through(c, [-31.6, -5.6, -16, -6.6, 0, -5.8, 16, -6.8, 31.8, -5.4, 32.4, 4, 30.6, 14.4, 14, 15, -2, 14.4, -18, 15.2, -31, 14, -32.6, 4], true), () => {
    fill(c, '#4a7251', () => { c.moveTo(20, -8); c.lineTo(36, -8); c.lineTo(36, 18); c.lineTo(-34, 18); c.lineTo(-34, 11); c.quadraticCurveTo(12, 14, 20, -8); });
  });
  face(c, 0, 2.4, 10, 'flat', p);
}

function strawberry(c: Ctx, p: HeroPose) {
  solid(c, '#ee5a50', () => through(c, [0, 19.6, -9, 15, -16.6, 6, -19.6, -4, -16.4, -12, -8, -14.6, 0, -12.6, 9, -15, 17.4, -11.4, 19.4, -3, 15.8, 7, 8.4, 15.4], true), () => {
    fill(c, '#cf3f3d', () => { c.moveTo(18, -16); c.quadraticCurveTo(12, 10, -10, 14); c.lineTo(0, 24); c.lineTo(24, 10); });
    pen(c, () => { for (const [x, y] of [[-13, 0], [-7, 11.4], [3, 14.6], [11.4, 7.6], [14.4, -4], [-11.6, -8]]) seg(c, x, y, x + 0.3, y + 1.9); }, 1.7, '#ffe3a1');
  });
  solid(c, '#77b94e', () => {
    c.moveTo(-13, -10.6); c.quadraticCurveTo(-9, -17, -2, -15.6); c.lineTo(-3, -21); c.lineTo(1.6, -21.6); c.lineTo(2.4, -15.6);
    c.quadraticCurveTo(10, -17.4, 14, -11); c.lineTo(7, -11.4); c.lineTo(4.4, -6.8); c.lineTo(0, -11); c.lineTo(-5, -7); c.lineTo(-7, -11.2); c.closePath();
  }, undefined, 2);
  face(c, 0, -0.6, 7.4, 'dots', p);
}

function forkling(c: Ctx, t: number, heading: number) {
  c.save();
  c.rotate(heading + Math.PI / 2 + Math.sin(t * 19) * 0.16);
  solid(c, '#f6c944', () => { c.moveTo(-2.4, 7); c.lineTo(-3, 20); c.quadraticCurveTo(0, 24, 3.2, 20); c.lineTo(2.4, 7); }, undefined, 1.8);
  solid(c, '#dfe5e8', () => {
    c.moveTo(-8, -15.4); c.lineTo(-4.4, -15.8); c.lineTo(-4, -8); c.lineTo(-1.9, -8); c.lineTo(-1.8, -17); c.lineTo(1.9, -16.8); c.lineTo(2, -8);
    c.lineTo(4, -8); c.lineTo(4.6, -15.4); c.lineTo(8.2, -15); c.quadraticCurveTo(9.6, 2, 5.4, 7); c.quadraticCurveTo(0, 10, -5.2, 7.2); c.quadraticCurveTo(-9.4, 2, -8, -15.4);
  }, undefined, 1.9);
  dot(c, -3, 1.8, 1.4);
  dot(c, 3.2, 1.8, 1.4);
  pen(c, () => { seg(c, -5.8, -3, -1.4, -0.8); seg(c, 6, -3.2, 1.6, -0.8); }, 1.8);
  c.restore();
}

function gull(c: Ctx, t: number, heading: number) {
  const flap = Math.sin(t * 13);
  c.save();
  c.scale(Math.cos(heading) < 0 ? -1 : 1, 1);
  const wing = (color: string, x: number, k: number) => solid(c, color, () => {
    c.moveTo(x + 7, -4);
    c.quadraticCurveTo(x - 6, -13 - flap * 15 * k, x - 24, -13 - flap * 20 * k);
    c.lineTo(x - 19, -7 - flap * 15 * k); c.lineTo(x - 21, -3 - flap * 12 * k); c.lineTo(x - 13, 0 - flap * 7); c.lineTo(x - 12, 4 - flap * 4);
    c.quadraticCurveTo(x - 2, 8, x + 5, 6);
  }, undefined, 2.2);
  pen(c, () => { c.moveTo(-9, 14); c.lineTo(-15, 21); c.moveTo(-3, 16); c.lineTo(-9, 23); }, 2.2, '#e8952f');
  wing('#b7c1c8', 6, 0.85);
  solid(c, '#fff', () => through(c, [-27, 1, -18, -4, -6, -7, 3, -11, 6, -19, 14, -22, 22, -18.6, 23, -10, 19, -1, 13, 10, 1, 16, -11, 13, -20, 7], true));
  solid(c, '#f6b62f', () => { c.moveTo(22, -16.6); c.quadraticCurveTo(35, -17, 38, -8.6); c.quadraticCurveTo(33, -9.6, 30, -9); c.lineTo(34, -3); c.quadraticCurveTo(26, -3, 21.4, -8); c.closePath(); }, () => pen(c, () => through(c, [21, -11, 27, -11, 32, -9]), 1.8), 2.1);
  solid(c, '#fff', () => c.arc(15, -14.6, 4.7, 0, TAU), undefined, 1.8);
  dot(c, 16.4, -14.2, 1.3);
  pen(c, () => seg(c, 9.6, -21.6, 19, -18.4), 2.2);
  solid(c, '#ee5a50', () => { c.moveTo(4, -4.6); c.quadraticCurveTo(12, 1.6, 20.6, -3); c.quadraticCurveTo(20, 11, 11.4, 13.6); c.quadraticCurveTo(4, 9.6, 4, -4.6); }, undefined, 2);
  pen(c, () => { seg(c, 10, 3, 10.4, 8.4); seg(c, 13.8, 3, 13.4, 8.2); }, 1.7, '#fff');
  wing('#d5dce0', -2, 1);
  c.restore();
}

/** The Pinch: chopsticks for the second chapter. */
export function chopsticks(c: Ctx, t: number) {
  const open = 0.15 + Math.sin(t * 5) * 0.06;
  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * 6, -34);
    c.rotate(-s * open);
    solid(c, '#c9543c', () => { c.moveTo(-4.8, 0.6); c.lineTo(4.4, -0.4); c.lineTo(2.2, 72); c.lineTo(-2, 72.4); c.closePath(); }, () => fill(c, '#f6c944', () => c.rect(-6, 17, 12, 5)), 2);
    solid(c, '#fff', () => c.arc(0, 8, 3.8, 0, TAU), undefined, 1.6);
    dot(c, -s, 8.6, 1.2);
    pen(c, () => seg(c, -5, 2.6 - s * 1.6, 5, 2.6 + s * 1.6), 2);
    c.restore();
  }
}

/** Faint kitchen doodles for the wall. */
const DOODLES: ((c: Ctx) => void)[] = [
  c => { c.ellipse(0, -14, 9, 13, 0, 0, TAU); seg(c, 0, -1, 0, 28); },
  c => { through(c, [-3, 2, -12, -14, 0, -28, 12, -14, 3, 2]); through(c, [0, 2, -5, -14, 0, -28, 5, -14, 0, 2]); seg(c, 0, 2, 0, 28); },
  c => { c.rect(-20, -8, 40, 24); seg(c, -26, -2, -20, -2); seg(c, 20, -2, 26, -2); seg(c, -23, -13, 23, -13); seg(c, -4, -18, 4, -18); },
  c => { through(c, [0, -18, -13, 2, -9, 16, 9, 16, 13, 2], true); },
  c => { through(c, [-22, 2, -14, -14, 6, -16, 20, -4, 14, 12, -8, 14], true); c.moveTo(9, -1); c.arc(0, -1, 9, 0, TAU); },
];

function curve(c: Ctx, pts: Pt[]) {
  c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    c.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
  }
  c.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
}

export const snacks: Theme = {
  title: 'Runaway Snacks',
  ink: 'icing',
  heroNames: { steady: 'Pleat', long: 'Nori', roller: 'Pip' },
  attackerNames: { swarm: 'Forklings', diver: 'The Gull' },
  words: {
    start: 'Lunch got away. Keep it that way.',
    won: ['Not today, forks', 'Still uneaten', 'Off the menu'],
    lost: ['Poked', 'Rude', 'Nearly lunch'],
    drop: 'golden sprinkle',
    lessons: [
      { say: 'Swipe across to give Pleat a roof.', done: 'Safe and sound!' },
      { say: 'More forks! Draw again, right now.', done: 'You can always draw again.' },
      { say: 'Swipe through the golden sprinkle.', done: 'Got it!' },
    ],
    missed: 'Nearly! Follow the dots.',
    ready: 'Order up!',
  },
  bits: ['#ff9fb4', '#ffc52e', '#7cc4e8', '#8fcb5c', '#ee5a50'],
  css: { '--page': '#fffefa', '--table': '#f3cf98', '--cloth': '#ee5a50', '--ink': INK, '--main': '#ffd34f', '--other': '#ffffff', '--line': '#ff9fb4', '--cheap': '#ffd34f', '--star': '#ffc52e', '--off': '#e9e2d6' },
  font: { family: 'Gochi Hand', url: gochi },

  backdrop(c, w, h, scale) {
    c.fillStyle = '#fffefa';
    c.fillRect(0, 0, w, h);
    const gap = 128 * scale;
    for (let row = 0; row * gap < h + gap; row++) {
      for (let col = 0; col * gap < w + gap; col++) {
        const k = row * 7 + col * 3;
        c.save();
        c.translate((col + (row % 2) * 0.5) * gap, (row + 0.3) * gap);
        c.scale(scale, scale);
        c.rotate(((k * 37) % 50) / 50 - 0.5);
        pen(c, () => DOODLES[k % DOODLES.length](c), 3, '#f4ecdf');
        c.restore();
      }
    }
  },

  block(c, b) {
    const x = -b.w / 2, y = -b.h / 2, table = b.w > b.h && b.h >= 60;
    const board = () => c.roundRect(x + PEN / 2, y + PEN / 2, b.w - PEN, b.h - PEN, table ? 3 : 4);
    if (!table) {
      solid(c, '#eebf7d', board, () => {
        const long = Math.max(b.w, b.h), upright = b.h > b.w;
        c.save();
        if (upright) c.rotate(Math.PI / 2);
        const half = Math.min(b.w, b.h) / 2;
        fill(c, '#dda45d', () => (upright ? c.rect(-long / 2, half - 7 - half * 2 + 7, long, 6) : c.rect(-long / 2, half - 7, long, 8)));
        if (long > 40) pen(c, () => { for (let i = -long / 2 + 16; i < long / 2 - 20; i += 47) through(c, [i, -2, i + 9, -3.4, i + 19, -1.6]); }, 1.5, '#c58a45');
        c.restore();
      });
      return;
    }
    solid(c, '#f3cf98', board, () => {
      pen(c, () => { for (let i = 30; i < b.h; i += 23) seg(c, x, y + i, x + b.w, y + i); }, 1.6, '#deb274');
      pen(c, () => { for (let i = 0; i * 71 < b.w; i++) seg(c, x + 34 + i * 71, y + 30 + (i % 2) * 23, x + 34 + i * 71, y + 53 + (i % 2) * 23); }, 1.6, '#deb274');
    });
    // A tablecloth with a scalloped hem.
    const n = Math.max(2, Math.round(b.w / 23)), step = (b.w - PEN) / n;
    solid(c, '#ee5a50', () => {
      c.moveTo(x + PEN / 2, y + PEN / 2);
      c.lineTo(x + b.w - PEN / 2, y + PEN / 2);
      c.lineTo(x + b.w - PEN / 2, y + 12);
      for (let i = n; i > 0; i--) c.quadraticCurveTo(x + PEN / 2 + step * (i - 0.5), y + 25, x + PEN / 2 + step * (i - 1), y + 12);
      c.closePath();
    }, () => { for (let i = 0; i < n; i++) dot(c, x + PEN / 2 + step * (i + 0.5), y + 10, 2.5, '#fff'); });
  },

  hazard(c, b, t) {
    const x = -b.w / 2, y = -b.h / 2;
    const top = (dy: number) => { for (let i = 0; i <= b.w; i += 6) c.lineTo(x + i, y + dy + Math.sin(i * 0.09 + t * 2.2) * 2.6); };
    fill(c, '#f79a3e', () => { c.moveTo(x, y + b.h + 200); top(0); c.lineTo(x + b.w, y + b.h + 200); });
    fill(c, '#ffc06a', () => { c.moveTo(x, y); top(0); for (let i = b.w; i >= 0; i -= 6) c.lineTo(x + i, y + 8 + Math.sin(i * 0.09 + t * 2.2) * 2.6); });
    for (let i = 0; i * 52 + 34 < b.w; i++) {
      const px = x + 26 + i * 52, bob = Math.sin(t * 2.2 + i * 2) * 2;
      solid(c, i % 2 ? '#8fcb5c' : '#fbeccb', () => c.ellipse(px, y + 1 + bob, 8, 5, 0.2, 0, TAU), undefined, 1.8);
      pen(c, () => through(c, [px - 12, y + 30, px - 6, y + 26, px, y + 30, px + 6, y + 26]), 1.8, '#d97a22');
      const s = (t * 0.5 + i * 0.37) % 1;
      c.globalAlpha = Math.sin(s * Math.PI) * 0.5;
      pen(c, () => through(c, [px - 14, y - 10 - s * 20, px - 10, y - 17 - s * 20, px - 14, y - 24 - s * 20, px - 10, y - 31 - s * 20]), 2);
      c.globalAlpha = 1;
    }
    pen(c, () => { c.moveTo(x, y); top(0); });
  },

  spawner(c, w) {
    if (w.kind === 'diver') return;
    pen(c, () => { seg(c, 0, -46, 0, -60); c.moveTo(6, -40); c.arc(0, -40, 6, 0, TAU); }, 2);
    for (const [x, a] of [[-10, -0.36], [1, 0.05], [11, 0.38]]) {
      c.save(); c.translate(x, -14); c.rotate(a);
      solid(c, '#f6c944', () => { c.moveTo(-2.4, 4); c.lineTo(-3, -13); c.quadraticCurveTo(0, -17, 3.2, -13); c.lineTo(2.4, 4); }, undefined, 1.9);
      c.restore();
    }
    pen(c, () => through(c, [19, -7, 31, -8, 31, 9, 18, 10]), 6.4);
    pen(c, () => through(c, [19, -7, 31, -8, 31, 9, 18, 10]), 2.2, '#fff');
    solid(c, '#fff', () => { c.moveTo(-21, -15); c.lineTo(21, -16); c.quadraticCurveTo(21, 12, 15.6, 20.6); c.lineTo(-15, 21); c.quadraticCurveTo(-21, 12, -21, -15); }, () => {
      fill(c, '#7cc4e8', () => c.rect(-24, -18, 48, 9));
      fill(c, '#e6e0d5', () => { c.moveTo(22, -9); c.quadraticCurveTo(13, 12, 4, 22); c.lineTo(24, 22); });
    });
    dot(c, -7.4, 1.6, 2.4); dot(c, 6.4, 1.4, 2.4);
    pen(c, () => { seg(c, -12, -5, -4, -1.8); seg(c, 11.4, -5.6, 3.4, -2); through(c, [-5, 13, -0.6, 9.4, 4.4, 12.6]); }, 2.2);
  },

  warning(c, w, t) {
    c.save();
    c.rotate(Math.sin(t * 20) * 0.12);
    solid(c, '#ffd34f', () => { c.moveTo(-1, -21); c.lineTo(20, 14); c.lineTo(-20, 15); c.closePath(); }, undefined, 2.8);
    pen(c, () => seg(c, -0.4, -7, 0, 3.4), 4.4);
    dot(c, 0.2, 9.6, 2.5);
    c.restore();
    if (w.kind === 'diver') { c.save(); c.translate(0, 46); c.scale(0.8, 0.8); gull(c, t, 0); c.restore(); }
  },

  line(c, pts, width, wet) {
    if (pts.length < 2) { if (pts[0]) dot(c, pts[0].x, pts[0].y, width / 2); return; }
    pen(c, () => curve(c, pts), width + 0.6);
    pen(c, () => curve(c, pts), width - 4.4, wet ? '#ffc1ce' : '#ff9fb4');
  },

  drop(c, _p, t) {
    c.rotate(Math.sin(t * 3) * 0.5);
    solid(c, '#ffc52e', () => c.roundRect(-13, -6, 26, 12, 6));
    pen(c, () => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5, r = 18 + Math.sin(t * 8) * 1.5; seg(c, Math.cos(a) * r, Math.sin(a) * (r - 4), Math.cos(a) * (r + 5), Math.sin(a) * (r + 1)); } }, 2);
  },

  hero(c, kind, pose) {
    c.save();
    c.scale(1.15, 1.15);
    ({ steady: dumpling, long: sushi, roller: strawberry })[kind](c, pose);
    if (pose.mood === 'hit') {
      c.translate(kind === 'long' ? 20 : 12, -8);
      c.rotate(0.6);
      solid(c, '#f8d3a8', () => c.roundRect(-8, -3.2, 16, 6.4, 3), () => pen(c, () => { seg(c, -2.6, -4, -2.6, 4); seg(c, 2.6, -4, 2.6, 4); }, 1.2), 1.7);
    }
    c.restore();
  },

  bit(c, color) {
    solid(c, color, () => c.roundRect(-6, -2.6, 12, 5.2, 2.6), undefined, 1.5);
  },

  finger(c) {
    c.rotate(-0.35);
    solid(c, '#fff', () => {
      c.moveTo(-5, 5); c.quadraticCurveTo(-5, -1, 0.4, -1); c.quadraticCurveTo(5.6, -1, 5.6, 5); c.lineTo(6, 21);
      c.quadraticCurveTo(12, 18, 14, 23); c.quadraticCurveTo(20, 20.4, 22, 25.6); c.quadraticCurveTo(28, 24.4, 28, 31);
      c.quadraticCurveTo(29, 45, 21, 52); c.lineTo(1, 52); c.quadraticCurveTo(-5, 46, -12.6, 36); c.quadraticCurveTo(-15, 31, -11, 29.6); c.quadraticCurveTo(-8, 29, -5, 33); c.closePath();
    }, undefined, 2.2);
    pen(c, () => { seg(c, 14, 23.4, 14, 30); seg(c, 22, 26, 21.6, 32); }, 1.8);
    solid(c, '#ee5a50', () => { c.moveTo(-1, 52); c.lineTo(23, 52); c.lineTo(24, 62); c.lineTo(-2, 62); c.closePath(); }, undefined, 2.2);
  },

  attacker(c, kind, t, heading) {
    if (kind === 'swarm') forkling(c, t, heading);
    else gull(c, t, heading);
  },
};
