// Fixed, one-off winter season. Asia/Tashkent is UTC+05:00.
export const WINTER_START = Date.parse("2026-12-23T00:00:00+05:00");
export const WINTER_END = Date.parse("2027-03-01T00:00:00+05:00");

/** @param {number} [now] */
export function isWinterSeason(now = Date.now()) {
  return now >= WINTER_START && now < WINTER_END;
}

/** @param {number} now */
export function nextWinterCheck(now) {
  if (now >= WINTER_END) return null;
  return Math.min(60000, (now < WINTER_START ? WINTER_START : WINTER_END) - now);
}
