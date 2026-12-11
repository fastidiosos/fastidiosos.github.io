# Contador de visitas en Cloudflare

La página cuenta sus visitas con un Worker de Cloudflare y una base de datos D1, las dos gratis.
No usa servicios de estadísticas de terceros, así que los bloqueadores del celular no lo frenan.

## Publicarlo desde el panel de Cloudflare (una sola vez)

1. **Crear la base de datos**
   - En [dash.cloudflare.com](https://dash.cloudflare.com), entra a **Storage & Databases → D1 SQL Database → Create**.
   - Nombre: `fastidiosos-visitas`. Crea la base.
   - Abre la pestaña **Console**, pega todo el contenido de [`schema.sql`](schema.sql) y pulsa **Execute**.

2. **Crear el Worker**
   - Entra a **Compute (Workers) → Workers & Pages → Create → Create Worker** (plantilla "Hello World").
   - Nombre: `fastidiosos-api`. Pulsa **Deploy**.
   - Pulsa **Edit code**, borra el código de ejemplo, pega todo el contenido de [`worker.js`](worker.js) y pulsa **Deploy**.

3. **Conectar la base al Worker**
   - En el Worker, entra a **Settings → Bindings → Add → D1 database**.
   - Variable name: `DB`. Database: `fastidiosos-visitas`. Guarda.

4. **Copiar la dirección**
   - Arriba del Worker aparece su dirección, por ejemplo `https://fastidiosos-api.tu-cuenta.workers.dev`.
   - Para probarla, abre esa dirección seguida de `/visitas`. Debe mostrar `{"paginas":{},"total":0,"desde":null}`.
   - Pega la dirección en `js/comun.js`, en `const apiVisitas = "";`.

## Publicarlo con la línea de comandos (opcional)

```sh
cd cloudflare
npx wrangler d1 create fastidiosos-visitas      # copia el database_id en wrangler.toml
npx wrangler d1 execute fastidiosos-visitas --remote --file=schema.sql
npx wrangler deploy
```

## Qué guarda

Una fila por página con el total de visitas y de personas: la primera vez que un navegador abre una página, cuenta como persona nueva.
No guarda direcciones IP, cookies ni datos personales.
El Worker solo acepta visitas que vienen de `https://fastidiosos.github.io`.
