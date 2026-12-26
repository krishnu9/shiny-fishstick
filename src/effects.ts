import type { Ctx, Theme } from './theme.ts';
import type { Pt } from './types.ts';

interface Bit { x: number; y: number; vx: number; vy: number; turn: number; spin: number; age: number; life: number; color: string }

const MAX = 90;

/** Short-lived bits, the pause on a hit and the screen shake. Everything here is skipped or shortened for reduced motion. */
export class Effects {
  private bits: Bit[] = [];
  private trauma = 0;
  private frozen = 0;
  private readonly theme: Theme;
  private readonly calm: () => boolean;

  constructor(theme: Theme, calm: () => boolean) {
    this.theme = theme;
    this.calm = calm;
  }

  clear(): void {
    this.bits = [];
    this.trauma = this.frozen = 0;
  }

  private add(x: number, y: number, vx: number, vy: number, life: number, color: string): void {
    if (this.bits.length >= MAX) this.bits.shift();
    this.bits.push({ x, y, vx, vy, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 14, age: 0, life, color });
  }

  /** Bits thrown out in a ring. */
  burst(p: Pt, count: number, speed: number, colors = this.theme.bits): void {
    if (this.calm()) return;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.5, v = speed * (0.7 + Math.random() * 0.6);
      this.add(p.x, p.y, Math.cos(a) * v, Math.sin(a) * v - speed * 0.4, 0.45 + Math.random() * 0.3, colors[i % colors.length]);
    }
  }

  /** The once-a-level celebration: bits falling over the whole board. */
  rain(width: number): void {
    if (this.calm()) return;
    const { bits } = this.theme;
    for (let i = 0; i < 70; i++) {
      this.add(Math.random() * width, 40 - Math.random() * 260, (Math.random() - 0.5) * 60, 150 + Math.random() * 170, 2.4, bits[i % bits.length]);
    }
  }

  hit(p: Pt): void {
    this.burst(p, 10, 190, this.theme.bits.slice(0, 2));
    if (this.calm()) return;
    this.trauma = 0.6;
    this.frozen = 0.09;
  }

  /** Advances by dt seconds and says whether the game should hold still. */
  update(dt: number): boolean {
    for (const b of this.bits) {
      b.age += dt;
      b.vy += 420 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
    }
    this.bits = this.bits.filter(b => b.age < b.life);
    this.trauma = Math.max(0, this.trauma - 1.6 * dt);
    this.frozen = Math.max(0, this.frozen - dt);
    return this.frozen > 0;
  }

  /** How far to move the picture, in level units. */
  shake(t: number): Pt {
    const s = this.trauma ** 2 * 18;
    return { x: Math.sin(t * 61) * s, y: Math.sin(t * 47 + 1) * s };
  }

  draw(c: Ctx): void {
    for (const b of this.bits) {
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.turn);
      const k = Math.min(1, (b.life - b.age) * 5);
      c.scale(k, k);
      this.theme.bit(c, b.color);
      c.restore();
    }
  }
}
