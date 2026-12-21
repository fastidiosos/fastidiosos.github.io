// Contador de visitas de fastidiosos.github.io, en Cloudflare Workers con una base D1.
//
//   POST /visita   cuerpo {"ruta": "/integrantes/", "nueva": true}
//                  suma una visita a esa página ("nueva" suma también una persona)
//                  y responde {"ok": true}; los números solo se ven dentro del panel
//   GET  /panel/visitas  (solo integrantes)  responde {"paginas": {"/": {"visitas", "personas"}, ...}, "total", "desde" (día),
//                  "hoy", "dias": [{"dia": "2026-12-10", "visitas", "personas"}, ...]  (últimos 60 días),
//                  "reportes": {"origen": [{"valor": "Facebook", "visitas"}, ...], "pais", "ciudad",
//                               "dispositivo", "sistema", "navegador", "hora"}}  (últimos 30 días)
//
//   GET  /integrantes  responde {"integrantes": [{"codigo": "F01", "nombre", "foto"}, ...]}
//
//   /panel/...  panel privado de los integrantes (usuario y contraseña), ver más abajo
//
// País y ciudad los da Cloudflare (aproximados, por la conexión). No se guarda la IP ni nada
// que identifique a una persona: solo totales por día.
//
// Necesita la base D1 conectada con el nombre DB (ver cloudflare/LEEME.md).

// Páginas desde las que se aceptan visitas
const ORIGENES = ["https://fastidiosos.github.io", "http://localhost:8123"];

// Bolivia está en UTC-4 todo el año: los días se cuentan en esa hora
const HORA_BOLIVIA = "-4 hours";

// Solo rutas cortas del sitio, como "/", "/historia/" o "/publicaciones/bienvenidos/"
const RUTA_VALIDA = /^\/([a-z0-9-]{1,40}\/){0,2}$/;

// Las publicaciones muestran en público cuántas veces se vieron (el resto de las cifras es solo para el panel)
const RUTA_PUBLICACION = /^\/publicaciones\/[a-z0-9-]{1,40}\/$/;

