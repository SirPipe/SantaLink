# Modelo de seguridad

## Límites y modelo de amenazas

SantaLink impide que usuarios finales, incluyendo administradores de familias, lean asignaciones ajenas mediante RLS, RPCs limitadas y ausencia de políticas `SELECT` directas para `assignments`. La garantía no se extiende a operadores con acceso privilegiado a PostgreSQL, secretos de Supabase o infraestructura: dichas personas podrían inspeccionar registros almacenados.

Los eventos Realtime del chat anónimo no incluyen texto, IDs de perfil, números ni alias del emisor. El cliente recibe sólo un aviso para refrescar mediante una función RPC que devuelve `Tú` o `Santa secreto`. No se debe cambiar esto por replicación de tablas de mensajes.

## Controles incluidos

- Tokens de invitación: se guardan únicamente como SHA-256, se consumen de forma atómica, expiran y se pueden revocar.
- Sesión: Supabase Auth es obligatorio; teléfono nunca es una credencial.
- Sorteo: `start_secure_draw` toma bloqueo de fila y advisory lock, intenta permutaciones usando `gen_random_uuid()`/`pgcrypto`, valida restricciones y persiste en la misma transacción.
- Storage: buckets privados, MIME permitido, 5 MB y políticas por familia/propietario.
- Mensajes: máximo 1,000 caracteres, límite de una emisión cada 3 segundos, reportes y ninguna tabla directa expuesta.
- Notificaciones: cola idempotente, máximo ocho intentos y contenido de bloqueo genérico sin persona secreta.

## Operación

1. Configura MFA y acceso mínimo en Supabase y Vercel.
2. Guarda secretos con `supabase secrets set`, nunca como `VITE_*` ni en Git.
3. Configura CORS mediante `APP_ORIGIN` exacto en producción.
4. Revisa `notification_jobs` fallidos y `message_reports` desde una consola administrativa con auditoría.
5. Rota tokens de WhatsApp, VAPID y `CRON_SECRET` si existe sospecha de exposición.
