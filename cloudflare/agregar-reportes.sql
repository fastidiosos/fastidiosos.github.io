-- Ejecutar UNA vez en la consola de D1 para activar los reportes de la página de Visitas.
-- Las visitas anteriores no tienen estos datos: los reportes empiezan a llenarse desde ahora.
-- Reportes (de dónde llegan, país, ciudad, dispositivo, sistema, navegador, hora): solo totales por día.
CREATE TABLE IF NOT EXISTS visitas_detalle (
    dia TEXT NOT NULL,
    tipo TEXT NOT NULL,
    valor TEXT NOT NULL,
    visitas INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (dia, tipo, valor)
);
