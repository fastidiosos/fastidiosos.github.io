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
    return `/images/integrantes/${archivo}.jpg`;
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

animarAlBajar(tarjetas);
