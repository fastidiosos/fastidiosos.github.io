// Para agregar, cambiar o quitar una actividad, edita esta lista.
// La página las ordena por fecha y separa las próximas de las pasadas.
//
// fecha: año-mes-día, por ejemplo "2027-02-06"
// hora y lugar son opcionales: si no los sabes, bórralos.
//
// OJO: estas actividades son de EJEMPLO. Cámbialas por las reales.
const actividades = [
    {
        fecha: "2027-01-09",
        titulo: "Presentación de la comparsa coronadora",
        hora: "20:00",
        lugar: "Plaza principal de Montero",
        descripcion: "Presentamos a Fastidiosos como coronadores del carnaval 2027.",
    },
    {
        fecha: "2027-01-23",
        titulo: "Precarnavalera",
        hora: "21:00",
        lugar: "Por confirmar",
        descripcion: "Música, baile y la primera gran fiesta antes del carnaval.",
    },
    {
        fecha: "2027-02-05",
        titulo: "Coronación de la reina",
        hora: "21:00",
        lugar: "Por confirmar",
        descripcion: "La noche más importante: coronamos a la reina del carnaval de Montero.",
    },
    {
        fecha: "2027-02-06",
        titulo: "Corso de carnaval",
        lugar: "Calles de Montero",
        descripcion: "Salimos a las calles con toda la comparsa.",
    },
];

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

function llenar(id, lista) {
    const ul = document.getElementById(id);
    if (!ul) return;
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
