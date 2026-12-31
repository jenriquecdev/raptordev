"""Configuración del backend. Todo valor privado llega por variables de entorno."""
import os

from sqlalchemy import URL, make_url


def _lista(valor: str) -> list[str]:
    return [v.strip() for v in valor.split(",") if v.strip()]


# Base de datos: DATABASE_URL completa, o las partes por separado
def url_base_datos() -> URL:
    completa = os.environ.get("DATABASE_URL")
    if completa:
        return make_url(completa)
    return URL.create(
        "mysql+pymysql",
        username=os.environ.get("DB_USER", "raptor_dev"),
        password=os.environ.get("DB_PASSWORD"),
        host=os.environ.get("DB_HOST", "localhost"),
        port=int(os.environ.get("DB_PORT", "3306")),
        database=os.environ.get("DB_NAME", "raptor_dev_db"),
        query={"charset": "utf8mb4"},
    )


# Correo de aviso
SMTP_SERVER = os.environ.get("SMTP_SERVER", "smtp.gmail.com")
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
SMTP_USER = os.environ.get("SMTP_USER", "raptordevecu@gmail.com")
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD", "")
CORREO_DESTINO = os.environ.get("CORREO_DESTINO", SMTP_USER)

# Sitios que pueden usar la API desde el navegador
ORIGENES = _lista(os.environ.get("ALLOWED_ORIGINS", "https://www.raptordevecu.com,https://raptordevecu.com"))
