// Copia los contadores públicos de GoatCounter a visitas.json.
// Lo corre la acción .github/workflows/visitas.yml cada 30 minutos.
// Sirve para que la página de Visitas funcione aunque el navegador bloquee goatcounter.com
// (pasa en iPhone con la protección contra rastreo de Safari o con bloqueadores).
import { readFile, writeFile } from "node:fs/promises";

const comun = await readFile("js/comun.js", "utf8");
const panel = comun.match(/const panelVisitas = "([^"]+)"/)[1];
const desde = comun.match(/const desdeVisitas = "([^"]+)"/)[1];
const rutas = [...comun.matchAll(/ruta: "([^"]+)"/g)].map((m) => m[1]);

const limpiar = (ruta) => ruta.replace(/\/+$/, "") || "/";
const aNumero = (texto) => Number(String(texto ?? "0").replace(/\D/g, "")) || 0;

const paginas = {};
for (const ruta of rutas) {
    const respuesta = await fetch(`${panel}/counter/${encodeURIComponent(limpiar(ruta))}.json?start=${desde}`);
    if (respuesta.ok) {
        const datos = await respuesta.json();
        paginas[ruta] = { visitas: aNumero(datos.count), personas: aNumero(datos.count_unique) };
    } else if (respuesta.status === 404) {
        paginas[ruta] = { visitas: 0, personas: 0 };
    } else {
        throw new Error(`GoatCounter respondió ${respuesta.status} para ${ruta}`);
    }
}

const salida = process.argv[2] || "visitas.json";
await writeFile(salida, JSON.stringify({ actualizado: new Date().toISOString(), paginas }, null, 2) + "\n");
console.log(`Guardado ${salida}:`, paginas);
