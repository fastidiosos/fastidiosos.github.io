// Contador de visitas de fastidiosos.github.io, en Cloudflare Workers con una base D1.
//
//   POST /visita   cuerpo {"ruta": "/integrantes/", "nueva": true}
//                  suma una visita a esa página ("nueva" suma también una persona)
//                  y responde {"ruta", "visitas", "personas"}
//   GET  /visitas  responde {"paginas": {"/": {"visitas", "personas"}, ...}, "total", "desde" (día),
//                  "hoy", "dias": [{"dia": "2026-12-10", "visitas", "personas"}, ...]  (últimos 60 días),
//                  "reportes": {"origen": [{"valor": "Facebook", "visitas"}, ...], "pais", "ciudad",
//                               "dispositivo", "sistema", "navegador", "hora"}}  (últimos 30 días)
//
//   GET  /integrantes  responde {"integrantes": [{"codigo": "F01", "nombre", "foto"}, ...]}
//
// País y ciudad los da Cloudflare (aproximados, por la conexión). No se guarda la IP ni nada
// que identifique a una persona: solo totales por día.
//
// Necesita la base D1 conectada con el nombre DB (ver cloudflare/LEEME.md).

// Páginas desde las que se aceptan visitas
const ORIGENES = ["https://fastidiosos.github.io", "http://localhost:8123"];

// Bolivia está en UTC-4 todo el año: los días se cuentan en esa hora
const HORA_BOLIVIA = "-4 hours";

// Solo rutas cortas del sitio, como "/", "/historia/" o "/carnaval-2027/"
const RUTA_VALIDA = /^\/([a-z0-9-]{1,40}\/)?$/;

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
        "Access-Control-Allow-Headers": "Content-Type",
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
    const [total] = await env.DB.batch([
        env.DB.prepare(
            `INSERT INTO visitas (ruta, visitas, personas) VALUES (?1, 1, ?2)
             ON CONFLICT(ruta) DO UPDATE SET visitas = visitas + 1, personas = personas + ?2
             RETURNING ruta, visitas, personas`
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

    return responder(total.results[0], origen);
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

export default {
    async fetch(peticion, env) {
        const origen = peticion.headers.get("Origin") || "";
        const { pathname } = new URL(peticion.url);

        if (peticion.method === "OPTIONS") return new Response(null, { status: 204, headers: cabeceras(origen) });

        try {
            if (pathname === "/visita" && peticion.method === "POST") return await sumarVisita(peticion, env, origen);
            if (pathname === "/visitas" && peticion.method === "GET") return await listarVisitas(env, origen);
            if (pathname === "/integrantes" && peticion.method === "GET") return await listarIntegrantes(env, origen);
            return responder({ error: "no encontrado" }, origen, 404);
        } catch (error) {
            console.error(error);
            return responder({ error: "error del servidor" }, origen, 500);
        }
    },
};
