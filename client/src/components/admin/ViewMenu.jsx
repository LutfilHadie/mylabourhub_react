// The appearance control: theme (system / light / dark) and table density.
//
// Both settings are per-person and per-browser, so they are kept in
// localStorage rather than on the account — nothing here needs the server.
import { useEffect, useRef, useState } from 'react';
import {
  readTheme, readDensity, applyTheme, applyDensity, watchSystemTheme, isDarkNow,
} from '../../theme.js';

const THEME_OPTS = [
  ['system', 'ti-device-desktop', 'Ikut sistem'],
  ['light', 'ti-sun', 'Cerah'],
  ['dark', 'ti-moon', 'Gelap'],
];
const DENSITY_OPTS = [
  ['comfortable', 'ti-baseline-density-medium', 'Selesa'],
  ['compact', 'ti-baseline-density-small', 'Padat'],
];

export default function ViewMenu() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(readTheme);
  const [density, setDensity] = useState(readDensity);
  const [dark, setDark] = useState(isDarkNow);
  const box = useRef(null);

  useEffect(() => watchSystemTheme(() => setDark(isDarkNow())), []);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc, true);
    };
  }, [open]);

  const pickTheme = (v) => { applyTheme(v); setTheme(v); setDark(isDarkNow()); };
  const pickDensity = (v) => { applyDensity(v); setDensity(v); };

  return (
    <div className="view-menu" ref={box}>
      <button
        type="button"
        className="icon-btn"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="true"
        title="Paparan"
        aria-label="Tetapan paparan"
      >
        <i className={'ti ' + (dark ? 'ti-moon' : 'ti-sun')} aria-hidden="true"></i>
      </button>

      {open && (
        <div className="view-pop" role="menu">
          <div className="view-pop-label">Tema</div>
          {THEME_OPTS.map(([v, icon, label]) => (
            <button
              key={v} type="button" className="view-opt" role="menuitemradio"
              aria-checked={theme === v} onClick={() => pickTheme(v)}
            >
              <i className={'ti ' + icon} aria-hidden="true"></i>
              <span>{label}</span>
              <i className="ti ti-check tick" aria-hidden="true"></i>
            </button>
          ))}
          <hr />
          <div className="view-pop-label">Ketumpatan jadual</div>
          {DENSITY_OPTS.map(([v, icon, label]) => (
            <button
              key={v} type="button" className="view-opt" role="menuitemradio"
              aria-checked={density === v} onClick={() => pickDensity(v)}
            >
              <i className={'ti ' + icon} aria-hidden="true"></i>
              <span>{label}</span>
              <i className="ti ti-check tick" aria-hidden="true"></i>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
