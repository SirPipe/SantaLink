# Roadmap y estado de implementación

| Fase | Estado | Entregables |
|---|---|---|
| 1. Inicialización | Completada | Vite, TypeScript, Tailwind, documentación, entorno y demo. |
| 2. Diseño visual | Completada | Diseño responsive, accesible, animación reducida, pantallas de participante y administrador demo. |
| 3. Identidad y familias | Implementada; requiere configurar Supabase | Auth, invitación hasheada/revocable/expirable, familia, QR/link y RLS. |
| 4. Intercambios | Implementada; requiere configurar Supabase | Esquema, validaciones, estados, participantes y servicios cliente. |
| 5. Sorteo | Implementada; requiere ejecutar migración | RPC transaccional, locks, restricciones, Edge Function y revelación limitada. |
| 6. Deseos y mensajes | Implementada; requiere configurar Supabase | CRUD, Storage privado, RLS por asignación, chat/RPC/Realtime privado. |
| 7. Avisos y PWA | Implementada; proveedores pendientes de credenciales | Cola, reintentos, proveedor simulado, WhatsApp, Push, SW e instalación. |
| 8. Seguridad y pruebas | Parcialmente validada localmente | Validaciones, RLS declarativa, pruebas unitarias y documentación; faltan pruebas contra proyecto Supabase real. |

No existe despliegue público, envío real de mensajes ni proyecto Supabase configurado, por decisión de seguridad y falta de credenciales/autorización externa.
