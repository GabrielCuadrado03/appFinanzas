# Pulso Finanzas

Base de una aplicación personal con React, Vite, Tailwind CSS y Firebase. Las Functions usan JavaScript y Node.js 22.

| Ruta | Responsabilidad |
| --- | --- |
| functions/index.js | API HTTP, validación, autenticación del Atajo y escritura atómica. |
| functions/scripts/demo.mjs | Crea datos locales y prueba el flujo HTTP contra los emuladores. |
| firestore.rules | Limita las lecturas web al propietario. Las escrituras pasan por el servidor. |
| firebase.json | Configura emuladores y dirige la ruta de Hosting a la Function. |
| src/services/firebase.js | Inicializa Firebase Auth y Firestore. En desarrollo sin configuración usa demo-pulso. |
| src/app/App.jsx | Inicio de sesión, resumen mensual, saldos y movimientos en vivo. |

## Desarrollo local

1. Instala dependencias con pnpm install y pnpm --dir functions install.
2. Copia functions/.env.example a functions/.env.local. Crea functions/.secret.local con una línea CAPTURE_API_KEY=seguida de una clave aleatoria exclusiva de pruebas.
3. Compila con pnpm build y arranca los emuladores con pnpm firebase emulators:start --project demo-pulso. El emulador de Firestore requiere Java 21.
4. Ejecuta node functions/scripts/demo.mjs --verify para crear el usuario y la cuenta locales, y verificar POST /api/transactions en http://localhost:5000.
5. Inicia pnpm dev y entra en la URL de Vite con demo@pulso.test y Pulso-demo-2026. Estas credenciales solo sirven en el emulador. Vite conecta con los emuladores cuando no se configuran variables VITE_FIREBASE.

## Contrato

El endpoint recibe JSON con type (income o expense), amount mayor que cero con hasta dos decimales, currency (COP o USD), category, account (ID de documento), note opcional, occurred_at con zona horaria, source (ios_shortcut) e idempotency_key (UUID). La zona mensual es America/Bogota. Importe, saldo inicial y saldo actual se guardan como enteros en centésimas (campos con sufijo _minor). El saldo inicial y el actual deben ser iguales al crear una cuenta. La moneda de cada cuenta determina qué movimientos acepta. La interfaz presenta una moneda a la vez.

El primer envío devuelve 201. El reintento equivalente devuelve 200 con el mismo ID. Si el UUID se reutiliza con otros datos devuelve 409. El Atajo debe conservar el UUID entre reintentos. El recibo de idempotencia se conserva incluso cuando se elimina un movimiento en el futuro. La fecha se guarda a precisión de milisegundos.

## Firebase real

Habilita Email/Password en Firebase Auth y crea el usuario propietario y su cuenta inicial en users/{uid}/accounts/{accountId}. Configura CAPTURE_OWNER_UID en functions/.env.<projectId> y guarda un secreto aleatorio con pnpm firebase functions:secrets:set CAPTURE_API_KEY --project <projectId>. El secreto solo se configura en Firebase y en el Atajo.

Copia .env.example a .env.local y completa la configuración pública del SDK web. Ejecuta pnpm build antes de desplegar las reglas, Functions y Hosting en ese proyecto. El panel guarda los cambios mediante POST /api/dashboard autenticado con un ID token de Firebase Auth. El modo demostración usa datos temporales en memoria.
