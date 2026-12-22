// Los integrantes están en la base de datos D1 de Cloudflare: código, nombre y ruta de la foto.
// Para agregar, cambiar o quitar a alguien, ver "Integrantes" en cloudflare/LEEME.md.
// La dirección del Worker (apiVisitas) está en js/comun.js.
// El orden no importa: la página los ordena alfabéticamente.
//
// Las fotos van en images/integrantes/ con el nombre que figura en "foto".
// Mientras no haya foto, la tarjeta muestra la inicial.
//
// Cada tarjeta lleva al perfil del integrante si está en integrantes/perfiles.json (ver herramientas/integrantes.mjs).

function crearTarjeta({ nombre, foto: ruta }, perfil) {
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
    if (perfil) {
        const enlace = document.createElement("a");
        enlace.href = `/integrantes/${perfil}/`;
        enlace.textContent = nombre;
        placa.append(enlace);
    } else {
        placa.textContent = nombre;
    }

    const tarjeta = document.createElement("li");
    tarjeta.className = "tarjeta";
    tarjeta.append(marco, placa);
    return tarjeta;
}

// Dirección del perfil de cada código. Si no se puede leer, las tarjetas salen sin enlace.
async function leerPerfiles() {
    try {
        const respuesta = await fetch("/integrantes/perfiles.json");
        const perfiles = respuesta.ok ? await respuesta.json() : [];
        return new Map(perfiles.map((p) => [p.codigo, p.perfil]));
    } catch {
        return new Map();
    }
}

async function mostrarIntegrantes() {
    const lista = document.getElementById("integrantes");

    try {
        const [respuesta, perfiles] = await Promise.all([fetch(`${apiVisitas}/integrantes`), leerPerfiles()]);
        if (!respuesta.ok) throw new Error(`/integrantes respondió ${respuesta.status}`);

        const { integrantes } = await respuesta.json();
        const tarjetas = integrantes
            .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
            .map((integrante) => crearTarjeta(integrante, perfiles.get(integrante.codigo)));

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
