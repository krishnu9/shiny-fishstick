import type { Ctx, HeroPose, Mood, Theme } from '../theme.ts';
import type { Pt } from '../types.ts';

const TAU = Math.PI * 2;

function shape(c: Ctx, fill: string, draw: () => void) {
  c.beginPath();
  draw();
  c.fillStyle = fill;
  c.fill();
}
const oval = (c: Ctx, fill: string, x: number, y: number, rx: number, ry = rx, a = 0) =>
  shape(c, fill, () => c.ellipse(x, y, rx, ry, a, 0, TAU));

function stroke(c: Ctx, color: string, width: number, draw: () => void) {
  c.beginPath();
  draw();
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
}

/** Two wide-set bean eyes, a small mouth and pink cheeks, shared by every snack. */
function face(c: Ctx, x: number, y: number, gap: number, ink: string, cheek: string, { mood, t, look }: HeroPose) {
  const blink = mood === 'idle' && t % 3.4 < 0.12;
  for (const side of [-1, 1]) {
    const ex = x + side * gap + look.x * 1.6, ey = y + look.y * 1.4;
    if (mood === 'safe') stroke(c, ink, 2.4, () => c.arc(ex, ey + 1.5, 3.4, Math.PI * 1.1, Math.PI * 1.9));
    else if (mood === 'hit') {
      stroke(c, ink, 2.4, () => { c.moveTo(ex - side * 3.4, ey - 2.6); c.lineTo(ex + side * 1.8, ey); c.lineTo(ex - side * 3.4, ey + 2.6); });
    } else if (blink) stroke(c, ink, 2.2, () => { c.moveTo(ex - 3, ey); c.lineTo(ex + 3, ey); });
    else {
      const big = mood === 'scared' ? 1.3 : 1;
      oval(c, ink, ex, ey, 2.9 * big, 4 * big);
      oval(c, '#fff', ex + 0.9, ey - 1.6 * big, 1.15 * big);
      if (mood === 'scared') stroke(c, ink, 1.8, () => { c.moveTo(ex - 3.6, ey - 8 - side * 1.4); c.lineTo(ex + 3.6, ey - 8 + side * 1.4); });
    }
    oval(c, cheek, x + side * (gap + 5.6), y + 5.6, 3, 1.9);
  }
  const my = y + 6;
  if (mood === 'scared') oval(c, ink, x + look.x, my + 1.5, 2.9, 3.5 + Math.sin(t * 22) * 0.7);
  else if (mood === 'hit') stroke(c, ink, 2, () => { c.moveTo(x - 4, my + 2.5); c.quadraticCurveTo(x - 1.6, my - 1.6, x, my + 1.4); c.quadraticCurveTo(x + 1.8, my + 4, x + 4, my + 0.6); });
  else if (mood === 'safe') shape(c, ink, () => { c.moveTo(x - 4.4, my - 0.6); c.quadraticCurveTo(x, my + 8, x + 4.4, my - 0.6); c.closePath(); });
  else stroke(c, ink, 2, () => c.arc(x, my - 1.4, 2.8, 0.25, Math.PI - 0.25));
}

/** Noodle legs in little trainers: these snacks are on the run. */
function legs(c: Ctx, y: number, gap: number, shoe: string, mood: Mood, t: number) {
  const run = mood === 'scared' ? Math.sin(t * 26) * 2.6 : 0;
  for (const side of [-1, 1]) {
    const x = side * gap, lift = Math.max(0, run * side);
    stroke(c, '#f7dfb0', 3.2, () => { c.moveTo(x, y - 7); c.lineTo(x + side, y - lift - 2); });
    shape(c, shoe, () => c.roundRect(x - 5 + side * 2, y - 4.6 - lift, 10.5, 5.6, [3.4, 3.4, 1.4, 1.4]));
    shape(c, '#fff', () => c.rect(x - 5 + side * 2, y - 0.6 - lift, 10.5, 1.7));
  }
}

function arms(c: Ctx, y: number, reach: number, color: string, mood: Mood, t: number) {
  for (const side of [-1, 1]) {
    const up = mood === 'scared' ? -11 + Math.sin(t * 24 + side) * 3 : mood === 'safe' ? -10 : 5;
    stroke(c, color, 3.4, () => { c.moveTo(side * (reach - 3), y); c.quadraticCurveTo(side * (reach + 5), y + 2, side * (reach + 5), y + up); });
  }
}

