-- Ejecutar UNA vez en la consola de D1 si la base ya existía antes del gráfico por día.
-- Crea la tabla por día y pasa a ella las visitas que ya estaban contadas,
-- en el día (hora de Bolivia) en que empezó a contar cada página.
CREATE TABLE IF NOT EXISTS visitas_dia (
    dia TEXT NOT NULL,
    ruta TEXT NOT NULL,
    visitas INTEGER NOT NULL DEFAULT 0,
    personas INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (dia, ruta)
);

INSERT OR IGNORE INTO visitas_dia (dia, ruta, visitas, personas)
SELECT date(desde, '-4 hours'), ruta, visitas, personas FROM visitas;
