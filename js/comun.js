// Menú y pie de página compartidos por todas las páginas.
// Para agregar o quitar una sección del menú, edita esta lista.
const secciones = [
    { nombre: "Inicio", ruta: "/" },
    { nombre: "Historia", ruta: "/historia/" },
    { nombre: "Carnaval 2027", ruta: "/carnaval-2027/" },
    { nombre: "Vestimenta", ruta: "/vestimenta/" },
    { nombre: "Integrantes", ruta: "/integrantes/" },
    { nombre: "Actividades", ruta: "/actividades/" },
    { nombre: "Publicaciones", ruta: "/publicaciones/" },
    { nombre: "Info", ruta: "/info/" },
    { nombre: "Panel", ruta: "/panel/" },
];

// Redes sociales del pie de página.
const redes = [
    { nombre: "Página de Facebook", enlace: "https://www.facebook.com/fastidiososmontero" },
    { nombre: "Grupo de Facebook", enlace: "https://www.facebook.com/groups/229197970433723" },
];

// Menú de arriba: algunas secciones van juntas en "La comparsa" para que todo entre en una fila.
// El pie de página sigue mostrando todas sueltas. Cada ruta debe estar en "secciones".
const menuPrincipal = [
    "/",
    "/carnaval-2027/",
    "/actividades/",
    "/publicaciones/",
    { nombre: "La comparsa", rutas: ["/historia/", "/integrantes/", "/vestimenta/", "/panel/"] },
    "/info/",
];

function rutaActual() {
    const ruta = location.pathname.replace(/index\.html$/, "");
    return ruta.endsWith("/") ? ruta : `${ruta}/`;
}

const esActual = (ruta, actual = rutaActual()) => ruta === actual || (ruta !== "/" && actual.startsWith(ruta));
const seccion = (ruta) => secciones.find((s) => s.ruta === ruta) ?? { nombre: ruta, ruta };

function enlace({ nombre, ruta }) {
    const activo = esActual(ruta) ? ' aria-current="page"' : "";
    return `<li><a href="${ruta}"${activo}>${nombre}</a></li>`;
}

// Todas las secciones sueltas (pie de página)
function enlacesMenu() {
    return secciones.map(enlace).join("");
}

// Menú de arriba, con grupos
function enlacesMenuPrincipal() {
    return menuPrincipal
        .map((item, i) => {
            if (typeof item === "string") return enlace(seccion(item));
            const hijos = item.rutas.map(seccion);
            const activo = hijos.some((h) => esActual(h.ruta)) ? " activo" : "";
            return `<li class="grupo">
                <button class="grupo-boton${activo}" type="button" aria-expanded="false" aria-controls="submenu-${i}">${item.nombre}</button>
                <ul class="submenu" id="submenu-${i}">${hijos.map(enlace).join("")}</ul>
            </li>`;
        })
        .join("");
}

function activarGrupos(cabecera) {
    const botones = [...cabecera.querySelectorAll(".grupo-boton")];
    const cerrar = (excepto) => botones.forEach((b) => b !== excepto && b.setAttribute("aria-expanded", "false"));
    botones.forEach((boton) =>
        boton.addEventListener("click", () => {
            cerrar(boton);
            boton.setAttribute("aria-expanded", String(boton.getAttribute("aria-expanded") !== "true"));
        }),
    );
    document.addEventListener("click", (e) => {
        if (!e.target.closest(".grupo")) cerrar();
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") cerrar();
    });
}

function crearMenu() {
    const cabecera = document.createElement("header");
    cabecera.className = "barra";
    cabecera.innerHTML = `
        <nav class="menu" aria-label="Menú principal">
            <a class="marca" href="/">
                <img src="/images/logo-2027.webp" width="40" height="40" alt="">
                <span>Fastidiosos</span>
            </a>
            <div class="acciones">
                <button class="boton-tema" type="button"></button>
                <button class="boton-menu" type="button" aria-expanded="false" aria-controls="enlaces-menu">
                <span class="hamburguesa" aria-hidden="true"></span>
                <span class="solo-lector">Abrir menú</span>
            </button>
            </div>
            <ul class="enlaces" id="enlaces-menu">${enlacesMenuPrincipal()}</ul>
        </nav>`;

    const boton = cabecera.querySelector(".boton-menu");
    boton.addEventListener("click", () => {
        const abierto = boton.getAttribute("aria-expanded") === "true";
        boton.setAttribute("aria-expanded", String(!abierto));
        cabecera.classList.toggle("abierto", !abierto);
    });

    activarGrupos(cabecera);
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

    // La respuesta trae { vistas } en las publicaciones (la usa js/compartir.js)
    return fetch(`${apiVisitas}/visita`, {
        method: "POST",
        // text/plain evita una consulta previa extra del navegador
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ ruta, nueva, de: dominioAnterior() }),
        keepalive: true,
    })
        .then((respuesta) => (respuesta.ok ? respuesta.json() : {}))
        .catch(() => ({}));
}

