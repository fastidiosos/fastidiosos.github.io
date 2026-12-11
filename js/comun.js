// Menú y pie de página compartidos por todas las páginas.
// Para agregar o quitar una sección del menú, edita esta lista.
const secciones = [
    { nombre: "Inicio", ruta: "/" },
    { nombre: "Historia", ruta: "/historia/" },
    { nombre: "Carnaval 2027", ruta: "/carnaval-2027/" },
    { nombre: "Vestimenta", ruta: "/vestimenta/" },
    { nombre: "Integrantes", ruta: "/integrantes/" },
    { nombre: "Actividades", ruta: "/actividades/" },
    { nombre: "Info", ruta: "/info/" },
    { nombre: "Visitas", ruta: "/visitas/" },
];

// Redes sociales del pie de página.
const redes = [
    { nombre: "Facebook", enlace: "https://www.facebook.com/groups/229197970433723" },
];

function rutaActual() {
    const ruta = location.pathname.replace(/index\.html$/, "");
    return ruta.endsWith("/") ? ruta : `${ruta}/`;
}

function enlacesMenu() {
    const actual = rutaActual();
    return secciones
        .map(({ nombre, ruta }) => {
            const activo = ruta === actual ? ' aria-current="page"' : "";
            return `<li><a href="${ruta}"${activo}>${nombre}</a></li>`;
        })
        .join("");
}

function crearMenu() {
    const cabecera = document.createElement("header");
    cabecera.className = "barra";
    cabecera.innerHTML = `
        <nav class="menu" aria-label="Menú principal">
            <a class="marca" href="/">
                <img src="/images/logo.webp" width="40" height="40" alt="">
                <span>Fastidiosos</span>
            </a>
            <div class="acciones">
                <button class="boton-tema" type="button"></button>
                <button class="boton-menu" type="button" aria-expanded="false" aria-controls="enlaces-menu">
                <span class="hamburguesa" aria-hidden="true"></span>
                <span class="solo-lector">Abrir menú</span>
            </button>
            </div>
            <ul class="enlaces" id="enlaces-menu">${enlacesMenu()}</ul>
        </nav>`;

    const boton = cabecera.querySelector(".boton-menu");
    boton.addEventListener("click", () => {
        const abierto = boton.getAttribute("aria-expanded") === "true";
        boton.setAttribute("aria-expanded", String(!abierto));
        cabecera.classList.toggle("abierto", !abierto);
    });

    document.body.prepend(cabecera);
}

// Contador de visitas propio, en Cloudflare (código en la carpeta cloudflare/).
// Pega aquí la dirección del Worker, por ejemplo "https://fastidiosos-api.tu-cuenta.workers.dev".
// Mientras esté vacía, la página no cuenta visitas.
const apiVisitas = "https://fastidiosos-api.ruddypazd.workers.dev";

// "/integrantes/index.html" y "/integrantes" cuentan como "/integrantes/"
function rutaVisitas(ruta) {
    let limpia = (ruta || "/").replace(/index\.html$/, "");
    if (!limpia.endsWith("/")) limpia += "/";
    return limpia;
}

function mostrarVisitasPie(visitas) {
    const caja = document.querySelector(".pie-visitas");
    if (!caja || !visitas) return;
    caja.innerHTML = ` · <a href="/visitas/">👁 ${visitas} ${visitas === 1 ? "visita" : "visitas"}</a>`;
    caja.hidden = false;
}

// Solo el dominio de la página anterior (por ejemplo "m.facebook.com"), para el reporte "De dónde llegan"
function dominioAnterior() {
    try {
        return document.referrer ? new URL(document.referrer).hostname : "";
    } catch {
        return "";
    }
}

function contarVisitas() {
    if (!apiVisitas) return Promise.resolve();
    const ruta = rutaVisitas(location.pathname);

    // La primera vez que este navegador abre la página, cuenta también como persona nueva
    const clave = `visto2:${ruta}`; // "visto2" desde que se reiniciaron los contadores
    const nueva = !localStorage.getItem(clave);
    if (nueva) localStorage.setItem(clave, "1");

    return fetch(`${apiVisitas}/visita`, {
        method: "POST",
        // text/plain evita una consulta previa extra del navegador
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ ruta, nueva, de: dominioAnterior() }),
        keepalive: true,
    })
        .then((respuesta) => (respuesta.ok ? respuesta.json() : null))
        .then((datos) => mostrarVisitasPie(datos?.visitas))
        .catch(() => {});
}

