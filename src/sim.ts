import Matter from 'matter-js';
import type { AttackerKind, HeroKind, Level, Pt, Stars, Wave } from './types.ts';

const { Bodies, Body, Composite, Engine, Events, Query } = Matter;

export const WORLD = { w: 400, h: 680 };
/** Physics always advances in steps of this many milliseconds. */
export const STEP = 1000 / 120;
export const LINE_WIDTH = 10;
/**
 * Ink drawn during the attack costs this much of the normal price, for as much ink as the first line used.
 * Without that limit, a tiny first line would make a whole shelter half price.
 */
export const ATTACK_INK_COST = 0.5;
/** Lines shorter than this are ignored and cost nothing. */
export const MIN_LINE = 30;
/** The one-line variant gets this much more ink, because it has no cheaper second line. */
export const ONE_LINE_INK = 1.6;
/** Seconds of warning before each wave after the first. */
export const WARNING = 1;

const DROP_REACH = 22;
const POINT_GAP = 6;
const CAT = { block: 1, hero: 2, line: 4, attacker: 8, wall: 16 };

export const HERO_SHAPE: Record<HeroKind, { w: number; h: number; round: boolean }> = {
  steady: { w: 60, h: 48, round: false },
  long: { w: 76, h: 46, round: false },
  roller: { w: 46, h: 46, round: true },
};

const ATTACKER: Record<AttackerKind, { r: number; push: number; density: number }> = {
  swarm: { r: 9, push: 0.0009, density: 0.001 },
  diver: { r: 19, push: 0.0011, density: 0.0026 },
};

export interface Hero { kind: HeroKind; body: Matter.Body; hit: boolean }
export interface Attacker {
  kind: AttackerKind; body: Matter.Body; age: number;
  best: number; stuck: number; detour: number; side: number;
}
/** Strokes that touch are welded together, so one line can hold several. */
export interface Line { body: Matter.Body; strokes: Pt[][] }

export type Phase = 'ready' | 'attack' | 'won' | 'lost';

export interface SimOptions {
  /** Playtest variant: only the first line is allowed, as in older draw-to-save games. */
  oneLine?: boolean;
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const len2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / len2)) : 0;
  return dist(p, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
}

const rotate = (p: Pt, a: number): Pt => ({
  x: p.x * Math.cos(a) - p.y * Math.sin(a),
  y: p.x * Math.sin(a) + p.y * Math.cos(a),
});

export const toWorld = (body: Matter.Body, p: Pt): Pt => {
  const r = rotate(p, body.angle);
  return { x: r.x + body.position.x, y: r.y + body.position.y };
};

const toLocal = (body: Matter.Body, p: Pt): Pt =>
  rotate({ x: p.x - body.position.x, y: p.y - body.position.y }, -body.angle);

/** The whole game, with no drawing, sound or input. The same strokes at the same times give the same result. */
export class Sim {
  phase: Phase = 'ready';
  /** Seconds since the attack started. */
  time = 0;
  inkUsed = 0;
  linesDrawn = 0;
  dropCaught = false;
  heroes: Hero[] = [];
  attackers: Attacker[] = [];
  lines: Line[] = [];
  /** The line being drawn right now, in world coordinates. */
  stroke: Pt[] | null = null;
  readonly level: Level;
  readonly options: SimOptions;

  private engine = Engine.create({ positionIterations: 10, velocityIterations: 8 });
  private blocks: Matter.Body[];
  private spawned = new Set<Wave>();
  private strokeCost = 0;
  /** Length that can still be drawn at the lower price, and how much of it the current line has taken. */
  private cheapLeft = 0;
  private strokeCheap = 0;
  private strokeTouchedDrop = false;
  private seed = 7;

  constructor(level: Level, options: SimOptions = {}) {
    this.level = level;
    this.options = options;
    const still = (category: number, mask = 0xffff) => ({
      isStatic: true, friction: 0.7, collisionFilter: { category, mask },
    });
    this.blocks = level.blocks.map(b =>
      Bodies.rectangle(b.x, b.y, b.w, b.h, { ...still(CAT.block), angle: b.a ?? 0 }));
    const walls = [-20, WORLD.w + 20].map(x =>
      Bodies.rectangle(x, 0, 40, WORLD.h * 4, still(CAT.wall, CAT.hero | CAT.line)));
    this.heroes = level.heroes.map(h => {
      const s = HERO_SHAPE[h.kind];
      const opts = {
        density: 0.002, friction: s.round ? 0.3 : 0.7, restitution: 0.05,
        collisionFilter: { category: CAT.hero, mask: 0xffff },
      };
      const body = s.round
        ? Bodies.circle(h.x, h.y, s.w / 2, opts)
        : Bodies.rectangle(h.x, h.y, s.w, s.h, { ...opts, chamfer: { radius: 14 } });
      return { kind: h.kind, body, hit: false };
    });
    Composite.add(this.engine.world, [...this.blocks, ...walls, ...this.heroes.map(h => h.body)]);

    const onTouch = (e: Matter.IEventCollision<Matter.Engine>) => {
      for (const { bodyA, bodyB } of e.pairs) {
        for (const [a, b] of [[bodyA, bodyB], [bodyB, bodyA]]) {
          const hero = this.heroes.find(h => h.body === a.parent);
          if (hero && this.attackers.some(at => at.body === b.parent)) hero.hit = true;
        }
      }
    };
    Events.on(this.engine, 'collisionStart', onTouch);
  }

