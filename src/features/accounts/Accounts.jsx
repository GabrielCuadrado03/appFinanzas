import React from 'react';
import { Section } from '../../components/ui/Primitives';
import { money, signed } from '../../lib/finance';

export default function Accounts({ accounts, rows, currency, filter }) {
  return <Section title="Saldos por cuenta">
    {!accounts.length && <p className="empty">Aún no hay cuentas en {currency}.</p>}
    {accounts.map((account) => {
      const delta = rows.filter((row) => row.account === account.id).reduce((sum, row) => sum + signed(row), 0);
      return <button className="account-row row" key={account.id} onClick={() => filter(account.id)}>
        <span>{account.name}<small className="muted">{delta > 0 ? '+' : ''}{money(delta, currency)} este mes</small></span>
        <span><strong className="figure">{money(account.current_balance_minor, currency)}</strong>
          {account.current_balance_minor < account.alert_low_balance_minor && <small className="tag outlined">Bajo mínimo</small>}
        </span>
      </button>;
    })}
  </Section>;
}
