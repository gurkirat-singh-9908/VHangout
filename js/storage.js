// Cookie-backed persistence for Velvet Roast
// Stores name, body type, coat color, last seat, drink order counts, and custom occupied-seat text.

const COOKIE_NAME = 'velvet_roast_prefs';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 year

const DEFAULT_PREFS = {
  name: '',
  coatColor: '#2f6f52',
  bodyType: 'classic',
  lastSeatId: null,
  lastSeatLabel: '',
  lastRoom: '',
  drinkCounts: {}, // { [drinkId]: count }
  occupiedMsg: "Budge off — this seat's taken!",
};

export function loadPrefs() {
  try {
    const match = document.cookie
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${COOKIE_NAME}=`));
    if (match) {
      const raw = decodeURIComponent(match.slice(COOKIE_NAME.length + 1));
      return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    }
  } catch {}
  try {
    const ls = localStorage.getItem(COOKIE_NAME);
    if (ls) return { ...DEFAULT_PREFS, ...JSON.parse(ls) };
  } catch {}
  return { ...DEFAULT_PREFS };
}

export function savePrefs(partial) {
  const next = { ...loadPrefs(), ...partial };
  try {
    const encoded = encodeURIComponent(JSON.stringify(next));
    document.cookie = `${COOKIE_NAME}=${encoded}; max-age=${MAX_AGE_SECONDS}; path=/; SameSite=Lax`;
  } catch {}
  try {
    localStorage.setItem(COOKIE_NAME, JSON.stringify(next));
  } catch {}
  return next;
}

export function recordDrinkOrder(drinkId) {
  const prefs = loadPrefs();
  const counts = { ...(prefs.drinkCounts || {}) };
  counts[drinkId] = (counts[drinkId] || 0) + 1;
  return savePrefs({ drinkCounts: counts });
}

export function getFavoriteDrinkId() {
  const prefs = loadPrefs();
  const entries = Object.entries(prefs.drinkCounts || {});
  if (entries.length === 0) return null;
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][0];
}
