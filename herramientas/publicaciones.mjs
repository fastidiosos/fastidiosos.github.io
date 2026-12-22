// Arma las páginas de Publicaciones a partir de los textos de publicaciones/textos/.
//
// Cómo publicar algo nuevo:
//   1. Crea un archivo en publicaciones/textos/ con el nombre AAAA-MM-DD-titulo-corto.md
//      (la fecha es la de la publicación y "titulo-corto" será su dirección web).
//   2. Arriba escribe los datos entre dos líneas "---" (copia uno que ya exista):
//        titulo:  el título (también sale al compartir en Facebook o WhatsApp)
//        resumen: una o dos frases (sale debajo del título al compartir)
//        imagen:  opcional, por ejemplo /images/publicaciones/mi-foto.jpg
//                 Para Facebook lo ideal es 1200 x 630. Sin imagen se usa /images/compartir.jpg
//        hora:    opcional, por ejemplo 18:30 (ordena las publicaciones del mismo día)
//        video:   opcional, un .mp4 en /videos/ (se muestra debajo de la imagen)
//        portada: opcional, la imagen que se ve antes de darle play al video
//   3. Debajo va el texto. Deja una línea en blanco entre párrafos.
//      **negrita**, *cursiva*, [texto del enlace](https://...), "- " al inicio para listas, "## " para subtítulos.
//      Una foto en medio del texto: ![descripción](/images/publicaciones/foto.jpg) sola en su párrafo.
//      Un video en medio del texto: !video[título](/videos/video.mp4 /images/publicaciones/portada.jpg)
//      (la portada es opcional; el video en .mp4, que se ve en iPhone, Android y PC).
//      Las palabras de un integrante (su foto, enlace al perfil, video y transcripción): !palabras[alejandro-hurtado]
//      (los datos salen de integrantes/perfiles.json y de integrantes/palabras/, ver herramientas/integrantes.mjs)
//      Cada "## subtítulo" abre un capítulo numerado (una tarjeta) hasta el siguiente subtítulo.
//      "> frase" en su propio párrafo es una frase destacada grande (y cierra el capítulo).
//   4. Corre:  node herramientas/publicaciones.mjs
//      Esto crea publicaciones/titulo-corto/index.html, actualiza publicaciones/index.html
//      y las últimas publicaciones del Inicio. Sube todos los cambios.
//
// El enlace para compartir es https://fastidiosos.github.io/publicaciones/titulo-corto/

import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { raiz, sitio, versiones, imagenPorDefecto, escapar, enLinea, cabeza, compartir, leerPerfiles, palabras } from "./comun.mjs";

const perfiles = leerPerfiles();

const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
function fechaLarga(fecha) {
    const [anio, mes, dia] = fecha.split("-").map(Number);
    return `${dia} de ${meses[mes - 1]} de ${anio}`;
}

// ---------- Leer los textos ----------

function leer(archivo) {
    const nombre = archivo.replace(/\.md$/, "");
    const partes = nombre.match(/^(\d{4}-\d{2}-\d{2})-([a-z0-9-]+)$/);
    if (!partes) throw new Error(`${archivo}: el nombre debe ser AAAA-MM-DD-titulo-corto.md (minúsculas, números y guiones)`);
    const [, fecha, slug] = partes;
    const contenido = readFileSync(join(raiz, "publicaciones/textos", archivo), "utf8").replace(/\r\n/g, "\n");
    const cabecera = contenido.match(/^---\n([\s\S]*?)\n---\n?/);
    if (!cabecera) throw new Error(`${archivo}: faltan los datos entre "---"`);
    const datos = {};
    for (const linea of cabecera[1].split("\n")) {
        const par = linea.match(/^(\w+):\s*(.*)$/);
        if (par) datos[par[1]] = par[2].trim();
    }
    if (!datos.titulo) throw new Error(`${archivo}: falta "titulo"`);
    const imagen = datos.imagen || imagenPorDefecto;
    for (const ruta of [imagen, datos.video, datos.portada].filter(Boolean)) {
        if (!existsSync(join(raiz, ruta))) throw new Error(`${archivo}: no existe ${ruta}`);
    }
    return {
        slug,
        fecha,
        titulo: datos.titulo,
        resumen: datos.resumen || "",
        imagen,
        hora: /^\d{1,2}:\d{2}$/.test(datos.hora ?? "") ? datos.hora.padStart(5, "0") : "00:00",
        video: datos.video || "",
        portada: datos.portada || "",
        cuerpo: contenido.slice(cabecera[0].length).trim(),
    };
}

