import { Sim } from './sim.ts';
import type { Level, Pt } from './types.ts';

/** One thing to learn, on its own small board. The words live in the theme. */
export interface LessonSpec {
  level: Level;
  /** Lines already on the board when the lesson opens. */
  setup: Pt[][];
  /** Second of the attack at which the game stops and waits for a line. Without it, it waits from the start. */
  holdAt?: number;
  /** The line to copy. */
  guide: Pt[];
  /** The line has to pass through the golden drop. */
  catches?: boolean;
}

const kitchen: Pick<Level, 'blocks' | 'hazards' | 'heroes' | 'ink' | 'mark'> = {
  ink: 420, mark: 0.4, hazards: [],
  blocks: [
    { x: 200, y: 565, w: 360, h: 70 },
    { x: 35, y: 455, w: 30, h: 150 }, { x: 365, y: 455, w: 30, h: 150 },
    { x: 200, y: 398, w: 150, h: 36 }, { x: 200, y: 305, w: 30, h: 150 },
  ],
  heroes: [{ kind: 'steady', x: 200, y: 505 }],
};
const leftLid = [{ x: 28, y: 372 }, { x: 138, y: 372 }];
const rightLid = [{ x: 262, y: 372 }, { x: 380, y: 372 }];

export const LESSONS: LessonSpec[] = [
  {
    level: {
      name: '', hint: '', time: 4, ink: 420, mark: 0.4, hazards: [],
      blocks: [
        { x: 200, y: 565, w: 300, h: 70 },
        { x: 122, y: 470, w: 28, h: 120 }, { x: 278, y: 470, w: 28, h: 120 },
      ],
      heroes: [{ kind: 'steady', x: 200, y: 505 }],
      waves: [{ at: 0, kind: 'swarm', count: 4, x: 200, y: 215 }],
    },
    setup: [],
    guide: [{ x: 104, y: 402 }, { x: 296, y: 402 }],
  },
  {
    level: {
      ...kitchen, name: '', hint: '', time: 8,
      waves: [{ at: 0, kind: 'swarm', count: 3, x: 85, y: 200 }, { at: 2.6, kind: 'swarm', count: 4, x: 315, y: 200 }],
    },
    setup: [leftLid],
    holdAt: 1.9,
    guide: rightLid,
  },
  {
    level: {
      ...kitchen, name: '', hint: '', time: 2.8,
      waves: [{ at: 0, kind: 'swarm', count: 3, x: 85, y: 200 }],
      drop: { from: { x: 350, y: 240 }, to: { x: 300, y: 320 }, at: 0.4, until: 3 },
    },
    setup: [leftLid, rightLid],
    holdAt: 1.2,
    guide: [{ x: 262, y: 265 }, { x: 384, y: 265 }],
    catches: true,
  },
];

/** Runs one lesson. Nothing threatens the player until they have drawn, and a miss only means another go. */
export class Lesson {
  readonly spec: LessonSpec;
  readonly sim: Sim;
  private answered = false;

  constructor(spec: LessonSpec) {
    this.spec = spec;
    this.sim = new Sim(spec.level);
    for (const line of spec.setup) this.sim.draw(line);
  }

  /** True while the game is stopped for the player's line. Lines are only accepted then. */
  get waiting(): boolean {
    const { holdAt } = this.spec;
    return !this.answered && (holdAt === undefined || this.sim.time >= holdAt);
  }

  step(): void {
    if (!this.waiting) this.sim.step();
  }

  /** Call after each finished line. */
  drew(): void {
    this.answered = true;
  }

  get missed(): boolean {
    return this.sim.phase === 'lost' || (!!this.spec.catches && this.answered && !this.sim.dropCaught);
  }

  get passed(): boolean {
    return this.sim.phase === 'won' && !this.missed;
  }
}