/** Pleat, a dumpling. */
function dumpling(c: Ctx, p: HeroPose) {
  legs(c, 21, 9, '#e8502f', p.mood, p.t);
  arms(c, 4, 25, '#eac98f', p.mood, p.t);
  const body = () => {
    c.moveTo(-26, 9);
    c.bezierCurveTo(-29, -6, -17, -18, 0, -18);
    c.bezierCurveTo(17, -18, 29, -6, 26, 9);
    c.bezierCurveTo(24, 18, -24, 18, -26, 9);
  };
  shape(c, '#fbe9c6', body);
  c.save();
  c.beginPath(); body(); c.clip();
  oval(c, '#eac98f', 0, 21, 30, 9);
  oval(c, '#fff8e6', -9, -10, 11, 5, -0.4);
  c.restore();
  // The pleated seam along the top.
  for (let i = -3; i <= 3; i++) {
    const x = i * 7.2, y = -17.4 + i * i * 1.25;
    oval(c, i % 2 ? '#f3d9a6' : '#fff1d3', x, y, 5.4, 4.6, i * 0.24);
    stroke(c, '#d9b273', 1.4, () => { c.moveTo(x * 0.97, y + 1); c.lineTo(x * 0.86, y + 6.4); });
  }
  face(c, 0, 0, 8.5, '#4a2520', '#f5a98a', p);
}

/** Nori, a sushi roll lying on its side. */
function sushi(c: Ctx, p: HeroPose) {
  legs(c, 20, 17, '#f5b52e', p.mood, p.t);
  arms(c, 5, 32, '#3b8a69', p.mood, p.t);
  shape(c, '#2f7a5c', () => c.roundRect(-33, -17, 66, 32, 13));
  shape(c, '#4a9c78', () => c.roundRect(-30, -15, 60, 9, 6));
  shape(c, '#fffaf0', () => c.roundRect(-22, -17.5, 44, 33, 9));
  for (const [x, y] of [[-17, -12], [-8, -15], [2, -13.6], [12, -15], [18, -9], [-18, 10], [17, 9], [-6, 12.6], [7, 12.4]]) {
    oval(c, '#ece0cb', x, y, 3, 1.7, x);
  }
  // Salmon and cucumber on top, worn like a hairdo.
  shape(c, '#ff8a5c', () => c.roundRect(-13, -23, 17, 9, 4));
  stroke(c, '#ffc3a1', 1.7, () => { c.moveTo(-9, -21.4); c.lineTo(-7, -16); c.moveTo(-3, -21.4); c.lineTo(-1, -16); });
  shape(c, '#7cc35a', () => c.roundRect(4, -21.4, 11, 7.4, 3.4));
  face(c, 0, -1, 9.5, '#2b2a33', '#ffb49a', p);
}

/** Pip, a strawberry. Round, so Pip rolls. */
function strawberry(c: Ctx, p: HeroPose) {
  const body = () => {
    c.moveTo(0, 20);
    c.bezierCurveTo(-13, 17, -22, 3, -19, -8);
    c.bezierCurveTo(-16, -18, -5, -17, 0, -14);
    c.bezierCurveTo(5, -17, 16, -18, 19, -8);
    c.bezierCurveTo(22, 3, 13, 17, 0, 20);
  };
  shape(c, '#ef3f56', body);
  c.save();
  c.beginPath(); body(); c.clip();
  oval(c, '#cf2745', 9, 15, 22, 10, -0.5);
  oval(c, '#ff7383', -10, -7, 6, 4, -0.7);
  c.restore();
  for (const [x, y] of [[-14, 1], [14, 1], [-9, 11], [9, 11], [0, 15], [0, -8.5], [-12, -8], [12, -8]]) oval(c, '#ffd98a', x, y, 1, 1.8);
  for (let i = -2; i <= 2; i++) {
    shape(c, i % 2 ? '#3f9a4b' : '#5cbf5a', () => {
      const a = -Math.PI / 2 + i * 0.62, r = 13;
      c.moveTo(0, -11);
      c.quadraticCurveTo(Math.cos(a - 0.4) * r * 0.8, -12 + Math.sin(a - 0.4) * r * 0.6, Math.cos(a) * r, -11 + Math.sin(a) * r * 0.62 + Math.abs(i) * 2);
      c.quadraticCurveTo(Math.cos(a + 0.4) * r * 0.8, -12 + Math.sin(a + 0.4) * r * 0.6, 0, -11);
    });
  }
  face(c, 0, 0, 7.4, '#4c0f1d', '#ff97a0', p);
}

