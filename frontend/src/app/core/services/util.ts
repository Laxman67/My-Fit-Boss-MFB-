import { HttpErrorResponse } from '@angular/common/http';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD (not UTC). */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + n));
}

export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}h ${pad(m)}m` : `${m}:${pad(r)}`;
}

export function uuid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function errMsg(e: unknown): string {
  if (e instanceof HttpErrorResponse) {
    if (e.status === 0) return 'You appear to be offline.';
    const m = (e.error as { error?: string } | null)?.error;
    return m ?? `Request failed (${e.status})`;
  }
  return e instanceof Error ? e.message : 'Something went wrong';
}

export function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180, dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getPosition(): Promise<GeolocationPosition> {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('Location is not supported on this device'));
    navigator.geolocation.getCurrentPosition(res, (e) => rej(new Error(e.code === 1 ? 'Location permission denied' : 'Could not get your location')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 });
  });
}

const EXERCISE_PHOTOS: [RegExp, string][] = [
  [/bench|chest|push.?up|fly|crossover/i, 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=400&h=300&q=70'],
  [/deadlift|back|row|pull.?up|lat pulldown|pull/i, 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=400&h=300&q=70'],
  [/squat|leg|lunge|calf|glute|lower/i, 'https://images.unsplash.com/photo-1574680096145-d05b474e2155?auto=format&fit=crop&w=400&h=300&q=70'],
  [/shoulder|overhead|lateral|rear delt|arnold|military/i, 'https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?auto=format&fit=crop&w=400&h=300&q=70'],
  [/curl|tricep|arm|dip|skull crusher|hammer/i, 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=400&h=300&q=70'],
  [/plank|crunch|core|abs|twist|leg raise/i, 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=400&h=300&q=70'],
  [/full.?body|cardio|hiit/i, 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=400&h=300&q=70'],
  [/upper/i, 'https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?auto=format&fit=crop&w=400&h=300&q=70'],
];
const DEFAULT_PHOTO = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=400&h=300&q=70';

/** Deterministic illustrative image for an exercise/workout name. */
export function exerciseImage(name: string): string {
  const n = (name || '').trim();
  for (const [re, url] of EXERCISE_PHOTOS) if (re.test(n)) return url;
  return DEFAULT_PHOTO;
}

/** Inline SVG fallback so a broken/missing image still shows the exercise name. */
export function exerciseFallback(name: string): string {
  const label = (name || 'Workout').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1f2937"/><stop offset="100%" stop-color="#0f766e"/></linearGradient></defs>
  <rect width="400" height="300" fill="url(#g)"/>
  <text x="200" y="145" font-family="Arial,sans-serif" font-size="56" text-anchor="middle" dominant-baseline="middle">🏋️</text>
  <text x="200" y="215" font-family="Arial,sans-serif" font-size="22" fill="#e5e7eb" text-anchor="middle" dominant-baseline="middle">${label}</text>
</svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}
