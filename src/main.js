import "./styles.css";
import {
  COPY,
  COUNTRIES,
  WORDS,
  daysUntilBirthday,
} from "./data/game-data.js";
import { sfx, unlockAudio } from "./audio.js";
import {
  hasSavedProgress,
  loadProgress,
  resetProgress,
  saveProgress,
} from "./state.js";
import { mountWordSearch } from "./games/wordsearch.js";
import { mountWorldMap } from "./games/world-map.js";
import { mountPacman } from "./games/pacman.js";
import {
  assetUrl,
  restoreRedirect,
  screenFromPath,
  syncUrl,
} from "./routes.js";

const app = document.querySelector("#app");
restoreRedirect();
let state = loadProgress();
let cleanup = null;

function persist() {
  saveProgress(state);
}

function setScreen(screen, { replace = false, sync = true } = {}) {
  state.screen = screen;
  persist();
  if (sync) syncUrl(screen, { replace });
  render();
}

function destroyCurrent() {
  cleanup?.();
  cleanup = null;
}

function shell(content, extraClass = "") {
  app.innerHTML = `<main class="screen ${extraClass}">${content}</main>`;
}

function renderStart() {
  const saved = hasSavedProgress(state);
  shell(
    `
    <section class="arcade-frame hero">
      <div class="hero-art" aria-hidden="true">🕹️</div>
      <p class="kicker">${COPY.subtitle}</p>
      <h1>${COPY.title}</h1>
      <p>${COPY.startLead}</p>
    </section>
    <div class="stack">
      <button class="btn" data-action="start">${saved ? COPY.continueButton : COPY.startButton}</button>
      ${saved ? `<button class="btn ghost" data-action="reset">${COPY.resetButton}</button>` : ""}
    </div>
  `,
    "screen-start",
  );

  app.querySelector("[data-action=start]").addEventListener("click", () => {
    unlockAudio();
    sfx.tap();
    if (state.pacmanWon) setScreen("final");
    else if (state.foundCountries.length === COUNTRIES.length) setScreen("pacman");
    else if (state.foundWords.length === WORDS.length) setScreen("map");
    else setScreen("wordsearch");
  });

  app.querySelector("[data-action=reset]")?.addEventListener("click", () => {
    state = resetProgress();
    setScreen("start", { replace: true });
  });
}

function renderBriefing({ level, title, help, challenge }) {
  shell(
    `
    <section class="arcade-frame hero">
      <p class="kicker">${COPY.levelLabel(level)}</p>
      <h1>${title}</h1>
      <p>${help}</p>
    </section>
    <button class="btn" data-action="begin">${COPY.briefStart}</button>
  `,
    "screen-brief",
  );

  app.querySelector("[data-action=begin]").addEventListener("click", () => {
    unlockAudio();
    sfx.tap();
    state.started[challenge] = true;
    persist();
    render();
  });
}

function renderWordSearch() {
  if (!state.started.wordsearch && state.foundWords.length === 0) {
    renderBriefing({
      level: 1,
      title: COPY.wordsearchTitle,
      help: COPY.wordsearchHelp,
      challenge: "wordsearch",
    });
    return;
  }

  shell(
    `
    <div class="topbar">
      <p class="level-chip">${COPY.levelLabel(1)}</p>
      <p class="hud">${state.foundWords.length}/${WORDS.length}</p>
    </div>
    <h2 class="play-title">${COPY.wordsearchTitle}</h2>
    <div id="game-root"></div>
    <p class="feedback" id="feedback"></p>
    <button class="btn" data-action="next" ${state.foundWords.length === WORDS.length ? "" : "disabled"}>${COPY.nextButton}</button>
  `,
    "screen-wordsearch screen-play",
  );

  const feedback = app.querySelector("#feedback");
  const next = app.querySelector("[data-action=next]");
  const game = mountWordSearch(app.querySelector("#game-root"), {
    words: WORDS,
    foundWords: state.foundWords,
    onFound(word) {
      if (!state.foundWords.includes(word)) state.foundWords.push(word);
      persist();
      sfx.found();
      feedback.textContent =
        state.foundWords.length === WORDS.length
          ? COPY.wordsearchDone
          : `${state.foundWords.length}/${WORDS.length}`;
      feedback.className = "feedback is-ok";
      app.querySelector(".hud").textContent = `${state.foundWords.length}/${WORDS.length}`;
      if (state.foundWords.length === WORDS.length) next.disabled = false;
    },
  });

  next.addEventListener("click", () => {
    sfx.tap();
    setScreen("map");
  });

  cleanup = () => game.destroy();
}

