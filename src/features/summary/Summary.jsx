import React from 'react';
import { Meter, Section } from '../../components/ui/Primitives';
import { localDate, money, percent } from '../../lib/finance';

export default function Summary({ month, values, previous, budget, currency }) {
  const { income, expense, net } = values;
  const [year, number] = month.split('-').map(Number);
  const maxDay = new Date(Date.UTC(year, number, 0)).getUTCDate();
  const today = localDate();
  const elapsed = today.startsWith(month) ? Number(today.slice(-2)) : month < today.slice(0, 7) ? maxDay : 0;
  const progress = elapsed / maxDay;
  const spending = budget ? expense / budget : 0;
  const metrics = [
    ['Ahorro neto', money(net, currency), previous.net ? percent((net - previous.net) / Math.abs(previous.net)) + ' vs. mes anterior' : 'Ingresos menos egresos'],
    ['Ingresos', money(income, currency), 'Total del mes'],
    ['Egresos', money(expense, currency), budget ? percent(spending) + ' del presupuesto' : 'Total del mes'],
    ['Tasa de ahorro', income ? percent(net / income) : '—', 'Ahorro ÷ ingresos'],
  ];
  return <>
    <div className="metrics">{metrics.map(([label, value, detail]) => <div key={label}>
      <h2 className="eyebrow">{label}</h2><p className="metric figure">{value}</p><p className="muted">{detail}</p>
    </div>)}</div>
    <Section title="Ritmo del mes" aside={<span className="eyebrow muted">Día {elapsed} / {maxDay}</span>}>
      <div className="rhythm">
        <div><p>Tiempo transcurrido · {percent(progress)}</p><Meter value={progress} label="Tiempo transcurrido" /></div>
        <div><p>Gasto acumulado · {budget ? percent(spending) : 'Sin presupuesto'}</p>
          <Meter value={spending} striped={spending > progress} label="Gasto acumulado" /></div>
      </div>
    </Section>
  </>;
}