  private get inkTotal(): number {
    return this.level.ink * (this.options.oneLine ? ONE_LINE_INK : 1);
  }

  get inkLeft(): number {
    return Math.max(0, 1 - (this.inkUsed + this.strokeCost) / this.inkTotal);
  }

  /** Shares of ink that must be left for each ink star, highest first. */
  get inkMarks(): number[] {
    const { mark, drop } = this.level;
    return drop && !this.options.oneLine ? [mark] : [mark, mark * 0.6];
  }

  /** True while the next bit of line costs less than usual. */
  get cheap(): boolean {
    return this.phase === 'attack' && this.canDraw && this.cheapLeft > this.strokeCheap;
  }

  get canDraw(): boolean {
    if (this.phase === 'ready') return true;
    return this.phase === 'attack' && !this.options.oneLine && this.inkLeft > 0;
  }

  get stars(): Stars {
    const safe = this.phase === 'won';
    const [high, low = high] = this.inkMarks;
    const usesDrop = !!this.level.drop && !this.options.oneLine;
    return {
      safe,
      ink: safe && this.inkLeft >= low,
      third: safe && (usesDrop ? this.dropCaught : this.inkLeft >= high),
    };
  }

  /** Where the drop is now, or null while it is not on screen. */
  get drop(): Pt | null {
    const d = this.level.drop;
    if (!d || this.options.oneLine || this.dropCaught) return null;
    if (this.phase !== 'attack' || this.time < d.at || this.time > d.until) return null;
    const t = (this.time - d.at) / (d.until - d.at);
    return { x: d.from.x + (d.to.x - d.from.x) * t, y: d.from.y + (d.to.y - d.from.y) * t };
  }

  /** Waves about to arrive that the player should be warned about. */
  get warnings(): Wave[] {
    if (this.phase !== 'attack') return [];
    return this.level.waves.filter(w => w.at >= WARNING && this.time >= w.at - WARNING && this.time < w.at);
  }

  strokeStart(p: Pt): boolean {
    if (!this.canDraw || this.stroke) return false;
    this.strokeCost = this.strokeCheap = 0;
    this.strokeTouchedDrop = false;
    this.stroke = this.blocked(p, p) ? [] : [{ ...p }];
    return true;
  }

  /** Adds to the line. The pen cannot pass through solid things and stops when the ink runs out. */
  strokeMove(to: Pt): void {
    if (!this.stroke) return;
    const last = this.stroke.at(-1);
    if (!last) {
      if (!this.blocked(to, to)) this.stroke.push({ ...to });
      return;
    }
    if (dist(last, to) < POINT_GAP) return;
    // Walk towards the target in short pieces. At a solid surface the pen slides along it.
    for (let guard = Math.ceil(dist(last, to) / 5) + 4; guard > 0; guard--) {
      const from = this.stroke.at(-1)!;
      const left = dist(from, to);
      if (left < 1) return;
      const k = Math.min(1, 12 / left);
      const dx = (to.x - from.x) * k, dy = (to.y - from.y) * k;
      const p = [{ x: from.x + dx, y: from.y + dy }, { x: from.x + dx, y: from.y }, { x: from.x, y: from.y + dy }]
        .find(q => dist(q, from) > 1.5 && !this.blocked(from, q));
      if (!p) return;
      const length = dist(from, p), cheap = Math.min(length, this.cheapLeft - this.strokeCheap);
      const price = length - cheap * (1 - ATTACK_INK_COST);
      if (this.inkUsed + this.strokeCost + price > this.inkTotal) return;
      this.stroke.push(p);
      this.strokeCost += price;
      this.strokeCheap += cheap;
      const drop = this.drop;
      if (drop && distToSegment(drop, from, p) < DROP_REACH) this.strokeTouchedDrop = true;
    }
  }

  /** Finishes the line. Returns false if it was too short to count. */
  strokeEnd(): boolean {
    const pts = this.stroke;
    this.stroke = null;
    const cost = this.strokeCost, cheap = this.strokeCheap;
    this.strokeCost = this.strokeCheap = 0;
    if (!pts || (this.phase !== 'ready' && this.phase !== 'attack')) return false;
    let length = 0;
    for (let i = 1; i < pts.length; i++) length += dist(pts[i - 1], pts[i]);
    if (length < MIN_LINE) return false;
    this.inkUsed += cost;
    this.cheapLeft -= cheap;
    this.linesDrawn++;
    if (this.strokeTouchedDrop) this.dropCaught = true;
    this.solidify(pts);
    if (this.phase === 'ready') {
      this.phase = 'attack';
      this.cheapLeft = cost;
    }
    return true;
  }

