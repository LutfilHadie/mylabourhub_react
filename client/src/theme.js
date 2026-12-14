// Theme and table density for the admin panel.
//
// Three states rather than a switch: "system" follows the operating system
// and is the default, and the two explicit modes override it in either
// direction. The CSS lives in styles/global.css; this only decides which of
// data-theme / .sys-dark / .dense-compact is on the root element, and
// index.html runs the same logic before the first paint.

const THEME_KEY = 'admin-theme';
const DENSITY_KEY = 'admin-density';

export const THEMES = ['system', 'light', 'dark'];
export const DENSITIES = ['comfortable', 'compact'];

const read = (key, allowed, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return allowed.includes(v) ? v : fallback;
  } catch { return fallback; }
};

export const readTheme = () => read(THEME_KEY, THEMES, 'system');
export const readDensity = () => read(DENSITY_KEY, DENSITIES, 'comfortable');

const prefersDark = () => {
  try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch { return false; }
};

export function applyTheme(mode) {
  const root = document.documentElement;
  root.setAttribute('data-theme', mode);
  root.classList.toggle('sys-dark', mode === 'system' && prefersDark());
  try { localStorage.setItem(THEME_KEY, mode); } catch { /* ignore */ }
}

export function applyDensity(d) {
  document.documentElement.classList.toggle('dense-compact', d === 'compact');
  try { localStorage.setItem(DENSITY_KEY, d); } catch { /* ignore */ }
}

/** True when the page is dark right now, whichever route got it there. */
export function isDarkNow() {
  const mode = document.documentElement.getAttribute('data-theme');
  return mode === 'dark' || (mode === 'system' && prefersDark());
}

/**
 * Follow the system while the mode is "system" — the setting can change
 * while the panel is open, and it should move with it.
 */
export function watchSystemTheme(onChange) {
  let mq;
  try { mq = window.matchMedia('(prefers-color-scheme: dark)'); } catch { return () => {}; }
  const handler = () => {
    if (document.documentElement.getAttribute('data-theme') !== 'system') return;
    document.documentElement.classList.toggle('sys-dark', mq.matches);
    onChange?.();
  };
  mq.addEventListener('change', handler);
  return () => mq.removeEventListener('change', handler);
}
