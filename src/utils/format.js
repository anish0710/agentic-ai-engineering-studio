/** Small formatting helpers shared by pages. */

export function formatMinutes(mins) {
  const n = Math.max(0, Math.round(Number(mins) || 0));
  if (n < 60) return `${n}m`;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function formatSeconds(total) {
  const s = Math.max(0, Math.floor(Number(total) || 0));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function pct(value, total) {
  return total ? Math.round((value / total) * 100) : 0;
}

export function shortDate(value) {
  try {
    return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
}

export function cleanTitle(title) {
  return String(title || '').replace(/^Capstone:\s*/i, '');
}

export const levelLabel = (n) => `Level ${String(n).padStart(2, '0')}`;
