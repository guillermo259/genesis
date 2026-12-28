// Cookie-free usage counts with GoatCounter. Off unless VITE_GOATCOUNTER holds
// the site code (for example "genesis-marte"), so local builds send nothing.
declare global {
  interface Window {
    goatcounter?: { count?: (vars: { path: string; title?: string; event?: boolean }) => void };
  }
}

const code = String(import.meta.env.VITE_GOATCOUNTER ?? '').trim();
const enabled = /^[a-z0-9-]{2,50}$/.test(code);

export function startMetrics() {
  if (!enabled || typeof document === 'undefined') return;
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.js';
  script.dataset.goatcounter = 'https://' + code + '.goatcounter.com/count';
  document.head.appendChild(script);
}

/** Score buckets keep the event list short: 0-9, 10-19, … 50+. */
function bucket(points: number) {
  return points >= 50 ? '50+' : Math.floor(points / 10) * 10 + '-' + (Math.floor(points / 10) * 10 + 9);
}

export function track(event: string, data: Record<string, string | number> = {}) {
  if (!enabled) return;
  const parts = Object.entries(data).map(([key, value]) =>
    key === 'puntos' && typeof value === 'number' ? bucket(value) : String(value),
  );
  const path = [event, ...parts].join('/');
  // The script may still be loading; a missed event is acceptable.
  window.goatcounter?.count?.({ path, title: event, event: true });
}