const formatoNumero = new Intl.NumberFormat("es-BO");
const textoVistas = (n) => `${formatoNumero.format(n)} ${n === 1 ? "vista" : "vistas"}`;

// Cantidad de vistas de las publicaciones: en la tarjeta ([data-vistas="/publicaciones/x/"])
// y en la propia publicación ([data-vistas-esta], con el número que devuelve la visita recién contada)
function mostrarVistas() {
    const pintar = (nodo, n) => {
        if (typeof n !== "number" || n < 1) return;
        nodo.textContent = textoVistas(n);
        nodo.hidden = false;
    };

    const esta = document.querySelector("[data-vistas-esta]");
    if (esta) visitaContada.then((datos) => pintar(esta, datos?.vistas));

    const tarjetas = [...document.querySelectorAll("[data-vistas]")];
    if (!apiVisitas || !tarjetas.length) return;
    const consulta = new URLSearchParams(tarjetas.map((t) => ["ruta", t.dataset.vistas]));
    visitaContada
        .then(() => fetch(`${apiVisitas}/vistas?${consulta}`))
        .then((respuesta) => (respuesta.ok ? respuesta.json() : {}))
        .then((vistas) => tarjetas.forEach((t) => pintar(t, vistas[t.dataset.vistas])))
        .catch(() => {});
}

