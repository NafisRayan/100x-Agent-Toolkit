// The loading screen. Its markup and styles sit in index.html (see loader.html), so it is on screen before any
// script runs. A thin gold line is drawn across a stage at a time as the world is built, with the words of
// each stage under it; then it fades away over the first live frame. Most stages block the main thread, so
// each starts a CSS transition sized to how long it should take: the compositor carries the line through the
// block and never shows a slow machine as further along than it is.
// MIT. From The Golden Line's loader (sonnet-next), without the train.

/** Resolves once the screen has had a chance to paint. Hidden tabs get no frames, hence the timer. */
const painted = () => new Promise((resolve) => {
  const fallback = setTimeout(resolve, 120);
  requestAnimationFrame(() => setTimeout(() => { clearTimeout(fallback); resolve(); }, 0));
});

const EASE = 'cubic-bezier(0.3, 0.55, 0.45, 1)';
const HOLD_BACK = 0.1;   // a stage stops short of its share until it is really over

/**
 * @param stages  { key: [words on screen, expected milliseconds] } in order. Measure the milliseconds once
 *                on your machine (loader.times) and write them in, so the line moves evenly.
 * @param done    words shown when everything is built
 */
export function createLoader({ stages, done = 'Ready', id = 'wt-loader' } = {}) {
  const root = document.getElementById(id);
  if (!root) return { stage: async () => {}, arrive: async () => {}, reveal() {}, remove() {}, times: [] };
  const line = root.querySelector('.wt-line i');
  const words = root.querySelector('.wt-stage');
  const bar = root.querySelector('.wt-line');
  const total = Object.values(stages).reduce((sum, [, ms]) => sum + ms, 0);
  const times = [];
  let progress = 0;

  function move(to, ms) {
    progress = to;
    line.style.transition = `transform ${Math.round(ms)}ms ${EASE}`;
    line.style.transform = `scaleX(${to.toFixed(4)})`;
    bar?.setAttribute('aria-valuenow', String(Math.round(to * 100)));
  }
  move(0, 0);

  const remove = () => root.remove();
  return {
    /** [stage, ms since the page began to load], for tuning the expected times. */
    times,
    /** Call before the work of a stage. Resolves once the words and the move are on their way to the screen. */
    async stage(key) {
      if (!stages[key]) return;
      let before = 0;
      for (const [name, [, ms]] of Object.entries(stages)) { if (name === key) break; before += ms; }
      const [text, ms] = stages[key];
      times.push([key, Math.round(performance.now())]);
      words.textContent = text;
      move(Math.max(progress, (before + ms * (1 - HOLD_BACK)) / total), ms * 1.15);
      await painted();
    },
    /** Everything is built: the line runs to the end before the picture comes up. */
    async arrive() {
      times.push(['arrive', Math.round(performance.now())]);
      words.textContent = done;
      move(1, 420);
      await new Promise((resolve) => setTimeout(resolve, 480));
    },
    /** Fades away over the live picture, then leaves the page. */
    reveal() {
      root.classList.add('gone');
      setTimeout(remove, 1300);
    },
    remove,
  };
}
