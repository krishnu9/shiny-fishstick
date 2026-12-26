export interface Pt { x: number; y: number }

/** Roles, not characters: a theme decides what each one looks like. */
export type HeroKind = 'steady' | 'long' | 'roller';
export type AttackerKind = 'swarm' | 'diver';

/** A solid block. x/y is its centre, a its angle in radians. */
export interface Block { x: number; y: number; w: number; h: number; a?: number }

export interface Wave {
  /** Seconds after the attack starts. */
  at: number;
  kind: AttackerKind;
  count: number;
  x: number;
  y: number;
}

export interface Drop { from: Pt; to: Pt; at: number; until: number }

export interface Level {
  name: string;
  hint: string;
  /** Seconds to survive. */
  time: number;
  /** Ink available, in pixels of line drawn before the attack. */
  ink: number;
  /** Share of ink that must be left for the ink star. */
  mark: number;
  blocks: Block[];
  /** Areas that end the level for any hero that falls in. */
  hazards: Block[];
  heroes: { kind: HeroKind; x: number; y: number }[];
  waves: Wave[];
  drop?: Drop;
  /** A faint suggested line, only used while teaching. */
  guide?: Pt[];
  /** Can be won with a single line, so it is offered in the one-line playtest variant. */
  oneLine?: boolean;
}

export interface Stars { safe: boolean; ink: boolean; third: boolean }
