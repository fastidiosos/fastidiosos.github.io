// Tablero de visitas: cuántas veces se abrió cada página del menú.
// Usa las secciones de js/comun.js y el contador propio en Cloudflare (apiVisitas).

const formato = new Intl.NumberFormat("es-BO");

async function leerVisitas() {
    if (!apiVisitas) return null;
    try {
        const respuesta = await fetch(`${apiVisitas}/visitas`, { cache: "no-store" });
        if (!respuesta.ok) return null;
        return await respuesta.json();
    } catch {
        return null;
    }
}

// ---------- Gráfico de visitas por día ----------

const SVG = "http://www.w3.org/2000/svg";
const diasCortos = new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short", timeZone: "UTC" });
const diasLargos = new Intl.DateTimeFormat("es-BO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

function svg(etiqueta, atributos = {}) {
    const nodo = document.createElementNS(SVG, etiqueta);
    for (const [clave, valor] of Object.entries(atributos)) nodo.setAttribute(clave, valor);
    return nodo;
}

const sumarDias = (dia, n) => new Date(Date.parse(`${dia}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

// Días seguidos, del primero con visitas hasta hoy (al menos 7 y como mucho 30), con cero donde no hubo
function serieDiaria(dias, hoy) {
    const porDia = new Map(dias.map((d) => [d.dia, d]));
    const primero = dias[0]?.dia ?? hoy;
    let inicio = sumarDias(hoy, -29);
    if (primero > inicio) inicio = primero;
    if (inicio > sumarDias(hoy, -6)) inicio = sumarDias(hoy, -6);

    const serie = [];
    for (let dia = inicio; dia <= hoy; dia = sumarDias(dia, 1)) {
        const datos = porDia.get(dia);
        serie.push({ dia, visitas: datos?.visitas ?? 0, personas: datos?.personas ?? 0 });
    }
    return serie;
}

// Tope del eje: el doble de un paso "redondo" (5, 10, 15, 20, 30, 40, 50...), así la línea del medio también es redonda
function topeEje(maximo) {
    const mitad = Math.max(maximo / 2, 2);
    const base = 10 ** Math.floor(Math.log10(mitad));
    const pasos = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * base).filter(Number.isInteger);
    return 2 * (pasos.find((paso) => paso >= mitad) ?? 10 * base);
}

// Gráfico de barras verticales. Cada punto de la serie trae: visitas, eje (texto bajo la barra o ""),
// descripcion (para el aviso y lectores de pantalla) y resaltar (true en la barra de hoy o de esta hora).
function crearBarras({ serie, titulo, subtitulo, aria, anchoDisponible, alto = 220, clase = "", tabla }) {
    // El dibujo usa el ancho real de la pantalla, así las letras no se achican en el celular
    const ancho = Math.round(Math.min(Math.max(anchoDisponible || 640, 300), 760));
    const margen = { arriba: 24, derecha: 8, abajo: 28, izquierda: 36 };
    const anchoPlot = ancho - margen.izquierda - margen.derecha;
    const altoPlot = alto - margen.arriba - margen.abajo;
    const tope = topeEje(Math.max(...serie.map((d) => d.visitas)));
    const banda = anchoPlot / serie.length;
    const grosor = Math.min(24, banda - 2);
    const y = (valor) => margen.arriba + altoPlot - (valor / tope) * altoPlot;

    const figura = crear("figure", `grafico-dias ${clase}`.trim());
    const leyenda = crear("figcaption", "grafico-titulo", titulo);
    leyenda.append(crear("span", "grafico-subtitulo", subtitulo));

    const lienzo = svg("svg", { viewBox: `0 0 ${ancho} ${alto}`, role: "img", "aria-label": aria });

    // Líneas guía y números del eje
    for (const valor of [0, tope / 2, tope]) {
        lienzo.append(svg("line", { class: "grafico-guia", x1: margen.izquierda, x2: ancho - margen.derecha, y1: y(valor), y2: y(valor) }));
        const texto = svg("text", { class: "grafico-eje", x: margen.izquierda - 8, y: y(valor) + 4, "text-anchor": "end" });
        texto.textContent = formato.format(valor);
        lienzo.append(texto);
    }

    const mayor = serie.reduce((a, b) => (b.visitas > a.visitas ? b : a), serie[0]);
    const aviso = crear("div", "grafico-aviso");
    aviso.hidden = true;

    serie.forEach((d, i) => {
        const centro = margen.izquierda + banda * i + banda / 2;
        const grupo = svg("g", { class: d.resaltar ? "grafico-dia hoy" : "grafico-dia", tabindex: "0" });
        grupo.setAttribute("aria-label", d.descripcion);

        // Zona invisible más grande que la barra, para el mouse y el dedo
        grupo.append(svg("rect", { class: "grafico-zona", x: centro - banda / 2, y: margen.arriba, width: banda, height: altoPlot }));

        if (d.visitas > 0) {
            const alturaBarra = Math.max(2, altoPlot - (y(d.visitas) - margen.arriba));
            const x0 = centro - grosor / 2;
            const yTope = margen.arriba + altoPlot - alturaBarra;
            const r = Math.min(4, grosor / 2, alturaBarra);
            // Barra con la punta redondeada y la base recta
            grupo.append(svg("path", {
                class: "grafico-barra",
                d: `M${x0},${margen.arriba + altoPlot} V${yTope + r} Q${x0},${yTope} ${x0 + r},${yTope} H${x0 + grosor - r} Q${x0 + grosor},${yTope} ${x0 + grosor},${yTope + r} V${margen.arriba + altoPlot} Z`,
            }));
        }

        // Número solo en la barra más alta
        if (d === mayor && d.visitas > 0) {
            const valor = svg("text", { class: "grafico-valor", x: centro, y: y(d.visitas) - 6, "text-anchor": "middle" });
            valor.textContent = formato.format(d.visitas);
            grupo.append(valor);
        }

        if (d.eje) {
            const texto = svg("text", { class: "grafico-eje", x: centro, y: alto - 8, "text-anchor": "middle" });
            texto.textContent = d.eje;
            grupo.append(texto);
        }

        const mostrar = () => {
            aviso.textContent = d.descripcion.charAt(0).toUpperCase() + d.descripcion.slice(1);
            aviso.hidden = false;
            const caja = lienzo.getBoundingClientRect();
            const izquierda = (centro / ancho) * caja.width;
            aviso.style.left = `${Math.min(Math.max(izquierda, 90), caja.width - 90)}px`;
            aviso.style.top = `${(y(d.visitas) / alto) * caja.height}px`;
            grupo.classList.add("activo");
        };
        const ocultar = () => {
            aviso.hidden = true;
            grupo.classList.remove("activo");
        };
        grupo.addEventListener("pointerenter", mostrar);
        grupo.addEventListener("pointerleave", ocultar);
        grupo.addEventListener("focus", mostrar);
        grupo.addEventListener("blur", ocultar);
        lienzo.append(grupo);
    });

    lienzo.append(svg("line", { class: "grafico-base", x1: margen.izquierda, x2: ancho - margen.derecha, y1: margen.arriba + altoPlot, y2: margen.arriba + altoPlot }));

    const marco = crear("div", "grafico-marco");
    marco.append(lienzo, aviso);

    // Los mismos datos en una tabla, para quien no puede ver el gráfico
    const detalles = crear("details", "grafico-tabla");
    detalles.append(crear("summary", "", tabla.resumen));
    const cuadro = crear("table");
    const cabecera = crear("tr");
    for (const columna of tabla.columnas) cabecera.append(crear("th", "", columna));
    cuadro.append(cabecera);
    for (const celdas of tabla.filas) {
        const fila = crear("tr");
        for (const celda of celdas) fila.append(crear("td", "", celda));
        cuadro.append(fila);
    }
    detalles.append(cuadro);

    figura.append(leyenda, marco, detalles);
    return figura;
}

const plural = (n, uno, varios) => `${formato.format(n)} ${n === 1 ? uno : varios}`;

function crearGrafico(dias, hoy, anchoDisponible) {
    const datos = serieDiaria(dias, hoy);
    // Etiquetas de fecha: como mucho 6, repartidas, siempre con hoy
    const cada = Math.ceil(datos.length / (anchoDisponible < 450 ? 4 : 6));
    const serie = datos.map((d, i) => ({
        visitas: d.visitas,
        resaltar: d.dia === hoy,
        eje: (datos.length - 1 - i) % cada === 0 ? (d.dia === hoy ? "Hoy" : diasCortos.format(new Date(`${d.dia}T00:00:00Z`))) : "",
        descripcion: `${diasLargos.format(new Date(`${d.dia}T00:00:00Z`))}: ${plural(d.visitas, "visita", "visitas")}, ${plural(d.personas, "persona", "personas")}`,
    }));
    return crearBarras({
        serie,
        titulo: "Visitas por día",
        subtitulo: `Últimos ${datos.length} días, todas las páginas`,
        aria: `Gráfico de barras: visitas por día durante los últimos ${datos.length} días`,
        anchoDisponible,
        tabla: {
            resumen: "Ver los números de cada día",
            columnas: ["Día", "Visitas", "Personas"],
            filas: [...datos].reverse().map((d) => [diasCortos.format(new Date(`${d.dia}T00:00:00Z`)), formato.format(d.visitas), formato.format(d.personas)]),
        },
    });
}

// ---------- Más reportes (últimos 30 días) ----------

const nombresPaises = new Intl.DisplayNames(["es"], { type: "region" });

function nombrePais(codigo) {
    if (!/^[A-Z]{2}$/.test(codigo || "") || codigo === "XX") return "Desconocido";
    try {
        return nombresPaises.of(codigo) ?? codigo;
    } catch {
        return codigo;
    }
}

// Bandera a partir del código del país (BO → 🇧🇴)
function bandera(codigo) {
    if (!/^[A-Z]{2}$/.test(codigo || "") || codigo === "XX") return "";
    return String.fromCodePoint(...[...codigo].map((letra) => 0x1f1e6 + letra.charCodeAt(0) - 65));
}

function nombreCiudad(valor) {
    const [ciudad, pais] = String(valor).split("|");
    if (!pais) return ciudad;
    return `${bandera(pais)} ${ciudad}${pais === "BO" ? "" : `, ${nombrePais(pais)}`}`.trim();
}

const iconos = {
    Celular: "📱", Computadora: "💻", Tablet: "📟",
    Facebook: "📘", Instagram: "📸", WhatsApp: "💬", Google: "🔎", Directo: "🔗", TikTok: "🎵", YouTube: "▶️",
};

// Tarjeta con barras horizontales: las 6 primeras y el resto junto en "Otros"
function crearReporte(titulo, subtitulo, filas, nombrar = (v) => v) {
    const tarjeta = crear("section", "reporte");
    tarjeta.append(crear("h3", "reporte-titulo", titulo));
    if (subtitulo) tarjeta.append(crear("p", "reporte-subtitulo", subtitulo));

    const total = filas.reduce((suma, f) => suma + f.visitas, 0);
    if (!total) {
        tarjeta.append(crear("p", "reporte-vacio", "Todavía sin datos."));
        return tarjeta;
    }

    let mostradas = filas.slice(0, 6);
    const resto = filas.slice(6).reduce((suma, f) => suma + f.visitas, 0);
    mostradas = mostradas.map((f) => ({ nombre: nombrar(f.valor), visitas: f.visitas }));
    if (resto) mostradas.push({ nombre: "Otros", visitas: resto });
    const maximo = Math.max(...mostradas.map((f) => f.visitas));

    const lista = crear("ol", "reporte-lista");
    for (const fila of mostradas) {
        const porcentaje = Math.round((fila.visitas / total) * 100);
        const item = crear("li", "reporte-fila");
        const icono = iconos[fila.nombre];
        item.append(
            crear("span", "reporte-nombre", icono ? `${icono} ${fila.nombre}` : fila.nombre),
            crear("span", "reporte-numero", `${formato.format(fila.visitas)} · ${porcentaje}%`)
        );
        const barra = crear("span", "reporte-barra");
        const relleno = crear("span");
        relleno.style.width = `${(fila.visitas / maximo) * 100}%`;
        barra.append(relleno);
        item.append(barra);
        item.setAttribute("aria-label", `${fila.nombre}: ${plural(fila.visitas, "visita", "visitas")}, ${porcentaje}%`);
        lista.append(item);
    }
    tarjeta.append(lista);
    return tarjeta;
}

function crearGraficoHoras(horas, anchoDisponible) {
    const porHora = new Map(horas.map((h) => [Number(h.valor), h.visitas]));
    const ahora = new Date(Date.now() - 4 * 3600000).getUTCHours();
    const rango = (h) => `de ${String(h).padStart(2, "0")}:00 a ${String(h).padStart(2, "0")}:59`;
    const serie = Array.from({ length: 24 }, (_, h) => ({
        visitas: porHora.get(h) ?? 0,
        resaltar: h === ahora,
        eje: h % (anchoDisponible < 450 ? 6 : 3) === 0 ? `${h} h` : "",
        descripcion: `${rango(h)}: ${plural(porHora.get(h) ?? 0, "visita", "visitas")}`,
    }));
    return crearBarras({
        serie,
        titulo: "Horas del día",
        subtitulo: "A qué hora entran (hora de Bolivia), últimos 30 días",
        aria: "Gráfico de barras: visitas según la hora del día",
        anchoDisponible,
        alto: 200,
        clase: "grafico-horas",
        tabla: {
            resumen: "Ver los números de cada hora",
            columnas: ["Hora", "Visitas"],
            filas: serie.filter((d) => d.visitas).map((d, i) => [rango(serie.indexOf(d)), formato.format(d.visitas)]),
        },
    });
}

function crearReportes(reportes, anchoDisponible) {
    const seccion = crear("section", "reportes");
    seccion.append(crear("h2", "reportes-titulo", "Más reportes"));
    seccion.append(crear("p", "reportes-subtitulo", "Últimos 30 días, todas las páginas. Son totales: no se guarda quién es cada persona."));

    const sinDatos = Object.values(reportes).every((filas) => !filas?.length);
    if (sinDatos) {
        seccion.append(crear("p", "reporte-vacio", "Los reportes se empiezan a llenar con las próximas visitas."));
        return seccion;
    }

    // "De dónde llegan" cuenta solo las entradas al sitio, no los pasos de una página a otra
    const origen = reportes.origen ?? [];
    const internas = origen.find((f) => f.valor === "Dentro del sitio")?.visitas ?? 0;
    const entradas = origen.filter((f) => f.valor !== "Dentro del sitio");

    const rejilla = crear("div", "reportes-rejilla");
    rejilla.append(
        crearReporte("De dónde llegan", internas ? `Sin contar ${plural(internas, "paso", "pasos")} de una página a otra del sitio` : "Cómo entran al sitio", entradas),
        crearReporte("Celular o computadora", "", reportes.dispositivo ?? []),
        crearReporte("Sistema", "", reportes.sistema ?? []),
        crearReporte("Navegador", "", reportes.navegador ?? []),
        crearReporte("País", "Aproximado, según la conexión", reportes.pais ?? [], (c) => `${bandera(c)} ${nombrePais(c)}`.trim()),
        crearReporte("Ciudad", "Aproximada, según la conexión", reportes.ciudad ?? [], nombreCiudad)
    );
    seccion.append(rejilla, crearGraficoHoras(reportes.hora ?? [], anchoDisponible));
    return seccion;
}

function crear(etiqueta, clase, texto) {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
}

async function mostrarVisitas() {
    const caja = document.getElementById("visitas");
    await visitaContada;
    const datos = await leerVisitas();

    if (!datos?.paginas) {
        const mensaje = apiVisitas
            ? "No pudimos cargar las visitas. Intenta de nuevo más tarde."
            : "El contador de visitas todavía no está activado.";
        caja.replaceChildren(crear("p", "visitas-cargando", mensaje));
        return;
    }

    const resultados = secciones.map((seccion) => ({
        ...seccion,
        ...(datos.paginas[rutaVisitas(seccion.ruta)] ?? { visitas: 0, personas: 0 }),
    }));

    // Páginas que no están en el menú (como esta de Visitas) también suman, para que la lista cuadre con el gráfico
    const delMenu = new Set(secciones.map((seccion) => rutaVisitas(seccion.ruta)));
    const nombresExtra = { "/visitas/": "Visitas" };
    for (const [ruta, cifras] of Object.entries(datos.paginas)) {
        if (delMenu.has(ruta) || !cifras?.visitas) continue;
        resultados.push({ nombre: nombresExtra[ruta] ?? ruta, ruta, ...cifras });
    }

    const filas = resultados.sort((a, b) => b.visitas - a.visitas);
    const total = filas.reduce((suma, r) => suma + r.visitas, 0);
    const maximo = Math.max(1, ...filas.map((r) => r.visitas));

    const resumen = crear("div", "visitas-resumen");
    const totalCaja = crear("p", "visitas-total");
    totalCaja.append(crear("strong", "", formato.format(total)), crear("span", "", "visitas en total"));
    resumen.append(totalCaja);
    if (filas[0]?.visitas > 0) {
        const lider = crear("p", "visitas-lider");
        lider.append(crear("span", "", "La más visitada"), crear("strong", "", filas[0].nombre));
        resumen.append(lider);
    }

    const lista = crear("ol", "visitas-lista");
    for (const fila of filas) {
        const item = crear("li", "visitas-fila");
        const enlace = crear("a", "visitas-nombre", fila.nombre);
        enlace.href = fila.ruta;
        const numero = crear("span", "visitas-numero", formato.format(fila.visitas));
        const barra = crear("span", "visitas-barra");
        const relleno = crear("span");
        relleno.style.width = `${(fila.visitas / maximo) * 100}%`;
        barra.append(relleno);
        const porcentaje = total ? Math.round((fila.visitas / total) * 100) : 0;
        item.setAttribute("aria-label", `${fila.nombre}: ${fila.visitas} ${fila.visitas === 1 ? "visita" : "visitas"}, ${porcentaje}%`);
        item.append(enlace, numero, barra);
        lista.append(item);
    }

    const desde = datos.desde ? new Date(datos.desde.length === 10 ? `${datos.desde}T12:00:00Z` : `${datos.desde.replace(" ", "T")}Z`).toLocaleDateString("es-BO", { dateStyle: "long", timeZone: "America/La_Paz" }) : null;
    const nota = crear("p", "visitas-nota", `${desde ? `Cuenta desde el ${desde}. ` : ""}Las cifras están al día.`);
    const partes = [resumen];
    if (Array.isArray(datos.dias)) partes.push(crearGrafico(datos.dias, datos.hoy ?? new Date().toISOString().slice(0, 10), caja.clientWidth - 34));
    partes.push(lista);
    if (datos.reportes) partes.push(crearReportes(datos.reportes, caja.clientWidth - 34));
    caja.replaceChildren(...partes, nota);
}

mostrarVisitas();
