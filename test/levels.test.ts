import { describe, expect, test } from 'vitest';
import { LEVELS } from '../src/levels.ts';
import { Sim, type SimOptions } from '../src/sim.ts';
import { LESSONS, Lesson } from '../src/tutorial.ts';
import type { Pt } from '../src/types.ts';
import { ONE_LINE, THREE_STARS, points, type Solution } from './solutions.ts';

function play(index: number, solution: Solution, options: SimOptions = {}): Sim {
  const sim = new Sim(LEVELS[index], options);
  const todo = [...solution];
  for (let i = 0; i < 3000 && sim.phase !== 'won' && sim.phase !== 'lost'; i++) {
    while (todo.length && sim.time >= todo[0][0]) sim.draw(points(todo.shift()![1]));
    sim.step();
  }
  return sim;
}

describe.each(LEVELS.map((level, i) => ({ i, name: level.name, level })))('level $i: $name', ({ i, level }) => {
  test('can be won with three stars', () => {
    expect(play(i, THREE_STARS[i]).stars).toEqual({ safe: true, ink: true, third: true });
  });

  test('is lost when the line protects nobody', () => {
    expect(play(i, [[0, '180,120 215,120']]).phase).toBe('lost');
  });

  if (level.drop) {
    test('needs more than its first line', () => {
      expect(play(i, THREE_STARS[i].slice(0, 1)).phase).toBe('lost');
    });
  }

  if (level.oneLine) {
    test('can be won in the one-line variant', () => {
      expect(play(i, [[0, ONE_LINE[i]]], { oneLine: true }).phase).toBe('won');
    });
  }
});

test('a small lid is not enough on the first level', () => {
  expect(play(0, [[0, '160,465 240,465']]).phase).toBe('lost');
});

test('one big shelter wins level 3 but misses two stars', () => {
  expect(play(2, [[0, ONE_LINE[2]]]).stars).toEqual({ safe: true, ink: false, third: false });
});

test('ink costs half during the attack', () => {
  const sim = new Sim(LEVELS[2]);
  sim.draw(points('60,250 160,250'));
  const first = 1 - sim.inkLeft;
  sim.draw(points('60,280 160,280'));
  expect(1 - sim.inkLeft - first).toBeCloseTo(first / 2, 5);
});

test('only as much ink as the first line used is half price', () => {
  const sim = new Sim(LEVELS[2]);
  sim.draw(points('60,250 100,250'));
  expect(sim.cheap).toBe(true);
  sim.draw(points('60,280 160,280'));
  // 40 at full price, then 40 at half price and 60 at full price.
  expect((1 - sim.inkLeft) * LEVELS[2].ink).toBeCloseTo(40 + 20 + 60, 5);
  expect(sim.cheap).toBe(false);
});

test('a line that is too short does not use up the half price', () => {
  const sim = new Sim(LEVELS[2]);
  sim.draw(points('60,250 100,250'));
  expect(sim.draw(points('60,280 80,280'))).toBe(false);
  const before = sim.inkLeft;
  sim.draw(points('60,280 100,280'));
  expect((before - sim.inkLeft) * LEVELS[2].ink).toBeCloseTo(20, 5);
});

test.each([2, 5, 6])('a throwaway first line costs level index %i its ink star', i => {
  const [first, ...rest] = THREE_STARS[i];
  expect(play(i, [[0, '12,40 12,74'], [0.3, first[1]], ...rest]).stars.ink).toBe(false);
});

test('the one-line variant refuses a second line', () => {
  const sim = new Sim(LEVELS[2], { oneLine: true });
  expect(sim.draw(points('60,250 160,250'))).toBe(true);
  expect(sim.draw(points('60,280 160,280'))).toBe(false);
});

test('a line that is too short costs nothing and does not start the attack', () => {
  const sim = new Sim(LEVELS[0]);
  expect(sim.draw(points('100,300 112,300'))).toBe(false);
  expect(sim.phase).toBe('ready');
  expect(sim.inkLeft).toBe(1);
});

test('the pen cannot pass through solid things', () => {
  const sim = new Sim(LEVELS[0]);
  sim.strokeStart({ x: 200, y: 400 });
  sim.strokeMove({ x: 200, y: 640 });
  expect(Math.max(...sim.stroke!.map(p => p.y))).toBeLessThan(490);
});

test('the same lines always give the same result', () => {
  const end = () => play(7, THREE_STARS[7]).heroes.map(h => [h.body.position.x, h.body.position.y]);
  expect(end()).toEqual(end());
});

describe.each(LESSONS.map((spec, i) => ({ i, spec })))('lesson $i', ({ spec }) => {
  const teach = (line: Pt[]) => {
    const l = new Lesson(spec);
    for (let i = 0; i < 2000 && !l.passed && !l.missed; i++) {
      if (l.waiting) { l.sim.draw(line); l.drew(); }
      l.step();
    }
    return l;
  };

  test('is passed by copying the dots', () => expect(teach(spec.guide).passed).toBe(true));

  test('is passed by a rough copy', () => {
    expect(teach(spec.guide.map((p, i) => ({ x: p.x + (i ? -4 : 5), y: p.y - (i ? 14 : 4) }))).passed).toBe(true);
  });

  test('asks for another go after a line in the wrong place', () => {
    expect(teach(points('60,120 110,120')).missed).toBe(true);
  });

  test('waits as long as the player likes', () => {
    const l = new Lesson(spec);
    for (let i = 0; i < 4000; i++) l.step();
    expect(l.waiting && !l.missed).toBe(true);
  });
});
