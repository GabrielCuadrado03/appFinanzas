import React from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Section } from '../../components/ui/Primitives';
import { money, monthName, percent } from '../../lib/finance';

const series = [
  { key: 'income', label: 'Ingresos' },
  { key: 'expense', label: 'Egresos', dash: '1 5' },
  { key: 'net', label: 'Ahorro neto', dash: '8 5' },
];

export default function Trends({ data, currency }) {
  const current = data.at(-1);
  const previous = data.at(-2);
  return <div className="split">
    <Section title="Tendencia mensual">
      <div className="chart"><ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, left: 12, right: 12 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="month" tickFormatter={(month) => monthName(month, 'short')} stroke="var(--muted)" tickLine={false} axisLine={false} />
          <YAxis hide domain={['auto', 'auto']} />
          <Tooltip formatter={(value) => money(value, currency)} labelFormatter={monthName}
            contentStyle={{ background: 'var(--bg)', border: '1px solid var(--line)', color: 'var(--ink)' }} />
          {series.map(({ key, label, dash }) => <Line key={key} name={label} type="linear" dataKey={key} stroke="var(--ink)"
            strokeWidth={2} strokeDasharray={dash} strokeLinecap="round" dot={false} isAnimationActive={false} />)}
        </LineChart>
      </ResponsiveContainer></div>
      <ul className="legend">{series.map(({ key, label }) => <li key={key}><i className={key} />{label}</li>)}</ul>
    </Section>
    <Section title={'Frente a ' + monthName(previous.month)}>
      {series.map(({ key, label }) => {
        const delta = current[key] - previous[key];
        return <div className="row comparison" key={key}><span>{label}</span><span>
          {delta > 0 ? '+' : ''}{money(delta, currency)}
          <small className="muted">{previous[key] ? percent(delta / Math.abs(previous[key])) : '—'} </small>
        </span></div>;
      })}
    </Section>
  </div>;
}
