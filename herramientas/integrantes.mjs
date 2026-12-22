// Arma la página de perfil de cada integrante a partir de integrantes/perfiles.json.
//
// Cada integrante es una línea con:
//   codigo:   el mismo de la base de datos (F01, F02...)
//   nombre:   si después se corrige en la base, la página muestra el de la base
//   perfil:   su dirección web, sin tildes ni espacios: /integrantes/alejandro-hurtado/
//             (no la cambies después: los enlaces ya compartidos dejarían de abrir)
//   foto:     la ruta de su foto; si el archivo no existe, se muestra la inicial
//   palabras: opcional, un video con lo que dijo:
//             { "ocasion", "video", "portada", "retrato" } (retrato = foto cuadrada de la cara)
//             y "nota", opcional, un aviso debajo de la transcripción
//             Su transcripción va en integrantes/palabras/<perfil>.md, con una línea en blanco entre párrafos.
//             Para mostrarlo en una publicación: !palabras[alejandro-hurtado]
//
// Corre:  node herramientas/integrantes.mjs   (y node herramientas/publicaciones.mjs si cambiaste "palabras")

import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { raiz, sitio, versiones, imagenPorDefecto, escapar, cabeza, compartir, leerPerfiles, rutaPerfil, existe, palabras } from "./comun.mjs";

const perfiles = leerPerfiles();

// Publicaciones donde aparece: las que lo nombran o muestran sus palabras
const textos = readdirSync(join(raiz, "publicaciones/textos"))
    .filter((archivo) => archivo.endsWith(".md"))
    .sort()
    .reverse()
    .map((archivo) => {
        const contenido = readFileSync(join(raiz, "publicaciones/textos", archivo), "utf8");
        return { contenido, ruta: `/publicaciones/${archivo.slice(11, -3)}/`, titulo: contenido.match(/^titulo:\s*(.*)$/m)?.[1].trim() };
    });

function publicacionesDe(p) {
    const suyas = textos.filter((t) => t.contenido.includes(p.nombre) || t.contenido.includes(`!palabras[${p.perfil}]`));
    if (!suyas.length) return "";
    return `
            <section class="perfil-seccion">
                <h2>Publicaciones donde aparece</h2>
                <ul class="perfil-publicaciones">
                    ${suyas.map((t) => `<li><a href="${t.ruta}">${escapar(t.titulo)}</a></li>`).join("\n                    ")}
                </ul>
            </section>
`;
}

function pagina(p, i) {
    const url = rutaPerfil(p);
    const nombre = escapar(p.nombre);
    const tieneFoto = existe(p.foto);
    const anterior = perfiles.at(i - 1);
    const siguiente = perfiles[(i + 1) % perfiles.length];
    return `${cabeza({
        titulo: `${p.nombre} · Fastidiosos`,
        descripcion: `Perfil de ${p.nombre}, integrante de Fastidiosos, comparsa coronadora del Carnaval de Montero 2027.`,
        url,
        imagen: tieneFoto ? p.foto : imagenPorDefecto,
        tipo: "profile",
        tarjetaX: tieneFoto ? "summary" : "summary_large_image",
    })}
<body>
    <!-- Página creada por herramientas/integrantes.mjs a partir de integrantes/perfiles.json. Edita ese archivo, no este. -->
    <!-- El menú y el pie de página los agrega js/comun.js -->
    <main data-perfil="${p.codigo}">
        <header class="encabezado">
            <p class="etiqueta"><a href="/integrantes/">Integrantes</a></p>
            <h1 class="titulo-articulo" data-nombre="${p.codigo}">${nombre}</h1>
        </header>

        <div class="perfil">
            <div class="perfil-ficha">
                <div class="foto">
                    <span class="inicial" aria-hidden="true">${escapar(p.nombre[0])}</span>${tieneFoto ? `
                    <img src="${p.foto}" alt="Foto de ${nombre}">` : ""}
                </div>
                <div class="perfil-datos">
                    <p class="perfil-rol">Integrante de Fastidiosos</p>
                    <p>Parte de la comparsa coronadora del <a href="/carnaval-2027/">Carnaval de Montero 2027</a>.</p>
                </div>
            </div>
${p.palabras ? `
            ${palabras(p, { enPerfil: true })}
` : ""}${publicacionesDe(p)}
            ${compartir(`${p.nombre}, integrante de Fastidiosos`, url)}

            <nav class="perfil-otros" aria-label="Otros integrantes">
                <a href="${rutaPerfil(anterior)}" rel="prev">←&nbsp;<span data-nombre="${anterior.codigo}">${escapar(anterior.nombre)}</span></a>
                <a href="/integrantes/">Todos</a>
                <a href="${rutaPerfil(siguiente)}" rel="next"><span data-nombre="${siguiente.codigo}">${escapar(siguiente.nombre)}</span>&nbsp;→</a>
            </nav>
        </div>
    </main>

    <script src="/js/comun.js?v=${versiones.comun}"></script>
    <script src="/js/compartir.js?v=${versiones.compartir}"></script>
    <script src="/js/perfil.js?v=${versiones.perfil}"></script>
</body>
</html>
`;
}

// Quita las páginas de quienes ya no están en perfiles.json
for (const carpeta of readdirSync(join(raiz, "integrantes"), { withFileTypes: true })) {
    if (carpeta.isDirectory() && carpeta.name !== "palabras" && !perfiles.some((p) => p.perfil === carpeta.name)) {
        rmSync(join(raiz, "integrantes", carpeta.name), { recursive: true });
        console.log(`Quitado: /integrantes/${carpeta.name}/`);
    }
}

perfiles.forEach((p, i) => {
    mkdirSync(join(raiz, "integrantes", p.perfil), { recursive: true });
    writeFileSync(join(raiz, "integrantes", p.perfil, "index.html"), pagina(p, i));
});
console.log(`${perfiles.length} perfiles listos en ${sitio}/integrantes/`);
