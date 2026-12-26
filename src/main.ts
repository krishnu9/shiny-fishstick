import { Effects } from './effects.ts';
import { LEVELS } from './levels.ts';
import { fit, render, scenery, type View } from './render.ts';
import { load, record, save } from './save.ts';
import { ATTACK_INK_COST, STEP, Sim, WORLD } from './sim.ts';
import { Sound } from './sound.ts';
import type { Mood } from './theme.ts';
import { snacks } from './themes/snacks.ts';
import { LESSONS, Lesson } from './tutorial.ts';
import type { AttackerKind, HeroKind, Pt, Wave } from './types.ts';

/** Swap this line to try another cast. */
const theme = snacks;

/** How fast the attack runs while the player is drawing. */
const SLOW = 0.18;
const HEAD = 72;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view');
const c = canvas.getContext('2d')!;
const backdrop = document.createElement('canvas');
const data = load();
const sound = new Sound();
sound.on = data.sound;

let sim: Sim | null = null;
let index = 0;
let oneLine = false;
/** The tutorial lesson being played, if any. */
let lesson: Lesson | null = null;
let lessonIndex = 0;
let view: View = { scale: 1, x: 0, y: 0 };
let pointer: number | null = null;
let owed = 0;
let last = 0;
let clock = 0;
let endedFor = 0;
let warned = new Set<Wave>();
let lastTick = 0;
/** When each snack on the title picture was last tapped. */
const pokes = [-9, -9, -9];

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const effects = new Effects(theme, () => calm.matches);

const STAR = '<path d="M12 1.8l3.1 6.5 7.1 1-5.2 4.9 1.3 7.1L12 17.9l-6.3 3.4 1.3-7.1-5.2-4.9 7.1-1z"/>';
const star = (got: boolean) => `<svg class="star${got ? ' got' : ''}" viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg>`;
const keyOf = (i: number) => `${i}${oneLine ? '-one' : ''}`;
const count = (s: { safe: boolean; ink: boolean; third: boolean }) => Number(s.safe) + Number(s.ink) + Number(s.third);

function fill(text: string): string {
  return text.replace('{hero}', theme.heroNames[LEVELS[index].heroes[0].kind]).replace('{ink}', theme.ink);
}

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = backdrop.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
  canvas.height = backdrop.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
  view = fit(canvas.width, canvas.height, HEAD * dpr);
  paintScenery();
}

/** Everything that stands still goes on its own canvas, so a phone only redraws what moves. */
function paintScenery(): void {
  const b = backdrop.getContext('2d')!;
  b.setTransform(1, 0, 0, 1, 0, 0);
  theme.backdrop(b, backdrop.width, backdrop.height, view.scale);
  if (sim) scenery(b, sim.level, theme, view);
}

/** Sweeps a tablecloth over the screen and changes what is behind it. */
let sweeping = false;
function sweep(change: () => void): void {
  if (sweeping) return;
  if (calm.matches) return change();
  sweeping = true;
  const cloth = $('cloth');
  cloth.hidden = false;
  cloth.animate(
    [{ translate: '0 -125%' }, { translate: '0 0', offset: 0.45 }, { translate: '0 0', offset: 0.55 }, { translate: '0 125%' }],
    { duration: 620, easing: 'ease-in-out' },
  ).onfinish = () => { cloth.hidden = true; };
  setTimeout(() => { sweeping = false; change(); }, 310);
}

function leaveGame(): void {
  sim = null;
  lesson = null;
  pointer = null;
  effects.clear();
  paintScenery();
  sound.squeeze(false);
  for (const id of ['hud', 'hint', 'result', 'title-page', 'levels-page']) $(id).hidden = true;
}

/** The level that Play opens: the first one not won yet. */
function nextUp(): number {
  const i = LEVELS.findIndex((_, n) => !data.levels[String(n)]?.wins);
  return i < 0 ? 0 : i;
}

function showTitle(): void {
  leaveGame();
  $('title-page').hidden = false;
  $('play-level').textContent = data.taught ? `Level ${nextUp() + 1}` : '';
}

