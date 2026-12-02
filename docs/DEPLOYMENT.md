# Configuración y despliegue

No ejecutar estos pasos ni activar proveedores de mensajería sin autorización del propietario.

## Supabase

```powershell
npx supabase login
npx supabase link --project-ref TU_PROJECT_REF
npx supabase db push
npx supabase functions deploy draw-exchange
npx supabase functions deploy accept-invitation
npx supabase functions deploy create-invitation
npx supabase functions deploy send-anonymous-message
npx supabase functions deploy process-notification-queue --no-verify-jwt
```

Antes del despliegue, coloca secretos de servidor:

```powershell
npx supabase secrets set APP_ORIGIN=https://tu-dominio.example CRON_SECRET=valor-aleatorio-largo
npx supabase secrets set WHATSAPP_ACCESS_TOKEN=... WHATSAPP_PHONE_NUMBER_ID=... WHATSAPP_VERIFY_TOKEN=...
```

Genera `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` con un proveedor de Web Push compatible; la privada sólo pertenece a Secrets. Programa el worker de cola con el programador de Supabase o Vercel Cron y el encabezado `x-cron-secret`.

## WhatsApp Cloud API

1. Crea una app Meta, registra un número y completa la verificación del negocio según aplique.
2. Crea y aprueba la plantilla `santalink_draw_ready` en `es_MX` (o define `WHATSAPP_DRAW_TEMPLATE`).
3. Da de alta el webhook HTTPS y verifica el token.
4. Prueba primero con números autorizados. WhatsApp puede tener cargos y no ofrece entrega simultánea garantizada.

Sin estos secretos, la cola usa canal `simulated`: se marca como simulación y no contacta a nadie.

## Vercel

1. Importa el repositorio, usa `npm run build` y directorio `dist`.
2. Define sólo `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` como variables de build. Son públicas por diseño de Supabase, protegidas por RLS.
3. Nunca copies `SUPABASE_SERVICE_ROLE_KEY`, secretos de WhatsApp, VAPID privada ni `CRON_SECRET` al cliente o al repositorio.
4. Configura `VITE_APP_URL` y `APP_ORIGIN` con el dominio final, y verifica instalación PWA, cierre de sesión y modo offline.