// ---------- Texto a HTML (lo justo) ----------

function aHtml(cuerpo) {
    const piezas = cuerpo
        .split(/\n\s*\n/)
        .map((bloque) => {
            const lineas = bloque.split("\n").map((l) => l.trim()).filter(Boolean);
            if (lineas.every((l) => l.startsWith("- "))) {
                return { html: `<ul>${lineas.map((l) => `<li>${enLinea(l.slice(2))}</li>`).join("")}</ul>` };
            }
            if (lineas.length === 1 && lineas[0].startsWith("## ")) return { capitulo: true, html: `<h2>${enLinea(lineas[0].slice(3))}</h2>` };
            if (lineas.every((l) => l.startsWith(">"))) {
                return { suelto: true, html: `<blockquote class="destacado"><p>${lineas.map((l) => enLinea(l.replace(/^>\s?/, ""))).join("<br>")}</p></blockquote>` };
            }
            const video = lineas.length === 1 && lineas[0].match(/^!video\[([^\]]*)\]\(([^)\s]+)(?:\s+([^)\s]+))?\)$/);
            if (video) {
                const titulo = video[1] ? `<figcaption class="articulo-video-titulo">${escapar(video[1])}</figcaption>` : "";
                const portada = video[3] ? ` poster="${video[3]}"` : "";
                return { html: `<figure class="articulo-video-dentro">${titulo}<video src="${video[2]}" controls playsinline preload="metadata"${portada}${video[1] ? ` aria-label="${escapar(video[1])}"` : ""}></video></figure>` };
            }
            const dichas = lineas.length === 1 && lineas[0].match(/^!palabras\[([a-z0-9-]+)\]$/);
            if (dichas) {
                const perfil = perfiles.find((p) => p.perfil === dichas[1]);
                if (!perfil?.palabras) throw new Error(`${lineas[0]}: ese perfil no tiene "palabras" en integrantes/perfiles.json`);
                return { html: palabras(perfil) };
            }
            const foto = lineas.length === 1 && lineas[0].match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
            if (foto) {
                const pie = foto[1] ? `<figcaption>${escapar(foto[1])}</figcaption>` : "";
                return { html: `<figure class="articulo-foto"><img src="${foto[2]}" alt="${escapar(foto[1])}" loading="lazy">${pie}</figure>` };
            }
            return { html: `<p>${lineas.map(enLinea).join("<br>")}</p>` };
        });

    // Cada "## subtítulo" abre un capítulo (una tarjeta numerada) que llega hasta el siguiente
    // subtítulo o hasta una frase destacada ("> ...").
    const salida = [];
    let abierto = false;
    for (const pieza of piezas) {
        if (abierto && (pieza.capitulo || pieza.suelto)) {
            salida.push("</section>");
            abierto = false;
        }
        if (pieza.capitulo) {
            salida.push('<section class="capitulo">');
            abierto = true;
        }
        salida.push(pieza.html);
    }
    if (abierto) salida.push("</section>");
    return salida.join("\n                ");
}

// ---------- Tarjeta de una publicación ----------

function tarjeta(p, nivel = "h3") {
    return `<li class="acceso aparecer publicacion">
                    <a href="/publicaciones/${p.slug}/">
                        <img class="publicacion-imagen" src="${p.imagen}" width="1200" height="630" alt="" loading="lazy">
                        <span class="publicacion-texto">
                            <span class="publicacion-datos">
                                <time class="publicacion-fecha" datetime="${p.fecha}">${fechaLarga(p.fecha)}</time>
                                <span class="publicacion-vistas" data-vistas="/publicaciones/${p.slug}/" hidden></span>
                            </span>
                            <${nivel}>${escapar(p.titulo)}</${nivel}>
                            <p>${escapar(p.resumen)}</p>
                        </span>
                    </a>
                </li>`;
}

// ---------- Páginas ----------