function showLevels(): void {
  leaveGame();
  $('levels-page').hidden = false;
  const best = (i: number) => data.levels[keyOf(i)]?.best ?? 0;
  $('total').textContent = `${LEVELS.reduce((sum, _, i) => sum + best(i), 0)} of ${LEVELS.length * 3} stars`;
  $('levels').replaceChildren(...LEVELS.map((level, i) => {
    const b = document.createElement('button');
    b.innerHTML = `<span class="plate">${i + 1}</span><span class="pips">${[1, 2, 3].map(n => star(best(i) >= n)).join('')}</span>`;
    b.setAttribute('aria-label', `Level ${i + 1}, ${level.name}, ${best(i)} of 3 stars`);
    b.classList.toggle('next', !oneLine && i === nextUp());
    b.disabled = oneLine && !level.oneLine;
    b.onclick = () => sweep(() => start(i));
    return b;
  }));
}

/** Clears the board for a new try at a level or a lesson. */
function open(next: Sim): void {
  sim = next;
  pointer = null;
  owed = 0;
  endedFor = 0;
  lastTick = 0;
  warned = new Set();
  effects.clear();
  paintScenery();
  sound.squeeze(false);
  for (const id of ['title-page', 'levels-page', 'result']) $(id).hidden = true;
  $('hud').hidden = $('hint').hidden = false;
  $('hud').classList.toggle('lesson', !!lesson);
  $('marks').innerHTML = lesson ? '' : next.inkMarks.map(m => `<b style="left:${m * 100}%">${star(true)}</b>`).join('');
}

function say(text: string): void {
  const el = $('hint');
  if (el.textContent !== text) el.textContent = text;
  el.hidden = false;
}

function startLesson(i: number): void {
  lessonIndex = i;
  lesson = new Lesson(LESSONS[i]);
  open(lesson.sim);
  $('name').textContent = `How to play, ${i + 1} of ${LESSONS.length}`;
  $('hint').hidden = true;
}

/** Runs the tutorial from the outside: what to say, and when to move on or try again. */
function teach(l: Lesson, dt: number): void {
  if (!$('result').hidden) return;
  const words = theme.words.lessons[lessonIndex];
  if (l.waiting) say(words.say);
  else if (l.missed) say(theme.words.missed);
  else if (l.passed) say(words.done);
  else $('hint').hidden = true;
  if (!l.missed && !l.passed) return;
  endedFor += dt;
  if (endedFor < 1.3) return;
  if (l.missed) startLesson(lessonIndex);
  else if (lessonIndex < LESSONS.length - 1) startLesson(lessonIndex + 1);
  else finishTutorial();
}

function finishTutorial(): void {
  data.taught = true;
  save(data);
  showResult(theme.words.ready, '', [
    [true, 'Keep everyone safe'], [true, `Save some ${theme.ink}`], [true, `Catch the ${theme.words.drop}`],
  ], 'Start level 1', 'Back to title');
}

function start(i: number): void {
  index = i;
  lesson = null;
  open(new Sim(LEVELS[i], { oneLine }));
  $('name').textContent = `${i + 1}. ${LEVELS[i].name}`;
  const skipsHint = oneLine && LEVELS[i].drop;
  say(skipsHint ? 'One line only. Make it count.' : fill(LEVELS[i].hint));
}

function finish(s: Sim): void {
  const won = s.phase === 'won', stars = s.stars;
  const r = record(data, keyOf(index));
  r.tries++;
  if (won) r.wins++;
  if (s.linesDrawn > 1) r.drewAgain++;
  r.best = Math.max(r.best, count(stars));
  save(data);

  const pick = won ? theme.words.won : theme.words.lost;
  const struck = s.heroes.find(h => h.hit);
  const usesDrop = LEVELS[index].drop && !oneLine;
  const hasNext = LEVELS.some((l, i) => i > index && (!oneLine || l.oneLine));
  showResult(
    pick[r.tries % pick.length],
    struck ? `${theme.heroNames[struck.kind]} needed more cover.` : '',
    won ? [
      [stars.safe, 'Everyone is safe'],
      [stars.ink, usesDrop ? `Saved enough ${theme.ink}` : `Saved some ${theme.ink}`],
      [stars.third, usesDrop ? `Caught the ${theme.words.drop}` : `Saved lots of ${theme.ink}`],
    ] : [],
    !won ? 'Try again' : hasNext ? 'Next level' : 'Back to levels',
    won ? 'Play it again' : 'Back to levels',
  );
}

