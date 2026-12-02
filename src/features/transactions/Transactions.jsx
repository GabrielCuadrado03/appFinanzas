import React, { useState } from 'react';
import { Section } from '../../components/ui/Primitives';
import Modal from '../../components/ui/Modal';
import { localDate, money, toDate } from '../../lib/finance';

export default function Transactions({ rows, accounts, currency, account, setAccount, save }) {
  const [type, setType] = useState('');
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');
  const [editor, setEditor] = useState(null);
  const categories = [...new Set(rows.map((row) => row.category))].sort();
  const filtered = rows.filter((row) => (!type || row.type === type) &&
    (!category || !categories.includes(category) || row.category === category) && (!account || row.account === account) &&
    (row.note ?? '').toLocaleLowerCase('es').includes(note.trim().toLocaleLowerCase('es')))
    .sort((a, b) => toDate(b.occurred_at) - toDate(a.occurred_at));
  const row = editor?.row;
  return <Section title="Movimientos" id="movimientos" aside={<span className="eyebrow muted">{filtered.length} registros</span>}>
    <div className="filters">
      <label>Tipo<select value={type} onChange={(event) => setType(event.target.value)}>
        <option value="">Todos</option><option value="income">Ingresos</option><option value="expense">Egresos</option></select></label>
      <label>Categoría<select value={categories.includes(category) ? category : ''} onChange={(event) => setCategory(event.target.value)}>
        <option value="">Todas</option>{categories.map((name) => <option key={name}>{name}</option>)}</select></label>
      <label>Cuenta<select value={account} onChange={(event) => setAccount(event.target.value)}>
        <option value="">Todas</option>{accounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Nota<input type="search" placeholder="Buscar por nota" value={note} onChange={(event) => setNote(event.target.value)} /></label>
    </div>
    {filtered.length ? <div className="table-scroll"><table>
      <thead><tr><th>Fecha</th><th>Categoría</th><th>Cuenta</th><th>Nota</th><th>Monto</th><th>Acciones</th></tr></thead>
      <tbody>{filtered.map((item) => <tr key={item.id}>
        <td>{localDate(toDate(item.occurred_at))}</td><td>{item.category}</td>
        <td>{accounts.find((entry) => entry.id === item.account)?.name ?? item.account}</td><td>{item.note || '—'}</td>
        <td>{money((item.type === 'expense' ? -1 : 1) * item.amount_minor, currency)}</td>
        <td><div className="table-actions"><button onClick={() => setEditor({ row: item, action: 'edit' })}>Editar</button>
          <button onClick={() => setEditor({ row: item, action: 'delete' })}>Eliminar</button></div></td>
      </tr>)}</tbody>
    </table></div> : <p className="empty">No hay movimientos para estos filtros.</p>}
    {editor && <Modal title={editor.action === 'edit' ? 'Editar movimiento' : 'Eliminar movimiento'} close={() => setEditor(null)}>
      {(run, pending) => editor.action === 'delete' ? <div className="form">
        <p>Se eliminará el movimiento de {row.category} por {money(row.amount_minor, currency)} y se ajustará el saldo.</p>
        <button className="primary" disabled={pending} onClick={() => run(() => save({ action: 'delete', id: row.id }))}>Eliminar movimiento</button>
      </div> : <form className="form" onSubmit={(event) => {
        event.preventDefault();
        const { date, ...fields } = Object.fromEntries(new FormData(event.currentTarget));
        const original = toDate(row.occurred_at);
        run(() => save({ action: 'edit', id: row.id, movement: { ...fields, currency,
          occurred_at: date === localDate(original) ? original.toISOString() : date + 'T12:00:00-05:00' } }));
      }}>
        <label>Tipo<select name="type" defaultValue={row.type}><option value="income">Ingreso</option><option value="expense">Egreso</option></select></label>
        <label>Monto<input name="amount" type="number" min=".01" step=".01" required defaultValue={row.amount_minor / 100} /></label>
        <label>Categoría<input name="category" required maxLength={80} defaultValue={row.category} /></label>
        <label>Cuenta<select name="account" required defaultValue={row.account}>
          {accounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Nota<input name="note" maxLength={500} defaultValue={row.note} /></label>
        <label>Fecha<input name="date" type="date" required defaultValue={localDate(toDate(row.occurred_at))} /></label>
        <button className="primary" disabled={pending}>Guardar cambios</button>
      </form>}
    </Modal>}
  </Section>;
}
