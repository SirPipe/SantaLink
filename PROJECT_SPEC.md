# Especificación funcional — SantaLink

## Producto e identidad

PWA en español de México, moneda MXN, llamada **SantaLink** y eslogan **“La distancia no rompe la tradición”**. Organiza intercambios secretos para familias distribuidas. Debe privilegiar servicios gratuitos, React, TypeScript, Vite, Tailwind, Motion, Lucide, Supabase (Auth/Postgres/Realtime/Storage/Edge Functions), Vite PWA/Workbox, Web Push, WhatsApp Cloud API, GitHub y Vercel.

La interfaz debe ser premium, navideña y mobile-first: verde bosque `#102E25`, pino `#18583E`, dorado `#C49A50`, carmín `#A62D3B` y marfil `#F8F3E7`; nieve, partículas, transiciones, ilustraciones, regalos, confeti, microinteracciones, carga personalizada, logo propio, responsive, accesible y con movimiento reducido. No debe parecer un panel administrativo genérico.

## Roles y familias

Administradores entran por correo y contraseña; administran familias, intercambios, integrantes, avisos, sorteo y entregas, pero no consultan asignaciones ajenas mediante UI ni API de usuario. Participantes entran mediante invitación privada, nombre, teléfono y consentimiento; usan enlaces/tokens/sesiones seguros, persistentes y recuperables. El teléfono por sí solo no es credencial.

Familias: identificador, nombre, foto opcional, dueño, integrantes, historial, invitación y QR. Invitaciones revocables y expirables. Se reutilizan en futuros intercambios.

## Intercambios y participante

Intercambio: nombre, familia, hora de sorteo/entrega/registro, presupuesto mínimo-máximo, ubicación, descripción, reglas, confirmados, zona horaria y estados: borrador, registro abierto/cerrado, programado/en curso/realizado/finalizado.

El participante ve familia, foto, integrantes sin teléfonos, cuenta regresiva Realtime, datos, presupuesto, entrega, reglas, deseos, persona secreta tras sorteo, deseos del destinatario, mensajes y centro de avisos. Navegación inferior: Inicio, Mi regalo, Deseos, Mensajes, Perfil.

## Sorteo, deseos y mensajes

El algoritmo vive sólo en servidor, usa aleatoriedad criptográfica, soporta número par/impar y restricciones, valida imposibilidades y se ejecuta atómicamente sin duplicados/concurrencia/repetición. Cada participante da y recibe exactamente un regalo, nunca a sí mismo. Separar generación y avisos; Realtime sincroniza una marca del servidor y al final hay revelación con regalo/confeti. Resultados persistentes, nunca enviados en lote al frontend.

Deseos CRUD: nombre, descripción, foto, precio, enlace, talla, color, prioridad y favorito. Sólo el asignador puede consultar deseos de su destinatario tras sorteo. Cada asignación crea chat anónimo bidireccional Realtime con alias Santa secreto, no leídos, fecha, push, validación, rate limits y reporte; ninguna respuesta o evento filtra identidad, IDs, teléfonos o metadatos reveladores.

## Avisos, PWA y seguridad

Avisos internos, Web Push y WhatsApp para registro, recordatorios, inicio/resultado, mensajes y entrega. Cola idempotente con reintentos, bitácora y errores. Usar plantillas oficiales cuando aplique; mensajes individuales. Si WhatsApp falta, la app funciona; proveedor simulado local explícito. Push no expone secretos en bloqueo.

PWA: manifest, SW, iconos 192/512/maskable/Apple, standalone, instalación Android/iPhone/escritorio, actualizaciones, offline y permisos Push. Nunca cachear públicamente asignaciones, mensajes, teléfonos o credenciales; limpiar datos privados al salir.

Esquema normalizado: `profiles`, `families`, `family_members`, `invitations`, `exchanges`, `exchange_members`, `assignments`, `wishlists`, `wishlist_items`, `restrictions`, `anonymous_threads`, `anonymous_messages`, `notifications`, `notification_jobs`, `push_subscriptions`, `audit_logs`; relaciones, índices, checks y RLS. Proteger XSS, IDOR, abuso, tokens, uploads y secretos. Documentar límite de confidencialidad ante operadores privilegiados.

## Pruebas y fases

Pruebas unitarias/integración: pares/impares, autoasignación, duplicados, restricciones, carreras, aislamiento familiar, privacidad de asignaciones/mensajes, reintentos, PWA y responsive. Fases: 1 inicialización/arquitectura/documentación; 2 UI; 3 Auth/familias/invitaciones; 4 intercambios; 5 sorteo; 6 deseos/mensajes; 7 avisos/PWA; 8 seguridad/pruebas/despliegue. Ejecutar verificaciones y actualizar progreso en cada fase.
