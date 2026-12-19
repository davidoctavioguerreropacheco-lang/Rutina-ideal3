# Manual para mantener el Tracker

Pasos cortos para cambiar la app tú solo. Si algo sale mal, ve a **Deshacer un cambio**.

- App: https://davidoctavioguerreropacheco-lang.github.io/Rutina-ideal3/
- Revisión de la rutina: https://davidoctavioguerreropacheco-lang.github.io/Rutina-ideal3/prueba-rutina.html
- Repositorio: https://github.com/davidoctavioguerreropacheco-lang/Rutina-ideal3

## Antes de cualquier cambio
1. En la app: **Ajustes → Exportar respaldo**. Guarda el .csv (en Drive, por ejemplo).
2. Que no tengas una sesión abierta y que Ajustes diga **0** en "Pendientes de subir".
3. Haz los cambios cuando no estés entrenando.

## Después de cualquier cambio
1. Abre **prueba-rutina.html**. Arriba debe salir en verde **"✓ js/rutina.js está bien"**.
   Si sale en rojo, lee el error, arréglalo o deshaz el cambio.
2. Sube el **?v=** de `index.html` (ver abajo).
3. Espera 1 o 2 minutos, cierra la app en el celular y ábrela otra vez.

## Lo que NO debes hacer
- No cambies un **id** que ya usaste (ej. `press_inclinado`). El historial va pegado al id.
- No borres ejercicios del catálogo `EJERCICIOS`, aunque ya no los uses. Así su historial conserva el nombre.
- Máximo **4 series** por ejercicio (la base no acepta más).
- No cambies los nombres de sesión (`torso_a`, `piernas_a`, `torso_b`, `piernas_b`).
- Nunca pongas la clave **secreta** de Supabase en `js/config.js`. Solo la publishable.
- No borres filas desde Supabase.

---

## Editar desde la web de GitHub
1. Entra al repositorio y abre el archivo (ej. `js` → `rutina.js`).
2. Toca el **lápiz** (Edit this file).
3. Haz tu cambio. Cuida comas, comillas `'` y llaves `{ }`.
4. Toca **Commit changes…**, escribe qué cambiaste (ej. "Curl martillo a 4 series") y confirma en **main**.
5. GitHub Pages publica solo en 1 o 2 minutos.

Desde el celular también se puede: abre github.com en el navegador y pide "versión de escritorio" si no ves el lápiz.

## Cambiar un ejercicio por otro
En `js/rutina.js`:
1. En `EJERCICIOS` agrega el nuevo con un id **nuevo** (minúsculas, sin acentos, sin espacios):
   ```js
   remo_con_barra: { nombre: 'Remo con barra', carga: 'mancuerna' },
   ```
   `carga` puede ser: `'mancuerna'` (kilos), `'banda'` (número de bandas), `'corporal'` (solo reps) o `'tiempo'` (segundos).
2. En `DIAS`, busca la sesión y la ronda, y cambia solo el `id` (y si quieres `musculo`, `series`, `min`, `max`):
   ```js
   B: { id: 'remo_con_barra', musculo: 'Espalda', series: 3, min: 10, max: 12 } },
   ```
3. **No borres** el ejercicio viejo de `EJERCICIOS`. Su historial sigue en Comparar e Historial, en "Ya no están en la rutina".
4. Haz los pasos de **Después de cualquier cambio**.

## Cambiar series o repeticiones
En `js/rutina.js`, dentro de `DIAS`, busca el ejercicio en su sesión:
```js
A: { id: 'curl_martillo', musculo: 'Braquial', series: 3, seriesMax: 4, min: 10, max: 12 },
```
- `series`: las que salen por defecto (1 a 4).
- `seriesMax`: (opcional) hasta cuántas deja agregar con "+ serie". Máximo 4. Si no lo quieres, bórralo junto con su coma.
- `min` y `max`: el rango de reps (en plancha, segundos). `min` no puede ser mayor que `max`.

