import { createHash, timingSafeEqual } from 'node:crypto';
import { getAuth } from 'firebase-admin/auth';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { defineSecret, defineString } from 'firebase-functions/params';
import { onRequest } from 'firebase-functions/v2/https';
import { z } from 'zod';

initializeApp();
const db = getFirestore();
const captureKey = defineSecret('CAPTURE_API_KEY');
const ownerUid = defineString('CAPTURE_OWNER_UID');
const monthFormat = new Intl.DateTimeFormat('en', {
  timeZone: 'America/Bogota', year: 'numeric', month: '2-digit',
});

const movementSchema = z.strictObject({
  type: z.enum(['income', 'expense']),
  amount: z.union([z.number(), z.string()]),
  currency: z.enum(['COP', 'USD']),
  category: z.string().trim().min(1).max(80),
  account: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/),
  note: z.string().trim().max(500).default(''),
  occurred_at: z.iso.datetime({ offset: true }),
  source: z.literal('ios_shortcut'),
  idempotency_key: z.uuid().transform((value) => value.toLowerCase()),
});

const digest = (value) => createHash('sha256').update(value).digest();

class RequestError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

function normalizeMovement(input) {
  const amount = String(input.amount);
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(amount)) {
    throw new RequestError(400, 'invalid_amount');
  }
  const [whole, fraction = ''] = amount.split('.');
  const amountMinor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (amountMinor === 0) throw new RequestError(400, 'invalid_amount');

  const occurredAt = new Date(input.occurred_at);
  if (!Number.isFinite(occurredAt.getTime()) || occurredAt.getUTCFullYear() < 1900 ||
      occurredAt.getUTCFullYear() > 9998) {
    throw new RequestError(400, 'invalid_date');
  }
  const parts = monthFormat.formatToParts(occurredAt);
  const year = parts.find(({ type }) => type === 'year').value;
  const month = parts.find(({ type }) => type === 'month').value;
  return {
    type: input.type,
    amount_minor: amountMinor,
    currency: input.currency,
    category: input.category,
    account: input.account,
    note: input.note,
    occurred_at: occurredAt.toISOString(),
    month_key: year + '-' + month,
    source: input.source,
    idempotency_key: input.idempotency_key,
  };
}

async function recordMovement(uid, movement) {
  const owner = db.collection('users').doc(uid);
  const { idempotency_key: id, account, amount_minor: amount } = movement;
  const receipt = owner.collection('capture_receipts').doc(id);
  const transaction = owner.collection('transactions').doc(id);
  const accountRef = owner.collection('accounts').doc(account);
  const fingerprint = digest(JSON.stringify(movement)).toString('hex');

  return db.runTransaction(async (batch) => {
    const existing = await batch.get(receipt);
    if (existing.exists) {
      if (existing.get('fingerprint') !== fingerprint) {
        throw new RequestError(409, 'idempotency_conflict');
      }
      return true;
    }

    const accountSnapshot = await batch.get(accountRef);
    if (!accountSnapshot.exists) throw new RequestError(422, 'account_not_found');
    if (accountSnapshot.get('currency') !== movement.currency) {
      throw new RequestError(422, 'account_currency_mismatch');
    }
    const balance = accountSnapshot.get('current_balance_minor');
    const nextBalance = balance + (movement.type === 'income' ? amount : -amount);
    if (!Number.isSafeInteger(balance) || !Number.isSafeInteger(nextBalance)) {
      throw new RequestError(422, 'invalid_account_balance');
    }

    batch.create(transaction, {
      ...movement,
      id,
      occurred_at: Timestamp.fromDate(new Date(movement.occurred_at)),
      created_at: FieldValue.serverTimestamp(),
      updated_at: FieldValue.serverTimestamp(),
    });
    batch.create(receipt, { fingerprint, created_at: FieldValue.serverTimestamp() });
    batch.update(accountRef, { current_balance_minor: nextBalance });
    return false;
  });
}

export const transactions = onRequest({
  region: 'us-central1',
  invoker: 'public',
  secrets: [captureKey],
}, async (request, response) => {
  response.set('Cache-Control', 'no-store');
  if (request.method !== 'POST') {
    return response.set('Allow', 'POST').status(405).json({ error: 'method_not_allowed' });
  }

  try {
    const provided = /^Bearer ([^\s]+)$/i.exec(request.get('Authorization') ?? '')?.[1];
    const expected = captureKey.value();
    if (!expected) throw new Error('Missing capture secret');
    if (!provided || !timingSafeEqual(digest(provided), digest(expected))) {
      throw new RequestError(401, 'unauthorized');
    }
    if (!request.is('application/json')) throw new RequestError(415, 'expected_json');
    if (request.rawBody?.length > 8192) throw new RequestError(413, 'payload_too_large');
    const parsed = movementSchema.safeParse(request.body);
    if (!parsed.success) {
      return response.status(400).json({
        error: 'invalid_payload',
        fields: parsed.error.issues.map(({ path }) => path.join('.') || 'body'),
      });
    }

    const movement = normalizeMovement(parsed.data);
    const replayed = await recordMovement(ownerUid.value(), movement);
    return response.status(replayed ? 200 : 201).json({
      id: movement.idempotency_key, replayed,
    });
  } catch (error) {
    if (error instanceof RequestError) {
      return response.status(error.status).json({ error: error.message });
    }
    logger.error('Transaction write failed', { code: error.code, name: error.name });
    return response.status(500).json({ error: 'internal_error' });
  }
});

const dashboardSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('delete'), id: z.uuid() }),
  z.strictObject({
    action: z.literal('edit'), id: z.uuid(),
    movement: movementSchema.omit({ source: true, idempotency_key: true }),
  }),
  z.strictObject({
    action: z.literal('budget'), month_key: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    currency: z.enum(['COP', 'USD']), category: z.string().trim().min(1).max(80),
    monthly_limit_minor: z.number().int().positive().max(99999999999999),
  }),
  z.strictObject({
    action: z.literal('balance'), id: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/),
    initial_balance_minor: z.number().int().min(-99999999999999).max(99999999999999),
  }),
]);

async function adjustMovement(owner, change) {
  const ref = owner.collection('transactions').doc(change.id);
  return db.runTransaction(async (batch) => {
    const snapshot = await batch.get(ref);
    if (!snapshot.exists) {
      if (change.action === 'delete') return;
      throw new RequestError(404, 'transaction_not_found');
    }
    const old = snapshot.data();
    const next = change.action === 'edit' ? normalizeMovement({
      ...change.movement, source: old.source, idempotency_key: old.idempotency_key,
    }) : null;
    const sign = (row) => row.type === 'income' ? row.amount_minor : -row.amount_minor;
    const deltas = new Map([[old.account, { amount: -sign(old), currency: old.currency }]]);
    if (next) {
      const previous = deltas.get(next.account);
      if (previous && previous.currency !== next.currency) throw new RequestError(422, 'account_currency_mismatch');
      deltas.set(next.account, { amount: (previous?.amount ?? 0) + sign(next), currency: next.currency });
    }
    const accounts = await Promise.all([...deltas].map(async ([id, delta]) => {
      const account = await batch.get(owner.collection('accounts').doc(id));
      if (!account.exists || account.get('currency') !== delta.currency) throw new RequestError(422, 'invalid_account');
      const current = account.get('current_balance_minor');
      const balance = current + delta.amount;
      if (!Number.isSafeInteger(current) || !Number.isSafeInteger(balance)) throw new RequestError(422, 'invalid_account_balance');
      return { ref: account.ref, balance };
    }));
    accounts.forEach((account) => batch.update(account.ref, { current_balance_minor: account.balance }));
    if (next) {
      batch.update(ref, { ...next, occurred_at: Timestamp.fromDate(new Date(next.occurred_at)),
        updated_at: FieldValue.serverTimestamp() });
    } else {
      batch.delete(ref);
    }
  });
}

export const dashboard = onRequest({ region: 'us-central1', invoker: 'public' }, async (request, response) => {
  response.set('Cache-Control', 'no-store');
  if (request.method !== 'POST') return response.set('Allow', 'POST').status(405).end();
  try {
    const token = /^Bearer ([^\s]+)$/i.exec(request.get('Authorization') ?? '')?.[1];
    if (!token) throw new RequestError(401, 'unauthorized');
    const { uid } = await getAuth().verifyIdToken(token).catch(() => { throw new RequestError(401, 'unauthorized'); });
    if (!request.is('application/json')) throw new RequestError(415, 'expected_json');
    if (request.rawBody?.length > 8192) throw new RequestError(413, 'payload_too_large');
    const result = dashboardSchema.safeParse(request.body);
    if (!result.success) throw new RequestError(400, 'invalid_payload');
    const change = result.data;
    const owner = db.collection('users').doc(uid);
    if (change.action === 'budget') {
      const { action, ...budget } = change;
      const id = digest(JSON.stringify([budget.month_key, budget.currency, budget.category])).toString('hex');
      await owner.collection('category_budgets').doc(id).set(budget, { merge: true });
    } else if (change.action === 'balance') {
      const ref = owner.collection('accounts').doc(change.id);
      await db.runTransaction(async (batch) => {
        const account = await batch.get(ref);
        if (!account.exists) throw new RequestError(404, 'account_not_found');
        const initial = account.get('initial_balance_minor');
        const current = account.get('current_balance_minor');
        const balance = current + change.initial_balance_minor - initial;
        if (![initial, current, balance].every(Number.isSafeInteger)) throw new RequestError(422, 'invalid_account_balance');
        batch.update(ref, { initial_balance_minor: change.initial_balance_minor, current_balance_minor: balance });
      });
    } else {
      await adjustMovement(owner, change);
    }
    return response.status(204).end();
  } catch (error) {
    if (error instanceof RequestError) return response.status(error.status).json({ error: error.message });
    logger.error('Dashboard write failed', { code: error.code, name: error.name });
    return response.status(500).json({ error: 'internal_error' });
  }
});