  /** Draws a whole line at once. Used by recorded solutions. */
  draw(pts: Pt[]): boolean {
    if (!this.strokeStart(pts[0])) return false;
    for (const p of pts.slice(1)) this.strokeMove(p);
    return this.strokeEnd();
  }

  step(): void {
    if (this.phase !== 'attack') return;
    this.time += STEP / 1000;
    for (const w of this.level.waves) if (!this.spawned.has(w) && this.time >= w.at) this.spawn(w);
    for (const a of this.attackers) this.steer(a);
    Engine.update(this.engine, STEP);
    for (const h of this.heroes) if (this.inHazard(h.body.position)) h.hit = true;
    if (this.heroes.some(h => h.hit)) this.phase = 'lost';
    else if (this.time >= this.level.time) this.phase = 'won';
  }

  /** Keeps things moving behind the result panel without changing the result. */
  coast(): void {
    if (this.phase === 'won' || this.phase === 'lost') Engine.update(this.engine, STEP);
  }

  private random(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private blocked(a: Pt, b: Pt): boolean {
    const solid = [...this.blocks, ...this.heroes.map(h => h.body)];
    const end = a === b ? { x: b.x + 0.1, y: b.y } : b;
    if (b.x < 0 || b.x > WORLD.w || b.y < 0 || b.y > WORLD.h) return true;
    return Query.ray(solid, a, end, LINE_WIDTH - 1).length > 0;
  }

  private inHazard(p: Pt): boolean {
    if (p.y > WORLD.h + 40) return true;
    return this.level.hazards.some(z => Math.abs(p.x - z.x) < z.w / 2 && Math.abs(p.y - z.y) < z.h / 2);
  }

  private solidify(pts: Pt[]): void {
    const filter = { category: CAT.line, mask: 0xffff };
    const parts: Matter.Body[] = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      parts.push(Bodies.rectangle((a.x + b.x) / 2, (a.y + b.y) / 2, dist(a, b) + 3, LINE_WIDTH, {
        angle: Math.atan2(b.y - a.y, b.x - a.x), density: 0.0022, friction: 0.8, collisionFilter: filter,
      }));
    }
    // A new line sticks to any line it touches, so a patch becomes part of the shelter.
    const touching = this.lines.filter(l => parts.some(p => Query.collides(p, l.body.parts.slice(1)).length > 0));
    const strokes = [pts, ...touching.flatMap(l => l.strokes.map(s => s.map(p => toWorld(l.body, p))))];
    const all = [...parts, ...touching.flatMap(l => l.body.parts.slice(1))];
    for (const l of touching) Composite.remove(this.engine.world, l.body);
    this.lines = this.lines.filter(l => !touching.includes(l));
    const body = Body.create({ parts: all, friction: 0.8, frictionAir: 0.01, collisionFilter: filter });
    Composite.add(this.engine.world, body);
    this.lines.push({ body, strokes: strokes.map(s => s.map(p => toLocal(body, p))) });
  }

  private spawn(w: Wave): void {
    this.spawned.add(w);
    const spec = ATTACKER[w.kind];
    for (let i = 0; i < w.count; i++) {
      const body = Bodies.circle(
        w.x + (this.random() - 0.5) * 30, w.y + (this.random() - 0.5) * 30, spec.r,
        {
          density: spec.density, frictionAir: 0.045, friction: 0.05, restitution: 0.45,
          collisionFilter: { category: CAT.attacker, mask: CAT.block | CAT.hero | CAT.line | CAT.attacker },
        });
      Composite.add(this.engine.world, body);
      this.attackers.push({ kind: w.kind, body, age: i * -0.08, best: Infinity, stuck: 0, detour: 0, side: 1 });
    }
  }

  /** Attackers head for the nearest hero, and look for a way round when something blocks them. */
  private steer(a: Attacker): void {
    const dt = STEP / 1000;
    a.age += dt;
    const { gravity } = this.engine;
    const lift = -a.body.mass * gravity.y * gravity.scale;
    let fx = 0, fy = lift;
    if (a.age > 0) {
      const target = this.heroes
        .map(h => h.body.position)
        .reduce((m, p) => (dist(p, a.body.position) < dist(m, a.body.position) ? p : m));
      const d = dist(target, a.body.position) || 1;
      if (d < a.best - 1) { a.best = d; a.stuck = 0; } else a.stuck += dt;
      if (a.stuck > 0.45 && a.detour <= 0) {
        a.detour = 0.5 + this.random() * 0.6;
        a.side = this.random() < 0.5 ? -1 : 1;
        a.stuck = 0;
        a.best = Infinity;
      }
      let ux = (target.x - a.body.position.x) / d, uy = (target.y - a.body.position.y) / d;
      if (a.detour > 0) {
        a.detour -= dt;
        [ux, uy] = [ux * 0.25 - uy * a.side * 0.95, uy * 0.25 + ux * a.side * 0.95];
      }
      const push = ATTACKER[a.kind].push * a.body.mass;
      fx += ux * push;
      fy += uy * push;
    }
    Body.applyForce(a.body, a.body.position, { x: fx, y: fy });
  }
}
