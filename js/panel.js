// Panel privado de los integrantes: cuentas, cobros, votaciones, comentarios y visitas.
// El servidor es el Worker de Cloudflare (cloudflare/worker.js, rutas /panel/...).
// Los permisos se revisan allí; aquí solo se esconden los botones que no corresponden.
// Todo texto escrito por personas se agrega como texto, nunca como HTML.
// Los gráficos están en js/panel-graficos.js y los estilos en panel.css.

(() => {
    const caja = document.getElementById("panel");
    const CLAVE_SESION = "panel-sesion";
    const MIN_CLAVE = 8;

    let datos = null;
    let pestana = location.hash === "#visitas" ? "visitas" : "cuentas"; // /visitas/ lleva a /panel/#visitas

    // ---------- Ayudas ----------

    // crear("p", { class: "x", onclick: f }, "texto", otroNodo)
    function crear(etiqueta, atributos = {}, ...hijos) {
        const nodo = document.createElement(etiqueta);
        for (const [nombre, valor] of Object.entries(atributos)) {
            if (valor === false || valor == null) continue;
            if (nombre.startsWith("on")) nodo.addEventListener(nombre.slice(2), valor);
            else nodo.setAttribute(nombre, valor === true ? "" : valor);
        }
        nodo.append(...hijos.flat(Infinity).filter((hijo) => hijo != null && hijo !== false));
        return nodo;
    }

    // "Bs 300" o "Bs 300,50"
    const monto = (centavos) => `${centavos < 0 ? "−" : ""}Bs ${(Math.abs(centavos) / 100).toLocaleString("es-BO", { minimumFractionDigits: centavos % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

    const formatoFecha = new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    const fechaCorta = (fecha) => formatoFecha.format(new Date(`${fecha}T00:00:00Z`));

    const formatoMomento = new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/La_Paz" });
    const momento = (texto) => formatoMomento.format(new Date(`${texto.replace(" ", "T")}Z`));

    const nombreDe = (codigo) => datos.integrantes.find((i) => i.codigo === codigo)?.nombre ?? codigo;
    const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, "es");

    // "hace 5 min", "ayer"... y la fecha completa si pasó más de una semana
    const relativo = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
    function hace(texto) {
        const minutos = Math.round((Date.parse(`${texto.replace(" ", "T")}Z`) - Date.now()) / 60000);
        if (minutos > -1) return "ahora";
        if (minutos > -60) return relativo.format(minutos, "minute");
        if (minutos > -1440) return relativo.format(Math.round(minutos / 60), "hour");
        if (minutos > -10080) return relativo.format(Math.round(minutos / 1440), "day");
        return momento(texto);
    }

    // ---------- Iconos, fotos y animaciones ----------

    const trazos = {
        cuentas: "M3 7a2 2 0 0 1 2-2h12v4M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2H5a2 2 0 0 1-2-2M16.5 14h.01",
        cobros: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9.5 8h5M9.5 12h5",
        votaciones: "M5 20v-7M12 20V4M19 20v-11",
        comentarios: "M4 5h16v11H10l-5 4v-4H4z",
        visitas: "M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
        usuarios: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c0-3.5 2.9-6 6.5-6s6.5 2.5 6.5 6M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.5c2.100.8 3.5 2.8 3.5 5.5",
        ingreso: "M12 19V5M6 11l6-6 6 6",
        gasto: "M12 5v14M6 13l6 6 6-6",
        mas: "M12 5v14M5 12h14",
        cerrar: "M6 6l12 12M18 6L6 18",
        llave: "M14.5 9.5a4 4 0 1 1-1.2-2.8 4 4 0 0 1 1.2 2.8M13.3 12.3L20 19M17.5 16.5l2-2",
        salir: "M14 4h5v16h-5M4 12h11M11 8l4 4-4 4",
        hecho: "M5 12.5l4.5 4.5L19 7.5",
        borrar: "M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13",
        aviso: "M12 8v5M12 16.5h.01M12 3l9.5 17h-19z",
    };
    const icono = (nombre) => graficosPanel.dibujo("svg", { class: "panel-icono", viewBox: "0 0 24 24", "aria-hidden": "true" },
        graficosPanel.dibujo("path", { d: trazos[nombre] }));

    // Miniatura de images/integrantes/mini/; si no existe, la foto original; si tampoco, la inicial
    function avatar(codigo, clase = "") {
        const integrante = datos.integrantes.find((i) => i.codigo === codigo);
        const marco = crear("span", { class: `panel-avatar ${clase}`, "aria-hidden": "true" }, (integrante?.nombre ?? "?")[0]);
        if (integrante?.foto) {
            const foto = crear("img", { alt: "", loading: "lazy", width: 64, height: 64 });
            foto.addEventListener("error", () => (foto.dataset.original ? foto.remove() : ((foto.dataset.original = "si"), (foto.src = integrante.foto))));
            foto.src = integrante.foto.replace(/\/([^/]+)\.\w+$/, "/mini/$1.webp");
            marco.append(foto);
        }
        return marco;
    }

    function grupoAvatares(codigos, maximo = 5) {
        return crear("span", { class: "panel-avatares" }, codigos.slice(0, maximo).map((c) => avatar(c)),
            codigos.length > maximo && crear("span", { class: "panel-avatar", "aria-hidden": "true" }, `+${codigos.length - maximo}`));
    }

    // Barras, anillos y números parten del valor que tenían antes; al cambiar de pestaña, desde cero
    let anteriores = new Map();
    let pendientesAnimar = [];
    function animar(clave, valor, aplicar) {
        aplicar(anteriores.get(clave) ?? 0);
        pendientesAnimar.push(() => aplicar(valor));
        anteriores.set(clave, valor);
    }

    function numero(clave, valor, formato, atributos = {}) {
        const nodo = crear("strong", atributos, formato(valor));
        const desde = anteriores.get(clave) ?? 0;
        anteriores.set(clave, valor);
        if (sinMovimiento || desde === valor) return nodo;
        let inicio;
        const avanzar = (ahora) => {
            inicio ??= ahora;
            const t = Math.min((ahora - inicio) / 900, 1);
            nodo.textContent = formato(t === 1 ? valor : Math.round((desde + (valor - desde) * (1 - (1 - t) ** 3)) / 100) * 100);
            if (t < 1 && nodo.isConnected) requestAnimationFrame(avanzar);
            else nodo.textContent = formato(valor);
        };
        requestAnimationFrame(avanzar);
        return nodo;
    }

    function festejar() {
        if (sinMovimiento) return;
        const capa = crear("div", { class: "panel-fiesta", "aria-hidden": "true" });
        for (let i = 0; i < 36; i++) {
            const pieza = crear("i", { style: `background:${["#e0b13a", "#c8102e", "#00809b", "#f4d47c"][i % 4]}` });
            const angulo = Math.random() * Math.PI * 2;
            const fuerza = 80 + Math.random() * 180;
            pieza.animate([
                { transform: "translate(0, 0) rotate(0)", opacity: 1 },
                { transform: `translate(${Math.cos(angulo) * fuerza}px, ${Math.sin(angulo) * fuerza - 60}px) rotate(${Math.random() * 500}deg)`, opacity: 1, offset: 0.5 },
                { transform: `translate(${Math.cos(angulo) * fuerza * 1.2}px, ${Math.sin(angulo) * fuerza + 220}px) rotate(${Math.random() * 900}deg)`, opacity: 0 },
            ], { duration: 1300 + Math.random() * 500, easing: "cubic-bezier(.15,.7,.4,1)", fill: "forwards" });
            capa.append(pieza);
        }
        document.body.append(capa);
        setTimeout(() => capa.remove(), 1900);
    }

    // ---------- Ventanas ----------

    function abrirVentana(titulo, ...contenido) {
        const ventana = crear("dialog", { class: "panel-ventana", "aria-label": titulo }, crear("div", { class: "panel" },
            crear("div", { class: "panel-ventana-titulo" }, crear("h2", {}, titulo),
                crear("button", { type: "button", class: "panel-boton-icono", "aria-label": "Cerrar", onclick: () => ventana.close() }, icono("cerrar"))),
            contenido));
        ventana.addEventListener("close", () => ventana.remove());
        // Solo si el clic empezó fuera: así no se cierra al arrastrar para seleccionar texto
        ventana.addEventListener("pointerdown", (evento) => evento.target === ventana && ventana.close());
        document.body.append(ventana);
        ventana.showModal();
        return ventana;
    }

    const cerrarVentanas = () => document.querySelectorAll(".panel-ventana[open]").forEach((ventana) => ventana.close());

    function confirmar(titulo, texto, textoBoton) {
        return new Promise((resolver) => {
            let respuesta = false;
            const ventana = abrirVentana(titulo, crear("p", {}, texto), crear("div", { class: "panel-acciones" },
                boton("Cancelar", () => ventana.close()),
                boton(textoBoton, () => { respuesta = true; ventana.close(); }, "panel-boton-principal")));
            ventana.addEventListener("close", () => resolver(respuesta));
        });
    }

    // "300", "300,50" o "300.50" → centavos
    function aCentavos(texto) {
        const limpio = texto.trim().replace(",", ".");
        if (!/^\d{1,7}(\.\d{1,2})?$/.test(limpio)) throw new Error("Escribe el monto solo con números, por ejemplo 300 o 300,50.");
        return Math.round(Number(limpio) * 100);
    }

    // La contraseña no sale del navegador: se manda una clave derivada de ella
    async function derivarClave(usuario, clave) {
        const codificar = (texto) => new TextEncoder().encode(texto);
        const base = await crypto.subtle.importKey("raw", codificar(clave), "PBKDF2", false, ["deriveBits"]);
        const bits = await crypto.subtle.deriveBits(
            { name: "PBKDF2", hash: "SHA-256", salt: codificar(`fastidiosos-panel:${usuario.trim().toLowerCase()}`), iterations: 310000 },
            base, 256
        );
        return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }

    function revisarClave(clave) {
        if (clave.length < MIN_CLAVE) throw new Error(`La contraseña debe tener al menos ${MIN_CLAVE} letras o números.`);
    }

    async function pedir(accion, cuerpo) {
        const sesion = localStorage.getItem(CLAVE_SESION);
        let respuesta;
        try {
            respuesta = await fetch(`${apiVisitas}/panel/${accion}`, {
                method: cuerpo ? "POST" : "GET",
                headers: sesion ? { Authorization: `Bearer ${sesion}` } : {},
                body: cuerpo ? JSON.stringify(cuerpo) : undefined,
            });
        } catch {
            throw new Error("No hay conexión. Intenta de nuevo.");
        }
        const resultado = await respuesta.json().catch(() => ({}));
        if (respuesta.ok) return resultado;
        if (respuesta.status === 401 && sesion) {
            localStorage.removeItem(CLAVE_SESION);
            datos = null;
            mostrarEntrada(resultado.error);
        }
        throw new Error(resultado.error ?? "No se pudo completar. Intenta de nuevo.");
    }

    async function actualizar() {
        datos = await pedir("datos");
        mostrarPanel();
    }

    // Trae lo que otros agregaron, sin borrar lo que se esté escribiendo en un formulario
    async function traerNovedades() {
        try {
            const nuevos = await pedir("datos");
            if (!datos || JSON.stringify(nuevos) === JSON.stringify(datos)) return;
            datos = nuevos;
            if (!document.querySelector(".panel-ventana[open]") && !document.activeElement?.closest(".panel form")) mostrarPanel();
        } catch (error) {
            avisar(error.message, true);
        }
    }

    function avisar(texto, error = false) {
        document.querySelector(".panel-aviso")?.remove();
        const aviso = crear("p", { class: `panel-aviso${error ? " panel-aviso-error" : ""}`, role: error ? "alert" : "status" }, icono(error ? "aviso" : "hecho"), texto);
        (document.querySelector(".panel-ventana[open]") ?? document.body).append(aviso); // encima de la ventana abierta
        setTimeout(() => aviso.remove(), error ? 6000 : 3000);
    }

    // Hace una acción, vuelve a leer los datos y avisa el resultado
    async function hacer(accion, cuerpo, mensaje) {
        try {
            await pedir(accion, cuerpo);
            await actualizar();
            if (mensaje) avisar(mensaje);
            return true;
        } catch (error) {
            avisar(error.message, true);
        }
    }

    // ---------- Formularios ----------

    const campo = (etiqueta, control) => crear("label", { class: "panel-campo" }, crear("span", {}, etiqueta), control);
    const entrada = (name, atributos = {}) => crear("input", { name, required: true, ...atributos });
    const casilla = (texto, atributos) => crear("label", { class: "panel-casilla" }, crear("input", { type: "checkbox", ...atributos }), crear("span", {}, texto));
    const boton = (texto, onclick, clase = "") => crear("button", { type: "button", class: `panel-boton ${clase}`, onclick }, texto);

    function selectorIntegrante(primera, atributos = {}, lista = datos.integrantes) {
        return crear("select", { name: "integrante", ...atributos },
            crear("option", { value: "" }, primera),
            [...lista].sort(porNombre).map((i) => crear("option", { value: i.codigo }, i.nombre)));
    }

    // alEnviar recibe los datos del formulario; si falla, el error se muestra ahí mismo
    function formulario(textoBoton, campos, alEnviar) {
        const error = crear("p", { class: "panel-error", role: "alert", hidden: true });
        const enviar = crear("button", { type: "submit", class: "panel-boton panel-boton-principal" }, textoBoton);
        return crear("form", {
            class: "panel-formulario",
            async onsubmit(evento) {
                evento.preventDefault();
                error.hidden = true;
                enviar.disabled = true;
                try {
                    await alEnviar(new FormData(evento.target), evento.target);
                } catch (fallo) {
                    error.textContent = fallo.message;
                    error.hidden = false;
                } finally {
                    enviar.disabled = false;
                }
            },
        }, campos, error, enviar);
    }

    const vacio = (texto, dibujo) => crear("div", { class: "panel-vacio" }, dibujo && icono(dibujo), crear("p", {}, texto));
    const tarjeta = (titulo, subtitulo, ...contenido) => crear("section", { class: "panel-caja" },
        crear("h3", { class: "panel-titulo" }, titulo), subtitulo && crear("p", { class: "panel-nota" }, subtitulo), contenido);
    const titular = (titulo, accion) => crear("div", { class: "panel-titular" }, crear("h2", {}, titulo), accion);
    const botonNuevo = (texto, alTocar) => crear("button", { type: "button", class: "panel-boton panel-boton-principal panel-nuevo", onclick: alTocar }, icono("mas"), texto);
    const botonIcono = (nombre, texto, alTocar) => crear("button", { type: "button", class: "panel-boton-icono", "aria-label": texto, title: texto, onclick: alTocar }, icono(nombre));

    // Botones de filtro; "foco" devuelve el foco al mismo botón después de redibujar
    const chips = (grupo, opciones, elegida, alElegir) => crear("div", { class: "panel-chips" }, opciones.map(([id, texto]) =>
        crear("button", { type: "button", "aria-pressed": String(id === elegida), "data-foco": `${grupo}-${id}`, onclick: () => alElegir(id) }, texto)));

    // Guarda lo enviado desde una ventana, la cierra y avisa
    async function guardar(accion, cuerpo, mensaje) {
        await pedir(accion, cuerpo);
        cerrarVentanas();
        await actualizar();
        avisar(mensaje);
    }

    // ---------- Entrada ----------

    const camposUsuario = () => [
        campo("Usuario", entrada("usuario", { autocomplete: "username", autocapitalize: "none", spellcheck: "false" })),
        campo("Contraseña", entrada("clave", { type: "password", autocomplete: "current-password" })),
    ];

    const logo = () => crear("img", { class: "panel-logo", alt: "", width: 112, height: 112, src: document.querySelector(".marca img")?.src ?? "/images/logo-2027.webp" });

    function mostrarEntrada(mensaje) {
        quitarArmazon();
        caja.replaceChildren(crear("div", { class: "panel-caja panel-entrada" },
            logo(),
            crear("h2", {}, "Panel de integrantes"),
            mensaje && crear("p", { class: "panel-error" }, mensaje),
            formulario("Entrar", camposUsuario(), async (f) => {
                const { token } = await pedir("entrar", { usuario: f.get("usuario"), clave: await derivarClave(f.get("usuario"), f.get("clave")) });
                localStorage.setItem(CLAVE_SESION, token);
                await actualizar();
            }),
            crear("p", { class: "panel-nota" }, "Solo para integrantes de la comparsa. Si todavía no tienes usuario o lo olvidaste, pídeselo a un administrador.")));
    }

    // Se abre con /panel/#primer-admin y pide el código de la consola de D1 (ver cloudflare/LEEME.md)
    async function mostrarPrimerAdmin() {
        const { integrantes } = await fetch(`${apiVisitas}/integrantes`).then((r) => r.json());
        caja.replaceChildren(crear("div", { class: "panel-caja panel-entrada" },
            logo(),
            crear("h2", {}, "Primer administrador"),
            formulario("Crear administrador", [
                campo("Código de la base de datos", entrada("codigo", { autocomplete: "off", autocapitalize: "none" })),
                campo("¿Quién eres?", selectorIntegrante("Elige tu nombre", { required: true }, integrantes)),
                camposUsuario(),
            ], async (f) => {
                revisarClave(f.get("clave"));
                const { token } = await pedir("primer-admin", {
                    codigo: f.get("codigo"), integrante: f.get("integrante"), usuario: f.get("usuario"),
                    clave: await derivarClave(f.get("usuario"), f.get("clave")),
                });
                localStorage.setItem(CLAVE_SESION, token);
                history.replaceState(null, "", location.pathname);
                await actualizar();
            })));
    }

    // ---------- Cuentas ----------

    let filtro = "todos";
    let cuantos = 20;

    function verCuentas() {
        const validos = datos.movimientos.filter((m) => !m.anulado_el);
        const sumar = (tipo) => validos.filter((m) => m.tipo === tipo).reduce((suma, m) => suma + m.centavos, 0);
        const ingresos = sumar("ingreso");
        const gastos = sumar("gasto");
        const dato = (texto, tipo, centavos) => crear("p", { class: "panel-dato" },
            crear("span", { class: `panel-marca panel-${tipo}` }, icono(tipo)), crear("span", {}, texto), numero(tipo, centavos, monto));
        const deudas = misDeudas();

        return [
            deudas.length > 0 && crear("button", { type: "button", class: "panel-caja panel-debo", onclick: () => irA("cobros") },
                icono("aviso"), crear("span", {}, `Tienes pendiente ${monto(deudas.reduce((suma, c) => suma + c.centavos, 0))}: ${deudas.map((c) => c.concepto).join(", ")}.`)),
            crear("section", { class: "panel-saldo" },
                crear("p", {}, "Saldo de la comparsa"), numero("saldo", ingresos - gastos, monto, { class: "panel-saldo-monto" }),
                crear("div", { class: "panel-datos" }, dato("Ingresos", "ingreso", ingresos), dato("Gastos", "gasto", gastos))),
            validos.length > 0 && crear("div", { class: "panel-graficos" },
                tarjeta("Saldo en el tiempo", "Bolivianos, con cada ingreso y gasto", graficosPanel.saldo(validos, datos.hoy, { monto, fecha: fechaCorta })),
                tarjeta("Ingresos y gastos por mes", "Bolivianos, últimos 6 meses", graficosPanel.meses(validos, datos.hoy, { monto }))),
            titular("Bitácora", datos.yo.admin && botonNuevo("Agregar", nuevoMovimiento)),
            verBitacora(),
        ];
    }

    function nuevoMovimiento() {
        abrirVentana("Nuevo ingreso o gasto", formulario("Guardar", [
            crear("fieldset", { class: "panel-tipo" }, crear("legend", { class: "solo-lector" }, "Tipo"),
                ["ingreso", "gasto"].map((tipo) => crear("label", {},
                    crear("input", { type: "radio", name: "tipo", value: tipo, required: true, class: "solo-lector" }),
                    crear("span", {}, icono(tipo), tipo === "ingreso" ? "Ingreso" : "Gasto")))),
            campo("Monto (Bs)", entrada("monto", { inputmode: "decimal", autocomplete: "off", class: "panel-monto", placeholder: "0" })),
            campo("Detalle", entrada("concepto", { maxlength: 200, autocomplete: "off" })),
            campo("Fecha", entrada("fecha", { type: "date", value: datos.hoy, max: datos.hoy })),
            campo("Integrante (opcional)", selectorIntegrante("Ninguno")),
        ], (f) => guardar("agregar-movimiento", {
            tipo: f.get("tipo"), centavos: aCentavos(f.get("monto")), concepto: f.get("concepto"),
            fecha: f.get("fecha"), integrante: f.get("integrante") || null,
        }, "Guardado en la bitácora.")));
    }

    function verBitacora() {
        if (!datos.movimientos.length) return crear("div", { class: "panel-caja" }, vacio("Todavía no hay ingresos ni gastos.", "cuentas"));
        const lista = datos.movimientos.filter((m) => filtro === "todos" || m.tipo === filtro);
        return crear("section", { class: "panel-caja" },
            chips("filtro", [["todos", "Todos"], ["ingreso", "Ingresos"], ["gasto", "Gastos"]], filtro, (id) => {
                filtro = id;
                cuantos = 20;
                mostrarPanel();
            }),
            lista.length ? crear("ul", { class: "panel-filas" }, lista.slice(0, cuantos).map(verMovimiento)) : vacio("No hay movimientos de este tipo."),
            lista.length > cuantos && boton(`Ver más (${lista.length - cuantos})`, () => {
                cuantos += 20;
                mostrarPanel();
            }));
    }

    function verMovimiento(m) {
        const esIngreso = m.tipo === "ingreso";
        return crear("li", { class: m.anulado_el ? "panel-anulado" : null },
            m.integrante
                ? crear("span", { class: "panel-con-marca" }, avatar(m.integrante), crear("span", { class: `panel-marca panel-${m.tipo}` }, icono(m.tipo)))
                : crear("span", { class: `panel-marca panel-marca-grande panel-${m.tipo}` }, icono(m.tipo)),
            crear("div", { class: "panel-fila-texto" },
                crear("strong", {}, m.concepto),
                crear("small", {}, [m.integrante && nombreDe(m.integrante), fechaCorta(m.fecha)].filter(Boolean).join(" · ")),
                crear("small", {}, m.anulado_el
                    ? `Anulado por ${nombreDe(m.anulado_por)}, ${momento(m.anulado_el)}`
                    : `${esIngreso ? "Ingreso" : "Gasto"} registrado por ${nombreDe(m.creado_por)}`)),
            crear("div", { class: "panel-fila-lado" },
                crear("strong", {}, `${esIngreso ? "+" : "−"}${monto(m.centavos)}`),
                datos.yo.admin && !m.anulado_el && !m.cobro && botonIcono("borrar", `Anular ${m.concepto}`, async () => {
                    if (await confirmar("Anular movimiento", `"${m.concepto}" quedará tachado en la bitácora y no sumará.`, "Anular")) hacer("anular-movimiento", { id: m.id }, "Movimiento anulado.");
                })));
    }

    // ---------- Cobros ----------

    // Qué lista está abierta en cada cobro: "pendientes", "pagados" o null. El más nuevo empieza abierto.
    const listaAbierta = new Map();

    const misDeudas = () => datos.pagos.filter((p) => p.integrante === datos.yo.codigo && !p.pagado_el)
        .map((p) => datos.cobros.find((c) => c.id === p.cobro)).filter(Boolean);

    const pagosDe = (cobro) => datos.pagos.filter((p) => p.cobro === cobro.id)
        .map((p) => ({ ...p, nombre: nombreDe(p.integrante) })).sort(porNombre);

    function verCobros() {
        return [
            titular("Cobros", datos.yo.admin && botonNuevo("Crear cobro", nuevoCobro)),
            datos.cobros.length ? datos.cobros.map(verCobro) : crear("div", { class: "panel-caja" }, vacio("Todavía no hay cobros.", "cobros")),
        ];
    }

    function nuevoCobro() {
        const casillas = [...datos.integrantes].sort(porNombre).map((i) => crear("label", { class: "panel-persona-elegir" },
            crear("input", { type: "checkbox", name: "integrantes", value: i.codigo, checked: true }), avatar(i.codigo), crear("span", {}, i.nombre)));
        const marcar = (valor) => casillas.forEach((c) => (c.querySelector("input").checked = valor));
        abrirVentana("Crear cobro", formulario("Crear cobro", [
            campo("Detalle", entrada("concepto", { maxlength: 200, autocomplete: "off", placeholder: "Cuota de enero" })),
            campo("Monto para cada integrante (Bs)", entrada("monto", { inputmode: "decimal", autocomplete: "off", placeholder: "300", class: "panel-monto" })),
            campo("Fecha límite (opcional)", entrada("vence", { type: "date", required: false })),
            crear("fieldset", { class: "panel-quienes" }, crear("legend", {}, "¿A quiénes se cobra?"),
                crear("div", { class: "panel-acciones" }, boton("Todos", () => marcar(true), "panel-boton-chico"), boton("Ninguno", () => marcar(false), "panel-boton-chico")),
                crear("div", { class: "panel-quienes-lista" }, casillas)),
        ], (f) => guardar("crear-cobro", {
            concepto: f.get("concepto"), centavos: aCentavos(f.get("monto")), vence: f.get("vence") || null, integrantes: f.getAll("integrantes"),
        }, "Cobro creado.")));
    }

    function registrarPago(cobro, pago) {
        abrirVentana("Registrar pago",
            crear("div", { class: "panel-pago" }, avatar(pago.integrante, "panel-avatar-grande"), crear("div", {}, crear("strong", {}, pago.nombre), crear("small", {}, cobro.concepto)), crear("strong", {}, monto(cobro.centavos))),
            formulario("Registrar pago", [campo("¿Qué día pagó?", entrada("fecha", { type: "date", value: datos.hoy, max: datos.hoy }))], async (f) => {
                await guardar("pagar-cobro", { id: cobro.id, integrante: pago.integrante, fecha: f.get("fecha") }, `Pago de ${pago.nombre} registrado.`);
                festejar();
            }),
            crear("p", { class: "panel-nota" }, "También se agrega solo como ingreso en la bitácora."));
    }

    function verCobro(cobro, indice) {
        const { admin, codigo } = datos.yo;
        const pagos = pagosDe(cobro);
        const pagados = pagos.filter((p) => p.pagado_el);
        const pendientes = pagos.filter((p) => !p.pagado_el);
        const mio = pagos.find((p) => p.integrante === codigo);
        const porcentaje = pagos.length ? Math.round((pagados.length / pagos.length) * 100) : 0;
        const abierta = listaAbierta.has(cobro.id) ? listaAbierta.get(cobro.id) : indice === 0 ? "pendientes" : null;
        const vencido = cobro.vence && cobro.vence < datos.hoy && pendientes.length > 0;

        const { lienzo, relleno } = graficosPanel.anillo();
        animar(`cobro-${cobro.id}`, porcentaje, (v) => {
            relleno.style.strokeDasharray = `${v} 100`;
            relleno.style.opacity = v ? 1 : 0;
        });

        const fila = (p) => crear("li", {}, avatar(p.integrante), crear("div", { class: "panel-fila-texto" }, crear("strong", {}, p.nombre),
            crear("small", {}, p.pagado_el ? `Pagó el ${fechaCorta(p.pagado_el)}` : "Pendiente")),
        crear("div", { class: "panel-fila-lado" },
            p.pagado_el
                ? [crear("span", { class: "panel-listo" }, icono("hecho")), admin && botonIcono("borrar", `Quitar el pago de ${p.nombre}`, async () => {
                    if (await confirmar("Quitar pago", `Se quitará el pago de ${p.nombre} y se anulará su ingreso en la bitácora.`, "Quitar pago")) {
                        hacer("quitar-pago", { id: cobro.id, integrante: p.integrante }, "Pago quitado.");
                    }
                })]
                : admin && boton("Registrar pago", () => registrarPago(cobro, p), "panel-boton-chico")));

        const lista = abierta === "pagados" ? pagados : pendientes;
        return crear("article", { class: "panel-caja" },
            crear("div", { class: "panel-cobro" },
                crear("div", { class: "panel-cobro-anillo", role: "img", "aria-label": `${porcentaje}% cobrado` }, lienzo, crear("strong", {}, `${porcentaje}%`)),
                crear("div", {},
                    crear("h3", { class: "panel-titulo" }, cobro.concepto),
                    crear("p", { class: "panel-nota" }, `${monto(cobro.centavos)} por integrante`),
                    crear("p", { class: "panel-cobrado" }, crear("strong", {}, monto(pagados.length * cobro.centavos)), ` de ${monto(pagos.length * cobro.centavos)}`),
                    crear("div", { class: "panel-etiquetas" },
                        mio && crear("span", { class: `panel-etiqueta ${mio.pagado_el ? "panel-etiqueta-bien" : "panel-etiqueta-mal"}` }, icono(mio.pagado_el ? "hecho" : "aviso"), mio.pagado_el ? "Ya pagaste" : "Te falta pagar"),
                        cobro.vence && crear("span", { class: "panel-etiqueta" }, `${vencido ? "Venció" : "Hasta"} el ${fechaCorta(cobro.vence)}`)))),
            chips(`cobro-${cobro.id}`, [["pendientes", `Pendientes (${pendientes.length})`], ["pagados", `Ya pagaron (${pagados.length})`]], abierta, (id) => {
                listaAbierta.set(cobro.id, id === abierta ? null : id);
                mostrarPanel();
            }),
            abierta && (lista.length ? crear("ul", { class: "panel-filas panel-filas-dobles" }, lista.map(fila)) : vacio(abierta === "pagados" ? "Nadie pagó todavía." : "¡Todos pagaron!", abierta === "pagados" ? "cobros" : "hecho")),
            admin && !pagados.length && boton("Borrar cobro", async () => {
                if (await confirmar("Borrar cobro", `Se borrará "${cobro.concepto}" para todos.`, "Borrar")) hacer("borrar-cobro", { id: cobro.id }, "Cobro borrado.");
            }, "panel-boton-chico"));
    }

    // ---------- Votaciones ----------

    const sinMiVoto = () => datos.votaciones.filter((v) => !v.cerrada_el && !datos.votos.some((x) => x.votacion === v.id && x.integrante === datos.yo.codigo));

    function verVotaciones() {
        return [
            titular("Votaciones", botonNuevo("Crear votación", nuevaVotacion)),
            datos.votaciones.length
                ? crear("div", { class: "panel-rejilla" }, datos.votaciones.map(verVotacion))
                : crear("div", { class: "panel-caja" }, vacio("Todavía no hay votaciones. ¡Propón la primera!", "votaciones")),
        ];
    }

    function nuevaVotacion() {
        const opciones = crear("div", { class: "panel-formulario" });
        const agregarOpcion = () => {
            const cantidad = opciones.children.length + 1;
            if (cantidad > 12) return avisar("Como mucho 12 opciones.", true);
            opciones.append(campo(`Opción ${cantidad}`, entrada("opcion", { maxlength: 100, required: cantidad <= 2, autocomplete: "off" })));
        };
        agregarOpcion();
        agregarOpcion();
        abrirVentana("Crear votación", formulario("Publicar votación", [
            campo("Pregunta", entrada("pregunta", { maxlength: 300, autocomplete: "off" })),
            opciones,
            boton("+ Otra opción", agregarOpcion, "panel-boton-chico"),
            casilla("Permitir elegir varias opciones", { name: "multiple" }),
        ], (f) => guardar("crear-votacion", {
            pregunta: f.get("pregunta"), multiple: f.has("multiple"), opciones: f.getAll("opcion").filter((o) => o.trim()),
        }, "Votación publicada.")));
    }

    function verVotacion(votacion) {
        const { yo } = datos;
        const votos = datos.votos.filter((v) => v.votacion === votacion.id);
        const personas = new Set(votos.map((v) => v.integrante)).size;
        const mios = votos.filter((v) => v.integrante === yo.codigo).map((v) => v.opcion);

        const votar = (opcion) => {
            const tenia = mios.includes(opcion);
            const elegidas = votacion.multiple
                ? (tenia ? mios.filter((o) => o !== opcion) : [...mios, opcion])
                : (tenia ? [] : [opcion]);
            hacer("votar", { id: votacion.id, opciones: elegidas });
        };

        const verOpcion = (opcion) => {
            const quienes = votos.filter((v) => v.opcion === opcion.id).map((v) => v.integrante).sort((a, b) => nombreDe(a).localeCompare(nombreDe(b), "es"));
            const mia = mios.includes(opcion.id);
            const porcentaje = personas ? Math.round((quienes.length / personas) * 100) : 0;
            const barra = crear("span", { class: "panel-voto-barra" });
            animar(`voto-${opcion.id}`, porcentaje, (v) => (barra.style.width = `${v}%`));
            return crear("li", {},
                crear("button", {
                    type: "button", class: "panel-voto", "aria-pressed": String(mia), "data-foco": `voto-${opcion.id}`,
                    disabled: Boolean(votacion.cerrada_el), onclick: () => votar(opcion.id),
                },
                barra,
                crear("span", { class: `panel-voto-marca${votacion.multiple ? " panel-voto-varias" : ""}` }, mia && icono("hecho")),
                crear("span", { class: "panel-voto-texto" }, opcion.texto),
                crear("strong", {}, `${porcentaje}%`)),
                quienes.length > 0 && crear("div", { class: "panel-quienes-votaron" }, grupoAvatares(quienes),
                    crear("small", {}, `${quienes.length} ${quienes.length === 1 ? "voto" : "votos"}: ${quienes.map(nombreDe).join(", ")}`)));
        };

        return crear("article", { class: "panel-caja" },
            crear("div", { class: "panel-autor" }, avatar(votacion.creado_por), crear("div", {}, crear("strong", {}, nombreDe(votacion.creado_por)), crear("small", { title: momento(votacion.creado_el) }, hace(votacion.creado_el))),
                crear("span", { class: `panel-etiqueta${votacion.cerrada_el ? "" : " panel-etiqueta-bien"}` }, votacion.cerrada_el ? "Cerrada" : "Abierta")),
            crear("h3", { class: "panel-titulo panel-pregunta" }, votacion.pregunta),
            !votacion.cerrada_el && crear("p", { class: "panel-nota" }, votacion.multiple ? "Elige una o varias opciones" : "Elige una opción"),
            crear("ul", { class: "panel-votos" }, datos.opciones.filter((o) => o.votacion === votacion.id).map(verOpcion)),
            crear("div", { class: "panel-pie-voto" },
                crear("small", {}, `Votaron ${personas} de ${datos.integrantes.length}`),
                !votacion.cerrada_el && (yo.admin || votacion.creado_por === yo.codigo) && boton("Cerrar votación", async () => {
                    if (await confirmar("Cerrar votación", "Nadie podrá votar ni cambiar su voto.", "Cerrar votación")) hacer("cerrar-votacion", { id: votacion.id }, "Votación cerrada.");
                }, "panel-boton-chico")));
    }

    // ---------- Comentarios ----------

    function verComentarios() {
        return [
            titular("Comentarios"),
            crear("div", { class: "panel-caja panel-escribir" }, avatar(datos.yo.codigo), formulario("Publicar", [
                crear("textarea", { name: "texto", rows: 2, maxlength: 1000, required: true, placeholder: "Escribe algo para la comparsa…", "aria-label": "Tu comentario" }),
            ], async (f) => {
                await pedir("comentar", { texto: f.get("texto") });
                document.activeElement?.blur();
                await actualizar();
            })),
            datos.comentarios.length
                ? crear("ul", { class: "panel-charla" }, datos.comentarios.map((c) => {
                    const mio = c.integrante === datos.yo.codigo;
                    return crear("li", { class: mio ? "panel-mio" : null }, avatar(c.integrante),
                        crear("div", { class: "panel-globo" },
                            crear("p", { class: "panel-globo-autor" }, crear("strong", {}, mio ? "Tú" : nombreDe(c.integrante)), crear("small", { title: momento(c.creado_el) }, hace(c.creado_el))),
                            crear("p", { class: "panel-globo-texto" }, c.texto)),
                        (datos.yo.admin || mio) && botonIcono("borrar", "Borrar comentario", async () => {
                            if (await confirmar("Borrar comentario", "Se borrará para todos.", "Borrar")) hacer("borrar-comentario", { id: c.id }, "Comentario borrado.");
                        }));
                }))
                : crear("div", { class: "panel-caja" }, vacio("Todavía no hay comentarios. ¡Escribe el primero!", "comentarios")),
        ];
    }

    // ---------- Visitas (el tablero lo dibuja js/visitas.js) ----------

    function verVisitas() {
        const tablero = crear("div", { class: "visitas" }, vacio("Cargando visitas…"));
        visitaContada
            .then(() => pedir("visitas"))
            .then((cifras) => tablero.isConnected && mostrarVisitas(tablero, cifras))
            .catch((error) => tablero.replaceChildren(vacio(error.message)));
        return [titular("Visitas del sitio"), tablero];
    }

    // ---------- Usuarios (solo administradores) ----------

    let buscado = "";

    function verUsuarios() {
        const tarjetas = [...datos.integrantes].sort(porNombre).map((i) => {
            const cuenta = datos.usuarios.find((u) => u.integrante === i.codigo);
            const soyYo = i.codigo === datos.yo.codigo;
            const nodo = crear("button", { type: "button", class: "panel-caja panel-usuario", "data-foco": `usuario-${i.codigo}`, onclick: () => (soyYo ? cambiarClave() : editarUsuario(i, cuenta)) },
                avatar(i.codigo),
                crear("span", { class: "panel-fila-texto" }, crear("strong", {}, i.nombre), crear("small", {}, cuenta ? `@${cuenta.usuario}${soyYo ? " · Tú" : ""}` : "Toca para darle acceso")),
                crear("span", { class: `panel-etiqueta${cuenta ? " panel-etiqueta-bien" : ""}` }, cuenta ? (cuenta.admin ? "Admin" : "Activo") : "Sin usuario"));
            return { nodo, texto: simple(`${i.nombre} ${cuenta?.usuario ?? ""}`) };
        });
        const filtrar = () => tarjetas.forEach(({ nodo, texto }) => (nodo.hidden = !texto.includes(simple(buscado))));
        filtrar();
        return [
            titular("Usuarios"),
            crear("p", { class: "panel-nota" }, `${datos.usuarios.length} de ${datos.integrantes.length} integrantes pueden entrar. Pásales su contraseña en privado; después la pueden cambiar.`),
            crear("input", { type: "search", class: "panel-buscar", placeholder: "Buscar integrante…", "aria-label": "Buscar integrante", value: buscado, oninput(evento) { buscado = evento.target.value; filtrar(); } }),
            crear("div", { class: "panel-rejilla panel-rejilla-usuarios" }, tarjetas.map(({ nodo }) => nodo)),
        ];
    }

    // Sin tildes ni mayúsculas, para buscar
    const simple = (texto) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

    function editarUsuario(i, cuenta) {
        abrirVentana(i.nombre, formulario("Guardar", [
            campo("Usuario", entrada("usuario", { value: cuenta?.usuario ?? "", autocomplete: "off", autocapitalize: "none", spellcheck: "false" })),
            campo(cuenta ? "Contraseña nueva (vacía para no cambiarla)" : "Contraseña", entrada("clave", { autocomplete: "off", autocapitalize: "none", spellcheck: "false", required: !cuenta })),
            casilla("Es administrador", { name: "admin", checked: Boolean(cuenta?.admin) }),
        ], async (f) => {
            const usuario = f.get("usuario").trim().toLowerCase();
            const clave = f.get("clave");
            if (clave) revisarClave(clave);
            else if (usuario !== cuenta?.usuario) throw new Error("Para cambiar el usuario, escribe también una contraseña nueva.");
            await guardar("guardar-usuario", {
                integrante: i.codigo, usuario, admin: f.has("admin"), clave: clave ? await derivarClave(usuario, clave) : null,
            }, `Acceso de ${i.nombre} guardado.`);
        }),
        cuenta && boton("Quitar acceso", async () => {
            if (await confirmar("Quitar acceso", `${i.nombre} no podrá entrar. Sus pagos, votos y comentarios se conservan.`, "Quitar acceso")) {
                cerrarVentanas();
                hacer("quitar-usuario", { integrante: i.codigo }, "Acceso quitado.");
            }
        }, "panel-boton-chico"));
    }

    // ---------- Panel ----------

    function cambiarClave() {
        abrirVentana("Cambiar contraseña", formulario("Cambiar", [
            campo("Contraseña actual", entrada("actual", { type: "password", autocomplete: "current-password" })),
            campo("Contraseña nueva", entrada("nueva", { type: "password", autocomplete: "new-password" })),
            campo("Repite la nueva", entrada("repetida", { type: "password", autocomplete: "new-password" })),
        ], async (f) => {
            revisarClave(f.get("nueva"));
            if (f.get("nueva") !== f.get("repetida")) throw new Error("Las contraseñas nuevas no son iguales.");
            const { usuario } = datos.yo;
            const { token } = await pedir("cambiar-clave", {
                actual: await derivarClave(usuario, f.get("actual")), nueva: await derivarClave(usuario, f.get("nueva")),
            });
            localStorage.setItem(CLAVE_SESION, token);
            cerrarVentanas();
            avisar("Contraseña cambiada.");
        }));
    }

    async function salir() {
        await pedir("salir", {}).catch(() => {});
        localStorage.removeItem(CLAVE_SESION);
        datos = null;
        mostrarEntrada();
    }

    const pestanas = [
        { id: "cuentas", nombre: "Cuentas", ver: verCuentas },
        { id: "cobros", nombre: "Cobros", ver: verCobros, avisos: () => misDeudas().length },
        { id: "votaciones", nombre: "Votaciones", ver: verVotaciones, avisos: () => sinMiVoto().length },
        { id: "comentarios", nombre: "Comentarios", ver: verComentarios },
        { id: "visitas", nombre: "Visitas", ver: verVisitas },
        { id: "usuarios", nombre: "Usuarios", ver: verUsuarios, soloAdmin: true },
    ];

    // El armazón (saludo, menú y contenido) se crea una vez; después solo cambia el contenido
    let armazon = null;

    function quitarArmazon() {
        armazon = null;
        cerrarVentanas();
        document.body.classList.remove("panel-dentro");
    }

    function crearArmazon() {
        const hora = Number(new Date().toLocaleString("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/La_Paz" }));
        const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
        const marca = crear("span", { class: "panel-menu-marca", "aria-hidden": "true" });
        const botones = pestanas.filter((p) => !p.soloAdmin || datos.yo.admin).map((p) => {
            const globito = crear("span", { class: "panel-globito", hidden: true });
            return { ...p, globito, nodo: crear("button", { type: "button", onclick: () => irA(p.id) }, crear("span", { class: "panel-menu-icono" }, icono(p.id), globito), crear("span", {}, p.nombre)) };
        });
        armazon = { admin: datos.yo.admin, marca, botones, contenido: crear("div", { class: "panel-contenido" }) };
        caja.replaceChildren(crear("div", { class: "panel-armazon" },
            crear("header", { class: "panel-cabecera" }, avatar(datos.yo.codigo, "panel-avatar-grande"),
                crear("div", { class: "panel-saludo" }, crear("small", {}, saludo), crear("strong", {}, datos.yo.nombre, datos.yo.admin && crear("span", { class: "panel-etiqueta" }, "Admin"))),
                botonIcono("llave", "Cambiar contraseña", cambiarClave), botonIcono("salir", "Salir", salir)),
            crear("nav", { class: "panel-menu", "aria-label": "Secciones del panel" }, marca, botones.map((b) => b.nodo)),
            armazon.contenido));
        document.body.classList.add("panel-dentro");
    }

    function marcarMenu() {
        for (const { id, nodo, globito, avisos } of armazon.botones) {
            const actual = id === pestana;
            actual ? nodo.setAttribute("aria-current", "true") : nodo.removeAttribute("aria-current");
            const cantidad = avisos?.() ?? 0;
            globito.hidden = !cantidad;
            globito.replaceChildren(String(cantidad), crear("span", { class: "solo-lector" }, cantidad === 1 ? " pendiente" : " pendientes"));
            if (actual) Object.assign(armazon.marca.style, { left: `${nodo.offsetLeft}px`, top: `${nodo.offsetTop}px`, width: `${nodo.offsetWidth}px`, height: `${nodo.offsetHeight}px` });
        }
    }
    addEventListener("resize", () => armazon && marcarMenu());

    function irA(id) {
        pestana = id;
        anteriores = new Map();
        mostrarPanel(true);
        caja.scrollIntoView({ block: "start", behavior: "instant" });
        traerNovedades();
    }

    // entrando: al abrir una pestaña las tarjetas aparecen una por una; al actualizar los datos, no
    function mostrarPanel(entrando = false) {
        if (!armazon || armazon.admin !== datos.yo.admin) {
            crearArmazon();
            entrando = true;
        }
        const actual = armazon.botones.find((b) => b.id === pestana) ?? armazon.botones[0];
        pestana = actual.id;
        const foco = armazon.contenido.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
        pendientesAnimar = [];
        armazon.contenido.classList.toggle("panel-entrando", entrando);
        armazon.contenido.replaceChildren(...[actual.ver()].flat(Infinity).filter(Boolean));
        [...armazon.contenido.children].forEach((hijo, i) => hijo.style.setProperty("--i", Math.min(i, 8)));
        graficosPanel.montar();
        marcarMenu();
        armazon.contenido.getBoundingClientRect(); // fija el valor inicial para que la transición se vea
        pendientesAnimar.forEach((aplicar) => aplicar());
        if (foco) armazon.contenido.querySelector(`[data-foco="${foco}"]`)?.focus({ preventScroll: true });
    }

    async function iniciar() {
        try {
            if (localStorage.getItem(CLAVE_SESION)) return await actualizar();
            if (location.hash === "#primer-admin") return await mostrarPrimerAdmin();
            mostrarEntrada();
        } catch (error) {
            if (!localStorage.getItem(CLAVE_SESION) && location.hash !== "#primer-admin") return; // ya se mostró la entrada
            caja.replaceChildren(crear("p", { class: "panel-vacio" }, error.message), boton("Reintentar", iniciar));
        }
    }

    iniciar();
})();
