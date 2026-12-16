// Panel privado de los integrantes: cuentas, cobros, votaciones, comentarios y visitas.
// El servidor es el Worker de Cloudflare (cloudflare/worker.js, rutas /panel/...).
// Los permisos se revisan allí; aquí solo se esconden los botones que no corresponden.
// Todo texto escrito por personas se agrega como texto, nunca como HTML.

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
    const monto = (centavos) => `Bs ${(centavos / 100).toLocaleString("es-BO", { minimumFractionDigits: centavos % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

    const formatoFecha = new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    const fechaCorta = (fecha) => formatoFecha.format(new Date(`${fecha}T00:00:00Z`));

    const formatoMomento = new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/La_Paz" });
    const momento = (texto) => formatoMomento.format(new Date(`${texto.replace(" ", "T")}Z`));

    const nombreDe = (codigo) => datos.integrantes.find((i) => i.codigo === codigo)?.nombre ?? codigo;
    const porNombre = (a, b) => a.nombre.localeCompare(b.nombre, "es");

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
            if (!caja.querySelector(".panel-desplegable[open]") && !document.activeElement?.closest(".panel form")) mostrarPanel();
        } catch (error) {
            avisar(error.message, true);
        }
    }

    function avisar(texto, error = false) {
        document.querySelector(".panel-aviso")?.remove();
        const aviso = crear("p", { class: `panel-aviso${error ? " panel-aviso-error" : ""}`, role: error ? "alert" : "status" }, texto);
        document.body.append(aviso);
        setTimeout(() => aviso.remove(), error ? 6000 : 3000);
    }

    // Hace una acción, vuelve a leer los datos y avisa el resultado
    async function hacer(accion, cuerpo, mensaje) {
        try {
            await pedir(accion, cuerpo);
            await actualizar();
            if (mensaje) avisar(mensaje);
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

    const desplegable = (titulo, ...contenido) =>
        crear("details", { class: "panel-caja panel-desplegable" }, crear("summary", {}, titulo), contenido);

    const vacio = (texto) => crear("p", { class: "panel-vacio" }, texto);

    // ---------- Entrada ----------

    const camposUsuario = () => [
        campo("Usuario", entrada("usuario", { autocomplete: "username", autocapitalize: "none", spellcheck: "false" })),
        campo("Contraseña", entrada("clave", { type: "password", autocomplete: "current-password" })),
    ];

    function mostrarEntrada(mensaje) {
        caja.replaceChildren(crear("div", { class: "panel-caja panel-entrada" },
            crear("h2", {}, "Entrar"),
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

    function verCuentas() {
        const validos = datos.movimientos.filter((m) => !m.anulado_el);
        const sumar = (tipo) => validos.filter((m) => m.tipo === tipo).reduce((suma, m) => suma + m.centavos, 0);
        const ingresos = sumar("ingreso");
        const gastos = sumar("gasto");
        const dato = (texto, centavos, clase) => crear("p", { class: `panel-dato ${clase}` }, crear("span", {}, texto), crear("strong", {}, monto(centavos)));

        return [
            crear("div", { class: "panel-resumen" },
                dato("Saldo", ingresos - gastos, "panel-saldo"), dato("Ingresos", ingresos, "panel-ingreso"), dato("Gastos", gastos, "panel-gasto")),
            datos.yo.admin && desplegable("+ Agregar ingreso o gasto", formulario("Guardar", [
                crear("fieldset", { class: "panel-opciones" }, crear("legend", {}, "Tipo"),
                    ["ingreso", "gasto"].map((tipo) => crear("label", { class: "panel-casilla" },
                        crear("input", { type: "radio", name: "tipo", value: tipo, required: true }), crear("span", {}, tipo === "ingreso" ? "Ingreso" : "Gasto")))),
                campo("Monto (Bs)", entrada("monto", { inputmode: "decimal", autocomplete: "off" })),
                campo("Detalle", entrada("concepto", { maxlength: 200, autocomplete: "off" })),
                campo("Fecha", entrada("fecha", { type: "date", value: datos.hoy, max: datos.hoy })),
                campo("Integrante (opcional)", selectorIntegrante("Ninguno")),
            ], async (f) => {
                await pedir("agregar-movimiento", {
                    tipo: f.get("tipo"), centavos: aCentavos(f.get("monto")), concepto: f.get("concepto"),
                    fecha: f.get("fecha"), integrante: f.get("integrante") || null,
                });
                await actualizar();
                avisar("Guardado en la bitácora.");
            })),
            crear("h2", { class: "panel-titulo" }, "Bitácora"),
            datos.movimientos.length
                ? crear("ul", { class: "panel-lista" }, datos.movimientos.map(verMovimiento))
                : vacio("Todavía no hay ingresos ni gastos."),
        ];
    }

    function verMovimiento(m) {
        const esIngreso = m.tipo === "ingreso";
        return crear("li", { class: `panel-caja panel-movimiento${m.anulado_el ? " panel-anulado" : ""}` },
            crear("div", { class: "panel-movimiento-texto" },
                crear("strong", {}, m.concepto),
                m.integrante && crear("span", { class: "panel-persona" }, nombreDe(m.integrante)),
                crear("small", {}, `${fechaCorta(m.fecha)} · ${esIngreso ? "Ingreso" : "Gasto"} · Registró ${nombreDe(m.creado_por)}`),
                m.anulado_el && crear("small", {}, `Anulado por ${nombreDe(m.anulado_por)}, ${momento(m.anulado_el)}`)),
            crear("div", { class: "panel-movimiento-lado" },
                crear("strong", { class: esIngreso ? "panel-ingreso" : "panel-gasto" }, `${esIngreso ? "+" : "−"} ${monto(m.centavos)}`),
                datos.yo.admin && !m.anulado_el && !m.cobro && boton("Anular", () => {
                    if (confirm(`¿Anular "${m.concepto}"? Quedará tachado en la bitácora y no sumará.`)) hacer("anular-movimiento", { id: m.id }, "Anulado.");
                }, "panel-boton-chico")));
    }

    // ---------- Cobros ----------

    const pagosDe = (cobro) => datos.pagos.filter((p) => p.cobro === cobro.id)
        .map((p) => ({ ...p, nombre: nombreDe(p.integrante) })).sort(porNombre);

    function verCobros() {
        return [
            datos.yo.admin && desplegable("+ Crear cobro", formularioCobro()),
            datos.cobros.length ? datos.cobros.map(verCobro) : vacio("Todavía no hay cobros."),
        ];
    }

    function formularioCobro() {
        const casillas = [...datos.integrantes].sort(porNombre)
            .map((i) => casilla(i.nombre, { name: "integrantes", value: i.codigo, checked: true }));
        const marcar = (valor) => casillas.forEach((c) => (c.querySelector("input").checked = valor));
        return formulario("Crear cobro", [
            campo("Detalle", entrada("concepto", { maxlength: 200, autocomplete: "off", placeholder: "Cuota de enero" })),
            campo("Monto para cada integrante (Bs)", entrada("monto", { inputmode: "decimal", autocomplete: "off", placeholder: "300" })),
            campo("Fecha límite (opcional)", entrada("vence", { type: "date", required: false })),
            crear("fieldset", { class: "panel-opciones panel-quienes" }, crear("legend", {}, "¿A quiénes se cobra?"),
                crear("div", { class: "panel-acciones" }, boton("Todos", () => marcar(true), "panel-boton-chico"), boton("Ninguno", () => marcar(false), "panel-boton-chico")),
                casillas),
        ], async (f) => {
            await pedir("crear-cobro", {
                concepto: f.get("concepto"), centavos: aCentavos(f.get("monto")), vence: f.get("vence") || null, integrantes: f.getAll("integrantes"),
            });
            await actualizar();
            avisar("Cobro creado.");
        });
    }

    function verCobro(cobro) {
        const pagos = pagosDe(cobro);
        const pagados = pagos.filter((p) => p.pagado_el);
        const pendientes = pagos.filter((p) => !p.pagado_el);
        const { admin } = datos.yo;

        const filaPendiente = (p) => crear("li", {}, crear("span", {}, p.nombre),
            admin && crear("form", {
                class: "panel-pagar",
                onsubmit(evento) {
                    evento.preventDefault();
                    const fecha = new FormData(evento.target).get("fecha");
                    if (confirm(`¿Registrar que ${p.nombre} pagó ${monto(cobro.centavos)} el ${fechaCorta(fecha)}?`)) {
                        hacer("pagar-cobro", { id: cobro.id, integrante: p.integrante, fecha }, `Pago de ${p.nombre} registrado.`);
                    }
                },
            }, entrada("fecha", { type: "date", value: datos.hoy, max: datos.hoy, "aria-label": `Fecha de pago de ${p.nombre}` }),
            crear("button", { class: "panel-boton panel-boton-chico panel-boton-principal" }, "Pagó")));

        const filaPagado = (p) => crear("li", {}, crear("span", {}, p.nombre),
            crear("span", { class: "panel-pagado" }, `✓ ${fechaCorta(p.pagado_el)}`,
                admin && boton("Quitar", () => {
                    if (confirm(`¿Quitar el pago de ${p.nombre}? También se anula su ingreso en la bitácora.`)) {
                        hacer("quitar-pago", { id: cobro.id, integrante: p.integrante }, "Pago quitado.");
                    }
                }, "panel-boton-chico")));

        return crear("article", { class: "panel-caja" },
            crear("h2", { class: "panel-titulo" }, cobro.concepto),
            crear("p", { class: "panel-nota" }, `${monto(cobro.centavos)} por integrante${cobro.vence ? ` · Hasta el ${fechaCorta(cobro.vence)}` : ""}`),
            crear("p", { class: "panel-avance-texto" }, `Pagaron ${pagados.length} de ${pagos.length}: ${monto(pagados.length * cobro.centavos)} de ${monto(pagos.length * cobro.centavos)}`),
            crear("progress", { class: "panel-avance", max: pagos.length || 1, value: pagados.length, "aria-label": "Avance del cobro" }),
            crear("details", { class: "panel-grupo", open: pendientes.length > 0 }, crear("summary", {}, `Pendientes (${pendientes.length})`),
                pendientes.length ? crear("ul", {}, pendientes.map(filaPendiente)) : vacio("¡Todos pagaron!")),
            crear("details", { class: "panel-grupo", open: pagados.length > 0 }, crear("summary", {}, `Ya pagaron (${pagados.length})`),
                pagados.length ? crear("ul", {}, pagados.map(filaPagado)) : vacio("Nadie todavía.")),
            admin && !pagados.length && boton("Borrar cobro", () => {
                if (confirm(`¿Borrar el cobro "${cobro.concepto}"?`)) hacer("borrar-cobro", { id: cobro.id }, "Cobro borrado.");
            }, "panel-boton-chico"));
    }

    // ---------- Votaciones ----------

    function verVotaciones() {
        const opciones = crear("div", { class: "panel-opciones-nuevas" });
        const agregarOpcion = () => {
            if (opciones.children.length >= 12) return;
            const numero = opciones.children.length + 1;
            opciones.append(campo(`Opción ${numero}`, entrada("opcion", { maxlength: 100, required: numero <= 2, autocomplete: "off" })));
        };
        agregarOpcion();
        agregarOpcion();

        return [
            desplegable("+ Crear votación", formulario("Publicar votación", [
                campo("Pregunta", entrada("pregunta", { maxlength: 300, autocomplete: "off" })),
                opciones,
                boton("+ Otra opción", agregarOpcion, "panel-boton-chico"),
                casilla("Permitir elegir varias opciones", { name: "multiple" }),
            ], async (f) => {
                await pedir("crear-votacion", {
                    pregunta: f.get("pregunta"), multiple: f.has("multiple"), opciones: f.getAll("opcion").filter((o) => o.trim()),
                });
                await actualizar();
                avisar("Votación publicada.");
            })),
            datos.votaciones.length ? datos.votaciones.map(verVotacion) : vacio("Todavía no hay votaciones."),
        ];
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
            const quienes = votos.filter((v) => v.opcion === opcion.id).map((v) => nombreDe(v.integrante)).sort((a, b) => a.localeCompare(b, "es"));
            const mia = mios.includes(opcion.id);
            return crear("li", {},
                crear("button", {
                    type: "button", class: `panel-voto${mia ? " panel-voto-mio" : ""}`, "aria-pressed": String(mia),
                    disabled: Boolean(votacion.cerrada_el), onclick: () => votar(opcion.id),
                },
                crear("span", {}, `${mia ? "✓ " : ""}${opcion.texto}`), crear("strong", {}, String(quienes.length)),
                crear("progress", { class: "panel-avance", max: personas || 1, value: quienes.length, "aria-hidden": "true" })),
                quienes.length > 0 && crear("small", {}, quienes.join(", ")));
        };

        return crear("article", { class: "panel-caja" },
            crear("h2", { class: "panel-titulo" }, votacion.pregunta),
            crear("p", { class: "panel-nota" }, `${nombreDe(votacion.creado_por)} · ${momento(votacion.creado_el)} · ${votacion.cerrada_el ? "Cerrada" : votacion.multiple ? "Elige una o varias" : "Elige una"}`),
            crear("ul", { class: "panel-votos" }, datos.opciones.filter((o) => o.votacion === votacion.id).map(verOpcion)),
            crear("p", { class: "panel-nota" }, `Votaron ${personas} de ${datos.integrantes.length}`),
            !votacion.cerrada_el && (yo.admin || votacion.creado_por === yo.codigo) && boton("Cerrar votación", () => {
                if (confirm("¿Cerrar la votación? Nadie podrá votar ni cambiar su voto.")) hacer("cerrar-votacion", { id: votacion.id }, "Votación cerrada.");
            }, "panel-boton-chico"));
    }

    // ---------- Comentarios ----------

    function verComentarios() {
        return [
            crear("div", { class: "panel-caja" }, formulario("Publicar", [
                campo("Escribe un comentario", crear("textarea", { name: "texto", rows: 3, maxlength: 1000, required: true })),
            ], async (f) => {
                await pedir("comentar", { texto: f.get("texto") });
                await actualizar();
            })),
            datos.comentarios.length
                ? crear("ul", { class: "panel-lista" }, datos.comentarios.map((c) => crear("li", { class: "panel-caja" },
                    crear("p", { class: "panel-comentario-autor" }, crear("strong", {}, nombreDe(c.integrante)), crear("small", {}, momento(c.creado_el))),
                    crear("p", { class: "panel-comentario-texto" }, c.texto),
                    (datos.yo.admin || c.integrante === datos.yo.codigo) && boton("Borrar", () => {
                        if (confirm("¿Borrar este comentario?")) hacer("borrar-comentario", { id: c.id }, "Comentario borrado.");
                    }, "panel-boton-chico"))))
                : vacio("Todavía no hay comentarios."),
        ];
    }

    // ---------- Visitas (el tablero lo dibuja js/visitas.js) ----------

    function verVisitas() {
        const tablero = crear("div", { class: "visitas" }, vacio("Cargando visitas…"));
        visitaContada
            .then(() => pedir("visitas"))
            .then((cifras) => tablero.isConnected && mostrarVisitas(tablero, cifras))
            .catch((error) => tablero.replaceChildren(vacio(error.message)));
        return tablero;
    }

    // ---------- Usuarios (solo administradores) ----------

    function verUsuarios() {
        return [
            crear("p", { class: "panel-nota" }, "Quien no tiene usuario no puede entrar. Pásale su contraseña en privado; después la puede cambiar."),
            crear("ul", { class: "panel-lista" }, [...datos.integrantes].sort(porNombre).map((i) => {
                const cuenta = datos.usuarios.find((u) => u.integrante === i.codigo);
                const estado = cuenta ? `${cuenta.usuario}${cuenta.admin ? " · Admin" : ""}` : "Sin usuario";
                const titulo = [crear("span", {}, i.nombre), crear("small", {}, estado)];
                if (i.codigo === datos.yo.codigo) return crear("li", { class: "panel-caja panel-yo" }, titulo);

                return crear("li", {}, crear("details", { class: "panel-caja panel-desplegable panel-usuario" }, crear("summary", {}, titulo),
                    formulario("Guardar", [
                        campo("Usuario", entrada("usuario", { value: cuenta?.usuario ?? "", autocomplete: "off", autocapitalize: "none", spellcheck: "false" })),
                        campo(cuenta ? "Contraseña nueva (vacía para no cambiarla)" : "Contraseña", entrada("clave", { autocomplete: "off", autocapitalize: "none", spellcheck: "false", required: !cuenta })),
                        casilla("Es administrador", { name: "admin", checked: Boolean(cuenta?.admin) }),
                    ], async (f) => {
                        const usuario = f.get("usuario").trim().toLowerCase();
                        const clave = f.get("clave");
                        if (clave) revisarClave(clave);
                        else if (usuario !== cuenta?.usuario) throw new Error("Para cambiar el usuario, escribe también una contraseña nueva.");
                        await pedir("guardar-usuario", {
                            integrante: i.codigo, usuario, admin: f.has("admin"), clave: clave ? await derivarClave(usuario, clave) : null,
                        });
                        await actualizar();
                        avisar(`Acceso de ${i.nombre} guardado.`);
                    }),
                    cuenta && boton("Quitar acceso", () => {
                        if (confirm(`¿Quitar el acceso de ${i.nombre}? Sus pagos, votos y comentarios se conservan.`)) {
                            hacer("quitar-usuario", { integrante: i.codigo }, "Acceso quitado.");
                        }
                    }, "panel-boton-chico")));
            })),
        ];
    }

    // ---------- Panel ----------

    function formularioClave() {
        return desplegable("Cambiar contraseña", formulario("Cambiar", [
            campo("Contraseña actual", entrada("actual", { type: "password", autocomplete: "current-password" })),
            campo("Contraseña nueva", entrada("nueva", { type: "password", autocomplete: "new-password" })),
            campo("Repite la nueva", entrada("repetida", { type: "password", autocomplete: "new-password" })),
        ], async (f, form) => {
            revisarClave(f.get("nueva"));
            if (f.get("nueva") !== f.get("repetida")) throw new Error("Las contraseñas nuevas no son iguales.");
            const { usuario } = datos.yo;
            const { token } = await pedir("cambiar-clave", {
                actual: await derivarClave(usuario, f.get("actual")), nueva: await derivarClave(usuario, f.get("nueva")),
            });
            localStorage.setItem(CLAVE_SESION, token);
            form.reset();
            form.closest("details").open = false;
            avisar("Contraseña cambiada.");
        }));
    }

    async function salir() {
        await pedir("salir", {}).catch(() => {});
        localStorage.removeItem(CLAVE_SESION);
        datos = null;
        mostrarEntrada();
    }

    function mostrarPanel() {
        const pestanas = [
            ["cuentas", "Cuentas", verCuentas],
            ["cobros", "Cobros", verCobros],
            ["votaciones", "Votaciones", verVotaciones],
            ["comentarios", "Comentarios", verComentarios],
            ["visitas", "Visitas", verVisitas],
            ...(datos.yo.admin ? [["usuarios", "Usuarios", verUsuarios]] : []),
        ];
        const actual = pestanas.find(([id]) => id === pestana) ?? pestanas[0];
        const debo = datos.pagos.filter((p) => p.integrante === datos.yo.codigo && !p.pagado_el)
            .map((p) => datos.cobros.find((c) => c.id === p.cobro)).filter(Boolean);

        caja.replaceChildren(
            crear("div", { class: "panel-cabecera" },
                crear("p", {}, "Hola, ", crear("strong", {}, datos.yo.nombre), datos.yo.admin && crear("small", {}, " · Admin")),
                boton("Salir", salir, "panel-boton-chico")),
            debo.length > 0 && crear("p", { class: "panel-caja panel-debo" },
                `Tienes pendiente ${monto(debo.reduce((suma, c) => suma + c.centavos, 0))}: ${debo.map((c) => c.concepto).join(", ")}.`) || "",
            crear("nav", { class: "panel-pestanas", "aria-label": "Secciones del panel" }, pestanas.map(([id, nombre]) =>
                crear("button", {
                    type: "button", "aria-current": id === actual[0] ? "true" : null,
                    onclick() {
                        pestana = id;
                        mostrarPanel();
                        traerNovedades();
                    },
                }, nombre))),
            crear("div", { class: "panel-contenido" }, actual[2]()),
            formularioClave());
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
