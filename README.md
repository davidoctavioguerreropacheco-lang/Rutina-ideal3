# Tracker de Entrenamiento

Página web para celular que guarda cada serie de la rutina en Supabase.

## Estructura
- `supabase/01_tablas.sql` — crea las tablas `sessions` y `set_logs`, permisos y políticas. Se pega en el SQL Editor de Supabase.
- `supabase/02_dias.sql` — pasa las sesiones a torso_a, piernas_a, torso_b y piernas_b (acepta también los nombres viejos) y crea la tabla `ajustes` con los días de cada sesión. Se corre después de 01. Se puede correr varias veces.
- `js/config.js` — URL del proyecto y clave **pública** (publishable/anon). Nunca la secret/service_role.
- `js/rutina.js` — la rutina fija (4 sesiones, ejercicios, series, rangos, tipo de carga) y la tabla de pesos y discos. Se cambia aquí, no en la base. El día de la semana de cada sesión se elige en Ajustes.
- `prueba-rutina.html` — muestra la rutina y avisa en rojo si `js/rutina.js` tiene un error.
- `js/revisar-rutina.js` — la revisión de `rutina.js` (la usan `prueba-rutina.html` y la app).
- `MANUAL.md` — cómo cambiar la rutina, respaldar, restaurar y deshacer cambios tú solo.
- `index.html` — la app. Pantallas Hoy y Sesión del día.
- `css/estilos.css` — colores y tamaños (oscuro, una columna, botones de 48 px o más).
- `js/progresion.js` — regla de progresión: meta de hoy, aviso de subir de peso, siguiente peso y discos por lado.
- `js/db.js` — conexión a Supabase y guardado seguro con cola (Guardado / Pendiente).
- `js/app.js` — pantallas Hoy y Sesión.
- `manifest.webmanifest` e `img/` — nombre e ícono para "Agregar a pantalla de inicio".
- `js/pantallas.js` — Resumen de sesión, Comparar, Historial y Ajustes (días, respaldo y restaurar).
- `js/restaurar.js` — lee el .csv del respaldo y calcula qué falta en la base (nunca borra ni cambia lo que ya está).

## Avance
- [x] Etapa 1: base de datos (probada por David en Chrome y Edge, 13 nov 2026)
- [x] Etapa 2: rutina fija (revisada por David)
- [x] Etapa 3: sesión del día (probada por David)
- [x] Etapa 4: progresión (probada por David)
- [x] Etapa 5: comparar, historial, resumen y ajustes (probada por David)
- [x] Etapa 6: publicada en GitHub Pages y probada por David desde su celular

## Mantenimiento
- [x] Etapa 1: sesiones por nombre (Torso A, Piernas A, Torso B, Piernas B) y días elegibles en Ajustes (probada por David)
- [x] Etapa 2: que no se pierda nada (ejercicios viejos y restaurar respaldo) (probada por David)
- [ ] Etapa 3: validación de rutina.js y MANUAL.md