function crearPie() {
    const pie = document.createElement("footer");
    pie.className = "pie";
    pie.innerHTML = `
        <div class="pie-contenido">
            <div class="pie-marca">
                <img src="/images/logo-2027.webp" width="96" height="96" alt="" loading="lazy">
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
        <p class="pie-final">© ${new Date().getFullYear()} Fastidiosos · ¡Que viva el carnaval!</p>`;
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

// Temas de la página. El primero es el predeterminado.
// - "coronadores": el tema del logo Carnaval 2027 (tema-coronadores.css), con animaciones
// - "simple": fondo blanco, rojo y verde (index.css)
// - "carnaval": el estilo carnavalero anterior (tema-carnaval.css)
// La elección se guarda en el navegador y se mantiene al cambiar de página.
// El <head> de cada página repite esta lectura para aplicar el tema antes de mostrarla.
const temas = [
    { id: "coronadores", nombre: "Coronadores 2027", icono: "👑", logo: "logo-2027" },
    { id: "simple", nombre: "Simple", icono: "✨", logo: "logo" },
    { id: "carnaval", nombre: "Carnavalero", icono: "🎭", logo: "logo-carnaval" },
];

function temaGuardado() {
    const elegido = localStorage.getItem("tema-elegido");
    if (temas.some((tema) => tema.id === elegido)) return elegido;
    // Quien había elegido el tema carnavalero antes lo conserva
    return localStorage.getItem("tema") === "carnaval" ? "carnaval" : temas[0].id;
}

function cambiarLogo(archivo) {
    document.querySelectorAll('img[src*="/images/logo"], source[srcset*="/images/logo"]').forEach((elemento) => {
        const atributo = elemento.tagName === "SOURCE" ? "srcset" : "src";
        elemento.setAttribute(atributo, elemento.getAttribute(atributo).replace(/logo(-carnaval|-2027)?\./, `${archivo}.`));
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

// --- Decoración del tema Coronadores 2027 ---

// Guirnalda de banderines rojos y blancos, como en el logo
function crearGuirnalda() {
    const guirnalda = document.createElement("div");
    guirnalda.className = "guirnalda decoracion-tema";
    guirnalda.ariaHidden = "true";
    const cantidad = Math.ceil(window.innerWidth / 34) + 2;
    guirnalda.innerHTML = Array.from({ length: cantidad }, (_, i) => `<i style="--n:${i}"></i>`).join("");
    document.querySelector(".barra").append(guirnalda);
}

// Serpentina con forma de rulo (dibujo SVG)
function serpentina(color) {
    return `<svg viewBox="0 0 40 120" aria-hidden="true"><path d="M20 2c14 8 14 18 0 26S6 46 20 54s14 18 0 26-14 18 0 26 8 8 8 12" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/></svg>`;
}

// Confeti y serpentinas que caen por toda la página
function crearLluvia() {
    const capa = document.createElement("div");
    capa.className = "lluvia decoracion-tema";
    capa.ariaHidden = "true";
    const colores = ["#c8102e", "#e0b13a", "#ffffff", "#8e0a1e", "#f4d47c"];
    const celular = window.innerWidth < 640;
    const piezas = celular ? 22 : 40;
    const serpentinas = celular ? 4 : 8;

    for (let i = 0; i < piezas + serpentinas; i++) {
        const pieza = document.createElement("i");
        const color = colores[i % colores.length];
        if (i < piezas) {
            pieza.className = ["cuadro", "tira", "circulo", "estrella"][i % 4];
            pieza.style.setProperty("--color", color);
        } else {
            pieza.className = "serpentina";
            pieza.innerHTML = serpentina(colores[i % 3 === 2 ? 1 : i % 2]);
        }
        pieza.style.left = `${Math.random() * 100}%`;
        pieza.style.animationDuration = `${(i < piezas ? 8 : 12) + Math.random() * 8}s`;
        pieza.style.animationDelay = `${-Math.random() * 16}s`;
        pieza.style.setProperty("--deriva", `${(Math.random() - 0.5) * 180}px`);
        pieza.style.setProperty("--giro", `${(Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 540)}deg`);
        capa.append(pieza);
    }
    document.body.append(capa);
}

// Fuegos artificiales y destellos alrededor del logo de la portada
function crearFuegos() {
    const logo = document.querySelector(".portada .logo");
    if (!logo) return;
    const capa = document.createElement("div");
    capa.className = "fuegos decoracion-tema";
    capa.ariaHidden = "true";
    const fuegos = [
        { x: 8, y: 20, retraso: 0 },
        { x: 90, y: 14, retraso: 1.4 },
        { x: 14, y: 78, retraso: 2.6 },
        { x: 86, y: 70, retraso: 3.6 },
    ];
    const chispas = Array.from({ length: 12 }, (_, i) => `<b style="--a:${i * 30}deg"></b>`).join("");
    capa.innerHTML =
        fuegos.map(({ x, y, retraso }) => `<span class="fuego" style="left:${x}%;top:${y}%;animation-delay:${retraso}s">${chispas}</span>`).join("") +
        // Destellos ✦ que titilan; el primero brilla sobre la corona
        [[50, 17, 0], [22, 40, 0.8], [79, 38, 1.6], [30, 92, 2.2], [72, 90, 1.1]]
            .map(([x, y, r], i) => `<span class="destello${i === 0 ? " destello-corona" : ""}" style="left:${x}%;top:${y}%;animation-delay:${r}s">✦</span>`)
            .join("");
    logo.append(capa);
}

function aplicarTema(id) {
    const tema = temas.find((t) => t.id === id) || temas[0];
    const raiz = document.documentElement;
    temas.forEach((t) => raiz.classList.toggle(`tema-${t.id}`, t.id === tema.id && t.id !== "simple"));

    document.querySelectorAll(".decoracion-carnaval, .decoracion-tema").forEach((elemento) => elemento.remove());
    if (tema.id === "carnaval") {
        cargarLetrasCarnaval();
        crearBanderines();
        crearFranja();
        if (!sinMovimiento) crearConfeti();
    }
    if (tema.id === "coronadores") {
        crearGuirnalda();
        crearFuegos();
        if (!sinMovimiento) crearLluvia();
    }
    cambiarLogo(tema.logo);

    const boton = document.querySelector(".boton-tema");
    boton.innerHTML = `<span aria-hidden="true">${tema.icono}</span> <span class="boton-tema-texto">Tema</span>`;
    boton.setAttribute("aria-label", `Cambiar tema (ahora: ${tema.nombre})`);
    document.querySelectorAll(".opcion-tema").forEach((opcion) => {
        opcion.setAttribute("aria-checked", String(opcion.dataset.tema === tema.id));
    });
}

// El botón "Tema" abre una lista con todos los temas
function activarBotonTema() {
    const boton = document.querySelector(".boton-tema");
    const lista = document.createElement("div");
    lista.className = "lista-temas";
    lista.id = "lista-temas";
    lista.setAttribute("role", "menu");
    lista.hidden = true;
    lista.innerHTML =
        `<p class="lista-temas-titulo">Elige el tema</p>` +
        temas
            .map(({ id, nombre, icono }, i) => `
                <button class="opcion-tema" type="button" role="menuitemradio" data-tema="${id}" aria-checked="false">
                    <span class="opcion-icono" aria-hidden="true">${icono}</span>
                    <span>${nombre}${i === 0 ? ' <small>principal</small>' : ""}</span>
                </button>`)
            .join("");
    boton.after(lista);
    boton.setAttribute("aria-haspopup", "menu");
    boton.setAttribute("aria-controls", "lista-temas");
    boton.setAttribute("aria-expanded", "false");

    const abrir = (abierta) => {
        lista.hidden = !abierta;
        boton.setAttribute("aria-expanded", String(abierta));
    };

    boton.addEventListener("click", () => abrir(lista.hidden));
    lista.addEventListener("click", (evento) => {
        const opcion = evento.target.closest(".opcion-tema");
        if (!opcion) return;
        localStorage.setItem("tema-elegido", opcion.dataset.tema);
        aplicarTema(opcion.dataset.tema);
        abrir(false);
        boton.focus();
    });
    document.addEventListener("click", (evento) => {
        if (!lista.hidden && !evento.target.closest(".acciones")) abrir(false);
    });
    document.addEventListener("keydown", (evento) => {
        if (evento.key === "Escape" && !lista.hidden) {
            abrir(false);
            boton.focus();
        }
    });
}

// Efecto 3D: la tarjeta se inclina siguiendo el mouse.
// Solo en computadoras (con mouse); en el celular las tarjetas quedan quietas.
const conMouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
const selector3d = ".tarjeta, .acceso > a, .acceso > div, .actividad, .aviso-reina, .reina-marco, .prenda, .linea-tiempo > li, .cuenta, .siguenos, .compartir, .capitulo, .destacado, .articulo-imagen, .articulo-foto, .articulo-video";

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
    // Lo que está dentro de un capítulo no se inclina por su cuenta: se mueve con su capítulo
    raiz.querySelectorAll(selector3d).forEach((el) => {
        if (!el.parentElement.closest(".capitulo")) activar3d(el);
    });
}

// Las tarjetas que se agregan después (integrantes, actividades) también reciben el efecto
if (conMouse && !sinMovimiento) {
    new MutationObserver(() => efecto3d()).observe(document.body, { childList: true, subtree: true });
}

// ---------- Escena 3D al bajar ----------
// Más profundidad en todo el sitio:
// - los bloques entran girando en 3D (a veces desde la izquierda, a veces desde la derecha);
// - fotos, capítulos y tarjetas se inclinan un poco según dónde están en la pantalla (también en el celular);
// - el encabezado se separa en capas al bajar (paralaje);
// - una barra arriba muestra cuánto falta para terminar de leer.
const selectorEntrada = ".texto > *, .articulo-cuerpo > *, .contenido > .cinta, .articulo-imagen, .articulo-video, .compartir, .reina, .linea-tiempo > li, .prenda, .intro-pagina";
const selectorGiro = ".articulo-imagen, .articulo-video, .articulo-foto, .capitulo, .destacado, .prenda, .reina-marco, .cuenta, .linea-tiempo > li";

function escena3d() {
    if (sinMovimiento) return;

    const nuevos = [...document.querySelectorAll(selectorEntrada)].filter((el) => !el.classList.contains("aparecer"));
    nuevos.forEach((el, i) => {
        el.classList.add("aparecer", i % 2 ? "desde-der" : "desde-izq");
    });
    animarAlBajar(nuevos);

    const barra = document.createElement("div");
    barra.className = "barra-lectura";
    barra.setAttribute("aria-hidden", "true");
    document.body.append(barra);

    let pendiente = false;
    const actualizar = () => {
        pendiente = false;
        const alto = innerHeight;
        const total = document.documentElement.scrollHeight - alto;
        barra.style.transform = `scaleX(${total > 0 ? Math.min(scrollY / total, 1) : 0})`;
        document.documentElement.style.setProperty("--desplazo", Math.min(scrollY, alto).toFixed(0));
        document.querySelectorAll(selectorGiro).forEach((el) => {
            if (el.parentElement.closest(".capitulo")) return;
            const caja = el.getBoundingClientRect();
            if (caja.bottom < -100 || caja.top > alto + 100) return;
            // -1 arriba de la pantalla, 0 al centro, 1 abajo
            const posicion = Math.max(-1, Math.min(1, (caja.top + caja.height / 2 - alto / 2) / alto));
            el.style.setProperty("--giro-scroll", `${(posicion * 9).toFixed(2)}deg`);
        });
    };
    const pedir = () => {
        if (!pendiente) {
            pendiente = true;
            requestAnimationFrame(actualizar);
        }
    };
    addEventListener("scroll", pedir, { passive: true });
    addEventListener("resize", pedir);
    new MutationObserver(pedir).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
    actualizar();
}

crearMenu();
crearPie();
// Las visitas (en el panel) y las vistas de las publicaciones esperan a que se cuente esta visita, así todo cuadra
const visitaContada = contarVisitas();
mostrarVistas();
activarBotonTema();
aplicarTema(temaGuardado());
animarAlBajar(document.querySelectorAll(".aparecer"));
escena3d();
efecto3d();
