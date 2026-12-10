// Para agregar o quitar a alguien, edita esta lista.
// El orden no importa: la página los ordena alfabéticamente.
//
// Fotos: guárdalas en images/integrantes/ con el nombre en minúsculas,
// sin tildes, con guiones en lugar de espacios y terminadas en .jpg
//   Raúl Cuellar -> images/integrantes/raul-cuellar.jpg
//   Cheo         -> images/integrantes/cheo.jpg
// Si cambias un nombre en la lista, cambia también el de su foto.
// Mientras no haya foto, la tarjeta muestra la inicial.
const integrantes = [
    "Moster",
    "Javier Abastoflor",
    "Raúl Cuellar",
    "Julios Cesar Dominguez",
    "Brian Soliz",
    "Diego Limpias",
    "Renny Soliz",
    "Pabli Franco",
    "Alejandro Hurtado",
    "Jorge Ribera",
    "Eduardo Justiniano",
    "Luis Parada",
    "Fernando Crespo",
    "Rafo Paz",
    "Negrito",
    "Diego Aguilera",
    "Christian Soliz",
    "Lider Ruiz",
    "Alejandro Justiniano",
    "Luifer Suarez",
    "Renato Gonzales",
    "Adrin Viera",
    "Rolando Cuellar",
    "Eric Camacho",
    "Ruddy Paz",
    "Nono Chavez",
    "Dorian Arispe",
    "Cheo",
];

function rutaFoto(nombre) {
    const archivo = nombre
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/\s+/g, "-");
    return `images/integrantes/${archivo}.jpg`;
}

function crearTarjeta(nombre) {
    const inicial = document.createElement("span");
    inicial.className = "inicial";
    inicial.ariaHidden = "true";
    inicial.textContent = nombre[0];

    const foto = document.createElement("img");
    foto.loading = "lazy";
    foto.alt = `Foto de ${nombre}`;
    foto.addEventListener("error", () => foto.remove());
    foto.src = rutaFoto(nombre);

    const marco = document.createElement("div");
    marco.className = "foto";
    marco.append(inicial, foto);

    const placa = document.createElement("p");
    placa.className = "nombre";
    placa.textContent = nombre;

    const tarjeta = document.createElement("li");
    tarjeta.className = "tarjeta";
    tarjeta.append(marco, placa);
    return tarjeta;
}

const tarjetas = [...integrantes]
    .sort((a, b) => a.localeCompare(b, "es"))
    .map(crearTarjeta);

document.getElementById("integrantes").append(...tarjetas);

// Las tarjetas aparecen una por una al bajar con el dedo
const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!sinMovimiento && "IntersectionObserver" in window) {
    const observador = new IntersectionObserver((entradas) => {
        for (const entrada of entradas) {
            if (entrada.isIntersecting) {
                entrada.target.classList.add("visible");
                observador.unobserve(entrada.target);
            }
        }
    }, { rootMargin: "0px 0px -10% 0px" });

    tarjetas.forEach((tarjeta, i) => {
        tarjeta.classList.add("oculta");
        tarjeta.style.setProperty("--retraso", `${(i % 4) * 90}ms`);
        observador.observe(tarjeta);
    });
}

// Confeti con los colores del logo
function lanzarConfeti() {
    const capa = document.querySelector(".confeti");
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
}

if (!sinMovimiento) {
    lanzarConfeti();
}
