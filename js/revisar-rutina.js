// =====================================================================
// revisar-rutina.js: revisa que js/rutina.js esté bien escrito.
//
// Lo usan:
//   - prueba-rutina.html: te enseña los errores en rojo.
//   - index.html (la app): si hay un error, NO abre la app y te avisa,
//     para que no se guarden datos raros. Deshaz el cambio y listo.
//
// Errores (rojo, hay que arreglarlos):
//   - rutina.js no cargó (falta una coma, comilla o llave)
//   - un id de ejercicio que no existe en el catálogo
//   - min mayor que max
//   - más de 4 series (la base solo acepta series 1 a 4)
//   - y otros detalles que romperían la app (ver abajo)
// Avisos (ámbar, solo para que sepas): ejercicios del catálogo sin usar.
// =====================================================================
(function () {
  const R = window.RUTINA;
  const errores = [];
  const avisos = [];
  const CARGAS = ['mancuerna', 'banda', 'corporal', 'tiempo'];
  // Nombres de sesión que acepta la base (supabase/02_dias.sql)
  const SESIONES_BASE = ['torso_a', 'piernas_a', 'torso_b', 'piernas_b'];
  const esEntero = n => Number.isInteger(n);

  function revisar() {
    if (!R) {
      errores.push('js/rutina.js no cargó. Casi siempre es un error de escritura: falta una coma, una comilla o una llave. ' +
        (window.__errorRutina ? 'El navegador dice: ' + window.__errorRutina : ''));
      return;
    }

    // 1) Catálogo de ejercicios
    for (const [id, e] of Object.entries(R.EJERCICIOS || {})) {
      if (!/^[a-z0-9_]+$/.test(id)) errores.push('Catálogo: el id "' + id + '" solo puede llevar minúsculas, números y guion bajo (sin acentos ni espacios).');
      if (!e || typeof e.nombre !== 'string' || !e.nombre.trim()) errores.push('Catálogo: "' + id + '" no tiene nombre.');
      if (!e || !CARGAS.includes(e.carga)) errores.push('Catálogo: "' + id + '" tiene carga "' + (e && e.carga) + '". Debe ser: ' + CARGAS.join(', ') + '.');
    }

    // 2) Sesiones
    const ids = Object.keys(R.DIAS || {});
    const orden = R.ORDEN_DIAS || [];
    for (const d of ids) {
      if (!SESIONES_BASE.includes(d)) errores.push('La sesión "' + d + '" no la acepta la base (solo ' + SESIONES_BASE.join(', ') + '). Para una sesión nueva hay que cambiar la base.');
      if (!orden.includes(d)) errores.push('La sesión "' + d + '" falta en ORDEN_DIAS.');
    }
    for (const d of orden) if (!R.DIAS[d]) errores.push('ORDEN_DIAS tiene "' + d + '", pero esa sesión no existe en DIAS.');
    if (R.diasValidos && !R.diasValidos(R.DIAS_INICIALES)) errores.push('DIAS_INICIALES debe tener un día distinto (0 a 6) para cada sesión.');

    const usados = new Set();
    for (const d of ids) {
      const dia = R.DIAS[d];
      const nombre = (dia && dia.nombre) || d;
      if (!dia || !dia.nombre || !dia.titulo) errores.push('Sesión "' + d + '": le falta nombre o titulo.');
      if (!dia || !Array.isArray(dia.rondas) || !dia.rondas.length) { errores.push(nombre + ': no tiene rondas.'); continue; }
      const enEsta = new Set();
      dia.rondas.forEach((ronda, i) => {
        for (const letra of ['A', 'B']) {
          const donde = nombre + ', ronda ' + (i + 1) + ', ejercicio ' + letra;
          const s = ronda && ronda[letra];
          if (!s) { errores.push(donde + ': falta el ejercicio.'); continue; }
          const quien = donde + ' (' + s.id + ')';
          if (!R.EJERCICIOS[s.id]) errores.push(donde + ': el id "' + s.id + '" no existe en el catálogo EJERCICIOS. Revisa que esté bien escrito.');
          if (enEsta.has(s.id)) errores.push(quien + ': ese ejercicio ya está en esta sesión. Cada ejercicio solo una vez por sesión.');
          enEsta.add(s.id);
          usados.add(s.id);
          if (!s.musculo) errores.push(quien + ': falta musculo.');
          if (!esEntero(s.series) || s.series < 1) errores.push(quien + ': series debe ser un número entero (1 a 4).');
          else if (s.series > 4) errores.push(quien + ': tiene ' + s.series + ' series. Máximo 4.');
          if (s.seriesMax !== undefined) {
            if (!esEntero(s.seriesMax)) errores.push(quien + ': seriesMax debe ser un número entero.');
            else if (s.seriesMax > 4) errores.push(quien + ': seriesMax es ' + s.seriesMax + '. Máximo 4.');
            else if (s.seriesMax < s.series) errores.push(quien + ': seriesMax (' + s.seriesMax + ') es menor que series (' + s.series + ').');
          }
          if (!esEntero(s.min) || !esEntero(s.max) || s.min < 0) errores.push(quien + ': min y max deben ser números enteros.');
          else if (s.min > s.max) errores.push(quien + ': min (' + s.min + ') es mayor que max (' + s.max + ').');
        }
      });
    }

    // 3) Tabla de pesos: de menor a mayor y sin repetir (así se calcula el siguiente peso)
    const pesos = R.PESOS || [];
    pesos.forEach((p, i) => {
      if (!p || typeof p.kg !== 'number' || !(p.kg > 0)) errores.push('PESOS, fila ' + (i + 1) + ': kg debe ser un número (ej. 7.5, con punto).');
      else if (i > 0 && pesos[i - 1] && typeof pesos[i - 1].kg === 'number' && !(p.kg > pesos[i - 1].kg)) errores.push('PESOS: ' + p.kg + ' kg está fuera de orden o repetido. Van de menor a mayor.');
      if (!p || typeof p.lado !== 'string' || !p.lado.trim()) errores.push('PESOS, fila ' + (i + 1) + ': falta "lado" (los discos por lado).');
    });

    // 4) Avisos
    for (const id of Object.keys(R.EJERCICIOS || {})) {
      if (!usados.has(id)) avisos.push('"' + id + '" está en el catálogo pero en ninguna sesión. Está bien si lo quitaste: déjalo para que su historial conserve el nombre.');
    }
  }

  try { revisar(); }
  catch (e) { errores.push('No se pudo revisar rutina.js: ' + e.message); }
  window.REVISION_RUTINA = { errores, avisos };

  // En la app: si hay errores, en lugar de la app sale este aviso
  const pantalla = document.getElementById('pantalla');
  if (pantalla && errores.length) {
    const caja = document.createElement('div');
    caja.className = 'tarjeta';
    caja.innerHTML = '<h1>La rutina tiene un error</h1>' +
      '<p class="error-ej">La app no se abre para no guardar datos raros. Tus datos están a salvo.</p>' +
      '<p>Deshaz el último cambio a <b>js/rutina.js</b> (MANUAL.md, "Deshacer un cambio") ' +
      'o arréglalo y revisa en <a href="prueba-rutina.html">prueba-rutina.html</a>.</p>';
    const lista = document.createElement('ul');
    lista.className = 'error-ej';
    for (const t of errores) { const li = document.createElement('li'); li.textContent = t; lista.append(li); }
    caja.append(lista);
    pantalla.replaceChildren(caja);
    const nav = document.querySelector('.nav');
    if (nav) nav.style.display = 'none'; // sin menú: no hay app que mostrar
  }
})();
