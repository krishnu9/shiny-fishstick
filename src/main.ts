import { LEVELS } from './levels.ts';
import { fit, render, type View } from './render.ts';
import { load, record, save } from './save.ts';
import { ATTACK_INK_COST, STEP, Sim } from './sim.ts';
import { Sound } from './sound.ts';
import type { Mood } from './theme.ts';
import { snacks } from './themes/snacks.ts';
import type { AttackerKind, HeroKind, Pt, Wave } from './types.ts';

/** Swap this line to try another cast. */
const theme = snacks;

/** How fast the attack runs while the player is drawing. */
const SLOW = 0.18;
const HEAD = 64;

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
let view: View = { scale: 1, x: 0, y: 0 };
let pointer: number | null = null;
let owed = 0;
let last = 0;
let clock = 0;
let endedFor = 0;
let warned = new Set<Wave>();

const STAR = '<path d="M12 1.8l3.1 6.5 7.1 1-5.2 4.9 1.3 7.1L12 17.9l-6.3 3.4 1.3-7.1-5.2-4.9 7.1-1z"/>';
const star = (got: boolean) => `<svg class="star${got ? ' got' : ''}" viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg>`;
const keyOf = (i: number) => `${i}${oneLine ? '-one' : ''}`;
const count = (s: { safe: boolean; ink: boolean; third: boolean }) => Number(s.safe) + Number(s.ink) + Number(s.third);

function fill(text: string): string {
  return text.replace('{hero}', theme.heroNames[LEVELS[index].heroes[0].kind]).replace('{ink}', theme.ink);
}

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = backdrop.width = Math.round(innerWidth * dpr);
  canvas.height = backdrop.height = Math.round(innerHeight * dpr);
  view = fit(canvas.width, canvas.height, HEAD * dpr);
  theme.backdrop(backdrop.getContext('2d')!, canvas.width, canvas.height, view.scale);
}

function showMenu(): void {
  sim = null;
  pointer = null;
  sound.squeeze(false);
  for (const id of ['hud', 'hint', 'result']) $(id).hidden = true;
  $('menu').hidden = false;
  $('levels').replaceChildren(...LEVELS.map((level, i) => {
    const b = document.createElement('button');
    const best = data.levels[keyOf(i)]?.best ?? 0;
    b.innerHTML = `${i + 1}<span class="pips">${[1, 2, 3].map(n => star(best >= n)).join('')}</span>`;
    b.setAttribute('aria-label', `Level ${i + 1}, ${level.name}, ${best} of 3 stars`);
    b.disabled = oneLine && !level.oneLine;
    b.onclick = () => start(i);
    return b;
  }));
}

function start(i: number): void {
  index = i;
  sim = new Sim(LEVELS[i], { oneLine });
  pointer = null;
  owed = 0;
  endedFor = 0;
  warned = new Set();
  sound.squeeze(false);
  $('menu').hidden = $('result').hidden = true;
  $('hud').hidden = false;
  $('name').textContent = `${i + 1}. ${LEVELS[i].name}`;
  $('marks').innerHTML = sim.inkMarks.map(m => `<b style="left:${m * 100}%"></b>`).join('');
  const skipsHint = oneLine && LEVELS[i].drop;
  $('hint').textContent = skipsHint ? 'One line only. Make it count.' : fill(LEVELS[i].hint);
  $('hint').hidden = false;
}

function finish(s: Sim): void {
  const won = s.phase === 'won', stars = s.stars, n = count(stars);
  const r = record(data, keyOf(index));
  r.tries++;
  if (won) r.wins++;
  if (s.linesDrawn > 1) r.drewAgain++;
  r.best = Math.max(r.best, n);
  save(data);

  const pick = won ? theme.words.won : theme.words.lost;
  $('verdict').textContent = pick[r.tries % pick.length];
  const struck = s.heroes.find(h => h.hit);
  $('why').hidden = won;
  $('why').textContent = struck ? `${theme.heroNames[struck.kind]} needed more cover.` : '';
  const usesDrop = LEVELS[index].drop && !oneLine;
  const wants: [boolean, string][] = [
    [stars.safe, 'Everyone is safe'],
    [stars.ink, usesDrop ? `Saved enough ${theme.ink}` : `Saved some ${theme.ink}`],
    [stars.third, usesDrop ? `Caught the ${theme.words.drop}` : `Saved lots of ${theme.ink}`],
  ];
  $('stars').innerHTML = won
    ? wants.map(([got, text]) => `<li class="${got ? 'got' : ''}">${star(got)}<span>${text}${got ? '' : ' (missed)'}</span></li>`).join('')
    : '';
  const next = $('next'), hasNext = LEVELS.some((l, i) => i > index && (!oneLine || l.oneLine));
  next.textContent = !won ? 'Try again' : hasNext ? 'Next level' : 'Back to levels';
  $('retry').textContent = won ? 'Play it again' : 'Back to levels';
  $('result').hidden = false;
  next.focus({ preventScroll: true });
}