function crearPie() {
    const pie = document.createElement("footer");
    pie.className = "pie";
    pie.innerHTML = `
        <div class="pie-contenido">
            <div class="pie-marca">
                <img src="/images/logo.webp" width="96" height="96" alt="" loading="lazy">
                <div>
                    <p class="pie-titulo">Fastidiosos</p>
                    <p>Comparsa tradicional de Montero, Santa Cruz, Bolivia</p>
                    <p class="pie-lema">Reviviendo tradiciones</p>
                </div>
            </div>
            <nav aria-label="Menú del pie">
                <p class="pie-subtitulo">Secciones</p>
                <ul>${enlacesMenu()}</ul>
            </nav>
            <div>
                <p class="pie-subtitulo">Síguenos</p>
                <ul>${redes.map(({ nombre, enlace }) => `<li><a href="${enlace}" target="_blank" rel="noopener">${nombre}</a></li>`).join("")}</ul>
            </div>
        </div>
        <p class="pie-final">© ${new Date().getFullYear()} Fastidiosos · ¡Que viva el carnaval!<span class="pie-visitas" hidden></span></p>`;
    document.body.append(pie);
}

const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Elementos con la clase "aparecer" entran uno por uno al bajar
function animarAlBajar(elementos) {
    if (sinMovimiento || !("IntersectionObserver" in window)) return;

    const observador = new IntersectionObserver((entradas) => {
        for (const entrada of entradas) {
            if (entrada.isIntersecting) {
                const elemento = entrada.target;
                elemento.classList.add("visible");
                observador.unobserve(elemento);
                // Al terminar de aparecer, se quitan las clases para que el efecto 3D responda rápido
                setTimeout(() => elemento.classList.remove("oculta", "visible"), 1200);
            }
        }
    }, { rootMargin: "0px 0px -10% 0px" });

    elementos.forEach((elemento, i) => {
        elemento.classList.add("oculta");
        elemento.style.setProperty("--retraso", `${(i % 4) * 100}ms`);
        observador.observe(elemento);
    });
}

// Temas: "simple" (el normal) y "carnaval" (el estilo anterior, más cargado).
// La elección se guarda en el navegador y se mantiene al cambiar de página.
// Los estilos del tema carnavalero están en tema-carnaval.css.
function temaGuardado() {
    return localStorage.getItem("tema") === "carnaval" ? "carnaval" : "simple";
}

function cambiarLogo(carnaval) {
    const sufijo = carnaval ? "logo-carnaval" : "logo";
    document.querySelectorAll('img[src*="/images/logo"], source[srcset*="/images/logo"]').forEach((elemento) => {
        const atributo = elemento.tagName === "SOURCE" ? "srcset" : "src";
        elemento.setAttribute(atributo, elemento.getAttribute(atributo).replace(/logo(-carnaval)?\./, `${sufijo}.`));
    });
}

function cargarLetrasCarnaval() {
    if (document.getElementById("letras-carnaval")) return;
    const enlace = document.createElement("link");
    enlace.id = "letras-carnaval";
    enlace.rel = "stylesheet";
    enlace.href = "https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@400;700&family=Cinzel:wght@700;900&display=swap";
    document.head.append(enlace);
}

function crearConfeti() {
    const capa = document.createElement("div");
    capa.className = "confeti decoracion-carnaval";
    capa.ariaHidden = "true";
    const colores = ["#e3b959", "#d3122b", "#12a05c", "#f6ecd4", "#f7e3a1"];
    const formas = ["cuadro", "tira", "circulo"];
    const cantidad = window.innerWidth < 640 ? 28 : 50;

    for (let i = 0; i < cantidad; i++) {
        const pieza = document.createElement("i");
        pieza.className = formas[i % formas.length];
        pieza.style.left = `${Math.random() * 100}%`;
        pieza.style.background = colores[i % colores.length];
        pieza.style.animationDuration = `${7 + Math.random() * 8}s`;
        pieza.style.animationDelay = `${-Math.random() * 15}s`;
        pieza.style.setProperty("--deriva", `${(Math.random() - 0.5) * 160}px`);
        pieza.style.setProperty("--giro", `${360 + Math.random() * 720}deg`);
        capa.append(pieza);
    }
    document.body.append(capa);
}

