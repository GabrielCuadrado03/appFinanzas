import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../services/firebase';

const pending = { status: 'loading', rows: [] };

export function useCollection(uid, name, range) {
  const [state, setState] = useState(null);
  const [first, last] = range ?? [];
  const key = JSON.stringify([uid, name, first, last]);

  useEffect(() => {
    if (!uid) return;
    const ref = collection(db, 'users', uid, name);
    const source = first ? query(ref, where('month_key', '>=', first), where('month_key', '<=', last)) : ref;
    return onSnapshot(source, { includeMetadataChanges: true }, (snapshot) => {
      setState({ key, status: snapshot.metadata.fromCache ? 'cache' : 'live',
        rows: snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id })) });
    }, () => setState({ key, status: 'error', rows: [] }));
  }, [uid, name, first, last, key]);

  return state?.key === key ? state : pending;
}
