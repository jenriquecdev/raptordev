# API del formulario de RAPTOR DEV

Recibe el formulario de contacto, lo guarda en MySQL y avisa por correo.

## Preparar

1. Crear el entorno e instalar, fuera de Google Drive o Dropbox (la sincronización daña los entornos de Python):

   ```bash
   python3 -m venv ~/venvs/raptordev
   ~/venvs/raptordev/bin/pip install -r requirements.txt
   ```

2. Copiar `.env.example` como `.env` y completarlo.
3. En MySQL, crear la base y un usuario propio para la API:

   ```sql
   CREATE DATABASE IF NOT EXISTS raptor_dev_db CHARACTER SET utf8mb4;
   CREATE USER 'raptor_dev'@'localhost' IDENTIFIED BY 'una-contraseña-nueva';
   GRANT SELECT, INSERT, CREATE, INDEX ON raptor_dev_db.* TO 'raptor_dev'@'localhost';
   ```

4. Si la tabla `contactos` ya existía, ejecutar una vez, como administrador, `migraciones/001_servicio_y_mensaje.sql`. Si no existía, la API la crea al arrancar.

## Ejecutar en local

```bash
~/venvs/raptordev/bin/uvicorn main:app --port 8000 --env-file .env
```

## Publicar

1. Servir la API con HTTPS. Detrás de un proxy, añadir `--proxy-headers --forwarded-allow-ips=<IP del proxy>`. Sin eso, el límite de 3 envíos por minuto se comparte entre todos los visitantes.
2. En `frontend/contacto.html`, escribir la dirección en `data-endpoint`, por ejemplo `https://api.raptordevecu.com/api/contacto`. Vacío, el formulario usa WhatsApp.
