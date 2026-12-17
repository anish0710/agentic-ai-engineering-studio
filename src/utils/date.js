const DAY = 86400000;

/** Local calendar date as YYYY-MM-DD. */
export function dateKey(d = new Date()) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function daysBetween(a, b) {
  const start = new Date(dateKey(a));
  const end = new Date(dateKey(b));
  return Math.round((end - start) / DAY);
}

/** Current streak (consecutive days ending today, or yesterday if nothing yet today) and longest streak. */
export function streaks(activity, today = new Date()) {
  const has = (d) => (activity[dateKey(d)] || 0) > 0;
  let current = 0;
  let cursor = has(today) ? today : addDays(today, -1);
  while (has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  const days = Object.keys(activity).filter((k) => activity[k] > 0).sort();
  let longest = 0;
  let run = 0;
  let prev = null;
  for (const k of days) {
    run = prev && daysBetween(prev, k) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = k;
  }
  return { current, longest: Math.max(longest, current) };
}

/** Weeks (columns) of days ending today, oldest first. */
export function heatmapWeeks(activity, weeks = 12, today = new Date()) {
  const total = weeks * 7;
  const days = Array.from({ length: total }, (_, i) => {
    const d = addDays(today, i - total + 1);
    const key = dateKey(d);
    return { key, date: d, count: activity[key] || 0 };
  });
  return Array.from({ length: weeks }, (_, w) => days.slice(w * 7, w * 7 + 7));
}

export function greeting(d = new Date()) {
  const h = d.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export const formatDate = (d, opts = { weekday: 'long', month: 'long', day: 'numeric' }) => new Date(d).toLocaleDateString('en-US', opts);
