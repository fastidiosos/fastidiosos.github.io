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
    caja.replaceChildren(resumen, lista, nota);
}

mostrarVisitas();
