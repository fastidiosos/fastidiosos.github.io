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
   - Para probarla, abre esa dirección seguida de `/integrantes`. Debe mostrar la lista de integrantes (si ya la cargaste).
   - Pega la dirección en `js/comun.js`, en `const apiVisitas = "";`.

## Actualizar a visitas por día (si la base ya existía)

El gráfico de visitas por día necesita una tabla más. Si la base se creó antes de esta versión:

1. En **D1 → fastidiosos-visitas → Console**, pega [`agregar-visitas-por-dia.sql`](agregar-visitas-por-dia.sql) y pulsa **Execute**.
   Crea la tabla y pasa a ella las visitas que ya estaban contadas. Hazlo **una sola vez**.
2. En el Worker, **Edit code**, reemplaza todo por el nuevo [`worker.js`](worker.js) y pulsa **Deploy**.

Hazlo en ese orden: si se publica el Worker nuevo antes de crear la tabla, las visitas no se cuentan hasta que exista.

## Activar los reportes (de dónde llegan, país, celular...)

1. En **D1 → fastidiosos-visitas → Console**, pega [`agregar-reportes.sql`](agregar-reportes.sql) y pulsa **Execute**. Hazlo **una sola vez**.
2. En el Worker, **Edit code**, reemplaza todo por el nuevo [`worker.js`](worker.js) y pulsa **Deploy**.

Igual que antes, primero la tabla y después el Worker. Los reportes empiezan a llenarse desde ese momento: las visitas anteriores no tienen estos datos.

## Vistas de las publicaciones

Cada publicación (`/publicaciones/.../`) muestra cuántas veces se vio. Las cifras de las demás páginas siguen siendo solo para el panel.

No hace falta tocar la base: solo actualizar el Worker. En el Worker, **Edit code**, reemplaza todo por el nuevo [`worker.js`](worker.js) y pulsa **Deploy**.
Hasta que se haga, las visitas a las publicaciones no se cuentan y el número no aparece.

## Integrantes

La lista de la página de Integrantes está en la tabla `integrantes` de la misma base.

Para activarla (una sola vez, en este orden):

1. En **D1 → fastidiosos-visitas → Console**, pega [`agregar-integrantes.sql`](agregar-integrantes.sql) y pulsa **Execute**.
2. En el Worker, **Edit code**, reemplaza todo por el nuevo [`worker.js`](worker.js) y pulsa **Deploy**.
3. Abre la dirección del Worker seguida de `/integrantes`: debe mostrar la lista.

Para cambiar la lista después, en la misma consola (los cambios se ven al actualizar la página):

```sql
-- Agregar
INSERT INTO integrantes (codigo, nombre, foto) VALUES ('F31', 'Nombre Apellido', '/images/integrantes/nombre-apellido.jpg');
-- Corregir
UPDATE integrantes SET nombre = 'Nombre Corregido' WHERE codigo = 'F31';
-- Quitar
DELETE FROM integrantes WHERE codigo = 'F31';
```

Las fotos siguen en `images/integrantes/` del repositorio; la base guarda solo su ruta.

Cada integrante tiene su perfil en `/integrantes/nombre-apellido/`. Un nombre o una foto corregidos en la base se ven solos en el perfil.
Al **agregar o quitar** a alguien, cambia también [`integrantes/perfiles.json`](../integrantes/perfiles.json) y corre `node herramientas/integrantes.mjs` (las instrucciones están arriba de ese archivo). Mientras no se haga, la tarjeta nueva sale sin enlace.

## Panel de integrantes (`/panel/`)

Página privada con cuentas, cobros, votaciones, comentarios y visitas. Cada integrante entra con su usuario y contraseña; quien no los tiene, no entra.

Para activarlo, en este orden:

1. En **D1 → fastidiosos-visitas → Console**, pega [`agregar-panel.sql`](agregar-panel.sql) y pulsa **Execute**.
   Al final muestra `codigo_primer_admin`: cópialo. Si no aparece, ejecuta `SELECT valor FROM ajustes WHERE clave = 'codigo_inicial';`.
2. En el Worker, **Edit code**, reemplaza todo por el nuevo [`worker.js`](worker.js) y pulsa **Deploy**.
3. Abre `https://fastidiosos.github.io/panel/#primer-admin`, pega el código, elige tu nombre y crea tu usuario y contraseña. El código sirve una sola vez; no lo compartas.
4. En la pestaña **Usuarios**, crea el acceso de los demás y marca quiénes son administradores.

Si todos los administradores pierden su contraseña, repite los pasos 1 y 3: se genera otro código y no se borra ningún dato.

| | Integrante | Administrador |
|---|---|---|
| Ver cuentas, cobros, votaciones, comentarios y visitas | Sí | Sí |
| Comentar, votar y crear votaciones | Sí | Sí |
| Agregar o anular ingresos y gastos | No | Sí |
| Crear cobros y registrar pagos | No | Sí |
| Crear usuarios y contraseñas | No | Sí |

- Registrar el pago de un cobro agrega solo el ingreso en la bitácora. **No lo agregues también a mano**, porque se contaría dos veces.
- Los movimientos no se borran: se anulan y quedan tachados, con el nombre de quien los anuló.
- Las contraseñas no se guardan: solo un código derivado de ellas, que no permite leerlas.
- Tras 8 intentos fallidos, ese usuario espera 15 minutos.
- Las fotos del panel son miniaturas de `images/integrantes/mini/` (mismo nombre, en `.webp`, 128×128). Si falta una, se usa la foto original.

## Publicarlo con la línea de comandos (opcional)

```sh
cd cloudflare
npx wrangler d1 create fastidiosos-visitas      # copia el database_id en wrangler.toml
npx wrangler d1 execute fastidiosos-visitas --remote --file=schema.sql
npx wrangler deploy
```

## Qué guarda

Una fila por página con el total de visitas y de personas, y otra por día y página (hora de Bolivia) para el gráfico: la primera vez que un navegador abre una página, cuenta como persona nueva.
Para los reportes guarda, por día, cuántas visitas hubo de cada origen (Facebook, Google, WhatsApp...), país y ciudad aproximados (los da Cloudflare), tipo de dispositivo, sistema, navegador y hora. Son solo totales: no se puede saber qué visita hizo cada persona.
No guarda direcciones IP, cookies ni datos personales.
El Worker solo acepta visitas que vienen de `https://fastidiosos.github.io`.
