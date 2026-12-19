// =====================================================================
// restaurar.js: lee el .csv que exporta la app ("Exportar respaldo")
// y arma la lista de lo que FALTA en la base.
//
// Reglas:
//   - Nunca borra ni cambia lo que ya está en la base: solo agrega lo
//     que falta. Por eso puedes restaurar el mismo archivo dos veces
//     sin duplicar nada.
//   - Acepta respaldos viejos (con días 'miercoles', 'jueves'...).
//   - Si una fila viene mal, se salta y te dice en qué línea.
// =====================================================================
(function () {
  const R = window.RUTINA;

  // Columnas que debe traer el archivo (las demás son opcionales)
  const NECESARIAS = ['fecha', 'dia', 'sesion_terminada', 'ejercicio_id', 'serie',
    'reps', 'segundos', 'peso_kg', 'bandas', 'hecha', 'session_id'];

  // ---------------------------------------------------------------
  // 1) Texto del .csv -> lista de filas { columna: valor }
  // ---------------------------------------------------------------
  // Separa el texto en celdas. Entiende comillas ("a, b") y saltos de línea \r\n.
  function partirCSV(texto, sep) {
    const filas = [];
    let fila = [], campo = '', entreComillas = false;
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (entreComillas) {
        if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
        else if (c === '"') entreComillas = false;
        else campo += c;
      } else if (c === '"') entreComillas = true;
      else if (c === sep) { fila.push(campo); campo = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && texto[i + 1] === '\n') i++;
        fila.push(campo); filas.push(fila); fila = []; campo = '';
      } else campo += c;
    }
    if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
    return filas.filter(f => f.some(x => x.trim() !== '')); // sin líneas vacías
  }

  // Devuelve { filas: [{fecha, dia, ..., linea}], error }
  function leerCSV(texto) {
    texto = String(texto || '').replace(/^\ufeff/, ''); // quita la marca BOM que pone la app
    const primera = texto.split(/\r?\n/)[0] || '';
    // Si lo abriste y guardaste en Excel en español, puede venir con ";"
    const sep = primera.includes(';') && !primera.includes(',') ? ';' : ',';
    const tabla = partirCSV(texto, sep);
    if (!tabla.length) return { filas: [], error: 'El archivo está vacío.' };

    const encabezado = tabla[0].map(t => t.trim().toLowerCase());
    const faltan = NECESARIAS.filter(c => !encabezado.includes(c));
    if (faltan.length) {
      return { filas: [], error: 'Este archivo no parece un respaldo de la app (le falta: ' + faltan.join(', ') + ').' };
    }
    const filas = tabla.slice(1).map((celdas, i) => {
      const f = { linea: i + 2 }; // +2: la línea 1 es el encabezado
      encabezado.forEach((col, j) => { f[col] = (celdas[j] || '').trim(); });
      return f;
    });
    return { filas, error: null };
  }

  // ---------------------------------------------------------------
  // 2) Revisar cada fila y convertirla a filas de la base
  // ---------------------------------------------------------------
  const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

  // '' -> null; '7,5' o '7.5' -> 7.5; texto raro -> NaN
  function numero(t) {
    if (t === '' || t === undefined) return null;
    const n = Number(String(t).replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
  }
  function entero(t, min, max) {
    const n = numero(t);
    if (n === null) return null;
    return Number.isInteger(n) && n >= min && n <= max ? n : NaN;
  }
  const siNo = t => String(t).toLowerCase() === 'si' || String(t).toLowerCase() === 'sí';

  // Una sesión del archivo -> fila de "sessions" (o el motivo por el que está mal)
  function sesionDe(f) {
    if (!ES_UUID.test(f.session_id)) return { motivo: 'session_id no válido' };
    if (!ES_FECHA.test(f.fecha)) return { motivo: 'fecha no válida (' + f.fecha + ')' };
    const dia = R.normalizarDia(f.dia);
    if (!R.DIAS[dia]) return { motivo: 'sesión desconocida (' + f.dia + ')' };
    return {
      fila: {
        id: f.session_id.toLowerCase(), fecha: f.fecha, dia, terminada: siNo(f.sesion_terminada),
        // Se conserva la hora original para que el orden no cambie
        creada_en: f.sesion_creada || f.fecha + 'T12:00:00Z',
      },
    };
  }

  // Una serie del archivo -> fila de "set_logs" (o el motivo por el que está mal)
  function serieDe(f, sesion) {
    if (!/^[a-z0-9_]+$/.test(f.ejercicio_id)) return { motivo: 'ejercicio_id no válido (' + f.ejercicio_id + ')' };
    const fila = {
      session_id: sesion.id,
      exercise_id: f.ejercicio_id,
      set_number: entero(f.serie, 1, 4),
      reps: entero(f.reps, 0, 999),
      seconds: entero(f.segundos, 0, 999),
      weight_kg: numero(f.peso_kg),
      bands: entero(f.bandas, 1, 6),
      done: siNo(f.hecha),
      updated_at: f.actualizado || sesion.creada_en,
    };
    if (fila.set_number === null || Number.isNaN(fila.set_number)) return { motivo: 'número de serie no válido (' + f.serie + ')' };
    if (Number.isNaN(fila.reps)) return { motivo: 'reps no válidas (' + f.reps + ')' };
    if (Number.isNaN(fila.seconds)) return { motivo: 'segundos no válidos (' + f.segundos + ')' };
    if (Number.isNaN(fila.weight_kg) || fila.weight_kg < 0 || fila.weight_kg >= 1000) return { motivo: 'peso no válido (' + f.peso_kg + ')' };
    if (Number.isNaN(fila.bands)) return { motivo: 'bandas no válidas (' + f.bandas + ')' };
    return { fila };
  }

  // ---------------------------------------------------------------
  // 3) Comparar contra lo que ya está en la base
  //    archivo    = resultado de leerCSV()
  //    existentes = DB.respaldo()  ->  { sessions, set_logs }
  // ---------------------------------------------------------------
  function armarPlan(filas, existentes) {
    const yaSesiones = new Set(existentes.sessions.map(s => s.id));
    const yaSeries = new Set(existentes.set_logs.map(s => s.session_id + '|' + s.exercise_id + '|' + s.set_number));
    const plan = {
      sessions: [], set_logs: [],           // lo que falta y se va a agregar
      totalSesiones: 0, totalSeries: 0,     // lo que trae el archivo
      malas: [],                            // [{ linea, motivo }]
    };
    const sesiones = {};  // id -> fila (para no repetir)
    const series = {};    // llave -> fila

    for (const f of filas) {
      const s = sesionDe(f);
      if (s.motivo) { plan.malas.push({ linea: f.linea, motivo: s.motivo }); continue; }
      sesiones[s.fila.id] ||= s.fila;
      if (!f.ejercicio_id) continue; // sesión sin series (también se restaura)
      const r = serieDe(f, sesiones[s.fila.id]);
      if (r.motivo) { plan.malas.push({ linea: f.linea, motivo: r.motivo }); continue; }
      series[r.fila.session_id + '|' + r.fila.exercise_id + '|' + r.fila.set_number] = r.fila;
    }

    plan.totalSesiones = Object.keys(sesiones).length;
    plan.totalSeries = Object.keys(series).length;
    plan.sessions = Object.values(sesiones).filter(s => !yaSesiones.has(s.id));
    plan.set_logs = Object.entries(series).filter(([llave]) => !yaSeries.has(llave)).map(([, fila]) => fila);
    return plan;
  }

  window.RESTAURAR = { leerCSV, armarPlan };
})();
