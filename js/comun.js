// Menú y pie de página compartidos por todas las páginas.
// Para agregar o quitar una sección del menú, edita esta lista.
const secciones = [
    { nombre: "Inicio", ruta: "/" },
    { nombre: "Historia", ruta: "/historia/" },
    { nombre: "Carnaval 2027", ruta: "/carnaval-2027/" },
    { nombre: "Integrantes", ruta: "/integrantes/" },
    { nombre: "Actividades", ruta: "/actividades/" },
    { nombre: "Info", ruta: "/info/" },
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
            <button class="boton-menu" type="button" aria-expanded="false" aria-controls="enlaces-menu">
                <span class="hamburguesa" aria-hidden="true"></span>
                <span class="solo-lector">Abrir menú</span>
            </button>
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
                entrada.target.classList.add("visible");
                observador.unobserve(entrada.target);
            }
        }
    }, { rootMargin: "0px 0px -10% 0px" });

    elementos.forEach((elemento, i) => {
        elemento.classList.add("oculta");
        elemento.style.setProperty("--retraso", `${(i % 4) * 90}ms`);
        observador.observe(elemento);
    });
}

crearMenu();
crearPie();
animarAlBajar(document.querySelectorAll(".aparecer"));
