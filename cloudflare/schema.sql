-- Tabla del contador de visitas. Se crea una sola vez en la base D1 "fastidiosos-visitas".
CREATE TABLE IF NOT EXISTS visitas (
    ruta TEXT PRIMARY KEY,
    visitas INTEGER NOT NULL DEFAULT 0,
    personas INTEGER NOT NULL DEFAULT 0,
    desde TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Visitas por día (hora de Bolivia), para el gráfico de la página de Visitas.
CREATE TABLE IF NOT EXISTS visitas_dia (
    dia TEXT NOT NULL,
    ruta TEXT NOT NULL,
    visitas INTEGER NOT NULL DEFAULT 0,
    personas INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (dia, ruta)
);

-- Reportes (de dónde llegan, país, ciudad, dispositivo, sistema, navegador, hora): solo totales por día.
CREATE TABLE IF NOT EXISTS visitas_detalle (
    dia TEXT NOT NULL,
    tipo TEXT NOT NULL,
    valor TEXT NOT NULL,
    visitas INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (dia, tipo, valor)
);

-- Integrantes de la comparsa. Los datos se cargan con agregar-integrantes.sql.
CREATE TABLE IF NOT EXISTS integrantes (
    codigo TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    foto TEXT NOT NULL DEFAULT ''
);

-- Panel de integrantes (ver agregar-panel.sql para crear el primer administrador).
CREATE TABLE IF NOT EXISTS usuarios (
    integrante TEXT PRIMARY KEY,
    usuario TEXT NOT NULL UNIQUE,
    sal TEXT NOT NULL,
    hash TEXT NOT NULL,
    admin INTEGER NOT NULL DEFAULT 0,
    creado_el TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sesiones (
    token_hash TEXT PRIMARY KEY,
    integrante TEXT NOT NULL,
    vence TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS intentos (
    usuario TEXT PRIMARY KEY,
    fallos INTEGER NOT NULL,
    hasta TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ajustes (
    clave TEXT PRIMARY KEY,
    valor TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS movimientos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo TEXT NOT NULL CHECK (tipo IN ('ingreso', 'gasto')),
    centavos INTEGER NOT NULL CHECK (centavos > 0),
    concepto TEXT NOT NULL,
    fecha TEXT NOT NULL,
    integrante TEXT,
    cobro INTEGER,
    creado_por TEXT NOT NULL,
    creado_el TEXT NOT NULL DEFAULT (datetime('now')),
    anulado_por TEXT,
    anulado_el TEXT
);

CREATE TABLE IF NOT EXISTS cobros (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    concepto TEXT NOT NULL,
    centavos INTEGER NOT NULL CHECK (centavos > 0),
    vence TEXT,
    creado_por TEXT NOT NULL,
    creado_el TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cobros_integrantes (
    cobro INTEGER NOT NULL,
    integrante TEXT NOT NULL,
    pagado_el TEXT,
    registrado_por TEXT,
    PRIMARY KEY (cobro, integrante)
);

CREATE TABLE IF NOT EXISTS votaciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pregunta TEXT NOT NULL,
    multiple INTEGER NOT NULL DEFAULT 0,
    creado_por TEXT NOT NULL,
    creado_el TEXT NOT NULL DEFAULT (datetime('now')),
    cerrada_el TEXT
);

CREATE TABLE IF NOT EXISTS votaciones_opciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    votacion INTEGER NOT NULL,
    texto TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS votos (
    votacion INTEGER NOT NULL,
    opcion INTEGER NOT NULL,
    integrante TEXT NOT NULL,
    PRIMARY KEY (opcion, integrante)
);

CREATE TABLE IF NOT EXISTS comentarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    integrante TEXT NOT NULL,
    texto TEXT NOT NULL,
    creado_el TEXT NOT NULL DEFAULT (datetime('now'))
);
