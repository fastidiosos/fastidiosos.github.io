// Cronograma Carnavalero 2027 de la AMCC (Asociación Montereña de Comparsas Carnavaleras).
// Para agregar, cambiar o quitar una actividad, edita esta lista.
// La página las ordena por fecha y separa las próximas de las pasadas.
//
// fecha: año-mes-día, por ejemplo "2027-02-05"
// hora, lugar y organizador son opcionales.
// tentativa: true muestra la etiqueta "Tentativa" (fecha o lugar por confirmar).
// destacada: true resalta la actividad (coronación, corso).
// Si el organizador dice "Comparsa Coronadora", la tarjeta muestra que participa Fastidiosos.
// Mientras no haya próximas, la página avisa que pronto habrá fechas.
const actividades = [
    // Actividades precarnavaleras, gestión 2026
    {
        fecha: "2026-12-09",
        titulo: "Presentación oficial de la Comparsa Coronadora 2027 y Bora Bora auspiciador",
        organizador: "AMCC, Comparsa Coronadora y Bora Bora",
        hora: "18:00",
        lugar: "Bora Bora",
        tentativa: true,
    },
    {
        fecha: "2026-12-12",
        titulo: "Demostración cultural del Oriente boliviano",
        organizador: "Ballets",
        hora: "19:00",
        lugar: "Plaza de La Floresta",
    },
    {
        fecha: "2026-12-18",
        titulo: "Presentación oficial de la Reina del Carnaval 2027",
        organizador: "AMCC, Comparsa Coronadora y Bora Bora",
        hora: "21:00",
        lugar: "Bora Bora",
        tentativa: true,
        destacada: true,
    },
    {
        fecha: "2026-12-21",
        titulo: "Presentación del sponsor Fortaleza del Corso Montereño",
        organizador: "AMCC y Fortaleza",
        hora: "11:00",
        lugar: "Oficinas de Fortaleza, Santa Cruz",
    },

    // Actividades precarnavaleras, gestión 2027
    {
        fecha: "2027-01-05",
        titulo: "Rueda de prensa: Café de Reinas",
        organizador: "La Esquina del Sabor",
        hora: "16:00",
        lugar: "Pollos Chuy",
    },
    {
        fecha: "2027-01-06",
        titulo: "Presentación del sponsor Hero Sport del Corso Montereño",
        organizador: "AMCC y Hero Sport",
        hora: "17:00",
        lugar: "Oficinas de Hero Sport, Av. Circunvalación",
    },
    {
        fecha: "2027-01-08",
        titulo: "Café típico de Reinas",
        organizador: "La Esquina del Sabor",
        hora: "16:30",
        lugar: "Pollos Chuy",
    },
    {
        fecha: "2027-01-10",
        titulo: "Festival del Churrasco",
        organizador: "Testarudos",
        hora: "10:00",
        lugar: "Por definir",
    },
    {
        fecha: "2027-01-11",
        titulo: "Visita oficial institucional",
        organizador: "AMCC y Comparsa Coronadora",
        hora: "10:30",
        lugar: "Alcaldía",
    },
    {
        fecha: "2027-01-12",
        titulo: "Visita oficial institucional",
        organizador: "AMCC y Comparsa Coronadora",
        hora: "16:30",
        lugar: "Concejo Municipal",
    },
    {
        fecha: "2027-01-13",
        titulo: "Visita oficial institucional",
        organizador: "AMCC y Comparsa Coronadora",
        hora: "15:30",
        lugar: "Subgobernación",
    },
    {
        fecha: "2027-01-14",
        titulo: "Visita oficial institucional",
        organizador: "AMCC y Comparsa Coronadora",
        hora: "16:30",
        lugar: "Comités Cívicos",
    },
    {
        fecha: "2027-01-16",
        titulo: "Fiesta de Disfraces",
        organizador: "Farsas",
        hora: "21:00",
        lugar: "Rony's Disco",
    },
    {
        fecha: "2027-01-17",
        titulo: "Festival del Cerdito",
        organizador: "Holgazanes",
        hora: "10:00",
        lugar: "Bora Bora",
    },
    {
        fecha: "2027-01-23",
        titulo: "Desfile Buffo",
        organizador: "Ilegales",
        hora: "21:00",
        lugar: "Salón Paty",
    },
    {
        fecha: "2027-01-23",
        titulo: "Coronación de la Reina del Carnaval de Saavedra",
        organizador: "Comparsa Aribibis",
        hora: "20:30",
        lugar: "Plaza principal de Saavedra",
    },
    {
        fecha: "2027-01-24",
        titulo: "Carreras de motos",
        organizador: "Comparsa Coronadora",
        hora: "09:00",
        lugar: "Circuito Quito Cardona",
    },
    {
        fecha: "2027-01-30",
        titulo: "Coronación 2027",
        organizador: "AMCC y Comparsa Coronadora",
        hora: "21:00",
        lugar: "Bora Bora",
        destacada: true,
    },
    {
        fecha: "2027-02-05",
        titulo: "Corso Central 2027",
        organizador: "AMCC",
        hora: "21:00",
        lugar: "Av. Monseñor Santisteban",
        destacada: true,
    },
    {
        fecha: "2027-02-06",
        titulo: "Coronación de la Reina del Carnaval de Mineros",
        organizador: "Comparsa por confirmar",
        hora: "20:30",
        lugar: "Plaza principal de Mineros",
    },
];

// Adonde lleva el aviso mientras no hay fechas
const grupoFacebook = "https://www.facebook.com/groups/229197970433723";

const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function crearActividad({ fecha, titulo, hora, lugar, organizador, descripcion, tentativa, destacada }) {
    const [anio, mes, dia] = fecha.split("-").map(Number);

    const item = document.createElement("li");
    item.className = destacada ? "actividad destacada aparecer" : "actividad aparecer";

    const calendario = document.createElement("p");
    calendario.className = "calendario";
    calendario.innerHTML = `<span class="dia">${dia}</span><span class="mes">${meses[mes - 1]}</span><span class="anio">${anio}</span>`;

    const texto = document.createElement("div");

    const etiquetas = [];
    if (destacada) etiquetas.push(["etiqueta-destacada", "⭐ Imperdible"]);
    if (organizador && /comparsa coronadora/i.test(organizador)) etiquetas.push(["etiqueta-fastidiosos", "👑 Participa Fastidiosos"]);
    if (tentativa) etiquetas.push(["etiqueta-tentativa", "Tentativa"]);
    if (etiquetas.length) {
        const fila = document.createElement("p");
        fila.className = "insignias";
        for (const [clase, nombre] of etiquetas) {
            const insignia = document.createElement("span");
            insignia.className = `insignia ${clase}`;
            insignia.textContent = nombre;
            fila.append(insignia);
        }
        texto.append(fila);
    }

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
    if (organizador) {
        const p = document.createElement("p");
        p.className = "organizador";
        p.textContent = `Organiza: ${organizador}`;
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

// Fecha de hoy en la hora local (no en UTC), para que de noche no cambie de día antes de tiempo
const ahora = new Date();
const hoy = [ahora.getFullYear(), ahora.getMonth() + 1, ahora.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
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