Ojo: si el ejercicio está en dos sesiones, tiene una línea en cada una. Cambia las dos si quieres lo mismo en ambas.

## Agregar pesos
En `js/rutina.js`, en la lista `PESOS`, agrega una fila **en orden de menor a mayor**:
```js
{ kg: 22.5, lado: 'lo que pongas por lado' },
```
- `kg` con **punto**, sin comillas (`22.5`, no `'22,5'`).
- `lado` es el texto que sale en "Por lado:".
- La app usa esta lista para el menú de peso y para sugerir el siguiente peso.

## Subir el ?v= de index.html
Sirve para que el celular no use una copia vieja de los archivos.
1. Abre `index.html` y toca el lápiz.
2. Cambia **todos** los `?v=4` por `?v=5` (la próxima vez, de `5` a `6`, y así). Son 10: el comentario de arriba, el `.css` y los 8 `.js` de abajo.
3. Commit changes.

Tip: en la computadora usa Ctrl + F y busca `?v=` para encontrarlos todos.

## Deshacer un cambio
1. En GitHub abre el archivo que cambiaste y toca **History** (el ícono del reloj).
2. Toca el cambio más reciente. Verás en **rojo** lo que había antes y en **verde** lo que pusiste.
3. Abre el archivo con el lápiz, deja las líneas como estaban (lo rojo) y haz **Commit changes**.
4. Haz los pasos de **Después de cualquier cambio**.

Mientras rutina.js tenga un error, la app no abre y te dice cuál es. Tus datos no se pierden: siguen en Supabase.

## Reactivar Supabase
En el plan gratis, Supabase pausa el proyecto si no se usa en una semana. Si entrenas y usas la app, no pasa.
Si la app dice "No pude leer la base" por varios días:
1. Entra a supabase.com y abre tu proyecto.
2. Si dice que está **pausado**, toca el botón para restaurarlo (Restore) y espera unos minutos.
3. Abre la app y revisa que diga "✓ Todo guardado en línea".

Si lleva mucho tiempo pausado, puede que ya no se pueda restaurar. Por eso exporta tu respaldo seguido.

**Si perdiste el proyecto**, se arma de nuevo:
1. Crea un proyecto nuevo en Supabase.
2. En **SQL Editor** corre `supabase/01_tablas.sql` y después `supabase/02_dias.sql`.
3. Copia la **Project URL** y la clave **publishable** a `js/config.js` (nunca la secreta).
4. Sube el `?v=` de `index.html`.
5. En la app: **Ajustes → Restaurar respaldo** con tu último .csv.

## Respaldar y restaurar
- **Respaldar:** Ajustes → **Exportar respaldo**. Baja un .csv con todo (abre en Excel o Google Sheets). Hazlo cada semana y antes de cualquier cambio.
- **Restaurar:** Ajustes → **Restaurar respaldo** → elige el .csv.
  - Te dice cuántas sesiones y series faltan. Toca **Restaurar lo que falta**.
  - Solo agrega lo que falta: no borra ni cambia lo que ya está. Puedes usarlo varias veces sin duplicar.
  - Si una línea del archivo está mal, te dice cuál y la salta.

## Qué hay en cada archivo
- `js/rutina.js`: la rutina (ejercicios, series, rangos) y la tabla de pesos. **Es el que más vas a cambiar.**
- `js/revisar-rutina.js`: revisa que `rutina.js` esté bien escrito.
- `prueba-rutina.html`: muestra la rutina y los errores en rojo.
- `index.html`: la app. Aquí va el `?v=`.
- `js/config.js`: URL y clave pública de Supabase.
- `supabase/*.sql`: para crear la base (solo si armas un proyecto nuevo).
- Lo demás (`app.js`, `db.js`, `pantallas.js`, `progresion.js`, `restaurar.js`, `css/`) es el funcionamiento de la app. No necesitas tocarlo para cambiar la rutina.
