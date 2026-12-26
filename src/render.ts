import { LINE_WIDTH, WORLD, toWorld, type Hero, type Sim } from './sim.ts';
import type { Ctx, Mood, Theme } from './theme.ts';
import type { Level, Pt } from './types.ts';

export interface View { scale: number; x: number; y: number }

/** Fits the level inside the screen and centres it, leaving `head` pixels for the controls above. */
export function fit(w: number, h: number, head: number): View {
  const scale = Math.min(w / WORLD.w, (h - head) / (WORLD.h - 90));
  const spare = h - head - (WORLD.h - 90) * scale;
  return { scale, x: (w - WORLD.w * scale) / 2, y: h - WORLD.h * scale - spare * 0.4 };
}

export function moodOf(sim: Sim, hero: Hero): Mood {
  if (sim.phase === 'won') return 'safe';
  if (hero.hit) return 'hit';
  const p = hero.body.position;
  const near = sim.attackers.some(a => Math.hypot(a.body.position.x - p.x, a.body.position.y - p.y) < 150);
  return near ? 'scared' : 'idle';
}

const placer = (c: Ctx) => (x: number, y: number, a: number, draw: () => void) => {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  draw();
  c.restore();
};

/** Draws the parts of a level that never move. The game paints them once per level, not every frame. */
export function scenery(c: Ctx, level: Level, theme: Theme, view: View): void {
  c.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  const at = placer(c);
  for (const b of level.blocks) at(b.x, b.y, b.a ?? 0, () => theme.block(c, b));
  for (const wave of level.waves) at(wave.x, wave.y, 0, () => theme.spawner(c, wave));
}

/** Draws everything that moves, in front of the scenery. */
export function render(c: Ctx, sim: Sim, theme: Theme, view: View, t: number, guide?: Pt[]): void {
  c.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  const at = placer(c);
  const { level } = sim;
  for (const z of level.hazards) at(z.x, z.y, 0, () => theme.hazard(c, z, t));

  for (const hero of sim.heroes) {
    const p = hero.body.position;
    const near = sim.attackers.map(a => a.body.position)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    const d = near ? Math.hypot(near.x - p.x, near.y - p.y) || 1 : 1;
    const look = near ? { x: (near.x - p.x) / d, y: (near.y - p.y) / d } : { x: 0, y: 0 };
    at(p.x, p.y, hero.body.angle, () => theme.hero(c, hero.kind, { mood: moodOf(sim, hero), t: t + p.x, look }));
  }
  for (const line of sim.lines) {
    for (const s of line.strokes) theme.line(c, s.map(q => toWorld(line.body, q)), LINE_WIDTH, false);
  }
  for (const a of sim.attackers) {
    const { position: p, velocity: v } = a.body;
    at(p.x, p.y, 0, () => theme.attacker(c, a.kind, t + a.body.id, Math.atan2(v.y, v.x)));
  }
  const drop = sim.drop;
  if (drop) at(drop.x, drop.y, 0, () => theme.drop(c, drop, t));
  if (sim.stroke?.length) theme.line(c, sim.stroke, LINE_WIDTH, true);
  for (const wave of sim.warnings) {
    at(Math.max(30, Math.min(WORLD.w - 30, wave.x)), wave.y - (wave.kind === 'diver' ? 0 : 74), 0, () => theme.warning(c, wave, t));
  }
  if (guide && !sim.stroke) coach(c, guide, theme, t);
}

/** A dotted line to copy, with a finger tracing it. */
function coach(c: Ctx, guide: Pt[], theme: Theme, t: number): void {
  c.save();
  c.strokeStyle = theme.css['--ink'];
  c.lineWidth = 3.6;
  c.lineCap = 'round';
  c.setLineDash([1, 10]);
  c.beginPath();
  guide.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.stroke();
  c.setLineDash([]);

  const lengths = guide.slice(1).map((p, i) => Math.hypot(p.x - guide[i].x, p.y - guide[i].y));
  const phase = (t % 2.2) / 2.2, go = Math.min(1, phase / 0.75), eased = go * go * (3 - 2 * go);
  let left = eased * lengths.reduce((a, b) => a + b, 0), k = 0;
  while (k < lengths.length - 1 && left > lengths[k]) left -= lengths[k++];
  const f = left / lengths[k], a = guide[k], b = guide[k + 1];
  c.globalAlpha = Math.min(1, phase * 10, (1 - phase) * 8);
  c.translate(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
  theme.finger(c);
  c.restore();
}
