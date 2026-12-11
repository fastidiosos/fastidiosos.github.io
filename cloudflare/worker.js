// Contador de visitas de fastidiosos.github.io, en Cloudflare Workers con una base D1.
//
//   POST /visita   cuerpo {"ruta": "/integrantes/", "nueva": true}
//                  suma una visita a esa página ("nueva" suma también una persona)
//                  y responde {"ruta", "visitas", "personas"}
//   GET  /visitas  responde {"paginas": {"/": {"visitas", "personas"}, ...}, "total", "desde",
//                  "hoy", "dias": [{"dia": "2026-12-10", "visitas", "personas"}, ...]}  (últimos 60 días)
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
    ]);

    return responder(total.results[0], origen);
}

async function listarVisitas(env, origen) {
    const { results } = await env.DB.prepare("SELECT ruta, visitas, personas, desde FROM visitas ORDER BY visitas DESC").all();
    const paginas = {};
    let total = 0;
    let desde = null;
    for (const fila of results) {
        paginas[fila.ruta] = { visitas: fila.visitas, personas: fila.personas };
        total += fila.visitas;
        if (!desde || fila.desde < desde) desde = fila.desde;
    }
    const { results: dias } = await env.DB.prepare(
        `SELECT dia, SUM(visitas) AS visitas, SUM(personas) AS personas FROM visitas_dia
         WHERE dia >= date('now', '${HORA_BOLIVIA}', '-59 days')
         GROUP BY dia ORDER BY dia`
    ).all();

    return responder({ paginas, total, desde, hoy: diaBolivia(), dias }, origen);
}

export default {
    async fetch(peticion, env) {
        const origen = peticion.headers.get("Origin") || "";
        const { pathname } = new URL(peticion.url);

        if (peticion.method === "OPTIONS") return new Response(null, { status: 204, headers: cabeceras(origen) });

        try {
            if (pathname === "/visita" && peticion.method === "POST") return await sumarVisita(peticion, env, origen);
            if (pathname === "/visitas" && peticion.method === "GET") return await listarVisitas(env, origen);
            return responder({ error: "no encontrado" }, origen, 404);
        } catch (error) {
            console.error(error);
            return responder({ error: "error del servidor" }, origen, 500);
        }
    },
};
