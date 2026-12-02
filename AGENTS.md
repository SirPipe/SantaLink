# SantaLink — guía permanente para agentes

## Principios
- Mantener español de México y montos en MXN.
- Aplicar cambios incrementales por fase y actualizar `PROGRESS.md` tras verificarlos.
- No desplegar, enviar WhatsApps reales, ni crear recursos facturables sin autorización expresa.
- Usar datos ficticios marcados como tales hasta que Supabase esté configurado.

## Seguridad no negociable
- Supabase Auth es la fuente de identidad. El teléfono nunca autentica por sí solo.
- Las asignaciones, mensajes anónimos y notificaciones se autorizan y producen en servidor/Edge Functions; no descargar tablas completas al cliente.
- Implementar RLS por familia e intercambio antes de conectar cualquier pantalla a datos reales.
- No incluir `service_role`, tokens de WhatsApp, claves VAPID privadas ni secretos en Vite, Git o logs.
- Storage privado para fotos personales; validar MIME, tamaño, propietario y ruta.
- Registrar operaciones administrativas sin registrar destinatarios secretos.

## Convenciones
- React + TypeScript estricto; componentes accesibles y mobile-first.
- Servicios remotos en `src/services`, tipos en `src/types`, validaciones Zod en `src/validations`, UI en `src/components`/`src/pages`.
- Las migraciones viven en `supabase/migrations`; funciones en `supabase/functions`.
- Pruebas de algoritmo, autorización y UI antes de marcar una fase completa.