function crearFranja() {
    const portada = document.querySelector(".portada");
    if (!portada) return;
    const textos = ["Fastidiosos", "Coronadores", "Montero 2027", "¡Que viva el carnaval!"];
    const franja = document.createElement("div");
    franja.className = "franja decoracion-carnaval";
    franja.ariaHidden = "true";
    franja.innerHTML = `<div class="franja-pista">${[...textos, ...textos].map((t) => `<span>${t}</span>`).join("")}</div>`;
    portada.after(franja);
}

function crearBanderines() {
    const banderines = document.createElement("div");
    banderines.className = "banderines decoracion-carnaval";
    banderines.ariaHidden = "true";
    document.querySelector(".barra").append(banderines);
}

function aplicarTema(tema) {
    const carnaval = tema === "carnaval";
    document.documentElement.classList.toggle("tema-carnaval", carnaval);
    localStorage.setItem("tema", tema);

    document.querySelectorAll(".decoracion-carnaval").forEach((elemento) => elemento.remove());
    if (carnaval) {
        cargarLetrasCarnaval();
        crearBanderines();
        crearFranja();
        if (!sinMovimiento) crearConfeti();
    }
    cambiarLogo(carnaval);

    const boton = document.querySelector(".boton-tema");
    boton.innerHTML = carnaval
        ? '<span aria-hidden="true">✨</span> <span class="boton-tema-texto">Tema simple</span>'
        : '<span aria-hidden="true">🎭</span> <span class="boton-tema-texto">Tema carnavalero</span>';
    boton.setAttribute("aria-label", carnaval ? "Cambiar al tema simple" : "Cambiar al tema carnavalero");
}

function activarBotonTema() {
    document.querySelector(".boton-tema").addEventListener("click", () => {
        aplicarTema(temaGuardado() === "carnaval" ? "simple" : "carnaval");
    });
}

// Efecto 3D: la tarjeta se inclina siguiendo el mouse.
// Solo en computadoras (con mouse); en el celular las tarjetas quedan quietas.
const conMouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
const selector3d = ".tarjeta, .acceso > a, .acceso > div, .actividad, .aviso-reina, .reina-marco";

function activar3d(elemento) {
    if (elemento.dataset.tres) return;
    elemento.dataset.tres = "si";
    elemento.classList.add("tres-d");

    elemento.addEventListener("pointermove", (evento) => {
        const caja = elemento.getBoundingClientRect();
        const x = (evento.clientX - caja.left) / caja.width - 0.5;
        const y = (evento.clientY - caja.top) / caja.height - 0.5;
        elemento.style.setProperty("--giro-x", `${(-y * 12).toFixed(2)}deg`);
        elemento.style.setProperty("--giro-y", `${(x * 12).toFixed(2)}deg`);
        elemento.style.setProperty("--luz-x", `${(x + 0.5) * 100}%`);
        elemento.style.setProperty("--luz-y", `${(y + 0.5) * 100}%`);
    });

    elemento.addEventListener("pointerleave", () => {
        elemento.style.setProperty("--giro-x", "0deg");
        elemento.style.setProperty("--giro-y", "0deg");
    });
}

function efecto3d(raiz = document) {
    if (!conMouse || sinMovimiento) return;
    raiz.querySelectorAll(selector3d).forEach(activar3d);
}

// Las tarjetas que se agregan después (integrantes, actividades) también reciben el efecto
if (conMouse && !sinMovimiento) {
    new MutationObserver(() => efecto3d()).observe(document.body, { childList: true, subtree: true });
}

crearMenu();
crearPie();
// La página de Visitas espera a que se cuente esta visita antes de leer los números, así todo cuadra
const visitaContada = contarVisitas();
aplicarTema(temaGuardado());
activarBotonTema();
animarAlBajar(document.querySelectorAll(".aparecer"));
efecto3d();