function normalizarRuta(ruta) {
    let limpia = String(ruta || "/").toLowerCase().split(/[?#]/)[0].replace(/index\.html$/, "");
    if (!limpia.endsWith("/")) limpia += "/";
    return RUTA_VALIDA.test(limpia) ? limpia : null;
}

// Fecha de hoy en Bolivia, como "2026-12-10"
function diaBolivia() {
    return new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// ---------- Reportes: de dónde llegan, dispositivo, país... ----------

const REPORTES = ["origen", "pais", "ciudad", "dispositivo", "sistema", "navegador", "hora"];

// De qué sitio llegó la visita, a partir del dominio que manda la página (document.referrer)
function clasificarOrigen(dominio, agente) {
    const d = String(dominio || "").toLowerCase().replace(/^www\./, "").slice(0, 100);
    if (!d) {
        // El navegador de la app de Facebook o Instagram a veces no dice de dónde viene
        if (/FBAN|FBAV|FB_IAB/.test(agente)) return "Facebook";
        if (/Instagram/.test(agente)) return "Instagram";
        return "Directo";
    }
    if (d === "fastidiosos.github.io" || d === "localhost") return "Dentro del sitio";
    const sitios = [
        [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "Facebook"],
        [/(^|\.)instagram\.com$/, "Instagram"],
        [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
        [/(^|\.)tiktok\.com$/, "TikTok"],
        [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
        [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "X (Twitter)"],
        [/(^|\.)google\.[a-z.]+$/, "Google"],
        [/(^|\.)bing\.com$/, "Bing"],
        [/(^|\.)github\.com$/, "GitHub"],
    ];
    return sitios.find(([patron]) => patron.test(d))?.[1] ?? "Otros sitios";
}

function clasificarDispositivo(agente) {
    if (/iPad|Tablet/i.test(agente) || (/Android/.test(agente) && !/Mobile/.test(agente))) return "Tablet";
    if (/Mobi|iPhone|iPod|Android/i.test(agente)) return "Celular";
    return "Computadora";
}

function clasificarSistema(agente) {
    if (/iPhone|iPad|iPod/.test(agente)) return "iPhone / iPad";
    if (/Android/.test(agente)) return "Android";
    if (/Windows/.test(agente)) return "Windows";
    if (/Mac OS X|Macintosh/.test(agente)) return "Mac";
    if (/CrOS/.test(agente)) return "Chromebook";
    if (/Linux/.test(agente)) return "Linux";
    return "Otro";
}

function clasificarNavegador(agente) {
    const navegadores = [
        [/FBAN|FBAV|FB_IAB/, "App de Facebook"],
        [/Instagram/, "App de Instagram"],
        [/SamsungBrowser/, "Samsung Internet"],
        [/Edg(e|A|iOS)?\//, "Edge"],
        [/OPR\/|Opera/, "Opera"],
        [/Firefox|FxiOS/, "Firefox"],
        [/Chrome|CriOS/, "Chrome"],
        [/Safari/, "Safari"],
    ];
    return navegadores.find(([patron]) => patron.test(agente))?.[1] ?? "Otro";
}

function datosReporte(peticion, cuerpo) {
    const agente = peticion.headers.get("User-Agent") || "";
    const cf = peticion.cf || {};
    const hora = String(new Date(Date.now() - 4 * 60 * 60 * 1000).getUTCHours()).padStart(2, "0");
    const recortar = (texto, otro) => String(texto || otro).slice(0, 60);
    return {
        origen: clasificarOrigen(cuerpo?.de, agente),
        pais: recortar(cf.country, "XX"),
        ciudad: cf.city ? recortar(`${cf.city}|${cf.country || "XX"}`) : "Desconocida",
        dispositivo: clasificarDispositivo(agente),
        sistema: clasificarSistema(agente),
        navegador: clasificarNavegador(agente),
        hora,
    };
}

function cabeceras(origen) {
    const permitido = ORIGENES.includes(origen) ? origen : ORIGENES[0];
    return {
        "Access-Control-Allow-Origin": permitido,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Access-Control-Max-Age": "86400",
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        Vary: "Origin",
    };
}

function responder(datos, origen, estado = 200) {
    return new Response(JSON.stringify(datos), { status: estado, headers: cabeceras(origen) });
}

async function sumarVisita(peticion, env, origen) {
    if (!ORIGENES.includes(origen)) return responder({ error: "origen no permitido" }, origen, 403);

    let cuerpo;
    try {
        cuerpo = JSON.parse(await peticion.text());
    } catch {
        return responder({ error: "cuerpo inválido" }, origen, 400);
    }

    const ruta = normalizarRuta(cuerpo?.ruta);
    if (!ruta) return responder({ error: "ruta inválida" }, origen, 400);

    const persona = cuerpo.nueva === true ? 1 : 0;
    const detalle = datosReporte(peticion, cuerpo);
    await env.DB.batch([
        env.DB.prepare(
            `INSERT INTO visitas (ruta, visitas, personas) VALUES (?1, 1, ?2)
             ON CONFLICT(ruta) DO UPDATE SET visitas = visitas + 1, personas = personas + ?2`
        ).bind(ruta, persona),
        env.DB.prepare(
            `INSERT INTO visitas_dia (dia, ruta, visitas, personas) VALUES (date('now', '${HORA_BOLIVIA}'), ?1, 1, ?2)
             ON CONFLICT(dia, ruta) DO UPDATE SET visitas = visitas + 1, personas = personas + ?2`
        ).bind(ruta, persona),
        ...REPORTES.map((tipo) =>
            env.DB.prepare(
                `INSERT INTO visitas_detalle (dia, tipo, valor, visitas) VALUES (date('now', '${HORA_BOLIVIA}'), ?1, ?2, 1)
                 ON CONFLICT(dia, tipo, valor) DO UPDATE SET visitas = visitas + 1`
            ).bind(tipo, detalle[tipo])
        ),
    ]);

    // En una publicación, devuelve sus vistas ya contando esta
    if (RUTA_PUBLICACION.test(ruta)) {
        const vistas = await env.DB.prepare("SELECT SUM(visitas) AS vistas FROM visitas_dia WHERE ruta = ?1").bind(ruta).first("vistas");
        return responder({ ok: true, vistas: vistas ?? 0 }, origen);
    }
    return responder({ ok: true }, origen);
}

// Vistas de varias publicaciones a la vez (para las tarjetas del Inicio y de Publicaciones).
// GET /vistas?ruta=/publicaciones/a/&ruta=/publicaciones/b/  →  { "/publicaciones/a/": 12, ... }
async function listarVistas(peticion, origen, env) {
    const rutas = [...new Set(new URL(peticion.url).searchParams.getAll("ruta").map(normalizarRuta))]
        .filter((ruta) => ruta && RUTA_PUBLICACION.test(ruta))
        .slice(0, 30);
    if (!rutas.length) return responder({}, origen);
    const { results } = await env.DB.prepare(
        `SELECT ruta, SUM(visitas) AS vistas FROM visitas_dia WHERE ruta IN (${rutas.map((_, i) => `?${i + 1}`).join(", ")}) GROUP BY ruta`
    ).bind(...rutas).all();
    const vistas = Object.fromEntries(rutas.map((ruta) => [ruta, 0]));
    for (const fila of results) vistas[fila.ruta] = fila.vistas;
    return responder(vistas, origen);
}

async function listarVisitas(env, origen) {
    // Las tres lecturas van juntas, así ven exactamente las mismas visitas y los números cuadran
    const [{ results }, { results: dias }, { results: detalle }] = await env.DB.batch([
        // Los totales por página salen de la misma tabla por día que el gráfico: así cuadran siempre
        env.DB.prepare(
            `SELECT ruta, SUM(visitas) AS visitas, SUM(personas) AS personas, MIN(dia) AS desde
             FROM visitas_dia GROUP BY ruta ORDER BY visitas DESC`
        ),
        env.DB.prepare(
            `SELECT dia, SUM(visitas) AS visitas, SUM(personas) AS personas FROM visitas_dia
             WHERE dia >= date('now', '${HORA_BOLIVIA}', '-59 days')
             GROUP BY dia ORDER BY dia`
        ),
        env.DB.prepare(
            `SELECT tipo, valor, SUM(visitas) AS visitas FROM visitas_detalle
             WHERE dia >= date('now', '${HORA_BOLIVIA}', '-29 days')
             GROUP BY tipo, valor ORDER BY visitas DESC`
        ),
    ]);
    const paginas = {};
    let total = 0;
    let desde = null;
    for (const fila of results) {
        paginas[fila.ruta] = { visitas: fila.visitas, personas: fila.personas };
        total += fila.visitas;
        if (!desde || fila.desde < desde) desde = fila.desde;
    }

    const reportes = Object.fromEntries(REPORTES.map((tipo) => [tipo, []]));
    for (const fila of detalle) reportes[fila.tipo]?.push({ valor: fila.valor, visitas: fila.visitas });

    return responder({ paginas, total, desde, hoy: diaBolivia(), dias, reportes }, origen);
}

async function listarIntegrantes(env, origen) {
    const { results } = await env.DB.prepare("SELECT codigo, nombre, foto FROM integrantes ORDER BY codigo").all();
    return responder({ integrantes: results }, origen);
}

// ---------- Panel de integrantes ----------
//
// Todo el panel exige haber entrado, menos "entrar" y "primer-admin".
// La sesión viaja en la cabecera Authorization: Bearer <token>; en la base se guarda solo su hash.
// La contraseña nunca llega aquí: el navegador manda una clave derivada de ella (PBKDF2, js/panel.js)
// y la base guarda el hash de esa clave con una sal distinta para cada usuario.
// Los montos se guardan en centavos para que las sumas sean exactas.

class Fallo extends Error {
    constructor(mensaje, estado = 400) {
        super(mensaje);
        this.estado = estado;
    }
}

const DIAS_SESION = 30;
const MAX_INTENTOS = 8; // por usuario, cada 15 minutos

const aHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const azar = (cantidad) => aHex(crypto.getRandomValues(new Uint8Array(cantidad)));
const sha256 = async (texto) => aHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto)));

// --- Revisión de los datos que llegan ---

function leerTexto(valor, nombre, maximo) {
    const texto = typeof valor === "string" ? valor.trim() : "";
    if (!texto) throw new Fallo(`Falta ${nombre}.`);
    if (texto.length > maximo) throw new Fallo(`Demasiado largo: ${nombre} (máximo ${maximo} letras).`);
    return texto;
}

function leerId(valor) {
    if (!Number.isSafeInteger(valor) || valor < 1) throw new Fallo("Dato inválido.");
    return valor;
}

function leerCentavos(valor) {
    if (!Number.isSafeInteger(valor) || valor < 1 || valor > 1e9) throw new Fallo("El monto no es válido.");
    return valor;
}

function leerFecha(valor) {
    const fecha = new Date(`${valor}T00:00:00Z`);
    if (!/^20\d\d-\d\d-\d\d$/.test(valor) || isNaN(fecha) || fecha.toISOString().slice(0, 10) !== valor) {
        throw new Fallo("La fecha no es válida.");
    }
    return valor;
}

function leerFechaPasada(valor) {
    if (leerFecha(valor) > diaBolivia()) throw new Fallo("La fecha no puede ser futura.");
    return valor;
}

function leerUsuario(valor) {
    const usuario = String(valor ?? "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) {
        throw new Fallo("El usuario debe tener de 3 a 30 letras sin tildes, números, punto o guion.");
    }
    return usuario;
}

function leerClave(valor) {
    if (!/^[0-9a-f]{64}$/.test(valor ?? "")) throw new Fallo("La contraseña no es válida.");
    return valor;
}

async function leerIntegrante(env, valor) {
    const codigo = leerTexto(valor, "el integrante", 20);
    const fila = await env.DB.prepare("SELECT codigo FROM integrantes WHERE codigo = ?1").bind(codigo).first();
    if (!fila) throw new Fallo("Ese integrante no existe.");
    return codigo;
}

// --- Usuarios y sesiones ---

// Cuenta el intento antes de revisar la contraseña; si acierta, se borra la cuenta
async function contarIntento(env, nombre) {
    await env.DB.prepare("DELETE FROM intentos WHERE hasta < datetime('now')").run();
    const { fallos } = await env.DB.prepare(
        `INSERT INTO intentos (usuario, fallos, hasta) VALUES (?1, 1, datetime('now', '+15 minutes'))
         ON CONFLICT(usuario) DO UPDATE SET fallos = fallos + 1 RETURNING fallos`
    ).bind(nombre).first();
    if (fallos > MAX_INTENTOS) throw new Fallo("Demasiados intentos. Espera 15 minutos y vuelve a probar.", 429);
}

const olvidarIntentos = (env, nombre) => env.DB.prepare("DELETE FROM intentos WHERE usuario = ?1").bind(nombre).run();

async function abrirSesion(env, integrante) {
    const token = azar(32);
    await env.DB.batch([
        env.DB.prepare("DELETE FROM sesiones WHERE vence < datetime('now')"),
        env.DB.prepare(`INSERT INTO sesiones (token_hash, integrante, vence) VALUES (?1, ?2, datetime('now', '+${DIAS_SESION} days'))`)
            .bind(await sha256(token), integrante),
    ]);
    return { token };
}

async function guardarUsuario(env, { integrante, usuario, clave, admin }) {
    const sal = azar(16);
    await env.DB.batch([
        env.DB.prepare(
            `INSERT INTO usuarios (integrante, usuario, sal, hash, admin) VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(integrante) DO UPDATE SET usuario = ?2, sal = ?3, hash = ?4, admin = ?5`
        ).bind(integrante, usuario, sal, await sha256(`${sal}:${clave}`), admin ? 1 : 0),
        // Con contraseña nueva, las sesiones abiertas dejan de servir
        env.DB.prepare("DELETE FROM sesiones WHERE integrante = ?1").bind(integrante),
    ]);
}

async function usuarioLibre(env, usuario, integrante) {
    const otro = await env.DB.prepare("SELECT 1 FROM usuarios WHERE usuario = ?1 AND integrante <> ?2").bind(usuario, integrante).first();
    if (otro) throw new Fallo("Ese nombre de usuario ya lo tiene otro integrante.", 409);
}

async function entrar(env, datos) {
    const usuario = leerUsuario(datos.usuario);
    const clave = leerClave(datos.clave);
    await contarIntento(env, usuario);
    const fila = await env.DB.prepare(
        "SELECT u.integrante, u.sal, u.hash FROM usuarios u JOIN integrantes i ON i.codigo = u.integrante WHERE u.usuario = ?1"
    ).bind(usuario).first();
    if (!fila || (await sha256(`${fila.sal}:${clave}`)) !== fila.hash) {
        throw new Fallo("Usuario o contraseña incorrectos. Si todavía no tienes usuario, pídeselo a un administrador.", 401);
    }
    await olvidarIntentos(env, usuario);
    return abrirSesion(env, fila.integrante);
}

// El código sale de la consola de D1 (agregar-panel.sql) y sirve una sola vez
async function primerAdmin(env, datos) {
    const codigo = leerTexto(datos.codigo, "el código", 40).toLowerCase();
    const usuario = leerUsuario(datos.usuario);
    const clave = leerClave(datos.clave);
    await contarIntento(env, "#primer-admin");
    const valido = await env.DB.prepare("SELECT 1 FROM ajustes WHERE clave = 'codigo_inicial' AND valor = ?1").bind(codigo).first();
    if (!valido) throw new Fallo("El código no es correcto o ya se usó.", 401);
    const integrante = await leerIntegrante(env, datos.integrante);
    await usuarioLibre(env, usuario, integrante);
    const usado = await env.DB.prepare("DELETE FROM ajustes WHERE clave = 'codigo_inicial' AND valor = ?1 RETURNING clave").bind(codigo).first();
    if (!usado) throw new Fallo("El código no es correcto o ya se usó.", 401);
    await guardarUsuario(env, { integrante, usuario, clave, admin: true });
    await olvidarIntentos(env, "#primer-admin");
    return abrirSesion(env, integrante);
}

async function quienEs(peticion, env) {
    const token = (peticion.headers.get("Authorization") || "").match(/^Bearer ([0-9a-f]{64})$/)?.[1];
    const tokenHash = token && (await sha256(token));
    const yo = token && (await env.DB.prepare(
        `SELECT i.codigo, i.nombre, u.usuario, u.sal, u.hash, u.admin
         FROM sesiones s JOIN usuarios u ON u.integrante = s.integrante JOIN integrantes i ON i.codigo = s.integrante
         WHERE s.token_hash = ?1 AND s.vence > datetime('now')`
    ).bind(tokenHash).first());
    if (!yo) throw new Fallo("Tu sesión terminó. Vuelve a entrar.", 401);
    return { ...yo, tokenHash };
}

// --- Lo que se ve en el panel ---

async function leerPanel(env, yo) {
    const consultas = {
        integrantes: "SELECT codigo, nombre, foto FROM integrantes",
        movimientos: "SELECT * FROM movimientos ORDER BY fecha DESC, id DESC",
        cobros: "SELECT * FROM cobros ORDER BY id DESC",
        pagos: "SELECT * FROM cobros_integrantes",
        votaciones: "SELECT * FROM votaciones ORDER BY id DESC",
        opciones: "SELECT * FROM votaciones_opciones ORDER BY id",
        votos: "SELECT * FROM votos",
        comentarios: "SELECT * FROM comentarios ORDER BY id DESC LIMIT 200",
    };
    if (yo.admin) consultas.usuarios = "SELECT integrante, usuario, admin FROM usuarios";
    const nombres = Object.keys(consultas);
    const respuestas = await env.DB.batch(nombres.map((nombre) => env.DB.prepare(consultas[nombre])));
    return {
        yo: { codigo: yo.codigo, nombre: yo.nombre, usuario: yo.usuario, admin: Boolean(yo.admin) },
        hoy: diaBolivia(),
        ...Object.fromEntries(nombres.map((nombre, i) => [nombre, respuestas[i].results])),
    };
}

// --- Acciones de cualquier integrante ---

const accionesIntegrante = {
    async salir(env, yo) {
        await env.DB.prepare("DELETE FROM sesiones WHERE token_hash = ?1").bind(yo.tokenHash).run();
    },

    async "cambiar-clave"(env, yo, datos) {
        const nueva = leerClave(datos.nueva);
        await contarIntento(env, yo.usuario);
        if ((await sha256(`${yo.sal}:${leerClave(datos.actual)}`)) !== yo.hash) throw new Fallo("La contraseña actual no es correcta.");
        await olvidarIntentos(env, yo.usuario);
        await guardarUsuario(env, { integrante: yo.codigo, usuario: yo.usuario, clave: nueva, admin: yo.admin });
        return abrirSesion(env, yo.codigo);
    },

    async comentar(env, yo, datos) {
        await env.DB.prepare("INSERT INTO comentarios (integrante, texto) VALUES (?1, ?2)")
            .bind(yo.codigo, leerTexto(datos.texto, "el comentario", 1000)).run();
    },

    async "borrar-comentario"(env, yo, datos) {
        const fila = await env.DB.prepare("DELETE FROM comentarios WHERE id = ?1 AND (integrante = ?2 OR ?3 = 1) RETURNING id")
            .bind(leerId(datos.id), yo.codigo, yo.admin).first();
        if (!fila) throw new Fallo("Solo puedes borrar tus propios comentarios.", 403);
    },

    async "crear-votacion"(env, yo, datos) {
        const pregunta = leerTexto(datos.pregunta, "la pregunta", 300);
        if (!Array.isArray(datos.opciones)) throw new Fallo("Faltan las opciones.");
        const opciones = datos.opciones.map((opcion) => leerTexto(opcion, "la opción", 100));
        if (opciones.length < 2 || opciones.length > 12) throw new Fallo("Pon entre 2 y 12 opciones.");
        if (new Set(opciones.map((o) => o.toLowerCase())).size < opciones.length) throw new Fallo("Hay opciones repetidas.");
        await env.DB.batch([
            env.DB.prepare("INSERT INTO votaciones (pregunta, multiple, creado_por) VALUES (?1, ?2, ?3)")
                .bind(pregunta, datos.multiple === true ? 1 : 0, yo.codigo),
            env.DB.prepare(
                `INSERT INTO votaciones_opciones (votacion, texto)
                 SELECT (SELECT MAX(id) FROM votaciones), value FROM json_each(?1) ORDER BY key`
            ).bind(JSON.stringify(opciones)),
        ]);
    },

    // Reemplaza el voto anterior; sin opciones, lo retira
    async votar(env, yo, datos) {
        const id = leerId(datos.id);
        if (!Array.isArray(datos.opciones)) throw new Fallo("Dato inválido.");
        const elegidas = [...new Set(datos.opciones.map(leerId))];
        const votacion = await env.DB.prepare("SELECT multiple, cerrada_el FROM votaciones WHERE id = ?1").bind(id).first();
        if (!votacion) throw new Fallo("Esa votación no existe.", 404);
        if (votacion.cerrada_el) throw new Fallo("Esta votación ya está cerrada.");
        if (!votacion.multiple && elegidas.length > 1) throw new Fallo("Solo puedes elegir una opción.");
        await env.DB.batch([
            env.DB.prepare("DELETE FROM votos WHERE votacion = ?1 AND integrante = ?2").bind(id, yo.codigo),
            env.DB.prepare(
                `INSERT INTO votos (votacion, opcion, integrante)
                 SELECT votacion, id, ?2 FROM votaciones_opciones
                 WHERE votacion = ?1 AND id IN (SELECT value FROM json_each(?3))`
            ).bind(id, yo.codigo, JSON.stringify(elegidas)),
        ]);
    },

    async "cerrar-votacion"(env, yo, datos) {
        const fila = await env.DB.prepare(
            `UPDATE votaciones SET cerrada_el = datetime('now')
             WHERE id = ?1 AND cerrada_el IS NULL AND (creado_por = ?2 OR ?3 = 1) RETURNING id`
        ).bind(leerId(datos.id), yo.codigo, yo.admin).first();
        if (!fila) throw new Fallo("Solo la puede cerrar quien la creó o un administrador.", 403);
    },
};

// --- Acciones solo para administradores ---

const accionesAdmin = {
    async "agregar-movimiento"(env, yo, datos) {
        if (!["ingreso", "gasto"].includes(datos.tipo)) throw new Fallo("Elige si es ingreso o gasto.");
        await env.DB.prepare(
            "INSERT INTO movimientos (tipo, centavos, concepto, fecha, integrante, creado_por) VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
        ).bind(
            datos.tipo, leerCentavos(datos.centavos), leerTexto(datos.concepto, "el detalle", 200), leerFechaPasada(datos.fecha),
            datos.integrante ? await leerIntegrante(env, datos.integrante) : null, yo.codigo
        ).run();
    },

    // Nada se borra de la bitácora: un error se anula y queda a la vista quién lo anuló
    async "anular-movimiento"(env, yo, datos) {
        const fila = await env.DB.prepare(
            `UPDATE movimientos SET anulado_por = ?2, anulado_el = datetime('now')
             WHERE id = ?1 AND anulado_el IS NULL AND cobro IS NULL RETURNING id`
        ).bind(leerId(datos.id), yo.codigo).first();
        if (!fila) throw new Fallo("No se puede anular. Si es el pago de un cobro, quita el pago desde Cobros.");
    },

    async "crear-cobro"(env, yo, datos) {
        if (!Array.isArray(datos.integrantes) || !datos.integrantes.length) throw new Fallo("Elige al menos un integrante.");
        const valores = [
            leerTexto(datos.concepto, "el detalle", 200), leerCentavos(datos.centavos),
            datos.vence ? leerFecha(datos.vence) : null, yo.codigo,
        ];
        await env.DB.batch([
            env.DB.prepare("INSERT INTO cobros (concepto, centavos, vence, creado_por) VALUES (?1, ?2, ?3, ?4)").bind(...valores),
            env.DB.prepare(
                `INSERT INTO cobros_integrantes (cobro, integrante)
                 SELECT (SELECT MAX(id) FROM cobros), codigo FROM integrantes
                 WHERE codigo IN (SELECT value FROM json_each(?1))`
            ).bind(JSON.stringify(datos.integrantes.map(String))),
        ]);
    },

    // El pago de un cobro entra solo a la bitácora como ingreso de ese integrante
    async "pagar-cobro"(env, yo, datos) {
        const valores = [leerId(datos.id), leerTexto(datos.integrante, "el integrante", 20), leerFechaPasada(datos.fecha), yo.codigo];
        const [, pago] = await env.DB.batch([
            env.DB.prepare(
                `INSERT INTO movimientos (tipo, centavos, concepto, fecha, integrante, cobro, creado_por)
                 SELECT 'ingreso', c.centavos, 'Pago: ' || c.concepto, ?3, p.integrante, c.id, ?4
                 FROM cobros_integrantes p JOIN cobros c ON c.id = p.cobro
                 WHERE p.cobro = ?1 AND p.integrante = ?2 AND p.pagado_el IS NULL`
            ).bind(...valores),
            env.DB.prepare(
                `UPDATE cobros_integrantes SET pagado_el = ?3, registrado_por = ?4
                 WHERE cobro = ?1 AND integrante = ?2 AND pagado_el IS NULL RETURNING cobro`
            ).bind(...valores),
        ]);
        if (!pago.results.length) throw new Fallo("Ese pago ya estaba registrado.", 409);
    },

    async "quitar-pago"(env, yo, datos) {
        const id = leerId(datos.id);
        const integrante = leerTexto(datos.integrante, "el integrante", 20);
        await env.DB.batch([
            env.DB.prepare(
                `UPDATE movimientos SET anulado_por = ?3, anulado_el = datetime('now')
                 WHERE cobro = ?1 AND integrante = ?2 AND anulado_el IS NULL`
            ).bind(id, integrante, yo.codigo),
            env.DB.prepare("UPDATE cobros_integrantes SET pagado_el = NULL, registrado_por = NULL WHERE cobro = ?1 AND integrante = ?2")
                .bind(id, integrante),
        ]);
    },

    async "borrar-cobro"(env, yo, datos) {
        const id = leerId(datos.id);
        const fila = await env.DB.prepare(
            `DELETE FROM cobros WHERE id = ?1
             AND NOT EXISTS (SELECT 1 FROM cobros_integrantes WHERE cobro = ?1 AND pagado_el IS NOT NULL) RETURNING id`
        ).bind(id).first();
        if (!fila) throw new Fallo("No se puede borrar un cobro que ya tiene pagos.");
        await env.DB.prepare("DELETE FROM cobros_integrantes WHERE cobro = ?1").bind(id).run();
    },

    async "guardar-usuario"(env, yo, datos) {
        const integrante = await leerIntegrante(env, datos.integrante);
        const admin = datos.admin === true;
        // Así siempre queda al menos un administrador
        if (integrante === yo.codigo) throw new Fallo("Tu propia contraseña se cambia con el botón Cambiar contraseña.");
        if (!datos.clave) {
            const fila = await env.DB.prepare("UPDATE usuarios SET admin = ?2 WHERE integrante = ?1 RETURNING integrante")
                .bind(integrante, admin ? 1 : 0).first();
            if (!fila) throw new Fallo("Falta la contraseña.");
            return;
        }
        const usuario = leerUsuario(datos.usuario);
        await usuarioLibre(env, usuario, integrante);
        await guardarUsuario(env, { integrante, usuario, clave: leerClave(datos.clave), admin });
        await olvidarIntentos(env, usuario);
    },

    async "quitar-usuario"(env, yo, datos) {
        const integrante = leerTexto(datos.integrante, "el integrante", 20);
        if (integrante === yo.codigo) throw new Fallo("No puedes quitarte el acceso a ti mismo.");
        await env.DB.batch([
            env.DB.prepare("DELETE FROM sesiones WHERE integrante = ?1").bind(integrante),
            env.DB.prepare("DELETE FROM usuarios WHERE integrante = ?1").bind(integrante),
        ]);
    },
};

async function atenderPanel(peticion, env, origen, accion) {
    if (accion === "datos" && peticion.method === "GET") {
        return responder(await leerPanel(env, await quienEs(peticion, env)), origen);
    }
    if (accion === "visitas" && peticion.method === "GET") {
        await quienEs(peticion, env);
        return await listarVisitas(env, origen);
    }
    if (peticion.method !== "POST") throw new Fallo("no encontrado", 404);

    let datos;
    try {
        datos = JSON.parse(await peticion.text());
    } catch {
        datos = null;
    }
    if (!datos || typeof datos !== "object") throw new Fallo("Dato inválido.");

    if (accion === "entrar") return responder(await entrar(env, datos), origen);
    if (accion === "primer-admin") return responder(await primerAdmin(env, datos), origen);

    const yo = await quienEs(peticion, env);
    if (Object.hasOwn(accionesIntegrante, accion)) {
        return responder((await accionesIntegrante[accion](env, yo, datos)) ?? { ok: true }, origen);
    }
    if (Object.hasOwn(accionesAdmin, accion)) {
        if (!yo.admin) throw new Fallo("Solo un administrador puede hacer esto.", 403);
        return responder((await accionesAdmin[accion](env, yo, datos)) ?? { ok: true }, origen);
    }
    throw new Fallo("no encontrado", 404);
}

export default {
    async fetch(peticion, env) {
        const origen = peticion.headers.get("Origin") || "";
        const { pathname } = new URL(peticion.url);

        if (peticion.method === "OPTIONS") return new Response(null, { status: 204, headers: cabeceras(origen) });

        try {
            if (pathname === "/visita" && peticion.method === "POST") return await sumarVisita(peticion, env, origen);
            if (pathname === "/integrantes" && peticion.method === "GET") return await listarIntegrantes(env, origen);
            if (pathname === "/vistas" && peticion.method === "GET") return await listarVistas(peticion, origen, env);
            if (pathname.startsWith("/panel/")) return await atenderPanel(peticion, env, origen, pathname.slice(7));
            return responder({ error: "no encontrado" }, origen, 404);
        } catch (error) {
            if (error instanceof Fallo) return responder({ error: error.message }, origen, error.estado);
            console.error(error);
            return responder({ error: "error del servidor" }, origen, 500);
        }
    },
};