function showResult(verdict: string, why: string, stars: [boolean, string][], next: string, other: string): void {
  $('verdict').textContent = verdict;
  $('why').textContent = why;
  $('why').hidden = !why;
  $('stars').innerHTML = stars.map(([got, text]) => `<li class="${got ? 'got' : ''}">${star(got)}<span>${text}</span></li>`).join('');
  let step = 0;
  for (const [got] of stars) if (got) sound.star(step++);
  $('next').textContent = next;
  $('retry').textContent = other;
  $('hint').hidden = true;
  $('result').hidden = false;
  $('next').focus({ preventScroll: true });
}

function goNext(): void {
  if (lesson) return sweep(() => start(0));
  if (sim?.phase === 'lost') return start(index);
  const i = LEVELS.findIndex((l, n) => n > index && (!oneLine || l.oneLine));
  sweep(i < 0 ? showLevels : () => start(i));
}

function goOther(): void {
  if (lesson) sweep(showTitle);
  else if (sim?.phase === 'won') start(index);
  else sweep(showLevels);
}

const toLevel = (e: PointerEvent): Pt => {
  const dpr = canvas.width / canvas.clientWidth;
  return { x: (e.clientX * dpr - view.x) / view.scale, y: (e.clientY * dpr - view.y) / view.scale };
};

canvas.addEventListener('pointerdown', e => {
  sound.unlock();
  if (!sim) return poke(e);
  if (pointer !== null || (lesson && !lesson.waiting) || !sim.strokeStart(toLevel(e))) return;
  pointer = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
  sound.squeeze(true);
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== pointer || !sim) return;
  for (const m of e.getCoalescedEvents?.() ?? []) sim.strokeMove(toLevel(m));
  sim.strokeMove(toLevel(e));
});
const lift = (e: PointerEvent) => {
  if (e.pointerId !== pointer) return;
  pointer = null;
  sound.squeeze(false);
  if (!sim) return;
  const caught = sim.dropCaught, drop = sim.drop, end = sim.stroke?.at(-1);
  if (!sim.strokeEnd()) return;
  $('hint').hidden = true;
  lesson?.drew();
  sound.set();
  if (end) effects.burst(end, 5, 90, [theme.css['--line']]);
  if (sim.dropCaught && !caught) {
    sound.drop();
    if (drop) effects.burst(drop, 14, 200);
  }
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);

function hud(s: Sim): void {
  const left = s.inkLeft;
  $('bar').style.setProperty('--left', String(left));
  $('bar').classList.toggle('half', s.phase === 'attack' && s.canDraw && ATTACK_INK_COST < 1);
  $('bar').setAttribute('aria-valuenow', String(Math.round(left * 100)));
  s.inkMarks.forEach((m, i) => $('marks').children[i]?.classList.toggle('gone', left < m));
  const seconds = Math.ceil(Math.max(0, s.level.time - s.time));
  $('clock').textContent = String(seconds);
  const closing = s.phase === 'attack' && !lesson && seconds <= 3;
  $('timer').classList.toggle('closing', closing);
  if (closing && seconds !== lastTick) { lastTick = seconds; sound.tick(); }
}

/** The big face on the result panel: whoever got poked, or the level's first snack. */
function reaction(s: Sim, t: number): void {
  const el = $<HTMLCanvasElement>('reaction'), r = el.getContext('2d')!;
  const hero = s.heroes.find(h => h.hit) ?? s.heroes[0], won = s.phase === 'won';
  r.setTransform(1, 0, 0, 1, 0, 0);
  r.clearRect(0, 0, el.width, el.height);
  r.setTransform(4.6, 0, 0, 4.6, el.width / 2, el.height - 118 - (won ? Math.abs(Math.sin(t * 6)) * 26 : 0));
  r.rotate(won ? Math.sin(t * 6) * 0.05 : Math.sin(t * 2) * 0.02);
  theme.hero(r, hero.kind, { mood: won ? 'safe' : 'hit', t, look: { x: 0, y: 0 } });
}

const CAST: [HeroKind, number, number][] = [['roller', -66, 1.35], ['steady', 20, 1.55], ['long', 118, 1.25]];

