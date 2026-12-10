// Para agregar, cambiar o quitar una actividad, edita esta lista.
// La página las ordena por fecha y separa las próximas de las pasadas.
// Mientras no haya próximas, la página avisa que pronto habrá fechas.
//
// fecha: año-mes-día. hora y lugar son opcionales: si no los sabes, bórralos.
// Ejemplo:
//    {
//        fecha: "2027-02-05",
//        titulo: "Coronación de la reina",
//        hora: "21:00",
//        lugar: "Plaza principal de Montero",
//        descripcion: "Coronamos a la reina del carnaval de Montero.",
//    },
const actividades = [];

// Adonde lleva el aviso mientras no hay fechas
const grupoFacebook = "https://www.facebook.com/groups/229197970433723";

const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function crearActividad({ fecha, titulo, hora, lugar, descripcion }) {
    const [anio, mes, dia] = fecha.split("-").map(Number);

    const item = document.createElement("li");
    item.className = "actividad aparecer";

    const calendario = document.createElement("p");
    calendario.className = "calendario";
    calendario.innerHTML = `<span class="dia">${dia}</span><span class="mes">${meses[mes - 1]}</span><span class="anio">${anio}</span>`;

    const texto = document.createElement("div");
    const h3 = document.createElement("h3");
    h3.textContent = titulo;
    texto.append(h3);

    const detalles = [hora && `🕘 ${hora}`, lugar && `📍 ${lugar}`].filter(Boolean);
    if (detalles.length) {
        const p = document.createElement("p");
        p.className = "detalles";
        p.textContent = detalles.join("   ·   ");
        texto.append(p);
    }
    if (descripcion) {
        const p = document.createElement("p");
        p.textContent = descripcion;
        texto.append(p);
    }

    item.append(calendario, texto);
    return item;
}

const hoy = new Date().toISOString().slice(0, 10);
const ordenadas = [...actividades].sort((a, b) => a.fecha.localeCompare(b.fecha));
const proximas = ordenadas.filter((a) => a.fecha >= hoy);
const pasadas = ordenadas.filter((a) => a.fecha < hoy).reverse();

function avisoSinFechas() {
    const aviso = document.createElement("a");
    aviso.className = "aviso-reina aparecer";
    aviso.href = grupoFacebook;
    aviso.target = "_blank";
    aviso.rel = "noopener";
    aviso.innerHTML = `
        <span class="aviso-corona" aria-hidden="true">📅</span>
        <span>
            <span class="proximamente">Pronto publicaremos las fechas</span>
            <span class="aviso-nota">Entérate primero en nuestro grupo de Facebook</span>
        </span>
        <span class="aviso-flecha" aria-hidden="true">→</span>`;
    return aviso;
}

function llenar(id, lista) {
    const ul = document.getElementById(id);
    if (!ul) return;
    if (lista.length === 0 && id === "proximas") {
        const aviso = avisoSinFechas();
        ul.replaceWith(aviso);
        animarAlBajar([aviso]);
        return;
    }
    if (lista.length === 0) {
        ul.closest("section").hidden = true;
        return;
    }
    const items = lista.map(crearActividad);
    ul.append(...items);
    animarAlBajar(items);
}

llenar("proximas", proximas);
llenar("pasadas", pasadas);
