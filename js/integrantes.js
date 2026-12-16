// Los integrantes están en la base de datos D1 de Cloudflare: código, nombre y ruta de la foto.
// Para agregar, cambiar o quitar a alguien, ver "Integrantes" en cloudflare/LEEME.md.
// La dirección del Worker (apiVisitas) está en js/comun.js.
// El orden no importa: la página los ordena alfabéticamente.
//
// Las fotos van en images/integrantes/ con el nombre que figura en "foto".
// Mientras no haya foto, la tarjeta muestra la inicial.

function crearTarjeta({ nombre, foto: ruta }) {
    const inicial = document.createElement("span");
    inicial.className = "inicial";
    inicial.ariaHidden = "true";
    inicial.textContent = nombre[0];

    const foto = document.createElement("img");
    foto.loading = "lazy";
    foto.alt = `Foto de ${nombre}`;
    foto.addEventListener("error", () => foto.remove());
    foto.src = ruta;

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

async function mostrarIntegrantes() {
    const lista = document.getElementById("integrantes");

    try {
        const respuesta = await fetch(`${apiVisitas}/integrantes`);
        if (!respuesta.ok) throw new Error(`/integrantes respondió ${respuesta.status}`);

        const { integrantes } = await respuesta.json();
        const tarjetas = integrantes
            .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
            .map(crearTarjeta);

        lista.append(...tarjetas);
        animarAlBajar(tarjetas);
    } catch (error) {
        console.error(error);
        const aviso = document.createElement("p");
        aviso.textContent = "No pudimos cargar la lista de integrantes. Actualiza la página para intentar de nuevo.";
        lista.replaceWith(aviso);
    }
}

mostrarIntegrantes();
