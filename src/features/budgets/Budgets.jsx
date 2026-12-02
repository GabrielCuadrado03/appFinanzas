import React from 'react';
import { Meter, Section } from '../../components/ui/Primitives';
import { money, percent } from '../../lib/finance';

export default function Budgets({ budgets, rows, currency }) {
  return <Section title="Presupuesto por categoría">
    {!budgets.length && <p className="empty">Aún no hay límites para este mes.</p>}
    {budgets.map((item) => {
      const spent = rows.reduce((sum, row) => sum +
        (row.type === 'expense' && row.category === item.category ? row.amount_minor : 0), 0);
      const ratio = spent / item.monthly_limit_minor;
      const exceeded = ratio >= 1;
      const alert = !exceeded && ratio >= (item.alert_threshold ?? .8);
      return <div className="budget-row" key={item.id}>
        <div className="row"><span>{item.category}</span><span className="budget-values">
          <span>{money(spent, currency)} / {money(item.monthly_limit_minor, currency)}</span>
          <span className={'tag ' + (exceeded ? 'inverse' : alert ? 'outlined' : '')}>
            {exceeded ? 'Excedido' : alert ? 'Alerta ' + percent(ratio) : 'Normal'}
          </span>
        </span></div>
        <Meter value={ratio} striped={alert} label={item.category} />
      </div>;
    })}
  </Section>;
}
