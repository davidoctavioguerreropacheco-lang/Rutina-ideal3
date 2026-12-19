// =====================================================================
// pantallas.js: Resumen de sesión, Comparar, Historial y Ajustes.
// Usa las herramientas de app.js (window.APP) cuando se abre cada pantalla.
// =====================================================================
(function () {
  const R = window.RUTINA;
  const DB = window.DB;
  const P = window.PROGRESION;
  const CLAVE_EJERCICIO = 'tracker.ejercicio.v1'; // último ejercicio que elegiste (comodidad)
  const CLAVE_RESPALDO = 'tracker.respaldo.v1';   // fecha del último respaldo (comodidad)
  const A = () => window.APP;

  // ---------------------------------------------------------------
  // Ayudantes de texto
  // ---------------------------------------------------------------
  // Datos "de catálogo" de un ejercicio (sin el rango del día).
  // Si el ejercicio YA NO está en la rutina, igual regresa algo para poder
  // mostrar su historial: el nombre del catálogo (o el id) y el tipo de carga
  // se adivina con lo que guardaste (segundos, kilos o bandas).
  function infoGeneral(id, series) {
    for (const d of R.ORDEN_DIAS) {
      const e = R.ejerciciosDeDia(d).find(x => x.id === id);
      if (e) return e;
    }
    const s = series || [];
    const catalogo = R.EJERCICIOS[id];
    let carga = catalogo ? catalogo.carga
      : s.some(x => x.seconds != null) ? 'tiempo'
      : s.some(x => x.weight_kg != null) ? 'mancuerna'
      : s.some(x => x.bands != null) ? 'banda'
      : 'corporal';
    return {
      id, carga,
      nombre: catalogo ? catalogo.nombre : nombreDeId(id),
      unidad: carga === 'tiempo' ? 's' : 'reps',
      fueraDeRutina: true,
    };
  }
  // 'remo_con_barra' -> 'Remo con barra'
  function nombreDeId(id) {
    const t = String(id).replace(/_/g, ' ');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function enRutina(id) { return ejerciciosUnicos().some(e => e.id === id); }
  const notaFuera = () => A().el('p', { class: 'sub mt' }, 'Este ejercicio ya no está en tu rutina. Aquí sigue todo su historial.');
  // En qué sesiones aparece: "Torso A y Torso B"
  function diasDe(id) {
    const dias = R.ORDEN_DIAS.filter(d => R.ejerciciosDeDia(d).some(x => x.id === id)).map(d => R.DIAS[d].nombre);
    return dias.join(' y ');
  }
  // Ejercicios en el orden de la rutina, sin repetir
  function ejerciciosUnicos() {
    const vistos = new Set();
    const lista = [];
    for (const d of R.ORDEN_DIAS) for (const e of R.ejerciciosDeDia(d)) {
      if (!vistos.has(e.id)) { vistos.add(e.id); lista.push(e); }
    }
    return lista;
  }

  const valor = (e, s) => (e.unidad === 's' ? s.seconds : s.reps);
  const mejor = (e, series) => Math.max(...series.map(s => valor(e, s) || 0));
  // "10-10-11" (o "40-45-50 s")
  function valores(e, series) {
    return series.map(s => valor(e, s)).join('-') + (e.unidad === 's' ? ' s' : '');
  }
  // Kilos o bandas con que se hizo (de la última serie)
  function carga(e, series) {
    const u = series[series.length - 1];
    if (!u) return null;
    if (e.carga === 'mancuerna' || e.carga === 'tiempo') {
      if (u.weight_kg != null) return { n: Number(u.weight_kg), texto: Number(u.weight_kg) + ' kg' };
    }
    if (e.carga === 'banda' || e.carga === 'tiempo') {
      if (u.bands != null) return { n: Number(u.bands), texto: A().plural(Number(u.bands), 'banda', 'bandas') };
    }
    return null;
  }
  // '2026-11-11' -> 'mié 11 nov' (corta, para la tabla)
  function fechaCorta(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    const partes = new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' })
      .formatToParts(new Date(Date.UTC(y, m - 1, d)));
    const v = t => (partes.find(x => x.type === t) || {}).value || '';
    return v('weekday').replace('.', '') + ' ' + v('day') + ' ' + v('month').replace('.', '');
  }
  function conSigno(n) { return n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0'; }

  // Selector de ejercicio (se acuerda del último que elegiste).
  // Abajo agrega un grupo "Ya no están en la rutina" con los que hiciste antes.
  function selectorEjercicio(alElegir) {
    const { el } = A();
    const guardado = DB.leerLocal(CLAVE_EJERCICIO, '');
    const sel = el('select', {
      class: 'selector', 'aria-label': 'Ejercicio',
      onchange: ev => { DB.escribirLocal(CLAVE_EJERCICIO, ev.target.value); alElegir(ev.target.value); },
    },
      el('option', { value: '' }, 'Elige un ejercicio…'),
      ejerciciosUnicos().map(e => el('option', { value: e.id, selected: e.id === guardado }, e.nombre + ' · ' + diasDe(e.id))));
    if (guardado && enRutina(guardado)) setTimeout(() => alElegir(guardado), 0);

    // Los que ya no están en la rutina se leen de la base (sin bloquear la pantalla)
    DB.ejerciciosHechos().then(ids => {
      const viejos = ids.filter(id => !enRutina(id))
        .map(id => infoGeneral(id))
        .sort((a, b) => a.nombre.localeCompare(b.nombre));
      if (!viejos.length || !sel.isConnected) return;
      sel.append(el('optgroup', { label: 'Ya no están en la rutina' },
        viejos.map(e => el('option', { value: e.id, selected: e.id === guardado }, e.nombre))));
      if (guardado && !enRutina(guardado) && viejos.some(e => e.id === guardado)) alElegir(guardado);
    }).catch(() => { /* sin conexión: solo salen los de la rutina */ });
    return sel;
  }

  // Traduce errores técnicos a algo entendible
  function mensajeError(err) {
    const m = (err && err.message) || '';
    if (!m || /fetch|network|Failed|Load failed|conexión/i.test(m)) return 'no hay conexión a internet';
    return m;
  }

  function cargando(texto) { return A().el('div', { class: 'tarjeta' }, A().el('span', { class: 'gris' }, texto || 'Cargando…')); }
  function sinConexion(err) {
    return A().el('div', { class: 'tarjeta' }, A().el('span', { class: 'error-ej' },
      'No pude leer la base: ' + mensajeError(err) + '. Revisa tu internet y vuelve a abrir esta pantalla.'));
  }

  // ---------------------------------------------------------------
  // 3. RESUMEN DE SESIÓN
  //   datos = { sesion, hoy: {id: [series]}, previa: {id: últimaVez|null|undefined}, desde }
  // ---------------------------------------------------------------
  function resumen(datos) {
    const { el, main, fechaBonita, plural, irA, pintarSync } = A();
    const { sesion, hoy, previa } = datos;
    const dia = R.DIAS[sesion.dia] || { nombre: A().nombreSesion(sesion.dia), titulo: '' };
    const lista = R.DIAS[sesion.dia] ? R.ejerciciosDeDia(sesion.dia) : [];
    let total = 0, hechas = 0, tocaSubir = 0;

    const filas = lista.map(e => {
      const s = hoy[e.id] || [];
      hechas += s.length;
      total += Math.max(e.series, ...s.map(x => x.set_number));
      const ant = previa[e.id];
      const partes = [el('div', { class: 'res-nombre' }, el('span', { class: 'gris' }, e.ronda + e.slot + ' '), e.nombre)];

      if (!s.length) {
        partes.push(el('div', { class: 'gris' }, 'No lo hiciste'));
      } else {
        let comparacion;
        if (ant === undefined) comparacion = valores(e, s) + ' (sin datos de la vez anterior)';
        else if (ant === null) comparacion = valores(e, s) + ' · primera vez';
        else comparacion = valores(e, s) + ' vs ' + valores(e, ant.series) + ': ' + conSigno(mejor(e, s) - mejor(e, ant.series));
        partes.push(el('div', { class: 'res-reps' }, comparacion));

        const c = carga(e, s);
        const cAnt = ant && carga(e, ant.series);
        if (c) partes.push(el('div', { class: 'gris' }, 'Con ' + c.texto + (cAnt && cAnt.n !== c.n ? ' (antes ' + cAnt.texto + ')' : '')));

        const aviso = P.avisoHoy(e, s.map(x => valor(e, x)), c && e.carga !== 'tiempo' ? c.n : null, s.length);
        if (aviso) {
          tocaSubir++;
          partes.push(el('div', { class: 'aviso chico' }, el('strong', {}, 'Toca subir'), aviso.texto));
        }
      }
      return el('div', { class: 'res-fila' }, partes);
    });

    // Ejercicios que hiciste en esa sesión pero que ya no están en su rutina
    const fuera = Object.keys(hoy).filter(id => hoy[id].length && !lista.some(e => e.id === id));
    for (const id of fuera) {
      const s = hoy[id];
      const e = infoGeneral(id, s);
      const ant = previa[id];
      hechas += s.length;
      total += s.length;
      const c = carga(e, s);
      filas.push(el('div', { class: 'res-fila' },
        el('div', { class: 'res-nombre' }, e.nombre),
        el('div', { class: 'gris' }, 'Ya no está en la rutina de esta sesión'),
        el('div', { class: 'res-reps' }, valores(e, s) + (ant ? ' vs ' + valores(e, ant.series) + ': ' + conSigno(mejor(e, s) - mejor(e, ant.series)) : '')),
        c ? el('div', { class: 'gris' }, 'Con ' + c.texto) : null));
    }

    main.replaceChildren(
      el('h1', {}, 'Resumen'),
      el('p', { class: 'sub' }, dia.nombre + ' · ' + fechaBonita(sesion.fecha) + (dia.titulo && dia.titulo !== dia.nombre ? ' · ' + dia.titulo : '')),
      el('div', { class: 'sync' }, ''),
      el('div', { class: 'tarjeta mt resumen-total' },
        el('div', { class: 'grande' }, hechas + ' de ' + total + ' series'),
        tocaSubir ? el('div', { class: 'ambar' }, plural(tocaSubir, 'ejercicio ya toca subir de peso', 'ejercicios ya tocan subir de peso')) : null),
      el('div', { class: 'tarjeta' }, filas),
      el('button', { type: 'button', class: 'btn', onclick: () => irA(datos.desde === 'historial' ? 'historial' : 'hoy') },
        datos.desde === 'historial' ? 'Volver al historial' : 'Listo'),
    );
    pintarSync();
  }

  // Resumen de una sesión vieja (desde Historial): se arma leyendo la base
  async function resumenDeSesion(sesion) {
    const { main, el } = A();
    main.replaceChildren(el('h1', {}, 'Resumen'), cargando());
    try {
      const datos = { sesion, hoy: {}, previa: {}, desde: 'historial' };
      // Los de la rutina + los que hiciste esa vez aunque ya no estén en la rutina
      const ids = new Set(R.DIAS[sesion.dia] ? R.ejerciciosDeDia(sesion.dia).map(e => e.id) : []);
      for (const f of await DB.seriesDeSesion(sesion.id)) if (f.done) ids.add(f.exercise_id);
      await Promise.all([...ids].map(async id => {
        const hist = await DB.historialEjercicio(id);
        const i = hist.findIndex(x => x.session_id === sesion.id);
        datos.hoy[id] = i >= 0 ? hist[i].series : [];
        datos.previa[id] = i >= 0 ? hist[i + 1] || null : null; // la anterior a ESA sesión
      }));
      resumen(datos);
    } catch (err) {
      main.replaceChildren(el('h1', {}, 'Resumen'), sinConexion(err));
    }
  }

  // ---------------------------------------------------------------
  // 4. COMPARAR (sesión por sesión)
  // ---------------------------------------------------------------
  function comparar() {
    const { el, main, pintarSync } = A();
    const caja = el('div', {});

    async function mostrar(id) {
      if (!id) { caja.replaceChildren(); return; }
      caja.replaceChildren(cargando());
      let hist;
      try { hist = await DB.historialEjercicio(id); } catch (err) { return caja.replaceChildren(sinConexion(err)); }
      if (!hist.length) return caja.replaceChildren(cargando('Todavía no has hecho este ejercicio.'));
      const e = infoGeneral(id, hist.flatMap(h => h.series));

      const encabezado = el('tr', {},
        el('th', {}, 'Fecha'), el('th', {}, e.carga === 'corporal' ? '' : 'Carga'),
        el('th', {}, e.unidad === 's' ? 'Segundos' : 'Reps'), el('th', { class: 'der' }, 'Cambio'));
      const filas = hist.map((h, i) => {
        const ant = hist[i + 1]; // la sesión anterior de ESTE ejercicio (sea el día que sea)
        const c = carga(e, h.series);
        const cAnt = ant && carga(e, ant.series);
        let cambio = '—';
        let notaCarga = null;
        if (ant) {
          cambio = conSigno(mejor(e, h.series) - mejor(e, ant.series));
          if (c && cAnt && c.n !== cAnt.n) notaCarga = el('small', {}, c.n > cAnt.n ? '↑ más carga' : '↓ menos carga');
        }
        return el('tr', {},
          el('td', { class: 'nowrap' }, fechaCorta(h.fecha)),
          el('td', { class: 'nowrap' }, c ? c.texto : ''),
          el('td', { class: 'reps' }, valores(e, h.series)),
          el('td', { class: 'der' }, cambio, notaCarga));
      });
      caja.replaceChildren(
        e.fueraDeRutina ? notaFuera() : null,
        el('p', { class: 'sub mt' }, 'La más reciente arriba. "Cambio" compara tu mejor serie contra la sesión anterior de este ejercicio.'),
        el('div', { class: 'tarjeta tabla-caja' }, el('table', { class: 'tabla' }, el('thead', {}, encabezado), el('tbody', {}, filas))));
    }

    main.replaceChildren(
      el('h1', {}, 'Comparar'),
      el('p', { class: 'sub' }, 'Sesión por sesión, por ejercicio.'),
      el('div', { class: 'sync' }, ''),
      el('label', { class: 'campo mt' }, el('span', {}, 'Ejercicio'), selectorEjercicio(mostrar)),
      caja);
    pintarSync();
  }

  // ---------------------------------------------------------------
  // 5. HISTORIAL
  // ---------------------------------------------------------------
  function historial() {
    const { el, main, pintarSync, fechaBonita } = A();
    const cajaSesiones = cargando();
    const cajaEjercicio = el('div', {});
    let cuantas = 10;

    async function pintarSesiones() {
      let lista;
      try { lista = await DB.sesiones(); }
      catch (err) { const x = sinConexion(err); x.id = 'caja-sesiones'; return main.querySelector('#caja-sesiones').replaceWith(x); }
      const nueva = el('div', { class: 'tarjeta' },
        lista.length ? null : el('span', { class: 'gris' }, 'Todavía no hay sesiones.'),
        lista.slice(0, cuantas).map(s => el('button', {
          type: 'button', class: 'fila-sesion', onclick: () => resumenDeSesion(s),
        },
          el('span', {}, A().nombreSesion(s.dia) + ' · ' + fechaBonita(s.fecha)),
          el('span', { class: s.terminada ? 'gris' : 'abierta' }, s.terminada ? 'Ver resumen ›' : 'Abierta ›'))),
        lista.length > cuantas ? el('button', {
          type: 'button', class: 'btn sec mt', onclick: () => { cuantas += 10; pintarSesiones(); },
        }, 'Ver más') : null);
      nueva.id = 'caja-sesiones';
      const vieja = main.querySelector('#caja-sesiones');
      if (vieja) vieja.replaceWith(nueva);
    }

    async function mostrarEjercicio(id) {
      if (!id) { cajaEjercicio.replaceChildren(); return; }
      cajaEjercicio.replaceChildren(cargando());
      let hist;
      try { hist = await DB.historialEjercicio(id); } catch (err) { return cajaEjercicio.replaceChildren(sinConexion(err)); }
      if (!hist.length) return cajaEjercicio.replaceChildren(cargando('Todavía no has hecho este ejercicio.'));
      const e = infoGeneral(id, hist.flatMap(h => h.series));

      // Cambios de peso (o de bandas), del más reciente al más viejo
      const cambios = [];
      const viejoAnuevo = [...hist].reverse();
      viejoAnuevo.forEach((h, i) => {
        const c = carga(e, h.series);
        const cAnt = i > 0 ? carga(e, viejoAnuevo[i - 1].series) : null;
        if (!c) return;
        if (i === 0) cambios.push(fechaBonita(h.fecha) + ': empezaste con ' + c.texto);
        else if (cAnt && cAnt.n !== c.n) cambios.push(fechaBonita(h.fecha) + ': ' + cAnt.texto.replace(/ (kg|bandas?)$/, '') + ' → ' + c.texto);
      });
      cambios.reverse();

      cajaEjercicio.replaceChildren(
        e.fueraDeRutina ? notaFuera() : null,
        el('h2', {}, e.carga === 'banda' ? 'Cambios de bandas' : 'Cambios de peso'),
        el('div', { class: 'tarjeta' },
          e.carga === 'corporal' ? el('span', { class: 'gris' }, 'Este ejercicio es con peso corporal: no lleva peso.')
            : cambios.length ? cambios.map(t => el('div', { class: 'linea-lista' }, t))
              : el('span', { class: 'gris' }, 'Sin peso registrado.')),
        el('h2', {}, 'Mejor serie de cada sesión'),
        el('div', { class: 'tarjeta' }, hist.map(h => {
          const c = carga(e, h.series);
          return el('div', { class: 'linea-lista' },
            el('span', {}, fechaBonita(h.fecha)),
            el('strong', {}, mejor(e, h.series) + (e.unidad === 's' ? ' s' : ' reps') + (c ? ' · ' + c.texto : '')));
        })));
    }

    cajaSesiones.id = 'caja-sesiones';
    main.replaceChildren(
      el('h1', {}, 'Historial'),
      el('div', { class: 'sync' }, ''),
      el('h2', {}, 'Sesiones'),
      cajaSesiones,
      el('h2', {}, 'Por ejercicio'),
      el('label', { class: 'campo' }, el('span', {}, 'Ejercicio'), selectorEjercicio(mostrarEjercicio)),
      cajaEjercicio);
    pintarSync();
    pintarSesiones();
  }

  // ---------------------------------------------------------------
  // AJUSTES: días de cada sesión, estado de conexión y respaldo
  // ---------------------------------------------------------------

  // Tarjeta "Días de entrenamiento": un selector de día por sesión
  function tarjetaDias() {
    const { el, toast } = A();
    let dias = DB.diasSemana();
    let tocado = false; // ya moviste algo: no lo pisa lo que llegue de la base
    const aviso = el('div', { class: 'error-ej', role: 'alert' }, '');
    const boton = el('button', { type: 'button', class: 'btn mt' }, 'Guardar días');
    const lista = el('div', {});

    // Regresa el texto del error, o '' si todo bien
    function revisar(elegidos) {
      for (const n of new Set(Object.values(elegidos))) {
        const conEseDia = R.ORDEN_DIAS.filter(d => elegidos[d] === n).map(d => R.DIAS[d].nombre);
        if (conEseDia.length > 1) {
          return 'El ' + R.NOMBRES_SEMANA[n].toLowerCase() + ' lo tienes en ' + conEseDia.join(' y ') +
            '. Cada día solo puede tener una sesión.';
        }
      }
      return '';
    }

    function leerSelectores() {
      const elegidos = {};
      lista.querySelectorAll('select').forEach(sel => { elegidos[sel.dataset.sesion] = Number(sel.value); });
      return elegidos;
    }

    function pintar() {
      // Lunes primero, domingo al final
      const semana = [1, 2, 3, 4, 5, 6, 0];
      lista.replaceChildren(...R.ORDEN_DIAS.map(d => el('label', { class: 'campo' },
        el('span', {}, R.DIAS[d].nombre),
        el('select', {
          class: 'selector', 'data-sesion': d,
          onchange: () => { tocado = true; const t = revisar(leerSelectores()); aviso.textContent = t; boton.disabled = !!t; },
        }, semana.map(n => el('option', { value: String(n), selected: dias[d] === n }, R.NOMBRES_SEMANA[n]))))));
      aviso.textContent = '';
      boton.disabled = false;
    }

    boton.addEventListener('click', () => {
      const elegidos = leerSelectores();
      const t = revisar(elegidos);
      if (t) { aviso.textContent = t; return; }
      DB.guardarDiasSemana(elegidos);
      dias = elegidos;
      tocado = false;
      toast('✓ Días guardados');
    });

    pintar();
    // Por si los cambiaste en otro dispositivo
    DB.cargarDiasSemana().then(cambio => {
      if (cambio && !tocado && lista.isConnected) { dias = DB.diasSemana(); pintar(); }
    }).catch(() => { /* sin internet: se queda la copia del teléfono */ });

    return el('div', { class: 'tarjeta' },
      el('div', { class: 'gris' }, '"Hoy" te sugiere la sesión según estos días. Igual puedes elegir cualquiera.'),
      el('div', { class: 'mt' }, lista),
      aviso,
      boton);
  }
  function pintarEstadoAjustes(est) {
    const con = document.getElementById('aj-conexion');
    if (!con) return;
    const sinRed = !est.enLinea || est.error === 'Sin conexión';
    con.textContent = sinRed ? 'Sin conexión' : 'En línea';
    con.className = sinRed ? 'rojo' : 'verde';
    document.getElementById('aj-pendientes').textContent = String(est.pendientes);
    const err = document.getElementById('aj-error');
    err.textContent = est.error && !sinRed ? 'Último error: ' + est.error : '';
  }
  DB.alCambiar(pintarEstadoAjustes);

  function csv(celdas) {
    return celdas.map(v => {
      const t = v === null || v === undefined ? '' : String(v);
      return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    }).join(',');
  }

  // Une sesiones y series en un solo archivo .csv (abre en Excel o Google Sheets)
  function armarCSV({ sessions, set_logs }) {
    const sesion = Object.fromEntries(sessions.map(s => [s.id, s]));
    const orden = id => { // orden de la rutina para que se lea bonito
      const i = ejerciciosUnicos().findIndex(e => e.id === id); return i < 0 ? 99 : i;
    };
    const lineas = [csv(['fecha', 'dia', 'sesion_terminada', 'ejercicio_id', 'ejercicio', 'serie', 'reps', 'segundos',
      'peso_kg', 'bandas', 'hecha', 'actualizado', 'session_id', 'sesion_creada'])];
    const conSeries = new Set(set_logs.map(f => f.session_id));
    const filas = set_logs.map(f => ({ s: sesion[f.session_id] || {}, f }))
      .concat(sessions.filter(s => !conSeries.has(s.id)).map(s => ({ s, f: null })));
    filas.sort((a, b) => (a.s.fecha || '').localeCompare(b.s.fecha || '') ||
      (a.s.creada_en || '').localeCompare(b.s.creada_en || '') ||
      (a.f ? orden(a.f.exercise_id) : -1) - (b.f ? orden(b.f.exercise_id) : -1) ||
      (a.f ? a.f.set_number : 0) - (b.f ? b.f.set_number : 0));
    for (const { s, f } of filas) {
      lineas.push(csv([s.fecha, s.dia, s.terminada ? 'si' : 'no',
        f && f.exercise_id, f ? infoGeneral(f.exercise_id).nombre : '',
        f && f.set_number, f && f.reps, f && f.seconds, f && f.weight_kg, f && f.bands,
        f ? (f.done ? 'si' : 'no') : '', f && f.updated_at, s.id, s.creada_en]));
    }
    return { texto: lineas.join('\r\n'), series: set_logs.length, sesiones: sessions.length };
  }

  async function exportar(boton, estado) {
    const { hoyISO, plural, el } = A();
    boton.disabled = true;
    estado.className = 'gris mt'; estado.textContent = 'Leyendo tus datos…';
    try {
      const datos = await DB.respaldo();
      const r = armarCSV(datos);
      const archivo = new Blob(['﻿' + r.texto], { type: 'text/csv;charset=utf-8' }); // ﻿ = acentos bien en Excel
      const enlace = el('a', { href: URL.createObjectURL(archivo), download: 'respaldo-tracker-' + hoyISO() + '.csv' });
      document.body.append(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
      DB.escribirLocal(CLAVE_RESPALDO, hoyISO());
      estado.className = 'verde mt';
      estado.textContent = '✓ Listo: ' + plural(r.sesiones, 'sesión', 'sesiones') + ' y ' + plural(r.series, 'serie', 'series') + '. Revisa tus descargas.';
    } catch (err) {
      estado.className = 'error-ej';
      estado.textContent = 'No se pudo exportar: ' + mensajeError(err) + '. Inténtalo con internet.';
    }
    boton.disabled = false;
  }

  // Tarjeta "Restaurar respaldo": eliges el .csv, te dice qué falta y lo agrega
  function tarjetaRestaurar() {
    const { el, plural } = A();
    const estado = el('div', { class: 'mt' }, '');
    const zonaBoton = el('div', {});
    const archivo = el('input', { type: 'file', accept: '.csv,text/csv', class: 'mt', 'aria-label': 'Archivo de respaldo' });

    // Pinta el mensaje (los null se saltan: replaceChildren escribiría "null")
    function mostrar(clase, ...contenido) { estado.className = clase + ' mt'; estado.replaceChildren(...contenido.filter(Boolean)); }

    archivo.addEventListener('change', async () => {
      zonaBoton.replaceChildren();
      const f = archivo.files[0];
      if (!f) return;
      mostrar('gris', 'Revisando el archivo…');
      const leido = window.RESTAURAR.leerCSV(await f.text());
      if (leido.error) return mostrar('error-ej', leido.error);

      let existentes;
      try { existentes = await DB.respaldo(); } // lo que ya está en la base
      catch (err) { return mostrar('error-ej', 'No pude leer la base: ' + mensajeError(err) + '. Inténtalo con internet.'); }

      const plan = window.RESTAURAR.armarPlan(leido.filas, existentes);
      const faltan = plan.sessions.length + plan.set_logs.length;
      const malas = plan.malas.length ? el('div', { class: 'error-ej' },
        plural(plan.malas.length, 'línea no se pudo leer', 'líneas no se pudieron leer') + ' y se saltan: ' +
        plan.malas.slice(0, 5).map(m => 'línea ' + m.linea + ' (' + m.motivo + ')').join('; ') +
        (plan.malas.length > 5 ? '…' : '')) : null;
      const resumen = el('div', {}, 'El archivo trae ' + plural(plan.totalSesiones, 'sesión', 'sesiones') + ' y ' +
        plural(plan.totalSeries, 'serie', 'series') + '.');

      if (!faltan) return mostrar('verde', resumen, el('div', {}, '✓ Ya está todo en la base. No hay nada que restaurar.'), malas);

      mostrar('', resumen,
        el('div', { class: 'ambar' }, 'Faltan en la base: ' + plural(plan.sessions.length, 'sesión', 'sesiones') + ' y ' +
          plural(plan.set_logs.length, 'serie', 'series') + '.' +
          (plan.totalSesiones + plan.totalSeries > faltan ? ' Lo demás ya está y no se toca.' : '')),
        malas);
      const boton = el('button', { type: 'button', class: 'btn mt' }, 'Restaurar lo que falta');
      boton.addEventListener('click', async () => {
        boton.disabled = true;
        boton.textContent = 'Restaurando…';
        try {
          await DB.restaurar(plan);
          zonaBoton.replaceChildren();
          mostrar('verde', '✓ Listo: se agregaron ' + plural(plan.sessions.length, 'sesión', 'sesiones') + ' y ' +
            plural(plan.set_logs.length, 'serie', 'series') + '.');
          archivo.value = '';
        } catch (err) {
          boton.disabled = false;
          boton.textContent = 'Restaurar lo que falta';
          mostrar('error-ej', 'No se pudo restaurar: ' + mensajeError(err) + '. No se borró nada; puedes intentarlo otra vez.');
        }
      });
      zonaBoton.replaceChildren(boton);
    });

    return el('div', { class: 'tarjeta' },
      el('div', {}, 'Elige un archivo .csv que hayas exportado. Solo agrega lo que falte: no borra ni cambia lo que ya está.'),
      archivo, estado, zonaBoton);
  }

  function ajustes() {
    const { el, main, fechaBonita, pintarSync } = A();
    const ultimo = DB.leerLocal(CLAVE_RESPALDO, null);
    const estadoRespaldo = el('div', { class: 'gris mt' }, ultimo ? 'Último respaldo desde este teléfono: ' + fechaBonita(ultimo) : '');
    const botonRespaldo = el('button', { type: 'button', class: 'btn mt' }, 'Exportar respaldo');
    botonRespaldo.addEventListener('click', () => exportar(botonRespaldo, estadoRespaldo));

    main.replaceChildren(
      el('h1', {}, 'Ajustes'),
      el('div', { class: 'sync' }, ''),
      el('h2', {}, 'Días de entrenamiento'),
      tarjetaDias(),
      el('h2', {}, 'Conexión'),
      el('div', { class: 'tarjeta' },
        el('div', { class: 'linea-lista' }, el('span', {}, 'Estado'), el('strong', { id: 'aj-conexion' }, '')),
        el('div', { class: 'linea-lista' }, el('span', {}, 'Pendientes de subir'), el('strong', { id: 'aj-pendientes' }, '0')),
        el('div', { id: 'aj-error', class: 'error-ej' }, ''),
        el('button', { type: 'button', class: 'btn sec mt', onclick: () => DB.enviar() }, 'Reintentar ahora')),
      el('h2', {}, 'Respaldo'),
      el('div', { class: 'tarjeta' },
        el('div', {}, 'Descarga todas tus sesiones y series en un archivo .csv que abre Excel o Google Sheets.'),
        botonRespaldo,
        estadoRespaldo),
      el('h2', {}, 'Restaurar respaldo'),
      tarjetaRestaurar());
    pintarSync();
    pintarEstadoAjustes(DB.estado());
  }

  window.PANTALLAS = { resumen, comparar, historial, ajustes, _armarCSV: armarCSV };
})();
