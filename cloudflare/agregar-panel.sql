-- Ejecutar en la consola de D1 (base "fastidiosos-visitas") para activar el panel de integrantes.
-- Crea las tablas del panel y, al final, muestra un código de un solo uso
-- para crear el primer administrador en https://fastidiosos.github.io/panel/#primer-admin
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

INSERT OR REPLACE INTO ajustes (clave, valor) VALUES ('codigo_inicial', lower(hex(randomblob(8))));

SELECT valor AS codigo_primer_admin FROM ajustes WHERE clave = 'codigo_inicial';
