// El calendario de Actividades. Las fechas están en js/actividades-datos.js.

// Adonde lleva el aviso mientras no hay fechas
const grupoFacebook = "https://www.facebook.com/groups/229197970433723";

// ---------- Fechas ----------

function fechaLocal(texto) {
    const [anio, mes, dia] = texto.split("-").map(Number);
    return new Date(anio, mes - 1, dia);
}

function textoFecha(fecha) {
    return [fecha.getFullYear(), fecha.getMonth() + 1, fecha.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

const conMayuscula = (texto) => texto[0].toUpperCase() + texto.slice(1);
const formatoLargo = new Intl.DateTimeFormat("es-BO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const formatoMes = new Intl.DateTimeFormat("es-BO", { month: "long" });
const formatoDiaSemana = new Intl.DateTimeFormat("es-BO", { weekday: "short" });

// Fecha de hoy en la hora local (no en UTC), para que de noche no cambie de día antes de tiempo
const hoy = textoFecha(new Date());

// ---------- Actividades por día ----------

const ordenadas = [...actividades].sort((a, b) => (a.fecha + (a.hora ?? "")).localeCompare(b.fecha + (b.hora ?? "")));

const porDia = new Map();
for (const actividad of ordenadas) {
    if (!porDia.has(actividad.fecha)) porDia.set(actividad.fecha, []);
    porDia.get(actividad.fecha).push(actividad);
}

const participaFastidiosos = (actividad) => actividad.participaFastidiosos ?? /comparsa coronadora|fastidiosos/i.test(actividad.organizador ?? "");

// Color del punto: imperdible, participa Fastidiosos u otra actividad
function tipo(actividad) {
    if (actividad.destacada) return "tipo-destacada";
    if (participaFastidiosos(actividad)) return "tipo-fastidiosos";
    return "tipo-normal";
}

function crear(etiqueta, clase, texto) {
    const nodo = document.createElement(etiqueta);
    if (clase) nodo.className = clase;
    if (texto !== undefined) nodo.textContent = texto;
    return nodo;
}

// ---------- Ventana con el detalle del evento ----------

const ventana = crear("dialog", "evento-dialogo");
ventana.setAttribute("aria-labelledby", "evento-fecha");
ventana.innerHTML = `
    <div class="evento-caja">
        <header class="evento-cabecera">
            <p class="evento-fecha" id="evento-fecha"></p>
            <button class="evento-cerrar" type="button" aria-label="Cerrar">×</button>
        </header>
        <div class="evento-cuerpo"></div>
    </div>`;
ventana.querySelector(".evento-cerrar").addEventListener("click", () => ventana.close());
// Tocar fuera de la caja también cierra
ventana.addEventListener("click", (evento) => {
    if (evento.target === ventana) ventana.close();
});
document.body.append(ventana);

function crearInsignias(actividad) {
    const etiquetas = [];
    if (actividad.destacada) etiquetas.push(["etiqueta-destacada", "⭐ Imperdible"]);
    if (participaFastidiosos(actividad)) etiquetas.push(["etiqueta-fastidiosos", "👑 Participa Fastidiosos"]);
    if (actividad.tentativa) etiquetas.push(["etiqueta-tentativa", "Tentativa"]);
    if (!etiquetas.length) return null;

    const fila = crear("p", "insignias");
    for (const [clase, nombre] of etiquetas) fila.append(crear("span", `insignia ${clase}`, nombre));
    return fila;
}

function crearPerfil(actividad) {
    const perfil = crear("article", "evento-perfil");

    const insignias = crearInsignias(actividad);
    if (insignias) perfil.append(insignias);

    perfil.append(crear("h2", "evento-titulo", actividad.titulo));

    const datos = crear("dl", "evento-datos");
    const filas = [
        ["🕘", "Hora", actividad.hora],
        ["📍", "Lugar", actividad.lugar],
        ["🎭", "Organiza", actividad.organizador],
    ];
    for (const [icono, nombre, valor] of filas) {
        if (!valor) continue;
        const fila = crear("div");
        const termino = crear("dt");
        termino.append(crear("span", "evento-icono", icono), nombre);
        termino.firstChild.ariaHidden = "true";
        fila.append(termino, crear("dd", "", valor));
        datos.append(fila);
    }
    if (datos.children.length) perfil.append(datos);

    if (actividad.descripcion) perfil.append(crear("p", "evento-descripcion", actividad.descripcion));
    if (actividad.tentativa) perfil.append(crear("p", "evento-nota", "Fecha o lugar por confirmar."));
    if (actividad.fecha < hoy) perfil.append(crear("p", "evento-nota", "Esta actividad ya pasó."));

    return perfil;
}

function abrirDetalle(fecha, lista) {
    ventana.querySelector(".evento-fecha").textContent = conMayuscula(formatoLargo.format(fechaLocal(fecha)));
    ventana.querySelector(".evento-cuerpo").replaceChildren(...lista.map(crearPerfil));
    ventana.showModal();
    ventana.querySelector(".evento-caja").scrollTop = 0;
}

// ---------- Calendario ----------

const diasSemana = ["L", "M", "M", "J", "V", "S", "D"];
const contenedor = document.getElementById("calendario");

const primera = fechaLocal(ordenadas[0]?.fecha ?? hoy);
const ultima = fechaLocal(ordenadas.at(-1)?.fecha ?? hoy);
const siguiente = ordenadas.find((a) => a.fecha >= hoy);
const inicio = fechaLocal(siguiente ? siguiente.fecha : (ordenadas.at(-1)?.fecha ?? hoy));

let anioVisible = inicio.getFullYear();
let mesVisible = inicio.getMonth();

const indiceMes = (anio, mes) => anio * 12 + mes;

function crearCelda(fecha) {
    const dia = fechaLocal(fecha).getDate();
    const lista = porDia.get(fecha);
    const celda = crear("li", "cal-dia");
    if (fecha === hoy) celda.classList.add("hoy");
    if (fecha < hoy) celda.classList.add("pasado");

    if (!lista) {
        const vacio = crear("span", "cal-celda");
        vacio.append(crear("span", "cal-numero", dia));
        celda.append(vacio);
        return celda;
    }

    celda.classList.add("con-eventos");
    const boton = crear("button", "cal-celda");
    boton.type = "button";
    boton.setAttribute("aria-label", `${conMayuscula(formatoLargo.format(fechaLocal(fecha)))}: ${lista.map((a) => a.titulo).join("; ")}`);

    // En celular: puntos de color. En pantallas grandes: los títulos.
    const puntos = crear("span", "cal-puntos");
    const chips = crear("span", "cal-chips");
    for (const actividad of lista) {
        puntos.append(crear("i", tipo(actividad)));
        chips.append(crear("span", `cal-chip ${tipo(actividad)}`, actividad.titulo));
    }
    boton.append(crear("span", "cal-numero", dia), puntos, chips);
    boton.addEventListener("click", () => abrirDetalle(fecha, lista));
    celda.append(boton);
    return celda;
}

function crearItem(actividad) {
    const fecha = fechaLocal(actividad.fecha);
    const item = crear("li");
    const boton = crear("button", `cal-item ${tipo(actividad)}`);
    boton.type = "button";
    if (actividad.fecha < hoy) boton.classList.add("pasado");

    const cuando = crear("span", "cal-item-fecha", fecha.getDate());
    cuando.append(crear("small", "", formatoDiaSemana.format(fecha).replace(".", "")));

    const texto = crear("span", "cal-item-texto");
    texto.append(crear("span", "cal-item-titulo", actividad.titulo));
    const meta = [actividad.hora, actividad.lugar].filter(Boolean).join(" · ");
    if (meta) texto.append(crear("span", "cal-item-meta", meta));

    boton.append(cuando, texto);
    boton.addEventListener("click", () => abrirDetalle(actividad.fecha, [actividad]));
    item.append(boton);
    return item;
}

const calendario = crear("div", "cal");
calendario.innerHTML = `
    <div class="cal-cabecera">
        <button class="cal-flecha" type="button" data-paso="-1" aria-label="Mes anterior">‹</button>
        <h2 class="cal-mes" aria-live="polite"></h2>
        <button class="cal-flecha" type="button" data-paso="1" aria-label="Mes siguiente">›</button>
    </div>
    <ol class="cal-semana" aria-hidden="true">${diasSemana.map((d) => `<li>${d}</li>`).join("")}</ol>
    <ol class="cal-dias"></ol>
    <p class="cal-leyenda">
        <span><i class="tipo-destacada"></i>Imperdible</span>
        <span><i class="tipo-fastidiosos"></i>Participa Fastidiosos</span>
        <span><i class="tipo-normal"></i>Otras actividades</span>
    </p>
    <div class="cal-lista">
        <h3 class="cal-lista-titulo"></h3>
        <ul></ul>
    </div>`;

const [botonAnterior, botonSiguiente] = calendario.querySelectorAll(".cal-flecha");
for (const boton of [botonAnterior, botonSiguiente]) {
    boton.addEventListener("click", () => {
        const fecha = new Date(anioVisible, mesVisible + Number(boton.dataset.paso), 1);
        anioVisible = fecha.getFullYear();
        mesVisible = fecha.getMonth();
        dibujarMes();
    });
}

function dibujarMes() {
    const nombreMes = formatoMes.format(new Date(anioVisible, mesVisible, 1));
    calendario.querySelector(".cal-mes").textContent = `${conMayuscula(nombreMes)} ${anioVisible}`;

    const actual = indiceMes(anioVisible, mesVisible);
    botonAnterior.disabled = actual <= indiceMes(primera.getFullYear(), primera.getMonth());
    botonSiguiente.disabled = actual >= indiceMes(ultima.getFullYear(), ultima.getMonth());

    // La semana empieza el lunes
    const huecos = (new Date(anioVisible, mesVisible, 1).getDay() + 6) % 7;
    const diasDelMes = new Date(anioVisible, mesVisible + 1, 0).getDate();
    const celdas = [];
    for (let i = 0; i < huecos; i++) celdas.push(crear("li", "cal-dia cal-hueco"));
    for (let dia = 1; dia <= diasDelMes; dia++) celdas.push(crearCelda(textoFecha(new Date(anioVisible, mesVisible, dia))));
    calendario.querySelector(".cal-dias").replaceChildren(...celdas);

    const prefijo = `${anioVisible}-${String(mesVisible + 1).padStart(2, "0")}-`;
    const delMes = ordenadas.filter((a) => a.fecha.startsWith(prefijo));
    const titulo = calendario.querySelector(".cal-lista-titulo");
    titulo.textContent = delMes.length ? `Actividades de ${nombreMes}` : `Sin actividades en ${nombreMes}`;
    calendario.querySelector(".cal-lista ul").replaceChildren(...delMes.map(crearItem));
}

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

if (!siguiente) {
    const aviso = avisoSinFechas();
    contenedor.append(aviso);
    animarAlBajar([aviso]);
}
if (ordenadas.length) {
    contenedor.append(calendario);
    dibujarMes();
}