/** Where the title picture sits: its scale, and the height of the table top. */
function stage(): { s: number; top: number } {
  const px = canvas.height / canvas.clientHeight;
  const edge = (sel: string) => [...document.querySelectorAll(sel)].map(e => e.getBoundingClientRect()).find(b => b.height > 0);
  const top = (edge('.tray')?.top ?? canvas.clientHeight) * px, head = (edge('.poster')?.bottom ?? 0) * px;
  return { s: Math.min(canvas.width / 390, (top - head) / 205, 3.2 * px), top };
}

/** Tapping a snack on the title picture makes it jump. */
function poke(e: PointerEvent): void {
  const { s, top } = stage(), px = canvas.height / canvas.clientHeight;
  const x = (e.clientX * px - canvas.width / 2) / s, y = (e.clientY * px - top) / s;
  const i = CAST.findIndex(([, cx]) => Math.abs(cx - x) < 45 && y > -90 && y < 5);
  if (i < 0) return;
  pokes[i] = clock;
  sound.squeak();
}

/** The title picture: the whole cast running along the table with lunch-hunters behind. */
function poster(t: number): void {
  const { s, top } = stage();
  if (s <= 0.1) return;
  c.setTransform(s, 0, 0, s, canvas.width / 2, top);
  const put = (x: number, y: number, k: number, draw: () => void, a = 0) => {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); draw(); c.restore();
  };
  const deep = Math.max(60, (canvas.height - top) / s + 20), wide = canvas.width / s + 40;
  put(0, deep / 2, 1, () => theme.block(c, { x: 0, y: 0, w: wide, h: deep }));
  const time = calm.matches ? 0 : t;
  CAST.forEach(([kind, x, k], i) => {
    const since = t - pokes[i], up = since < 0.6, step = time * 7 + i * 1.3;
    const hop = up ? Math.sin((since / 0.6) * Math.PI) * 62 : Math.abs(Math.sin(step)) * 13, mood: Mood = up ? 'safe' : 'scared';
    put(x, -24.5 * k - hop, k, () => theme.hero(c, kind, { mood, t: time + i, look: { x: -0.8, y: -0.4 } }), Math.sin(step) * 0.07);
  });
  const chasers: [AttackerKind, number, number, number][] = [['swarm', -142, -34, 1.5], ['swarm', -165, -76, 1.4], ['swarm', -120, -92, 1.35], ['diver', -40, -138, 1.5]];
  chasers.forEach(([kind, x, y, k], i) =>
    put(x + Math.sin(time * 3 + i * 2) * 6, y + Math.cos(time * 4 + i) * 6, k, () => theme.attacker(c, kind, time + i, 0.12)));
}

/** The line to copy: in lessons, and on levels that have one until they are won. */
function guideFor(s: Sim): Pt[] | undefined {
  if (lesson) return lesson.waiting ? lesson.spec.guide : undefined;
  return s.phase === 'ready' && !data.levels[keyOf(index)]?.wins ? s.level.guide : undefined;
}

function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  clock += dt;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(backdrop, 0, 0);
  if (sim) {
    const s = sim, playing = s.phase === 'attack';
    const frozen = effects.update(dt);
    owed += frozen ? 0 : dt * 1000 * (playing && s.stroke ? SLOW : 1);
    while (owed >= STEP) {
      owed -= STEP;
      if (lesson) lesson.step(); else s.step();
      if (s.phase === 'won' || s.phase === 'lost') s.coast();
    }
    for (const w of s.warnings) if (!warned.has(w)) { warned.add(w); sound.warn(); }
    if (playing && s.phase !== 'attack') {
      s.stroke = null;
      pointer = null;
      sound.squeeze(false);
      if (s.phase === 'won') {
        sound.win();
        effects.rain(WORLD.w);
      } else {
        sound.lose();
        effects.hit((s.heroes.find(h => h.hit) ?? s.heroes[0]).body.position);
      }
    }
    const d = effects.shake(clock), moved = { ...view, x: view.x + d.x * view.scale, y: view.y + d.y * view.scale };
    if (d.x || d.y) c.drawImage(backdrop, d.x * view.scale, d.y * view.scale);
    render(c, s, theme, moved, clock, guideFor(s));
    effects.draw(c);
    hud(s);
    if (lesson) teach(lesson, dt);
    else if ((s.phase === 'won' || s.phase === 'lost') && $('result').hidden) {
      endedFor += dt;
      if (endedFor > (s.phase === 'won' ? 1.1 : 0.8)) finish(s);
    }
    if (sim === s && !$('result').hidden) reaction(s, clock);
  } else poster(clock);
  requestAnimationFrame(frame);
}

