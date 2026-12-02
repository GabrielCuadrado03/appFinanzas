import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
initializeApp({ projectId: 'demo-pulso' });

const uid = 'local-owner';
const email = 'demo@pulso.test';
const password = 'Pulso-demo-2026';
const auth = getAuth();
try {
  await auth.createUser({ uid, email, password });
} catch (error) {
  if (error.code !== 'auth/uid-already-exists' && error.code !== 'auth/email-already-exists') {
    throw error;
  }
  await auth.updateUser(uid, { email, password });
}

const owner = getFirestore().collection('users').doc(uid);
const account = owner.collection('accounts').doc('principal');
await getFirestore().runTransaction(async (transaction) => {
  const snapshot = await transaction.get(account);
  if (!snapshot.exists) {
    transaction.create(account, {
      name: 'Cuenta Principal',
      type: 'bank',
      currency: 'COP',
      initial_balance_minor: 150000000,
      current_balance_minor: 150000000,
    });
  }
});

if (process.argv.includes('--verify')) {
  const secretFile = await readFile(new URL('../.secret.local', import.meta.url), 'utf8');
  const secret = /^CAPTURE_API_KEY=(.+)$/m.exec(secretFile)?.[1].trim();
  assert.ok(secret, 'Falta CAPTURE_API_KEY en functions/.secret.local');
  const id = randomUUID();
  const payload = {
    type: 'expense', amount: '14500', currency: 'COP', category: 'Alimentación',
    account: 'principal', note: 'Compra de prueba', occurred_at: new Date().toISOString(),
    source: 'ios_shortcut', idempotency_key: id,
  };
  const send = (body, apiKey = secret) => fetch('http://127.0.0.1:5000/api/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
    body: JSON.stringify(body),
  });
  const before = (await account.get()).get('current_balance_minor');
  const responses = await Promise.all([send(payload), send(payload)]);
  assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 201]);
  const results = await Promise.all(responses.map((response) => response.json()));
  assert.ok(results.every((result) => result.id === id));
  assert.deepEqual(results.map(({ replayed }) => replayed).sort(), [false, true]);
  assert.equal((await send({ ...payload, amount: 15000 })).status, 409);
  assert.equal((await send(payload, 'incorrecto')).status, 401);
  assert.equal((await send({ ...payload, amount: '1.001' })).status, 400);
  assert.equal((await send({ ...payload, account: 'desconocida', idempotency_key: randomUUID() })).status, 422);
  assert.equal((await account.get()).get('current_balance_minor'), before - 1450000);
  assert.equal((await owner.collection('transactions').doc(id).get()).get('amount_minor'), 1450000);
  console.log('Verificados captura, reintento concurrente, conflicto, autenticación, validación y saldo.');
}
console.log('Usuario local: ' + email);