function renderMap() {
  if (!state.started.map && state.foundCountries.length === 0) {
    renderBriefing({
      level: 2,
      title: COPY.mapTitle,
      help: COPY.mapHelp,
      challenge: "map",
    });
    return;
  }

  shell(
    `
    <div class="topbar">
      <p class="level-chip">${COPY.levelLabel(2)}</p>
      <p class="hud" id="map-count">${state.foundCountries.length}/${COUNTRIES.length}</p>
    </div>
    <h2 class="play-title">${COPY.mapTitle}</h2>
    <div class="map-toolbar">
      <button class="btn secondary" data-zoom="in">${COPY.zoomIn}</button>
      <button class="btn secondary" data-zoom="out">${COPY.zoomOut}</button>
      <button class="btn ghost" data-zoom="reset">${COPY.zoomReset}</button>
    </div>
    <div id="game-root"></div>
    <p class="feedback" id="feedback"></p>
    <button class="btn" data-action="next" ${state.foundCountries.length === COUNTRIES.length ? "" : "disabled"}>${COPY.nextButton}</button>
  `,
    "screen-map screen-play",
  );

  const feedback = app.querySelector("#feedback");
  const next = app.querySelector("[data-action=next]");
  const count = app.querySelector("#map-count");
  const game = mountWorldMap(app.querySelector("#game-root"), {
    foundCountries: state.foundCountries,
    onHit(country) {
      if (!state.foundCountries.includes(country.id)) {
        state.foundCountries.push(country.id);
      }
      persist();
      sfx.found();
      count.textContent = `${state.foundCountries.length}/${COUNTRIES.length}`;
      feedback.className = "feedback is-ok";
      feedback.textContent =
        state.foundCountries.length === COUNTRIES.length
          ? COPY.mapDone
          : country.name;
      if (state.foundCountries.length === COUNTRIES.length) next.disabled = false;
    },
    onMiss() {
      sfx.miss();
      feedback.className = "feedback is-miss";
      feedback.textContent = COPY.mapMiss;
    },
    onLoupeChange(open) {
      if (!open) return;
      feedback.className = "feedback";
      feedback.textContent = COPY.mapLoupeHint;
    },
  });

  app.querySelector("[data-zoom=in]").addEventListener("click", () => game.zoomIn());
  app.querySelector("[data-zoom=out]").addEventListener("click", () => game.zoomOut());
  app.querySelector("[data-zoom=reset]").addEventListener("click", () => game.resetView());
  next.addEventListener("click", () => {
    sfx.tap();
    setScreen("pacman");
  });

  cleanup = () => game.destroy();
}

function renderPacman() {
  if (!state.started.pacman && !state.pacmanWon) {
    renderBriefing({
      level: 3,
      title: COPY.pacmanTitle,
      help: COPY.pacmanHelp,
      challenge: "pacman",
    });
    return;
  }

  shell(
    `
    <div class="topbar">
      <p class="level-chip">${COPY.levelLabel(3)}</p>
      <p class="hud" id="pac-hud">${COPY.pellets} 0/30 · ${COPY.lives} 3</p>
    </div>
    <h2 class="play-title">${COPY.pacmanTitle}</h2>
    <div id="game-root"></div>
    <p class="feedback" id="feedback"></p>
    <button class="btn secondary" data-action="retry" hidden>${COPY.pacmanRetry}</button>
    <button class="btn" data-action="next" hidden>${COPY.finishButton}</button>
  `,
    "screen-pacman screen-play",
  );

  const hud = app.querySelector("#pac-hud");
  const feedback = app.querySelector("#feedback");
  const retry = app.querySelector("[data-action=retry]");
  const next = app.querySelector("[data-action=next]");
  let lastEaten = 0;
  let lastLives = 3;

  const game = mountPacman(app.querySelector("#game-root"), {
    onStatus({ lives, eaten, total, won }) {
      hud.textContent = `${COPY.pellets} ${eaten}/${total} · ${COPY.lives} ${lives}`;
      if (eaten > lastEaten) sfx.pellet();
      if (lives < lastLives) sfx.death();
      lastEaten = eaten;
      lastLives = lives;
      if (won) {
        state.pacmanWon = true;
        persist();
        sfx.win();
        feedback.className = "feedback is-ok";
        feedback.textContent = COPY.pacmanWin;
        next.hidden = false;
        retry.hidden = true;
      } else if (lives <= 0) {
        feedback.className = "feedback is-miss";
        feedback.textContent = "Els fantasmes t'han atrapat.";
        retry.hidden = false;
      }
    },
  });

  retry.addEventListener("click", () => {
    lastEaten = 0;
    lastLives = 3;
    feedback.textContent = "";
    retry.hidden = true;
    game.restart();
  });

  next.addEventListener("click", () => {
    sfx.tap();
    setScreen("final");
  });

  if (state.pacmanWon) {
    next.hidden = false;
    feedback.textContent = COPY.pacmanWin;
  }

  cleanup = () => game.destroy();
}

function birthdayMessage() {
  const info = daysUntilBirthday();
  if (info.status === "today") return COPY.birthdayToday;
  if (info.status === "passed") return COPY.birthdayPassed;
  return COPY.countdown(info.days);
}

function renderFinal() {
  const photoSrc = assetUrl("arnau.jpg");
  shell(`
    <section class="arcade-frame hero">
      <p class="kicker">Nivell completat</p>
      <h1>${COPY.finalLead}</h1>
      <img class="final-photo" src="${photoSrc}" alt="${COPY.photoAlt}" />
      <p class="countdown">${birthdayMessage()}</p>
      <p>Has superat les tres proves. Ara toca celebrar-ho!</p>
    </section>
    <button class="btn ghost" data-action="reset">${COPY.resetButton}</button>
  `);

  const img = app.querySelector(".final-photo");
  img.addEventListener("error", () => {
    img.src = assetUrl("arnau-placeholder.svg");
    img.alt = COPY.photoPlaceholder;
  });

  app.querySelector("[data-action=reset]").addEventListener("click", () => {
    state = resetProgress();
    setScreen("start", { replace: true });
  });
}

function render() {
  destroyCurrent();
  if (state.screen === "wordsearch") renderWordSearch();
  else if (state.screen === "map") renderMap();
  else if (state.screen === "pacman") renderPacman();
  else if (state.screen === "final") renderFinal();
  else renderStart();
}

window.addEventListener("popstate", () => {
  const screen = screenFromPath();
  state.screen = screen;
  persist();
  render();
});

window.__CAP30__ = {
  getState: () => state,
  go(screen) {
    setScreen(screen);
  },
};

setScreen(screenFromPath(), { replace: true });
