// Botón "Copiar enlace" de las publicaciones
// En el celular abre el menú de compartir del teléfono (WhatsApp, Instagram, Messenger...)
const puedeCompartir = Boolean(navigator.share) && matchMedia("(pointer: coarse)").matches;

document.querySelectorAll("[data-copiar]").forEach((boton) => {
    if (puedeCompartir) boton.textContent = "Más opciones";
    const textoOriginal = boton.textContent;
    boton.addEventListener("click", async () => {
        const enlace = boton.dataset.copiar;
        try {
            if (puedeCompartir) {
                await navigator.share({ title: document.title, url: enlace });
                return;
            }
            await navigator.clipboard.writeText(enlace);
            boton.textContent = "¡Enlace copiado!";
        } catch {
            prompt("Copia este enlace:", enlace);
        }
        setTimeout(() => (boton.textContent = textoOriginal), 2000);
    });
});