function goNext(): void {
  if (sim?.phase === 'lost') return start(index);
  const i = LEVELS.findIndex((l, n) => n > index && (!oneLine || l.oneLine));
  if (i < 0) showMenu(); else start(i);
}

const toLevel = (e: PointerEvent): Pt => {
  const dpr = canvas.width / innerWidth;
  return { x: (e.clientX * dpr - view.x) / view.scale, y: (e.clientY * dpr - view.y) / view.scale };
};

canvas.addEventListener('pointerdown', e => {
  sound.unlock();
  if (!sim || pointer !== null || !sim.strokeStart(toLevel(e))) return;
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
  const caught = sim?.dropCaught;
  if (sim?.strokeEnd()) {
    $('hint').hidden = true;
    sound.set();
    if (sim.dropCaught && !caught) sound.drop();
  }
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);

function hud(s: Sim): void {
  const left = s.inkLeft;
  $('bar').style.setProperty('--left', String(left));
  $('bar').classList.toggle('half', s.phase === 'attack' && s.canDraw && ATTACK_INK_COST < 1);
  $('bar').setAttribute('aria-valuenow', String(Math.round(left * 100)));
  $('clock').textContent = `${Math.ceil(Math.max(0, s.level.time - s.time))} s`;
}

/** The title picture: the whole cast running along a counter with lunch-hunters behind. */
function poster(t: number): void {
  const w = canvas.width, h = canvas.height, tray = document.querySelector('.tray')!.getBoundingClientRect().top * (h / innerHeight);
  const title = document.querySelector('.poster')!.getBoundingClientRect().bottom * (h / innerHeight);
  const s = Math.min(w / 400, (tray - title) / 250, h / 420);
  c.setTransform(s, 0, 0, s, w / 2, tray - 58 * s);
  const put = (x: number, y: number, k: number, draw: () => void, a = 0) => {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); draw(); c.restore();
  };
  put(0, 44, 1, () => theme.block(c, { x: 0, y: 0, w: (w / s) + 40, h: 62 }));
  const heroes: [HeroKind, number, number][] = [['steady', 20, 1.55], ['long', 118, 1.25], ['roller', -66, 1.35]];
  heroes.forEach(([kind, x, k], i) => {
    const hop = Math.abs(Math.sin(t * 7 + i * 1.3)), mood: Mood = 'scared';
    put(x, 13 - 24 * k - hop * 13, k, () => theme.hero(c, kind, { mood, t: t + i, look: { x: -0.8, y: -0.4 } }), Math.sin(t * 7 + i) * 0.07);
  });
  const chasers: [AttackerKind, number, number, number][] = [['swarm', -142, -20, 1.5], ['swarm', -165, -62, 1.4], ['swarm', -120, -78, 1.35], ['diver', -40, -128, 1.5]];
  chasers.forEach(([kind, x, y, k], i) =>
    put(x + Math.sin(t * 3 + i * 2) * 6, y + Math.cos(t * 4 + i) * 6, k, () => theme.attacker(c, kind, t + i, 0.12)));
}

function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  clock += dt;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(backdrop, 0, 0);
  if (sim) {
    const s = sim, playing = s.phase === 'attack';
    owed += dt * 1000 * (playing && s.stroke ? SLOW : 1);
    while (owed >= STEP) {
      owed -= STEP;
      s.step();
      if (s.phase === 'won' || s.phase === 'lost') s.coast();
    }
    for (const w of s.warnings) if (!warned.has(w)) { warned.add(w); sound.warn(); }
    if (playing && s.phase !== 'attack') {
      s.stroke = null;
      pointer = null;
      sound.squeeze(false);
      if (s.phase === 'won') sound.win(); else sound.lose();
    }
    render(c, s, theme, view, clock);
    hud(s);
    if ((s.phase === 'won' || s.phase === 'lost') && $('result').hidden) {
      endedFor += dt;
      if (endedFor > 0.8) finish(s);
    }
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
const font = document.createElement('link');
font.rel = 'stylesheet';
font.href = theme.fontUrl;
document.head.append(font);
$('title').textContent = theme.title;
$('tagline').textContent = theme.words.start;
$('sound').setAttribute('aria-pressed', String(sound.on));

$('back').onclick = showMenu;
$('again').onclick = () => start(index);
$('next').onclick = goNext;
$('retry').onclick = () => (sim?.phase === 'won' ? start(index) : showMenu());
$('sound').onclick = () => {
  sound.unlock();
  data.sound = sound.on = !sound.on;
  $('sound').setAttribute('aria-pressed', String(sound.on));
  save(data);
};
$<HTMLInputElement>('oneline').onchange = e => { oneLine = (e.target as HTMLInputElement).checked; showMenu(); };
$('notes-open').onclick = showNotes;
$('notes-close').onclick = () => { $('notes').hidden = true; };
$('copy').onclick = copyNotes;
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('notes').hidden) $('notes').hidden = true; else if (sim) showMenu(); }
  if (e.key === 'r' && sim) start(index);
});
addEventListener('pointerdown', () => sound.unlock());
addEventListener('resize', resize);

resize();
showMenu();
requestAnimationFrame(frame);
