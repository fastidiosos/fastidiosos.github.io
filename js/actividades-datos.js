// Cronograma Carnavalero 2027 de la AMCC (Asociación Montereña de Comparsas Carnavaleras).
// Para agregar, cambiar o quitar una actividad, edita esta lista.
// La página las muestra en un calendario: al tocar un día se abre el detalle.
//
// fecha: año-mes-día, por ejemplo "2027-02-05"
// hora, lugar y organizador son opcionales.
// tentativa: true muestra la etiqueta "Tentativa" (fecha o lugar por confirmar).
// destacada: true resalta la actividad (coronación, corso).
// Si el organizador dice "Comparsa Coronadora" o "Fastidiosos", el detalle muestra que participa Fastidiosos.
// participaFastidiosos: false lo evita (por ejemplo, la comparsa coronadora de otra ciudad).
// descripcion (opcional): un texto más largo que aparece en el detalle.
// Mientras no haya próximas, la página avisa que pronto habrá fechas.
// La usan la página de Actividades (js/actividades.js) y el Inicio (js/inicio.js).
const actividades = [
    // Actividades precarnavaleras, gestión 2026
    {
        fecha: "2026-12-09",
        titulo: "Presentación oficial de la Comparsa Coronadora 2027 y Bora Bora auspiciador",
        organizador: "AMCC, Comparsa Coronadora y Bora Bora",
        hora: "18:00",
        lugar: "Bora Bora",
    },
    {
        fecha: "2026-12-12",
        titulo: "1ra. Demostración cultural del Oriente boliviano",
        organizador: "Ballets",
        hora: "19:00",
        lugar: "Plaza de La Floresta",
    },
    {
        fecha: "2026-12-19",
        titulo: "Proclamación oficial de la Reina del Carnaval 2027",
        organizador: "AMCC, Comparsa Coronadora y Bora Bora",
        hora: "21:00",
        lugar: "Bora Bora",
        destacada: true,
        descripcion: "Vestimenta de Fastidiosos: casaca y pantalón blanco.",
    },
    {
        fecha: "2026-12-26",
        titulo: "2da. Demostración cultural del Oriente boliviano",
        organizador: "Ballets",
        hora: "19:00",
        lugar: "Plaza principal 2 de Diciembre",
    },

    // Actividades precarnavaleras, gestión 2027
    {
        fecha: "2027-01-04",
        titulo: "Presentación del sponsor Aseguradora Fortaleza del Corso Montereño",
        organizador: "AMCC y Fortaleza",
        hora: "16:30",
        lugar: "Casa Municipal de Cultura",
    },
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
        fecha: "2027-01-09",
        titulo: "1ra. Precarnavalera",
        organizador: "Ballets",
        hora: "19:30",
        lugar: "Av. Monseñor Santisteban",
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
        titulo: "Noche de Rojo",
        organizador: "Fastidiosos",
        hora: "21:00",
        lugar: "Rony's Disco",
    },
    {
        fecha: "2027-01-23",
        titulo: "2da. Precarnavalera",
        organizador: "Ballets",
        hora: "19:30",
        lugar: "Av. Monseñor Santisteban",
    },
    {
        fecha: "2027-01-23",
        titulo: "Desfile Buffo",
        organizador: "Fastidiosos",
        hora: "21:00",
        lugar: "Salón Paty",
    },
    {
        fecha: "2027-01-23",
        titulo: "Coronación de la Reina del Carnaval de Saavedra",
        organizador: "Comparsa Aribibis",
        hora: "21:00",
        lugar: "Plaza principal de Saavedra",
    },
    {
        fecha: "2027-01-24",
        titulo: "Carrera de motos",
        organizador: "Fastidiosos",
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
        fecha: "2027-01-30",
        titulo: "Coronación de la Reina del Carnaval Warneño 2027",
        organizador: "ACCW y comparsa coronadora Cara Cortada",
        hora: "22:00",
        lugar: "Warnes",
        participaFastidiosos: false,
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
        organizador: "Comparsa Taitas",
        hora: "21:00",
        lugar: "Plaza principal de Mineros",
    },

    // Carnaval
    ...["2027-02-07", "2027-02-08", "2027-02-09"].map((fecha) => ({
        fecha,
        titulo: "Carnaval 2027",
        organizador: "Múltiples opciones",
        descripcion: "¡No importa la hora, pero siempre se lo pasa con los amigos y la familia!",
    })),
    {
        fecha: "2027-02-14",
        titulo: "Carnavalito 2027",
        organizador: "Múltiples opciones",
        descripcion: "¡No importa la hora, pero siempre se lo pasa con los amigos y la familia!",
    },
];
