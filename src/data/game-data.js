export const PLAYER_NAME = "Arnau";

export const BIRTHDAY = { year: 2027, month: 1, day: 19 };

export const WORDS = [
  { display: "Pessigolles", value: "PESSIGOLLES" },
  { display: "puzle", value: "PUZLE" },
  { display: "monedes", value: "MONEDES" },
  { display: "viatges", value: "VIATGES" },
  { display: "Vielha", value: "VIELHA" },
  { display: "Esquí", value: "ESQUI" },
  { display: "mas", value: "MAS" },
  { display: "dinosaurus", value: "DINOSAURUS" },
  { display: "nutella", value: "NUTELLA" },
  { display: "bàsquet", value: "BASQUET" },
];

export const COUNTRIES = [
  { id: "504", name: "Marroc" },
  { id: "764", name: "Tailàndia" },
  { id: "360", name: "Indonèsia" },
  { id: "608", name: "Filipines" },
  { id: "702", name: "Singapur" },
  { id: "792", name: "Turquia" },
  { id: "020", name: "Andorra" },
  { id: "040", name: "Àustria" },
  { id: "203", name: "República Txeca" },
  { id: "208", name: "Dinamarca" },
  { id: "250", name: "França" },
  { id: "620", name: "Portugal" },
  { id: "724", name: "Espanya" },
  { id: "276", name: "Alemanya" },
  { id: "348", name: "Hongria" },
  { id: "380", name: "Itàlia" },
  { id: "578", name: "Noruega" },
  { id: "752", name: "Suècia" },
  { id: "756", name: "Suïssa" },
  { id: "124", name: "Canadà" },
  { id: "192", name: "Cuba" },
  { id: "840", name: "EUA" },
];

export const COPY = {
  title: "Cap als trenta",
  subtitle: `Una aventura per a l'${PLAYER_NAME}`,
  startLead: "Tres proves. Un objectiu: arribar a la felicitació.",
  startButton: "Comença la partida",
  continueButton: "Continua la partida",
  resetButton: "Torna a començar",
  levelLabel: (n) => `Prova ${n} de 3`,
  wordsearchTitle: "Sopa de lletres",
  wordsearchHelp: "Toca la primera lletra i després l'última.",
  wordsearchDone: "Sopa resolta!",
  mapTitle: "El mapa dels viatges",
  mapHelp: "Toca els països on heu estat junts. Per als països petits, activa la lupa, toca la zona al mapa i marca el país dins la lupa.",
  mapDone: "Has trobat tots els països!",
  mapMiss: "Aquest no. Continua buscant.",
  pacmanTitle: "Laberint dels 30",
  pacmanHelp: "Menja les 30 boles abans que t'atrapin els fantasmes.",
  pacmanRetry: "Tornar-ho a provar",
  pacmanWin: "Has menjat les 30 boles!",
  briefStart: "Comença la prova",
  nextButton: "Següent prova",
  finishButton: "Veure la felicitació",
  lives: "Vides",
  pellets: "Boles",
  zoomIn: "Apropa",
  zoomOut: "Allunya",
  zoomReset: "Món",
  mapLoupe: "Lupa",
  mapLoupeOn: "Tanca la lupa",
  mapLoupeHint: "Toca el mapa per apuntar. Marca el país dins la lupa.",
  photoAlt: `Foto de ${PLAYER_NAME}`,
  photoPlaceholder: "Afegeix aquí la foto",
  countdown: (days) =>
    days === 1
      ? "Queda 1 dia per complir els trenta"
      : `Queden ${days} dies per complir els trenta`,
  birthdayToday: "Avui compleixes els trenta!",
  birthdayPassed: "Ja has complert els trenta!",
  finalLead: `Per molts anys, ${PLAYER_NAME}.`,
};

export function normalizeCountryId(id) {
  return String(id ?? "").padStart(3, "0");
}

export function daysUntilBirthday(now = new Date()) {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(BIRTHDAY.year, BIRTHDAY.month - 1, BIRTHDAY.day);

  if (startOfToday.getTime() === target.getTime()) {
    return { status: "today", days: 0 };
  }

  if (startOfToday < target) {
    const days = Math.round((target - startOfToday) / 86400000);
    return { status: "upcoming", days };
  }

  return { status: "passed", days: 0 };
}
