-- Tabla del contador de visitas. Se crea una sola vez en la base D1 "fastidiosos-visitas".
CREATE TABLE IF NOT EXISTS visitas (
    ruta TEXT PRIMARY KEY,
    visitas INTEGER NOT NULL DEFAULT 0,
    personas INTEGER NOT NULL DEFAULT 0,
    desde TEXT NOT NULL DEFAULT (datetime('now'))
);
