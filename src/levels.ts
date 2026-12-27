import type { Level } from './types.ts';

/** Level layouts use roles only, so any theme can dress them. The world is 400 wide and 680 high. */
export const LEVELS: Level[] = [
  {
    name: 'Take cover',
    hint: 'Draw a line around {hero}. The attack starts when you lift your finger.',
    time: 6, ink: 420, mark: 0.4, oneLine: true,
    blocks: [{ x: 200, y: 560, w: 300, h: 60 }],
    hazards: [],
    heroes: [{ kind: 'steady', x: 200, y: 505 }],
    waves: [{ at: 0, kind: 'swarm', count: 5, x: 200, y: 190 }],
    guide: [{ x: 152, y: 522 }, { x: 156, y: 455 }, { x: 200, y: 440 }, { x: 244, y: 455 }, { x: 248, y: 522 }],
  },
  {
    name: 'Lean on it',
    hint: 'A wall is free cover. Less {ink} used means more stars.',
    time: 6, ink: 420, mark: 0.65, oneLine: true,
    blocks: [{ x: 200, y: 560, w: 320, h: 60 }, { x: 85, y: 460, w: 90, h: 140 }],
    hazards: [],
    heroes: [{ kind: 'steady', x: 162, y: 505 }],
    waves: [{ at: 0, kind: 'swarm', count: 6, x: 330, y: 210 }],
  },
  {
    name: 'Second helping',
    hint: 'More are coming on the right. A second line costs half, up to the length of your first.',
    time: 9, ink: 300, mark: 0.3,
    blocks: [
      { x: 200, y: 565, w: 360, h: 70 },
      { x: 35, y: 455, w: 30, h: 150 }, { x: 365, y: 455, w: 30, h: 150 },
      { x: 200, y: 398, w: 150, h: 36 }, { x: 200, y: 305, w: 30, h: 150 },
    ],
    hazards: [],
    heroes: [{ kind: 'steady', x: 200, y: 505 }],
    waves: [
      { at: 0, kind: 'swarm', count: 4, x: 85, y: 200 },
      { at: 4, kind: 'swarm', count: 5, x: 315, y: 200 },
    ],
    drop: { from: { x: 350, y: 250 }, to: { x: 300, y: 390 }, at: 2, until: 6 },
    oneLine: true,
  },
  {
    name: 'Mind the soup',
    hint: 'Catch {hero} before the soup does.',
    time: 9, ink: 480, mark: 0.35,
    blocks: [{ x: 60, y: 570, w: 140, h: 100 }, { x: 340, y: 570, w: 140, h: 100 }],
    hazards: [{ x: 200, y: 640, w: 140, h: 80 }],
    heroes: [{ kind: 'roller', x: 200, y: 330 }],
    waves: [{ at: 3, kind: 'swarm', count: 5, x: 60, y: 200 }],
    drop: { from: { x: 60, y: 370 }, to: { x: 330, y: 500 }, at: 1.5, until: 5.5 },
  },
  {
    name: 'Table for two',
    hint: 'Two friends, two ways in. Who needs you first?',
    time: 10, ink: 360, mark: 0.3,
    blocks: [
      { x: 200, y: 565, w: 390, h: 70 }, { x: 180, y: 425, w: 34, h: 210 },
      { x: 26, y: 470, w: 32, h: 120 }, { x: 374, y: 440, w: 32, h: 180 },
    ],
    hazards: [],
    heroes: [{ kind: 'steady', x: 102, y: 505 }, { kind: 'long', x: 278, y: 506 }],
    waves: [
      { at: 0, kind: 'swarm', count: 4, x: 60, y: 210 },
      { at: 4.5, kind: 'swarm', count: 6, x: 320, y: 190 },
    ],
    drop: { from: { x: 220, y: 230 }, to: { x: 360, y: 400 }, at: 2, until: 6 },
    oneLine: true,
  },
  {
    name: 'Big bird',
    hint: 'The Gull pushes hard. Brace your line against something solid.',
    time: 10, ink: 340, mark: 0.37,
    blocks: [
      { x: 200, y: 565, w: 390, h: 70 }, { x: 35, y: 455, w: 30, h: 150 },
      { x: 145, y: 460, w: 110, h: 36 }, { x: 145, y: 335, w: 30, h: 210 },
      { x: 306, y: 519, w: 20, h: 22 },
    ],
    hazards: [],
    heroes: [{ kind: 'long', x: 145, y: 506 }],
    waves: [
      { at: 0, kind: 'diver', count: 1, x: 360, y: 190 },
      { at: 4.5, kind: 'swarm', count: 5, x: 85, y: 200 },
    ],
    drop: { from: { x: 40, y: 300 }, to: { x: 140, y: 400 }, at: 2.5, until: 6 },
  },
  {
    name: 'Slippery slope',
    hint: '{hero} rolls. Give them something to stop against.',
    time: 10, ink: 380, mark: 0.63,
    blocks: [
      { x: 150, y: 480, w: 280, h: 30, a: 0.3 }, { x: 40, y: 560, w: 80, h: 240 },
      { x: 275, y: 498, w: 14, h: 16, a: 0.3 },
    ],
    hazards: [{ x: 240, y: 655, w: 320, h: 60 }],
    heroes: [{ kind: 'roller', x: 90, y: 422 }],
    waves: [
      { at: 3, kind: 'swarm', count: 3, x: 60, y: 200 },
      { at: 5.5, kind: 'swarm', count: 4, x: 350, y: 260 },
    ],
    drop: { from: { x: 120, y: 330 }, to: { x: 290, y: 440 }, at: 1, until: 5 },
  },
  {
    name: 'The whole menu',
    hint: 'Catch one, guard one, and save some {ink} for the bird.',
    time: 12, ink: 520, mark: 0.28,
    blocks: [
      { x: 45, y: 570, w: 90, h: 100 }, { x: 300, y: 570, w: 200, h: 100 },
      { x: 232, y: 460, w: 26, h: 120 }, { x: 386, y: 450, w: 28, h: 140 },
    ],
    hazards: [{ x: 145, y: 640, w: 110, h: 80 }],
    heroes: [{ kind: 'roller', x: 145, y: 330 }, { kind: 'steady', x: 308, y: 495 }],
    waves: [
      { at: 3, kind: 'swarm', count: 4, x: 60, y: 200 },
      { at: 7, kind: 'diver', count: 1, x: 345, y: 170 },
    ],
    drop: { from: { x: 240, y: 250 }, to: { x: 360, y: 400 }, at: 3.5, until: 7.5 },
  },
];
