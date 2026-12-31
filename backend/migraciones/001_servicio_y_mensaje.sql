-- Solo si la tabla `contactos` ya existía. Ejecutar una vez, con copia de seguridad previa.
ALTER TABLE contactos
    ADD COLUMN servicio VARCHAR(60) NULL AFTER whatsapp,
    ADD COLUMN mensaje TEXT NULL AFTER servicio;
