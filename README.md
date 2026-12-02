# SantaLink

> La distancia no rompe la tradición.

SantaLink es una PWA para organizar intercambios de regalos secretos entre familias. Incluye una experiencia visual usable con datos ficticios, esquema Supabase con RLS, Edge Functions y una cola de notificaciones preparada para su configuración.

La app inicia en **modo DEMO** si faltan las variables `VITE_SUPABASE_*`. La demo nunca guarda datos, realiza sorteos reales, ni contacta a terceros.

## Desarrollo local

```powershell
Copy-Item .env.example .env.local
npm.cmd install
npm.cmd run dev
```

Abre la URL que informa Vite, normalmente `http://localhost:5173`. Para validar el código:

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

## Estructura

- `src/`: interfaz React, validaciones Zod, servicios cliente, datos demo y pruebas unitarias.
- `supabase/migrations/`: modelo PostgreSQL, RLS, RPCs y políticas de Storage/Realtime.
- `supabase/functions/`: sorteo, invitaciones, chat anónimo y procesador de cola.
- `docs/`: guía de despliegue, modelo de seguridad y plan de pruebas.

## Configurar Supabase

1. Crea un proyecto de Supabase y activa Anonymous Sign-Ins si usarás el alta de participante sin correo.
2. Copia **Project URL** y la **publishable key** a `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en `.env.local`.
3. Instala Supabase CLI, vincula el proyecto y aplica la migración/funciones con las instrucciones de [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
4. Define los secretos de servidor mediante `supabase secrets set`; `SUPABASE_SERVICE_ROLE_KEY` nunca pertenece al navegador.
5. Antes de producción, prueba RLS con al menos dos familias independientes y roles de administrador/participante.

## Notificaciones y WhatsApp

Sin configuración externa, el canal `simulated` registra entregas ficticias y nunca envía mensajes. Para WhatsApp Cloud API y Web Push, sigue [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). WhatsApp requiere plantillas aprobadas, puede tener costo y no garantiza entrega simultánea.

Las notificaciones push son deliberadamente genéricas: no incluyen destinatarios secretos, nombres ni mensajes en la pantalla bloqueada.

## PWA

La app incorpora manifest, Service Worker, iconos PNG 192/512, icono maskable, Apple Touch Icon, prompt de actualización y caché exclusiva del app shell. No hay reglas de caché en runtime para llamadas Supabase ni recursos privados. Android, escritorio e iPhone permiten instalar desde el menú del navegador; iOS usa **Compartir → Agregar a inicio**.

## Seguridad y privacidad

Consulta [docs/SECURITY.md](docs/SECURITY.md). Las asignaciones nunca se seleccionan directamente por usuarios, los mensajes anónimos usan RPCs sanitizadas y broadcasts privados sin contenido, y los tokens de invitación se persisten únicamente como hash. RLS protege contra usuarios de aplicación, pero no contra personal con acceso privilegiado a la base de datos o infraestructura.
