import type { AttackerKind, Block, HeroKind, Pt, Wave } from './types.ts';

export type Mood = 'idle' | 'scared' | 'hit' | 'safe';
export type Ctx = CanvasRenderingContext2D;

export interface HeroPose { mood: Mood; t: number; look: Pt }

/**
 * Everything that makes the game look and sound like itself. The rules and levels know nothing about
 * it, so a new cast is a new file that fills in this interface.
 */
export interface Theme {
  title: string;
  /** What the player draws with, for example "icing". */
  ink: string;
  heroNames: Record<HeroKind, string>;
  attackerNames: Record<AttackerKind, string>;
  words: { start: string; won: string[]; lost: string[]; drop: string };
  /** Page colours for the buttons and panels around the canvas. */
  css: Record<'--page' | '--table' | '--ink' | '--main' | '--other' | '--line' | '--cheap' | '--star' | '--off', string>;
  /** The lettering, shipped inside the game so it needs no network. */
  font: { family: string; url: string };

  backdrop(c: Ctx, w: number, h: number, scale: number): void;
  block(c: Ctx, b: Block): void;
  hazard(c: Ctx, b: Block, t: number): void;
  spawner(c: Ctx, w: Wave): void;
  warning(c: Ctx, w: Wave, t: number): void;
  line(c: Ctx, pts: Pt[], width: number, wet: boolean): void;
  drop(c: Ctx, p: Pt, t: number): void;
  hero(c: Ctx, kind: HeroKind, pose: HeroPose): void;
  attacker(c: Ctx, kind: AttackerKind, t: number, heading: number): void;
}
