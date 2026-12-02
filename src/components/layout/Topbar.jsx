import React from 'react';
import { shiftMonth } from '../../lib/finance';

export default function Topbar({ month, setMonth, theme, toggleTheme, status, configure, session }) {
  return <header className="topbar">
    <a href="#inicio" className="brand">Finanzas</a>
    <div className="month-control">
      <button aria-label="Mes anterior" onClick={() => setMonth(shiftMonth(month, -1))}>←</button>
      <input aria-label="Mes" type="month" value={month} onChange={(event) => {
        if (event.target.value) setMonth(event.target.value);
      }} />
      <button aria-label="Mes siguiente" onClick={() => setMonth(shiftMonth(month, 1))}>→</button>
    </div>
    <div className="top-actions">
      <span className="status" role="status"><i className={status === 'En vivo' ? 'live' : ''} />{status}</span>
      <button className="primary" onClick={configure}>Presupuestos y saldos</button>
      <button onClick={toggleTheme}>{theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}</button>
      {session}
    </div>
  </header>;
}
