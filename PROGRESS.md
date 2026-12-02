# Progreso de SantaLink

Actualizado: 1 de diciembre de 2026.

## Entregado en el repositorio

- Interfaz PWA mobile-first con navegación participante, administración demo, deseos, chat ficticio, notificaciones internas y soporte a movimiento reducido.
- Manifest, Workbox, actualización controlada, iconos PNG 64/192/512, maskable y Apple Touch Icon.
- Cliente Supabase encapsulado, servicios de Auth, familias, intercambios, deseos, chat y Push; con fallback demo claramente señalado.
- Migración PostgreSQL normalizada para todos los dominios solicitados, índices, checks, triggers, Storage privado, RLS y RPCs.
- Sorteo en PostgreSQL bajo bloqueo de fila/advisory lock, aleatoriedad basada en `pgcrypto`, unicidad y restricciones; sin acceso directo a asignaciones.
- Edge Functions para aceptar/crear invitaciones, iniciar sorteo, emitir chat seguro y procesar cola de avisos con idempotencia/reintentos.
- Proveedor simulado local y rutas preparadas para WhatsApp Cloud API/Web Push.
- Pruebas unitarias de sorteos y validaciones de entradas.

## Verificaciones ejecutadas localmente

- `npm.cmd run build` ✓
- `npm.cmd test` ✓ — 9 pruebas en 2 archivos.
- `npm.cmd run lint` ✓
- `npm.cmd audit --omit=dev --audit-level=high` ✓ — 0 vulnerabilidades de producción.
- `npm.cmd audit` reporta 4 vulnerabilidades moderadas transitivas en herramientas de build (`workbox-build`/`glob`); la corrección automática propone un cambio incompatible de `vite-plugin-pwa`, por lo que no se aplicó sin revisión.

## Pendiente exclusivamente de configuración externa

- Crear/vincular proyecto Supabase y ejecutar la migración.
- Configurar secretos de Edge Functions, proveedor WhatsApp, VAPID y programador de la cola.
- Pruebas de integración sobre RLS, Edge Functions, Push y WhatsApp en un proyecto aislado.
- Revisión manual de instalación PWA en iOS, Android y escritorio, y despliegue en Vercel cuando sea autorizado.

## Despliegue de pruebas

- Repositorio publicado en `https://github.com/SirPipe/SantaLink` (rama `main`).
- Proyecto Vercel creado y primer despliegue de configuración disponible en `https://santalink-snowy.vercel.app`.
- Proyecto Supabase `tsgbycdjeykcokdkqbav` vinculado: migración aplicada, políticas RLS creadas y cinco Edge Functions desplegadas.
- Vercel recibe `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` y `VITE_APP_URL`; el frontend fue redeplegado.
- Pendiente: habilitar Anonymous Sign-Ins, URLs de redirección y canales Realtime privados en la consola de Supabase. La integración automática Vercel–GitHub requiere otorgar acceso de la aplicación Vercel al repositorio `SirPipe/SantaLink`.

## Decisiones y límites

- Los nombres, conversaciones, sorteos y cambios de estado visibles en la interfaz actual son ficticios y no persistentes.
- La app no tiene credenciales ni un backend remoto en esta copia; por ello no es honesto marcar como ejecutadas las pruebas de Supabase/WhatsApp.
- No se cachean API responses o datos privados en el Service Worker. El app shell puede abrir sin red, pero las acciones de red se bloquean hasta reconectar.

## Corrección aplicada el 2 de diciembre de 2026

- Se eliminó la condición de carrera en la aceptación de invitaciones: la pantalla de invitación permanece activa mientras Supabase crea la sesión anónima y la función de servidor confirma la membresía. Después se recarga `/`, por lo que la persona entra a la familia invitante y nunca al alta de una familia nueva.
- La vista de una familia sin intercambio ya muestra sus integrantes. Cuando el administrador cree o abra un intercambio, cada integrante puede usar su lista de deseos y el chat anónimo se habilita tras el sorteo.
- Se añadió la administración de integrantes en la pestaña `Gestionar`: consulta de miembros, refresco y baja de participantes. La persona propietaria no se puede eliminar y tampoco se permiten bajas cuando una persona está vinculada a un sorteo iniciado o finalizado.
- Se aplicó la migración remota `202612020003_family_member_management.sql` en Supabase. Las operaciones usan RPC con `security definer`, verifican que quien llama sea administrador de la familia y registran la baja sin almacenar resultados secretos.
- Verificado después del cambio: `npm.cmd run build` correcto; `npm.cmd test -- --run` correcto (9 pruebas en 2 archivos); `npm.cmd run lint` correcto con 3 advertencias no bloqueantes de React sobre actualizaciones de estado en efectos.
- Se normalizan celulares de México escritos con 10 dígitos al formato E.164 `+52XXXXXXXXXX` dentro de la Edge Function `accept-invitation`; así se respetan las restricciones de datos sin pedir a la familia que escriba el prefijo.
- La función `accept-invitation` se redeplegó en Supabase después de esta corrección. El cliente ahora muestra el error concreto devuelto por el servidor cuando una invitación no puede aceptarse.
- Se añadió `sync_exchange_members_from_family`: al abrir registro, el administrador incorpora a los integrantes actuales al intercambio y el trigger crea sus listas de deseos. Antes de cerrar o programar el sorteo, cada persona debe confirmar su participación desde Inicio.
- La vista de integrantes ahora separa el avatar inicial del nombre y presenta un botón de baja visible. El cliente muestra la causa concreta si un sorteo no puede comenzar, por ejemplo, por falta de participantes confirmados.
- Los participantes sólo cargan intercambios en los que están inscritos; los administradores conservan visibilidad de todos los de sus familias. El selector diferencia intercambios repetidos por estado y se prioriza un registro abierto.
- Las fechas creadas desde controles locales se convierten a ISO con zona horaria antes de guardarse. Para eventos de prueba ya vencidos se añadió una acción administrativa explícita para extender el registro por 24 horas.
- Después del sorteo, el participante prioriza el intercambio realizado y una notificación de resultado abre directamente `Mi regalo`. Se añadió una RPC que expone únicamente los deseos del destinatario asignado a quien dará el regalo.
- Se renovó el centro de notificaciones, se agregó sonido navideño sintetizado con activación explícita y se publicaron notificaciones mediante Realtime privado autorizado por tema y perfil. Los estados visibles se tradujeron al español.
