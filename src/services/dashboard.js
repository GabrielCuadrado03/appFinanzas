export async function saveChange(user, change) {
  const response = await fetch('/api/dashboard', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await user.getIdToken() },
    body: JSON.stringify(change),
  });
  if (!response.ok) throw new Error('No se pudo guardar el cambio.');
}
