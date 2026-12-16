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
