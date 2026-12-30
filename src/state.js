const STORAGE_KEY = "cap-als-trenta-progress";

const DEFAULT_STATE = {
  screen: "start",
  foundWords: [],
  foundCountries: [],
  pacmanWon: false,
};

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE, foundWords: [], foundCountries: [] };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...parsed,
      foundWords: Array.isArray(parsed.foundWords) ? parsed.foundWords : [],
      foundCountries: Array.isArray(parsed.foundCountries)
        ? parsed.foundCountries
        : [],
    };
  } catch {
    return { ...DEFAULT_STATE, foundWords: [], foundCountries: [] };
  }
}

export function saveProgress(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetProgress() {
  localStorage.removeItem(STORAGE_KEY);
  return { ...DEFAULT_STATE, foundWords: [], foundCountries: [] };
}

export function hasSavedProgress(state) {
  return (
    state.screen !== "start" ||
    state.foundWords.length > 0 ||
    state.foundCountries.length > 0 ||
    state.pacmanWon
  );
}
