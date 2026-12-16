-- Ejecutar UNA vez en la consola de D1 (base "fastidiosos-visitas").
-- Crea la tabla de integrantes y carga los iniciales.
-- Si se repite, no duplica ni pisa los cambios hechos después.
CREATE TABLE IF NOT EXISTS integrantes (
    codigo TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    foto TEXT NOT NULL DEFAULT ''
);

INSERT OR IGNORE INTO integrantes (codigo, nombre, foto) VALUES
    ('F01', 'Roberto Lopez', '/images/integrantes/moster.jpg'),
    ('F02', 'Javier Abastoflor', '/images/integrantes/javier-abastoflor.jpg'),
    ('F03', 'Raúl Cuellar', '/images/integrantes/raul-cuellar.jpg'),
    ('F04', 'Julios Cesar Dominguez', '/images/integrantes/julios-cesar-dominguez.jpg'),
    ('F05', 'Brian Soliz', '/images/integrantes/brian-soliz.jpg'),
    ('F06', 'Diego Limpias', '/images/integrantes/diego-limpias.jpg'),
    ('F07', 'Renny Soliz', '/images/integrantes/renny-soliz.jpg'),
    ('F08', 'Pabli Franco', '/images/integrantes/pabli-franco.jpg'),
    ('F09', 'Alejandro Hurtado', '/images/integrantes/alejandro-hurtado.jpg'),
    ('F10', 'Jorge Ribera', '/images/integrantes/jorge-ribera.jpg'),
    ('F11', 'Eduardo Justiniano', '/images/integrantes/eduardo-justiniano.jpg'),
    ('F12', 'Luis Parada', '/images/integrantes/luis-parada.jpg'),
    ('F13', 'Fernando Crespo', '/images/integrantes/fernando-crespo.jpg'),
    ('F14', 'Rafo Paz', '/images/integrantes/rafo-paz.jpg'),
    ('F15', 'Alejandro Olazabal', '/images/integrantes/alejandro-olazabal.jpg'),
    ('F16', 'Diego Aguilera', '/images/integrantes/diego-aguilera.jpg'),
    ('F17', 'Christian Soliz', '/images/integrantes/christian-soliz.jpg'),
    ('F18', 'Lider Ruiz', '/images/integrantes/lider-ruiz.jpg'),
    ('F19', 'Alejandro Justiniano', '/images/integrantes/alejandro-justiniano.jpg'),
    ('F20', 'Luifer Suarez', '/images/integrantes/luifer-suarez.jpg'),
    ('F21', 'Renato Gonzales', '/images/integrantes/renato-gonzales.jpg'),
    ('F22', 'Adrin Viera', '/images/integrantes/adrin-viera.jpg'),
    ('F23', 'Rolando Cuellar', '/images/integrantes/rolando-cuellar.jpg'),
    ('F24', 'Eric Camacho', '/images/integrantes/eric-camacho.jpg'),
    ('F25', 'Ruddy Paz', '/images/integrantes/ruddy-paz.jpg'),
    ('F26', 'Nono Chavez', '/images/integrantes/nono-chavez.jpg'),
    ('F27', 'Dorian Arispe', '/images/integrantes/dorian-arispe.jpg'),
    ('F28', 'Cheo', '/images/integrantes/cheo.jpg'),
    ('F29', 'Hugo Maldonado', '/images/integrantes/hugo-maldonado.jpg'),
    ('F30', 'Sami Sanguino', '/images/integrantes/sami-sanguino.jpg');
