import React, { useEffect, useRef, useState } from 'react';

export default function Modal({ title, close, children }) {
  const ref = useRef(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  useEffect(() => { ref.current.showModal(); }, []);
  async function run(action) {
    setPending(true);
    setError('');
    try { await action(); close(); }
    catch (failure) { setError(failure.message); setPending(false); }
  }
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={(event) => {
    event.preventDefault();
    if (!pending) close();
  }}>
    <div className="row"><h2 id="dialog-title">{title}</h2><button onClick={close} disabled={pending}>Cerrar</button></div>
    {children(run, pending)}
    {error && <p role="alert">{error}</p>}
  </dialog>;
}
