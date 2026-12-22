// Perfil de un integrante: si su nombre o su foto cambió en la base de datos, muestra lo nuevo.
// La página ya trae los datos de integrantes/perfiles.json, así que si la base no responde igual se ve completa.
(async () => {
    try {
        const respuesta = await fetch(`${apiVisitas}/integrantes`);
        if (!respuesta.ok) return;
        const { integrantes } = await respuesta.json();
        const porCodigo = new Map(integrantes.map((i) => [i.codigo, i]));

        document.querySelectorAll("[data-nombre]").forEach((nodo) => {
            const nombre = porCodigo.get(nodo.dataset.nombre)?.nombre;
            if (nombre && nombre !== nodo.textContent) nodo.textContent = nombre;
        });

        const yo = porCodigo.get(document.querySelector("[data-perfil]").dataset.perfil);
        if (!yo) return;
        document.title = `${yo.nombre} · Fastidiosos`;

        const marco = document.querySelector(".perfil-ficha .foto");
        const actual = marco.querySelector("img");
        if (!yo.foto || actual?.getAttribute("src") === yo.foto) return;
        // Se cambia recién cuando la foto nueva cargó: si no existe, queda la que estaba (o la inicial)
        const nueva = new Image();
        nueva.alt = `Foto de ${yo.nombre}`;
        nueva.addEventListener("load", () => {
            actual?.remove();
            marco.append(nueva);
        });
        nueva.src = yo.foto;
    } catch {
        // Sin conexión con la base: queda lo que trae la página
    }
})();
