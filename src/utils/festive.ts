export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isNewYear: boolean;
}

/** Midnight Jan 1, 2027 in East Africa Time (Nairobi, UTC+03:00). */
export const NEW_YEAR_2027_EAT_MS = Date.parse('2027-01-01T00:00:00+03:00');

export function getNewYear2027Countdown(nowMs: number = Date.now()): CountdownParts {
  const diff = NEW_YEAR_2027_EAT_MS - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isNewYear: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, isNewYear: false };
}

export function getFestiveGreeting(nowMs: number = Date.now()): {
  headline: string;
  sublabel: string;
} {
  if (nowMs >= NEW_YEAR_2027_EAT_MS) {
    return {
      headline: 'Happy New Year 2027!',
      sublabel: 'Wishing every Kenyan home, school, and business joy, health, and prosperity.',
    };
  }
  return {
    headline: 'Merry Christmas & Happy New Year 2027',
    sublabel: 'Celebrate the festive season with colourful savings, gift hampers, and doorstep delivery across Kenya.',
  };
}
