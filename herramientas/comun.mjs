// Piezas que comparten herramientas/publicaciones.mjs y herramientas/integrantes.mjs.
// Al cambiar un CSS o js/comun.js, sube aquí su versión, corre los dos y cambia el ?v= en las demás páginas.

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
export const sitio = "https://fastidiosos.github.io";
export const imagenPorDefecto = "/images/compartir.jpg";
export const versiones = { css: 29, carnaval: 25, coronadores: 27, comun: 27, compartir: 1, perfil: 1 };

export const escapar = (texto) =>
    String(texto).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function enLinea(texto) {
    return escapar(texto)
        .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, etiqueta, url) => {
            const externo = /^https?:\/\//.test(url) && !url.startsWith(sitio);
            return `<a href="${url}"${externo ? ' target="_blank" rel="noopener"' : ""}>${etiqueta}</a>`;
        })
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

export function cabeza({ titulo, tituloCompartir = titulo, descripcion, url, imagen, tipo = "website", tarjetaX = "summary_large_image", extra = "" }) {
    return `<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapar(titulo)}</title>
    <meta name="description" content="${escapar(descripcion)}">
    <meta name="theme-color" content="#ffffff">
    <link rel="canonical" href="${sitio}${url}">

    <!-- Vista previa al compartir el enlace (Facebook, WhatsApp, Instagram, X) -->
    <meta property="og:site_name" content="Fastidiosos">
    <meta property="og:locale" content="es_LA">
    <meta property="og:title" content="${escapar(tituloCompartir)}">
    <meta property="og:description" content="${escapar(descripcion)}">
    <meta property="og:type" content="${tipo}">
    <meta property="og:url" content="${sitio}${url}">
    <meta property="og:image" content="${sitio}${imagen}">
    <meta property="og:image:alt" content="${escapar(tituloCompartir)}">
    <meta name="twitter:card" content="${tarjetaX}">${extra}

    <link rel="icon" href="/images/logo-2027.webp" type="image/webp">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;800&family=Open+Sans:wght@400;600&family=Rye&display=swap">
    <link rel="stylesheet" href="/index.css?v=${versiones.css}">
    <link rel="stylesheet" href="/tema-carnaval.css?v=${versiones.carnaval}">
    <link rel="stylesheet" href="/tema-coronadores.css?v=${versiones.coronadores}">
    <!-- Tema elegido (el principal es "coronadores"); se aplica antes de mostrar la página. Ver temas en js/comun.js -->
    <script>
        var tema = localStorage.getItem("tema-elegido") || (localStorage.getItem("tema") === "carnaval" ? "carnaval" : "coronadores");
        if (tema !== "simple") document.documentElement.classList.add("tema-" + tema);
    </script>
</head>`;
}

// Botones para compartir (los activa js/compartir.js)
export function compartir(titulo, url) {
    const completa = encodeURIComponent(sitio + url);
    return `<aside class="compartir" aria-label="Compartir">
                <p class="compartir-titulo">Compártelo</p>
                <div class="botones">
                    <a class="boton" href="https://www.facebook.com/sharer/sharer.php?u=${completa}" target="_blank" rel="noopener">Facebook</a>
                    <a class="boton" href="https://wa.me/?text=${encodeURIComponent(titulo + " ")}${completa}" target="_blank" rel="noopener">WhatsApp</a>
                    <button class="boton boton-claro" type="button" data-copiar="${sitio}${url}">Copiar enlace</button>
                </div>
            </aside>`;
}

// ---------- Integrantes ----------

export const rutaPerfil = (p) => `/integrantes/${p.perfil}/`;
export const existe = (ruta) => Boolean(ruta) && existsSync(join(raiz, ruta));

// integrantes/perfiles.json, en orden alfabético y revisado
export function leerPerfiles() {
    const perfiles = JSON.parse(readFileSync(join(raiz, "integrantes/perfiles.json"), "utf8"));
    for (const p of perfiles) {
        if (!p.codigo || !p.nombre || !/^[a-z0-9-]{1,40}$/.test(p.perfil ?? "") || p.perfil === "palabras") {
            throw new Error(`perfiles.json: revisa codigo, nombre y perfil de ${JSON.stringify(p)}`);
        }
        for (const ruta of [p.palabras?.video, p.palabras?.portada, p.palabras?.retrato].filter(Boolean)) {
            if (!existe(ruta)) throw new Error(`perfiles.json (${p.nombre}): no existe ${ruta}`);
        }
    }
    for (const campo of ["codigo", "perfil"]) {
        const valores = perfiles.map((p) => p[campo]);
        const repetido = valores.find((v, i) => valores.indexOf(v) !== i);
        if (repetido) throw new Error(`perfiles.json: ${campo} repetido: ${repetido}`);
    }
    return perfiles.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

// Transcripción: integrantes/palabras/<perfil>.md, un párrafo por bloque
function transcripcion(p) {
    const archivo = `/integrantes/palabras/${p.perfil}.md`;
    if (!existe(archivo)) return "";
    const parrafos = readFileSync(join(raiz, archivo), "utf8").trim().split(/\n\s*\n/);
    return `
                    <div class="palabras-texto">
                        <h3>Transcripción</h3>
                        <blockquote>
                            ${parrafos.map((t) => `<p>${t.split("\n").map((l) => enLinea(l.trim())).join("<br>")}</p>`).join("\n                            ")}
                        </blockquote>${p.palabras.nota ? `
                        <p class="palabras-nota">${escapar(p.palabras.nota)}</p>` : ""}
                    </div>`;
}

// Las palabras de un integrante: foto, nombre con enlace a su perfil, video y transcripción.
// En su propio perfil (enPerfil) no se repiten la foto ni el enlace.
export function palabras(p, { enPerfil = false } = {}) {
    const { video, portada, retrato, ocasion } = p.palabras;
    const nombre = escapar(p.nombre);
    const cabecera = enPerfil
        ? `<header class="palabras-cabecera">
                        <div>
                            <h2 class="palabras-nombre">En sus palabras</h2>
                            <p class="palabras-ocasion">${escapar(ocasion)}</p>
                        </div>
                    </header>`
        : `<header class="palabras-cabecera">
                        <a class="palabras-foto" href="${rutaPerfil(p)}" tabindex="-1" aria-hidden="true"><img src="${retrato || p.foto}" width="96" height="96" alt="" loading="lazy"></a>
                        <div>
                            <p class="palabras-etiqueta">En palabras de</p>
                            <h3 class="palabras-nombre"><a href="${rutaPerfil(p)}">${nombre}</a></h3>
                            <a class="palabras-perfil" href="${rutaPerfil(p)}">Ver su perfil →</a>
                        </div>
                    </header>`;
    return `<section class="palabras" aria-label="Palabras de ${nombre}">
                    ${cabecera}
                    <video src="${video}" controls playsinline preload="metadata"${portada ? ` poster="${portada}"` : ""} aria-label="Video: palabras de ${nombre}"></video>${transcripcion(p)}
                </section>`;
}