function paginaPublicacion(p) {
    const url = `/publicaciones/${p.slug}/`;
    const extra = `\n    <meta property="article:published_time" content="${p.fecha}">`;
    return `${cabeza({ titulo: `${p.titulo} · Fastidiosos`, tituloCompartir: p.titulo, descripcion: p.resumen, url, imagen: p.imagen, tipo: "article", extra })}
<body>
    <!-- Página creada por herramientas/publicaciones.mjs a partir de publicaciones/textos/${p.fecha}-${p.slug}.md. Edita ese archivo, no este. -->
    <!-- El menú y el pie de página los agrega js/comun.js -->
    <main>
        <article class="articulo">
            <header class="encabezado">
                <p class="etiqueta"><a href="/publicaciones/">Publicaciones</a> · <time datetime="${p.fecha}">${fechaLarga(p.fecha)}</time></p>
                <h1 class="titulo-articulo">${escapar(p.titulo)}</h1>
                <p class="articulo-vistas" data-vistas-esta hidden></p>
            </header>

            <img class="articulo-imagen" src="${p.imagen}" width="1200" height="630" alt="">
${p.video ? `
            <video class="articulo-video" src="${p.video}" controls playsinline preload="metadata"${p.portada ? ` poster="${p.portada}"` : ""}></video>
` : ""}
            <div class="texto articulo-cuerpo">
                ${aHtml(p.cuerpo)}
            </div>

            ${compartir(p.titulo, url)}

            <p class="volver"><a href="/publicaciones/">← Todas las publicaciones</a></p>
        </article>
    </main>

    <script src="/js/comun.js?v=${versiones.comun}"></script>
    <script src="/js/compartir.js?v=${versiones.compartir}"></script>
</body>
</html>
`;
}

function paginaListado(lista) {
    const descripcion = "Noticias y novedades de Fastidiosos, comparsa coronadora del Carnaval de Montero 2027.";
    return `${cabeza({ titulo: "Publicaciones · Fastidiosos", descripcion, url: "/publicaciones/", imagen: imagenPorDefecto })}
<body>
    <!-- Página creada por herramientas/publicaciones.mjs. Para publicar, lee las instrucciones de ese archivo. -->
    <!-- El menú y el pie de página los agrega js/comun.js -->
    <main>
        <header class="encabezado">
            <p class="etiqueta">Noticias</p>
            <h1 class="cinta"><span>Publicaciones</span></h1>
        </header>
        <p class="intro-pagina">Las noticias y los momentos de Fastidiosos rumbo al carnaval 2027, contados por nosotros.</p>

        <section class="contenido">
            <ul class="accesos publicaciones">
                ${lista.map((p) => tarjeta(p, "h2")).join("\n                ")}
            </ul>
        </section>
    </main>

    <script src="/js/comun.js?v=${versiones.comun}"></script>
</body>
</html>
`;
}

// ---------- Armar todo ----------

const textos = readdirSync(join(raiz, "publicaciones/textos")).filter((a) => a.endsWith(".md"));
const lista = textos.map(leer).sort((a, b) => `${b.fecha} ${b.hora}`.localeCompare(`${a.fecha} ${a.hora}`) || a.slug.localeCompare(b.slug));

const repetidos = lista.map((p) => p.slug).filter((s, i, todos) => todos.indexOf(s) !== i);
if (repetidos.length) throw new Error(`Hay dos publicaciones con el mismo titulo-corto: ${repetidos.join(", ")}`);

// Quita las páginas de publicaciones que ya no tienen texto
for (const carpeta of readdirSync(join(raiz, "publicaciones"), { withFileTypes: true })) {
    if (carpeta.isDirectory() && carpeta.name !== "textos" && !lista.some((p) => p.slug === carpeta.name)) {
        rmSync(join(raiz, "publicaciones", carpeta.name), { recursive: true });
        console.log(`Quitada: /publicaciones/${carpeta.name}/`);
    }
}

for (const p of lista) {
    mkdirSync(join(raiz, "publicaciones", p.slug), { recursive: true });
    writeFileSync(join(raiz, "publicaciones", p.slug, "index.html"), paginaPublicacion(p));
    console.log(`Lista: ${sitio}/publicaciones/${p.slug}/`);
}
writeFileSync(join(raiz, "publicaciones/index.html"), paginaListado(lista));

// Últimas tres en el Inicio, entre las marcas <!-- publicaciones:inicio --> y <!-- publicaciones:fin -->
const inicio = join(raiz, "index.html");
const html = readFileSync(inicio, "utf8");
const marcas = /(<!-- publicaciones:inicio -->)[\s\S]*?(\s*<!-- publicaciones:fin -->)/;
if (!marcas.test(html)) throw new Error("index.html: faltan las marcas <!-- publicaciones:inicio --> y <!-- publicaciones:fin -->");
const ultimas = lista.slice(0, 3).map((p) => tarjeta(p)).join("\n                ");
writeFileSync(inicio, html.replace(marcas, `$1\n                ${ultimas}$2`));
console.log(`Inicio actualizado con ${Math.min(3, lista.length)} publicación(es).`);
