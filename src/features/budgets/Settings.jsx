import React, { useState } from 'react';
import Modal from '../../components/ui/Modal';

export default function Settings({ month, currency, accounts, budgets, save, close }) {
  const [tab, setTab] = useState('budget');
  const [id, setId] = useState(accounts[0]?.id ?? '');
  return <Modal title="Presupuestos y saldos" close={close}>{(run, pending) => <>
    <div className="filters">
      <button aria-pressed={tab === 'budget'} onClick={() => setTab('budget')}>Presupuestos</button>
      <button aria-pressed={tab === 'balance'} onClick={() => setTab('balance')}>Saldos iniciales</button>
    </div>
    {tab === 'balance' && !accounts.length ? <p>No hay cuentas en {currency}.</p> :
      <form className="form" key={tab} onSubmit={(event) => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const amount = Math.round(Number(fields.get('amount')) * 100);
        run(() => save(tab === 'budget' ? { action: 'budget', category: String(fields.get('category')).trim(),
          month_key: month, currency, monthly_limit_minor: amount } :
          { action: 'balance', id, initial_balance_minor: amount }));
      }}>
        {tab === 'budget' ? <>
          <label>Categoría<input name="category" list="budget-categories" maxLength={80} required />
            <datalist id="budget-categories">{budgets.map((item) => <option key={item.id} value={item.category} />)}</datalist></label>
          <label>Límite para {month} ({currency})<input name="amount" type="number" required min=".01" step=".01" /></label>
        </> : <>
          <label>Cuenta<select value={id} onChange={(event) => setId(event.target.value)}>
            {accounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>Saldo inicial ({currency})<input key={id} name="amount" type="number" required step=".01"
            defaultValue={accounts.find((item) => item.id === id)?.initial_balance_minor / 100} /></label>
        </>}
        <button className="primary" disabled={pending}>Guardar</button>
      </form>}
  </>}</Modal>;
}