/** Forklings: cocktail forks with a short temper. They fly tines first. */
function forkling(c: Ctx, t: number, heading: number) {
  c.save();
  c.rotate(heading + Math.PI / 2 + Math.sin(t * 18) * 0.12);
  stroke(c, '#f2647b', 5.6, () => { c.moveTo(0, 7); c.lineTo(0, 21); });
  oval(c, '#ff8b9b', 0, 21, 3.7);
  shape(c, '#cfdbe4', () => {
    c.moveTo(-8, -4); c.lineTo(-8, -15); c.lineTo(-5, -15); c.lineTo(-4.4, -6);
    c.lineTo(-1.6, -6); c.lineTo(-1.5, -16.5); c.lineTo(1.5, -16.5); c.lineTo(1.6, -6);
    c.lineTo(4.4, -6); c.lineTo(5, -15); c.lineTo(8, -15); c.lineTo(8, -4);
    c.bezierCurveTo(8, 6, 4, 9, 0, 9); c.bezierCurveTo(-4, 9, -8, 6, -8, -4);
  });
  for (const s of [-1, 1]) {
    oval(c, '#23303c', s * 3.3, 1, 1.7, 2);
    stroke(c, '#23303c', 1.7, () => { c.moveTo(s * 1.2, -1.6); c.lineTo(s * 6, -3.6); });
  }
  c.restore();
}

/** The Gull, in a bib, ready for lunch. */
function gull(c: Ctx, t: number, heading: number) {
  const dir = Math.cos(heading) < 0 ? -1 : 1, flap = Math.sin(t * 13);
  c.save();
  c.scale(dir, 1);
  const wing = (fill: string, x: number, k: number) => shape(c, fill, () => {
    c.moveTo(x + 8, -3); c.quadraticCurveTo(x - 6, -14 - flap * 15 * k, x - 27, -9 - flap * 22 * k);
    c.quadraticCurveTo(x - 15, 5 - flap * 4, x + 4, 7);
  });
  wing('#8fa3b3', 5, 0.9);
  shape(c, '#e6ecef', () => { c.moveTo(-13, 0); c.lineTo(-29, -4); c.lineTo(-27, 7); c.closePath(); });
  oval(c, '#fbfdfd', -1, 3, 19, 14, -0.12);
  oval(c, '#fbfdfd', 12, -8, 12, 11.5);
  shape(c, '#ffb02e', () => { c.moveTo(21, -12); c.quadraticCurveTo(36, -10, 35, -2); c.quadraticCurveTo(30, -5, 21, -3); });
  shape(c, '#e8862a', () => { c.moveTo(21, -4); c.lineTo(31, -3); c.lineTo(21, 1); });
  shape(c, '#e8502f', () => { c.moveTo(5, 1); c.quadraticCurveTo(14, 6, 21, 1); c.quadraticCurveTo(21, 15, 12, 17); c.quadraticCurveTo(4, 13, 5, 1); });
  oval(c, '#fff', 12.6, 9, 2); 
  oval(c, '#20262e', 15.4, -10.5, 2.2, 2.7);
  stroke(c, '#20262e', 2.2, () => { c.moveTo(10.6, -15.4); c.lineTo(18.6, -13.4); });
  wing('#b9c8d3', -3, 1);
  c.restore();
}

/** The Pinch: a pair of chopsticks, planned for the second chapter and shown on the character sheet. */
export function chopsticks(c: Ctx, t: number) {
  const open = 0.16 + Math.sin(t * 5) * 0.07;
  for (const s of [-1, 1]) {
    c.save();
    c.translate(s * 5, -34);
    c.rotate(-s * open);
    shape(c, s < 0 ? '#b5452f' : '#c9553a', () => { c.moveTo(-4.4, 0); c.lineTo(4.4, 0); c.lineTo(2.2, 72); c.lineTo(-2.2, 72); });
    shape(c, '#ffd073', () => c.rect(-4.2, 15, 8.2, 3));
    shape(c, '#ffd073', () => c.rect(-4, 20.5, 7.8, 2));
    oval(c, '#fff', 0, 7, 3.5, 3.9);
    oval(c, '#2a1512', -s * 0.9, 7.8, 1.7, 2.1);
    stroke(c, '#2a1512', 1.8, () => { c.moveTo(-4, 2.4 - s * 1.3); c.lineTo(4, 2.4 + s * 1.3); });
    c.restore();
  }
}

