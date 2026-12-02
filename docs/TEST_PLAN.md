# Plan de pruebas

## Automatizadas actualmente

- Sorteo con 2, 3 y 5 participantes.
- Sin autoasignación ni destinatario duplicado.
- Restricción dirigida e imposibilidad con dos participantes bloqueados.
- Validación de deseos, URLs, presupuestos, consentimiento e input de mensajes.

## Requeridas al configurar Supabase

1. Ejecutar migración en una base vacía y crear dos familias con distintos usuarios.
2. Verificar que un participante no puede leer perfiles/miembros de la otra familia.
3. Intentar `select` directo de `assignments`, `anonymous_threads`, `anonymous_messages`, `notification_jobs` y `audit_logs` con un JWT de usuario: debe fallar o devolver cero filas.
4. Probar dos llamadas concurrentes a `draw-exchange`: una debe completarse y la otra rechazar duplicado/bloqueo.
5. Probar sorteo par, impar, restricciones factibles e imposibles; revisar que no hay coincidencias propias ni receptores duplicados.
6. Confirmar que el administrador no obtiene asignaciones ajenas con PostgREST ni el frontend.
7. Probar que el chat devuelve sólo `Tú`/`Santa secreto`, limita frecuencia y que el broadcast no lleva contenido ni IDs personales.
8. Verificar expiración/revocación/consumo único de invitación y recuperación mediante enlace seguro.
9. Verificar trabajo de notificación: idempotencia, ocho reintentos, error de proveedor y contenido Push genérico.
10. Instalar en Chrome Android/desktop y Safari iOS; verificar actualización y app shell offline.

## Matriz manual UI

- 320 px, 375 px, 768 px y escritorio; navegación inferior, modales y formularios no deben desbordarse.
- Navegación por teclado, foco visible, etiquetas de controles y lector de pantalla.
- `prefers-reduced-motion: reduce`: no debe conservar animaciones significativas.
