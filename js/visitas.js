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

function crearGrafico(dias, hoy, anchoDisponible) {
    const serie = serieDiaria(dias, hoy);
    // El dibujo usa el ancho real de la pantalla, así las letras no se achican en el celular
    const ancho = Math.round(Math.min(Math.max(anchoDisponible || 640, 300), 760));
    const alto = 220;
    const margen = { arriba: 24, derecha: 8, abajo: 28, izquierda: 36 };
    const anchoPlot = ancho - margen.izquierda - margen.derecha;
    const altoPlot = alto - margen.arriba - margen.abajo;
    const tope = topeEje(Math.max(...serie.map((d) => d.visitas)));
    const banda = anchoPlot / serie.length;
    const grosor = Math.min(24, banda - 2);
    const y = (valor) => margen.arriba + altoPlot - (valor / tope) * altoPlot;

    const figura = crear("figure", "grafico-dias");
    const titulo = crear("figcaption", "grafico-titulo", "Visitas por día");
    const subtitulo = crear("span", "grafico-subtitulo", `Últimos ${serie.length} días, todas las páginas`);
    titulo.append(subtitulo);

    const lienzo = svg("svg", { viewBox: `0 0 ${ancho} ${alto}`, role: "img", "aria-label": `Gráfico de barras: visitas por día durante los últimos ${serie.length} días` });

    // Líneas guía y números del eje
    for (const valor of [0, tope / 2, tope]) {
        lienzo.append(svg("line", { class: "grafico-guia", x1: margen.izquierda, x2: ancho - margen.derecha, y1: y(valor), y2: y(valor) }));
        const texto = svg("text", { class: "grafico-eje", x: margen.izquierda - 8, y: y(valor) + 4, "text-anchor": "end" });
        texto.textContent = formato.format(valor);
        lienzo.append(texto);
    }

    // Etiquetas de fecha: como mucho 6, repartidas, siempre con hoy
    const cada = Math.ceil(serie.length / (ancho < 450 ? 4 : 6));
    const mayor = serie.reduce((a, b) => (b.visitas > a.visitas ? b : a), serie[0]);
    const aviso = crear("div", "grafico-aviso");
    aviso.hidden = true;

    serie.forEach((d, i) => {
        const centro = margen.izquierda + banda * i + banda / 2;
        const grupo = svg("g", { class: d.dia === hoy ? "grafico-dia hoy" : "grafico-dia", tabindex: "0" });
        const descripcion = `${diasLargos.format(new Date(`${d.dia}T00:00:00Z`))}: ${formato.format(d.visitas)} ${d.visitas === 1 ? "visita" : "visitas"}, ${formato.format(d.personas)} ${d.personas === 1 ? "persona" : "personas"}`;
        grupo.setAttribute("aria-label", descripcion);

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

        // Número solo en el día con más visitas
        if (d === mayor && d.visitas > 0) {
            const valor = svg("text", { class: "grafico-valor", x: centro, y: y(d.visitas) - 6, "text-anchor": "middle" });
            valor.textContent = formato.format(d.visitas);
            grupo.append(valor);
        }

        if ((serie.length - 1 - i) % cada === 0) {
            const fecha = svg("text", { class: "grafico-eje", x: centro, y: alto - 8, "text-anchor": "middle" });
            fecha.textContent = d.dia === hoy ? "Hoy" : diasCortos.format(new Date(`${d.dia}T00:00:00Z`));
            grupo.append(fecha);
        }

        const mostrar = () => {
            aviso.textContent = descripcion.charAt(0).toUpperCase() + descripcion.slice(1);
            aviso.hidden = false;
            const caja = lienzo.getBoundingClientRect();
            const izquierda = ((centro / ancho) * caja.width);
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
    detalles.append(crear("summary", "", "Ver los números de cada día"));
    const tabla = crear("table");
    const cabecera = crear("tr");
    cabecera.append(crear("th", "", "Día"), crear("th", "", "Visitas"), crear("th", "", "Personas"));
    tabla.append(cabecera);
    for (const d of [...serie].reverse()) {
        const fila = crear("tr");
        fila.append(crear("td", "", diasCortos.format(new Date(`${d.dia}T00:00:00Z`))), crear("td", "", formato.format(d.visitas)), crear("td", "", formato.format(d.personas)));
        tabla.append(fila);
    }
    detalles.append(tabla);

    figura.append(titulo, marco, detalles);
    return figura;
}

function crear(etiqueta, clase, texto) {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
}

async function mostrarVisitas() {
    const caja = document.getElementById("visitas");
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

    const desde = datos.desde ? new Date(`${datos.desde.replace(" ", "T")}Z`).toLocaleDateString("es-BO", { dateStyle: "long" }) : null;
    const nota = crear("p", "visitas-nota", `${desde ? `Cuenta desde el ${desde}. ` : ""}Las cifras están al día.`);
    const partes = [resumen];
    if (Array.isArray(datos.dias)) partes.push(crearGrafico(datos.dias, datos.hoy ?? new Date().toISOString().slice(0, 10), caja.clientWidth - 34));
    caja.replaceChildren(...partes, lista, nota);
}

mostrarVisitas();
