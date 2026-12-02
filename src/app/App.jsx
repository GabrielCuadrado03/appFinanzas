import React, { lazy, Suspense, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import Topbar from '../components/layout/Topbar';
import Modal from '../components/ui/Modal';
import Accounts from '../features/accounts/Accounts';
import Budgets from '../features/budgets/Budgets';
import Settings from '../features/budgets/Settings';
import Summary from '../features/summary/Summary';
import Transactions from '../features/transactions/Transactions';

import { useCollection } from '../hooks/useCollection';
import { localDate, shiftMonth, signed, toDate, totals } from '../lib/finance';
import { saveChange } from '../services/dashboard';
import { demoData } from '../services/demo';
import { auth } from '../services/firebase';

const Trends = lazy(() => import('../features/trends/Trends'));
const currentMonth = localDate().slice(0, 7);

function changeDemo(data, change) {
  if (change.action === 'budget') {
    if (!change.category) throw new Error('Escribe una categoría.');
    const id = [change.month_key, change.currency, change.category].join('/');
    const budgets = data.budgets.filter((item) => item.month_key !== change.month_key ||
      item.currency !== change.currency || item.category !== change.category);
    return { ...data, budgets: [...budgets, { ...change, id }] };
  }
  if (change.action === 'balance') return { ...data, accounts: data.accounts.map((account) =>
    account.id === change.id ? { ...account, initial_balance_minor: change.initial_balance_minor,
      current_balance_minor: account.current_balance_minor + change.initial_balance_minor - account.initial_balance_minor } : account) };
  const old = data.transactions.find((row) => row.id === change.id);
  if (!old) return data;
  const next = change.action === 'edit' ? { ...old, ...change.movement,
    amount_minor: Math.round(Number(change.movement.amount) * 100),
    month_key: localDate(toDate(change.movement.occurred_at)).slice(0, 7) } : null;
  const accounts = data.accounts.map((account) => ({ ...account,
    current_balance_minor: account.current_balance_minor - (account.id === old.account ? signed(old) : 0) +
      (account.id === next?.account ? signed(next) : 0) }));
  return { ...data, accounts, transactions: data.transactions.flatMap((row) =>
    row.id !== change.id ? [row] : next ? [next] : []) };
}

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!auth);
  const [demo, setDemo] = useState(() => demoData(currentMonth));
  const [month, setMonth] = useState(currentMonth);
  const [theme, setTheme] = useState(() => localStorage.getItem('pulso-theme') ??
    (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  const [selection, setSelection] = useState('');
  const [account, setAccount] = useState('');
  const [dialog, setDialog] = useState('');
  const currency = selection || (user ? 'COP' : 'USD');
  const first = shiftMonth(month, -5);
  const movements = useCollection(user?.uid, 'transactions', [first, month]);
  const balances = useCollection(user?.uid, 'accounts');
  const limits = useCollection(user?.uid, 'category_budgets', [month, month]);
  const history = (user ? movements.rows : demo.transactions).filter((row) => row.currency === currency);
  const rows = history.filter((row) => row.month_key === month);
  const accounts = (user ? balances.rows : demo.accounts).filter((item) => item.currency === currency);
  const budgets = (user ? limits.rows : demo.budgets).filter((item) => item.currency === currency && item.month_key === month);
  const historyData = Array.from({ length: 6 }, (_, index) => {
    const key = shiftMonth(first, index);
    return { month: key, ...totals(history.filter((row) => row.month_key === key)) };
  });
  const statuses = [movements.status, balances.status, limits.status];
  const status = !ready ? 'Conectando' : !user ? 'Demostración' : statuses.includes('error') ? 'Error de conexión' :
    statuses.every((value) => value === 'live') ? 'En vivo' : statuses.includes('cache') ? 'Datos en caché' : 'Conectando';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('pulso-theme', theme);
  }, [theme]);
  useEffect(() => auth ? onAuthStateChanged(auth, (session) => {
    setUser(session); setReady(true); setSelection(''); setAccount('');
  }) : undefined, []);

  async function save(change) {
    if (user) await saveChange(user, change);
    else setDemo(changeDemo(demo, change));
  }

  return <main id="inicio">
    <Topbar month={month} setMonth={setMonth} theme={theme} toggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      status={status} configure={() => setDialog('settings')} session={auth && <button onClick={() =>
        user ? signOut(auth) : setDialog('login')}>{user ? 'Cerrar sesión' : 'Iniciar sesión'}</button>} />
    <div className="overview row"><h1>Resumen mensual</h1>
      <label>Moneda<select value={currency} onChange={(event) => { setSelection(event.target.value); setAccount(''); }}>
        <option>USD</option><option>COP</option></select></label></div>
    {ready && (!user || !statuses.includes('loading')) ? <>
      <Summary month={month} currency={currency} values={historyData.at(-1)} previous={historyData.at(-2)}
        budget={budgets.reduce((sum, item) => sum + item.monthly_limit_minor, 0)} />
      <div className="split"><Budgets budgets={budgets} rows={rows} currency={currency} />
        <Accounts accounts={accounts} rows={rows} currency={currency} filter={(id) => {
          setAccount(id); document.getElementById('movimientos')?.scrollIntoView();
        }} /></div>
      <Suspense fallback={<p className="empty" role="status">Cargando tendencia…</p>}>
        <Trends data={historyData} currency={currency} />
      </Suspense>
      <Transactions rows={rows} accounts={accounts} currency={currency} account={account} setAccount={setAccount} save={save} />
    </> : <p role="status" className="empty">Cargando datos…</p>}
    {dialog === 'settings' && <Settings month={month} currency={currency} accounts={accounts} budgets={budgets} save={save} close={() => setDialog('')} />}
    {dialog === 'login' && <Modal title="Inicia sesión" close={() => setDialog('')}>{(run, pending) => <form className="form" onSubmit={(event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      run(async () => {
        try { await signInWithEmailAndPassword(auth, fields.get('email'), fields.get('password')); }
        catch { throw new Error('Revisa tus datos de acceso y la conexión con Firebase.'); }
      });
    }}>
      <label>Correo electrónico<input name="email" type="email" autoComplete="username" required /></label>
      <label>Contraseña<input name="password" type="password" autoComplete="current-password" required /></label>
      <button className="primary" disabled={pending}>Entrar</button>
    </form>}</Modal>}
  </main>;
}