function showNotes(): void {
  const names = (key: string) => `${parseInt(key, 10) + 1}${key.endsWith('one') ? ' (one line)' : ''}`;
  const keys = Object.keys(data.levels).sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.length - b.length);
  $('rows').innerHTML = keys.map(k => {
    const r = data.levels[k];
    return `<tr><td>${names(k)}</td><td>${r.tries}</td><td>${r.wins}</td><td>${r.best}</td><td>${k.endsWith('one') ? '–' : r.drewAgain}</td></tr>`;
  }).join('') || '<tr><td colspan="5">Play a level first.</td></tr>';
  $('notes').hidden = false;
}

function copyNotes(): void {
  const text = ['Level\tTries\tWins\tBest\tDrew again',
    ...[...$('rows').querySelectorAll('tr')].map(r => [...r.children].map(d => d.textContent).join('\t'))].join('\n');
  const say = (s: string) => { $('copy').textContent = s; setTimeout(() => { $('copy').textContent = 'Copy notes'; }, 1600); };
  navigator.clipboard.writeText(text).then(() => say('Copied'), () => say('Could not copy'));
}

for (const [k, v] of Object.entries(theme.css)) document.documentElement.style.setProperty(k, v);
document.documentElement.style.setProperty('--font', `'${theme.font.family}'`);
document.fonts.add(new FontFace(theme.font.family, `url(${theme.font.url})`, { display: 'block' }));
// Each letter sits a little off the line, the way a hand would write it.
$('title').setAttribute('aria-label', theme.title);
$('title').innerHTML = theme.title.split(' ').map((word, w) => `<span class="word" aria-hidden="true">${[...word].map((ch, i) =>
  `<i style="--turn:${((i * 5 + w * 3) % 7) - 3}deg;--lift:${((i * 3 + w) % 5) - 2}px;--n:${w * 7 + i}">${ch}</i>`).join('')}</span>`).join(' ');
$('tagline').textContent = theme.words.start;

$('play').onclick = () => sweep(() => (data.taught ? start(nextUp()) : startLesson(0)));
$('learn').onclick = () => sweep(() => startLesson(0));
$('levels-open').onclick = showLevels;
$('levels-back').onclick = showTitle;
$('back').onclick = () => sweep(lesson ? showTitle : showLevels);
$('skip').onclick = () => { data.taught = true; save(data); sweep(() => start(nextUp())); };
$('again').onclick = () => start(index);
$('next').onclick = goNext;
$('retry').onclick = goOther;
const showSound = () => {
  for (const id of ['sound', 'title-sound']) $(id).setAttribute('aria-pressed', String(sound.on));
};
for (const id of ['sound', 'title-sound']) {
  $(id).onclick = () => {
    data.sound = sound.on = !sound.on;
    save(data);
    showSound();
    sound.tap();
  };
}
showSound();
// Runs before each button's own action, so the first tap also turns the sound on.
addEventListener('click', e => {
  sound.unlock();
  if ((e.target as Element).closest('button')) sound.tap();
}, true);
document.addEventListener('visibilitychange', () => sound.sleep(document.hidden));
$<HTMLInputElement>('oneline').onchange = e => { oneLine = (e.target as HTMLInputElement).checked; showLevels(); };
$('notes-open').onclick = showNotes;
$('notes-close').onclick = () => { $('notes').hidden = true; };
$('copy').onclick = copyNotes;
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('notes').hidden) $('notes').hidden = true; else if (sim || $('title-page').hidden) $(sim ? 'back' : 'levels-back').click(); }
  if (e.key === 'r' && sim && !lesson) start(index);
});
addEventListener('pointerdown', () => sound.unlock());
new ResizeObserver(resize).observe(canvas);
// Stops the page itself from scrolling or zooming under the finger on phones.
canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });

resize();
showTitle();
requestAnimationFrame(frame);
