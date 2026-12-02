import { shiftMonth, signed } from '../lib/finance';

export function demoData(month) {
  const accounts = [
    { id: 'principal', name: 'Cuenta principal', amount: 248000 },
    { id: 'efectivo', name: 'Efectivo', amount: 12000 },
    { id: 'debito', name: 'Débito', amount: 6500, threshold: 10000 },
    { id: 'billetera', name: 'Billetera', amount: 31000 },
  ].map(({ amount, threshold, ...account }) => ({
    ...account, currency: 'USD', current_balance_minor: amount,
    initial_balance_minor: amount, alert_low_balance_minor: threshold,
  }));
  const base = [
    ['income', 320000, 'Nómina', 'principal', 'Pago mensual'],
    ['expense', 8400, 'Transporte', 'efectivo', 'Movilidad'],
    ['expense', 34400, 'Comida', 'debito', 'Mercado y almuerzos'],
    ['expense', 16800, 'Ocio', 'billetera', 'Salidas'],
    ['expense', 131950, 'Vivienda', 'principal', 'Arriendo y servicios'],
  ];
  const transactions = Array.from({ length: 6 }, (_, index) => {
    const key = shiftMonth(month, index - 5);
    return base.map(([type, amount, category, account, note], row) => ({
      id: key + '-' + row, type, amount_minor: Math.round(amount * [0.92, 0.96, 0.91, 0.99, 0.98, 1][index] *
        (index === 4 && type === 'expense' ? 1.08 : 1)),
      category, account, note, currency: 'USD', month_key: key,
      occurred_at: key + '-01T15:00:00.000Z',
    }));
  }).flat();
  const budgets = [['Transporte', 20000], ['Comida', 40000], ['Ocio', 15000], ['Vivienda', 191000]]
    .map(([category, monthly_limit_minor], index) => ({
      id: 'budget-' + index, category, monthly_limit_minor, currency: 'USD', month_key: month, alert_threshold: .8,
    }));
  for (const account of accounts) {
    const delta = transactions.filter((row) => row.account === account.id).reduce((sum, row) => sum + signed(row), 0);
    account.initial_balance_minor = account.current_balance_minor - delta;
  }
  return { accounts, transactions, budgets };
}
