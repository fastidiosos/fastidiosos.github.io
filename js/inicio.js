// Inicio: cuenta regresiva y próximas actividades.
// Las fechas salen de js/actividades-datos.js (la misma lista de la página Actividades).

(() => {
    const contenedor = document.getElementById("rumbo");
    if (!contenedor || typeof actividades === "undefined") return;

    const fechaLocal = (texto) => {
        const [anio, mes, dia] = texto.split("-").map(Number);
        return new Date(anio, mes - 1, dia);
    };
    const conHora = (actividad) => {
        const fecha = fechaLocal(actividad.fecha);
        const [h, m] = (actividad.hora ?? "00:00").split(":").map(Number);
        fecha.setHours(h, m);
        return fecha;
    };
    const formato = new Intl.DateTimeFormat("es-BO", { weekday: "long", day: "numeric", month: "long" });
    const mesCorto = new Intl.DateTimeFormat("es-BO", { month: "short" });
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const proximas = actividades
        .filter((a) => a.fecha && fechaLocal(a.fecha) >= hoy && a.participaFastidiosos !== false)
        .sort((a, b) => a.fecha.localeCompare(b.fecha));
    const meta = proximas.find((a) => a.destacada);

    if (!proximas.length) {
        contenedor.hidden = true;
        return;
    }

    const crear = (etiqueta, clase, texto) => {
        const nodo = document.createElement(etiqueta);
        if (clase) nodo.className = clase;
        if (texto) nodo.textContent = texto;
        return nodo;
    };

    // Cuenta regresiva a la próxima actividad destacada (coronación, corso)
    const cuenta = contenedor.querySelector(".cuenta");
    if (meta) {
        cuenta.querySelector(".cuenta-titulo").textContent = meta.titulo;
        cuenta.querySelector(".cuenta-detalle").textContent =
            [formato.format(fechaLocal(meta.fecha)), meta.hora, meta.lugar].filter(Boolean).join(" · ");
        const numeros = cuenta.querySelectorAll(".cuenta-numero");
        const objetivo = conHora(meta);
        const pintar = () => {
            const resta = Math.max(0, objetivo - Date.now());
            const valores = [
                Math.floor(resta / 864e5),
                Math.floor(resta / 36e5) % 24,
                Math.floor(resta / 6e4) % 60,
                Math.floor(resta / 1e3) % 60,
            ];
            numeros.forEach((n, i) => (n.textContent = String(valores[i]).padStart(i ? 2 : 1, "0")));
        };
        pintar();
        setInterval(pintar, 1000);
    } else {
        cuenta.hidden = true;
    }

    // Las tres próximas actividades
    const lista = contenedor.querySelector(".proximas");
    lista.replaceChildren(
        ...proximas.slice(0, 3).map((a) => {
            const item = crear("li", "acceso aparecer proxima");
            const enlace = crear("a");
            enlace.href = "/actividades/";
            const fecha = fechaLocal(a.fecha);
            const dia = crear("span", "proxima-dia");
            dia.append(crear("strong", "", String(fecha.getDate())), crear("span", "", mesCorto.format(fecha).replace(".", "")));
            const texto = crear("span", "proxima-texto");
            texto.append(crear("h3", "", a.titulo), crear("p", "", [a.hora, a.lugar].filter(Boolean).join(" · ")));
            enlace.append(dia, texto);
            item.append(enlace);
            return item;
        }),
    );
    if (typeof animarAlBajar === "function") animarAlBajar(lista.querySelectorAll(".aparecer"));
})();
