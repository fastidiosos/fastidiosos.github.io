// Gráficos del panel de integrantes (los usa js/panel.js): saldo en el tiempo, ingresos y gastos por mes, y anillos.
// Los colores salen de panel.css (--p-ingreso, --p-gasto), revisados para que también los distinga
// quien tiene daltonismo. Cada gráfico tiene además sus números en una tabla.

const graficosPanel = (() => {
    const DIA = 86400000;
    const aDia = (fecha) => Date.parse(`${fecha}T00:00:00Z`);

    function dibujo(etiqueta, atributos = {}, ...hijos) {
        const nodo = document.createElementNS("http://www.w3.org/2000/svg", etiqueta);
        for (const [nombre, valor] of Object.entries(atributos)) nodo.setAttribute(nombre, valor);
        nodo.append(...hijos);
        return nodo;
    }

    function elemento(etiqueta, clase, ...hijos) {
        const nodo = document.createElement(etiqueta);
        if (clase) nodo.className = clase;
        nodo.append(...hijos);
        return nodo;
    }

    const compacto = new Intl.NumberFormat("es-BO", { notation: "compact", maximumFractionDigits: 1 });
    const entero = new Intl.NumberFormat("es-BO");
    // Números del eje: todos completos, o todos abreviados si alguno llega a 10.000
    const formatoEje = (maximo) => (valor) => (maximo >= 1000000 ? compacto : entero).format(valor / 100);

    // Paso redondo (1, 2, 5, 10...) para unas 4 líneas guía
    function paso(rango) {
        const crudo = rango / 3;
        const base = 10 ** Math.floor(Math.log10(crudo));
        return [1, 2, 5, 10].map((m) => m * base).find((p) => p >= crudo);
    }

    function eje(minimo, maximo) {
        const rango = maximo - minimo || 10000;
        const p = paso(rango);
        const desde = Math.floor(minimo / p) * p;
        const hasta = Math.max(Math.ceil(maximo / p) * p, desde + p);
        return { desde, hasta, marcas: Array.from({ length: Math.round((hasta - desde) / p) + 1 }, (_, i) => desde + i * p) };
    }

    function tabla(titulo, columnas, filas) {
        const fila = (celdas, tipo) => elemento("tr", "", ...celdas.map((celda) => elemento(tipo, "", celda)));
        const cuerpo = elemento("table", "", elemento("thead", "", fila(columnas, "th")), elemento("tbody", "", ...filas.map((f) => fila(f, "td"))));
        return elemento("details", "pg-tabla", elemento("summary", "", titulo), elemento("div", "pg-tabla-caja", cuerpo));
    }

    // Aviso con el valor primero y el nombre después
    function mostrarAviso(aviso, caja, x, ancho, titulo, filas) {
        aviso.replaceChildren(elemento("span", "pg-aviso-titulo", titulo), ...filas.map(([valor, nombre, clase]) =>
            elemento("span", "pg-aviso-fila", elemento("i", clase ?? ""), elemento("strong", "", valor), elemento("span", "", nombre))));
        aviso.hidden = false;
        const real = caja.clientWidth;
        const mitad = aviso.offsetWidth / 2;
        aviso.style.left = `${Math.min(Math.max((x / ancho) * real, mitad), real - mitad)}px`;
    }

    // Dibuja con el ancho real de la caja y vuelve a dibujar si cambia la pantalla
    const activos = new Set();
    function adaptable(dibujar) {
        const caja = elemento("div", "pg-marco");
        caja.montar = () => {
            const ancho = Math.round(caja.clientWidth);
            if (!ancho || ancho === caja.ancho) return;
            caja.classList.toggle("pg-quieto", Boolean(caja.ancho)); // al cambiar de tamaño no se repite la animación
            caja.ancho = ancho;
            caja.replaceChildren(...dibujar(ancho, caja));
        };
        activos.add(caja);
        return caja;
    }
    function montar() {
        for (const caja of activos) caja.isConnected ? caja.montar() : activos.delete(caja);
    }
    let espera;
    addEventListener("resize", () => {
        clearTimeout(espera);
        espera = setTimeout(montar, 150);
    });

    const ALTO = 220;
    const M = { arriba: 16, derecha: 12, abajo: 26 };

    function guias(lienzo, escala, ancho, y, izquierda) {
        const formato = formatoEje(Math.max(Math.abs(escala.desde), Math.abs(escala.hasta)));
        for (const marca of escala.marcas) {
            lienzo.append(dibujo("line", { class: marca === 0 ? "pg-base" : "pg-guia", x1: izquierda, x2: ancho - M.derecha, y1: y(marca), y2: y(marca) }));
            lienzo.append(dibujo("text", { class: "pg-eje", x: izquierda - 8, y: y(marca) + 4, "text-anchor": "end" }, formato(marca)));
        }
    }

    // ---------- Saldo en el tiempo ----------
    // En escalones, porque el saldo cambia de golpe el día de cada movimiento
    function saldo(movimientos, hoy, { monto, fecha }) {
        const porDia = new Map();
        for (const m of movimientos) porDia.set(m.fecha, (porDia.get(m.fecha) ?? 0) + (m.tipo === "ingreso" ? m.centavos : -m.centavos));
        let acumulado = 0;
        const puntos = [...porDia].sort(([a], [b]) => a.localeCompare(b)).map(([dia, cambio]) => ({ dia, cambio, valor: (acumulado += cambio) }));
        const inicio = aDia(puntos[0].dia) - DIA;
        const fin = Math.max(aDia(hoy), aDia(puntos.at(-1).dia));

        const marco = adaptable((ancho, caja) => {
            const valores = [0, ...puntos.map((p) => p.valor)];
            const escala = eje(Math.min(...valores), Math.max(...valores));
            const izquierda = 52;
            const x = (t) => izquierda + ((t - inicio) / (fin - inicio)) * (ancho - izquierda - M.derecha);
            const y = (v) => M.arriba + ((escala.hasta - v) / (escala.hasta - escala.desde)) * (ALTO - M.arriba - M.abajo);
            const lienzo = dibujo("svg", {
                viewBox: `0 0 ${ancho} ${ALTO}`, height: ALTO, tabindex: "0", role: "img",
                "aria-label": `Saldo en el tiempo. Hoy: ${monto(acumulado)}. Usa las flechas para recorrer los días con movimientos.`,
            });
            guias(lienzo, escala, ancho, y, izquierda);

            const linea = `M${x(inicio)},${y(0)}` + puntos.map((p) => `H${x(aDia(p.dia))}V${y(p.valor)}`).join("") + `H${x(fin)}`;
            lienzo.append(
                dibujo("path", { class: "pg-area", d: `${linea}V${y(0)}H${x(inicio)}Z` }),
                dibujo("path", { class: "pg-linea", d: linea, pathLength: 1 }),
                dibujo("circle", { class: "pg-punto pg-final", cx: x(fin), cy: y(acumulado), r: 5 }),
                dibujo("text", { class: "pg-eje", x: izquierda, y: ALTO - 6 }, fecha(puntos[0].dia)),
                dibujo("text", { class: "pg-eje", x: ancho - M.derecha, y: ALTO - 6, "text-anchor": "end" }, "Hoy")
            );

            const cruz = dibujo("line", { class: "pg-cruz", y1: M.arriba, y2: ALTO - M.abajo });
            const punto = dibujo("circle", { class: "pg-punto", r: 5 });
            const aviso = elemento("div", "pg-aviso");
            aviso.hidden = true;
            let elegido = puntos.length - 1;
            const senalar = (i) => {
                elegido = Math.min(Math.max(i, 0), puntos.length - 1);
                const p = puntos[elegido];
                const px = x(aDia(p.dia));
                cruz.setAttribute("x1", px);
                cruz.setAttribute("x2", px);
                punto.setAttribute("cx", px);
                punto.setAttribute("cy", y(p.valor));
                lienzo.append(cruz, punto);
                mostrarAviso(aviso, caja, px, ancho, fecha(p.dia), [
                    [monto(p.valor), "saldo", "pg-clave-saldo"],
                    [`${p.cambio >= 0 ? "+" : ""}${monto(p.cambio)}`, "ese día"],
                ]);
            };
            const soltar = () => {
                cruz.remove();
                punto.remove();
                aviso.hidden = true;
            };
            const cercano = (evento) => {
                const px = ((evento.clientX - lienzo.getBoundingClientRect().left) / caja.clientWidth) * ancho;
                let mejor = 0;
                puntos.forEach((p, i) => { if (Math.abs(x(aDia(p.dia)) - px) < Math.abs(x(aDia(puntos[mejor].dia)) - px)) mejor = i; });
                senalar(mejor);
            };
            lienzo.addEventListener("pointermove", cercano);
            lienzo.addEventListener("pointerdown", cercano);
            lienzo.addEventListener("pointerleave", soltar);
            lienzo.addEventListener("focus", () => lienzo.matches(":focus-visible") && senalar(elegido));
            lienzo.addEventListener("blur", soltar);
            lienzo.addEventListener("keydown", (evento) => {
                const salto = { ArrowLeft: -1, ArrowRight: 1 }[evento.key];
                if (!salto) return;
                evento.preventDefault();
                senalar(elegido + salto);
            });
            return [lienzo, aviso];
        });
        return [marco, tabla("Ver los números", ["Día", "Cambio", "Saldo"], [...puntos].reverse().map((p) => [fecha(p.dia), monto(p.cambio), monto(p.valor)]))];
    }

    // ---------- Ingresos y gastos por mes ----------
    // Ingresos hacia arriba y gastos hacia abajo: se distinguen por la posición además del color
    const mesCorto = new Intl.DateTimeFormat("es-BO", { month: "short", timeZone: "UTC" });
    const mesLargo = new Intl.DateTimeFormat("es-BO", { month: "long", year: "numeric", timeZone: "UTC" });

    function meses(movimientos, hoy, { monto }) {
        const [anio, mes] = hoy.split("-").map(Number);
        const datos = Array.from({ length: 6 }, (_, i) => {
            const fecha = new Date(Date.UTC(anio, mes - 6 + i, 1));
            return { clave: fecha.toISOString().slice(0, 7), fecha, ingreso: 0, gasto: 0 };
        });
        for (const m of movimientos) {
            const dato = datos.find((d) => d.clave === m.fecha.slice(0, 7));
            if (dato) dato[m.tipo] += m.centavos;
        }

        const marco = adaptable((ancho, caja) => {
            const escala = eje(-Math.max(...datos.map((d) => d.gasto)), Math.max(...datos.map((d) => d.ingreso)));
            const izquierda = 52;
            const banda = (ancho - izquierda - M.derecha) / datos.length;
            const grosor = Math.min(24, banda * 0.6);
            const y = (v) => M.arriba + ((escala.hasta - v) / (escala.hasta - escala.desde)) * (ALTO - M.arriba - M.abajo);
            const lienzo = dibujo("svg", { viewBox: `0 0 ${ancho} ${ALTO}`, height: ALTO, role: "group", "aria-label": "Ingresos y gastos de los últimos 6 meses" });
            guias(lienzo, escala, ancho, y, izquierda);
            const aviso = elemento("div", "pg-aviso");
            aviso.hidden = true;

            datos.forEach((d, i) => {
                const centro = izquierda + banda * (i + 0.5);
                const filas = [[monto(d.ingreso), "ingresos", "pg-clave-ingreso"], [monto(d.gasto), "gastos", "pg-clave-gasto"]];
                const grupo = dibujo("g", {
                    class: "pg-mes", tabindex: "0", role: "img", style: `--i:${i}`,
                    "aria-label": `${mesLargo.format(d.fecha)}: ${filas.map(([v, n]) => `${v} de ${n}`).join(", ")}`,
                }, dibujo("rect", { class: "pg-zona", x: centro - banda / 2, y: M.arriba, width: banda, height: ALTO - M.arriba - M.abajo, rx: 8 }));
                // Barra con la punta redondeada y recta en el cero; 1px de aire junto a la línea
                const barra = (valor, signo, clase) => {
                    if (!valor) return;
                    const base = y(0) - signo;
                    const punta = Math.abs(y(signo * valor) - y(0)) < 3 ? base - signo * 2 : y(signo * valor);
                    const r = Math.min(4, Math.abs(punta - base));
                    const [a, b] = [centro - grosor / 2, centro + grosor / 2];
                    grupo.append(dibujo("path", {
                        class: `pg-barra ${clase}`,
                        d: `M${a},${base}V${punta + signo * r}Q${a},${punta} ${a + r},${punta}H${b - r}Q${b},${punta} ${b},${punta + signo * r}V${base}Z`,
                    }));
                };
                barra(d.ingreso, 1, "pg-ingreso");
                barra(d.gasto, -1, "pg-gasto");
                grupo.append(dibujo("text", { class: "pg-eje", x: centro, y: ALTO - 6, "text-anchor": "middle" }, mesCorto.format(d.fecha)));
                const mostrar = () => mostrarAviso(aviso, caja, centro, ancho, mesLargo.format(d.fecha), filas);
                const ocultar = () => (aviso.hidden = true);
                grupo.addEventListener("pointerenter", mostrar);
                grupo.addEventListener("pointerleave", ocultar);
                grupo.addEventListener("focus", mostrar);
                grupo.addEventListener("blur", ocultar);
                lienzo.append(grupo);
            });
            return [lienzo, aviso];
        });
        const leyenda = elemento("p", "pg-leyenda",
            elemento("span", "", elemento("i", "pg-clave-ingreso"), "Ingresos"), elemento("span", "", elemento("i", "pg-clave-gasto"), "Gastos"));
        return [leyenda, marco, tabla("Ver los números", ["Mes", "Ingresos", "Gastos"], [...datos].reverse().map((d) => [mesLargo.format(d.fecha), monto(d.ingreso), monto(d.gasto)]))];
    }

    // ---------- Anillo de avance ----------
    // Devuelve el dibujo y la parte que se llena, para animarla desde el valor anterior
    function anillo() {
        const relleno = dibujo("circle", { class: "pg-anillo-relleno", cx: 50, cy: 50, r: 42, pathLength: 100 });
        const lienzo = dibujo("svg", { class: "pg-anillo", viewBox: "0 0 100 100", "aria-hidden": "true" },
            dibujo("circle", { class: "pg-anillo-fondo", cx: 50, cy: 50, r: 42 }), relleno);
        return { lienzo, relleno };
    }

    return { saldo, meses, anillo, montar, dibujo };
})();