function smooth(c: Ctx, pts: Pt[]) {
  c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    c.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
  }
  const end = pts[pts.length - 1];
  c.lineTo(end.x, end.y);
}

export const snacks: Theme = {
  title: 'Runaway Snacks',
  ink: 'icing',
  heroNames: { steady: 'Pleat', long: 'Nori', roller: 'Pip' },
  attackerNames: { swarm: 'Forklings', diver: 'The Gull' },
  words: {
    start: 'Lunch escaped. Draw icing to keep it that way.',
    play: 'Play',
    won: ['Not today, forks!', 'Still uneaten!', 'Off the menu!'],
    lost: ['Poked!', 'Rude!', 'Nearly lunch!'],
    drop: 'golden sprinkle',
  },
  css: {
    '--bg': '#0f5a5e', '--panel': '#fff6e3', '--text': '#3a1f1a', '--soft': '#7d5a4c',
    '--accent': '#e8502f', '--onaccent': '#ffffff', '--line': '#ecd6ac', '--star': '#f5a81c',
  },
  fontUrl: 'https://fonts.googleapis.com/css2?family=Chango&family=Nunito:wght@600;800&display=swap',

  backdrop(c, w, h, scale) {
    c.fillStyle = '#0f5a5e';
    c.fillRect(0, 0, w, h);
    const s = 58 * scale;
    for (let y = 0, row = 0; y < h; y += s, row++) {
      for (let x = row % 2 ? -s : 0; x < w; x += s * 2) {
        c.fillStyle = '#11656a';
        c.fillRect(x, y, s, s);
      }
    }
    const glow = c.createRadialGradient(w / 2, h * 0.3, 0, w / 2, h * 0.3, Math.max(w, h) * 0.75);
    glow.addColorStop(0, 'rgba(255,214,140,.2)');
    glow.addColorStop(0.55, 'rgba(255,214,140,0)');
    glow.addColorStop(1, 'rgba(4,30,36,.45)');
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
  },

  block(c, b) {
    const l = -b.w / 2, y0 = -b.h / 2, small = Math.min(b.w, b.h) < 20;
    const r = small ? 5 : 8;
    shape(c, '#b8662f', () => c.roundRect(l, y0, b.w, b.h, r));
    shape(c, '#e59a4c', () => c.roundRect(l, y0, b.w, b.h - (small ? 3 : 7), r));
    if (small) return;
    c.save();
    c.beginPath(); c.roundRect(l, y0, b.w, b.h - 7, r); c.clip();
    shape(c, '#f6bd74', () => c.rect(l, y0, b.w, 5));
    for (let i = 0; i < Math.max(b.w, b.h) / 34; i++) {
      const g = 15 + i * 21;
      if (b.w >= b.h) stroke(c, '#d1843b', 1.6, () => { c.moveTo(l + ((i * 71) % b.w), y0 + 9 + (g % Math.max(8, b.h - 18))); c.lineTo(l + ((i * 71) % b.w) + 40, y0 + 9 + (g % Math.max(8, b.h - 18))); });
      else stroke(c, '#d1843b', 1.6, () => { c.moveTo(l + 8 + (g % Math.max(8, b.w - 14)), y0 + ((i * 61) % b.h)); c.lineTo(l + 8 + (g % Math.max(8, b.w - 14)), y0 + ((i * 61) % b.h) + 34); });
    }
    c.restore();
  },

  hazard(c, b, t) {
    const l = -b.w / 2, y0 = -b.h / 2;
    c.beginPath(); c.rect(l, y0 - 12, b.w, b.h + 12); c.clip();
    const wave = (dy: number, amp: number, fill: string) => shape(c, fill, () => {
      c.moveTo(l, b.h / 2); c.lineTo(l, y0 + dy);
      for (let x = 0; x <= b.w + 8; x += 8) c.lineTo(l + x, y0 + dy + Math.sin(x * 0.07 + t * 2) * amp);
      c.lineTo(b.w / 2, b.h / 2);
    });
    wave(0, 3, '#ffb347');
    wave(6, 3, '#f0762b');
    for (let i = 0; i < b.w / 45; i++) {
      const x = l + 22 + i * 45, y = y0 + 22 + ((i * 17) % 20);
      stroke(c, '#ff9d52', 2.4, () => c.arc(x, y, 5 + Math.sin(t * 2 + i) * 1.4, 0, TAU));
      shape(c, '#63b557', () => c.roundRect(x + 14, y0 + 2 + Math.sin(t * 2 + i) * 2, 9, 4, 2));
    }
  },

  spawner(c, w) {
    if (w.kind === 'diver') return;
    // An enamel mug of forks, hung from a hook.
    stroke(c, '#0a4246', 3, () => { c.moveTo(0, -44); c.lineTo(0, -60); });
    for (const [x, a] of [[-9, -0.32], [0, 0.05], [9, 0.34]]) {
      c.save(); c.translate(x, -20); c.rotate(a);
      stroke(c, '#f2647b', 4.6, () => { c.moveTo(0, 8); c.lineTo(0, -12); });
      oval(c, '#ff8b9b', 0, -13, 3.2);
      c.restore();
    }
    stroke(c, '#f4f1e6', 5, () => c.arc(21, 2, 9, -1.3, 1.3));
    shape(c, '#fffdf4', () => c.roundRect(-20, -17, 40, 38, [3, 3, 11, 11]));
    shape(c, '#e3dfcf', () => c.roundRect(8, -14, 12, 35, [0, 0, 11, 0]));
    shape(c, '#2f6fb3', () => c.roundRect(-21.5, -19, 43, 5, 2.5));
    for (const s of [-1, 1]) {
      oval(c, '#23303c', s * 6 - 1, 2, 2.3, 2.8);
      stroke(c, '#23303c', 2.2, () => { c.moveTo(s * 2.4 - 1, -2.4); c.lineTo(s * 9.6 - 1, -5.6); });
    }
    stroke(c, '#23303c', 2.2, () => c.arc(-1, 13, 4.4, Math.PI * 1.15, Math.PI * 1.85));
  },

  warning(c, w, t) {
    const k = 1 + Math.sin(t * 16) * 0.1;
    c.save();
    c.scale(k, k);
    oval(c, '#ffcf3f', 0, 0, 21);
    shape(c, '#7a1f12', () => c.roundRect(-3.2, -12, 6.4, 14.5, 3.2));
    oval(c, '#7a1f12', 0, 8, 3.5);
    c.restore();
    if (w.kind === 'diver') { c.save(); c.translate(0, 44); c.scale(0.7, 0.7); gull(c, t, 0); c.restore(); }
  },

  line(c, pts, width, wet) {
    if (pts.length < 2) { if (pts[0]) oval(c, '#ffb7c6', pts[0].x, pts[0].y, width / 2); return; }
    stroke(c, '#e2758f', width + 1.5, () => { c.translate(0, 1.5); smooth(c, pts); c.translate(0, -1.5); });
    stroke(c, wet ? '#ffc9d5' : '#ffb7c6', width - 0.5, () => smooth(c, pts));
    stroke(c, '#fff1f4', 2.6, () => { c.translate(-1, -2); smooth(c, pts); c.translate(1, 2); });
  },

  drop(c, _p, t) {
    c.save();
    c.rotate(Math.sin(t * 3) * 0.5);
    oval(c, 'rgba(255,221,110,.25)', 0, 0, 20 + Math.sin(t * 6) * 2);
    shape(c, '#c98a0c', () => c.roundRect(-13, -5, 26, 12, 6));
    shape(c, '#ffd23d', () => c.roundRect(-13, -7, 26, 12, 6));
    shape(c, '#fff3b8', () => c.roundRect(-8, -5, 12, 3, 1.5));
    c.restore();
  },

  hero(c, kind, pose) {
    c.save();
    c.scale(1.15, 1.15);
    ({ steady: dumpling, long: sushi, roller: strawberry })[kind](c, pose);
    if (pose.mood === 'hit') {
      // A sticking plaster: snacks get cross, never eaten.
      c.save(); c.translate(12, -11); c.rotate(0.5);
      shape(c, '#f7c79a', () => c.roundRect(-8, -3, 16, 6, 3));
      shape(c, '#e2a270', () => c.rect(-2.6, -3, 5.2, 6));
      c.restore();
    }
    c.restore();
  },

  attacker(c, kind, t, heading) {
    if (kind === 'swarm') forkling(c, t, heading);
    else gull(c, t, heading);
  },
};
