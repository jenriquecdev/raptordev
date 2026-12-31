import logging
import smtplib
from email.message import EmailMessage

import config

log = logging.getLogger("uvicorn.error")


def enviar_alerta(solicitud_id: int, datos: dict) -> None:
    """Avisa al equipo. Si falla, la solicitud ya está guardada en la base de datos."""
    if not config.SMTP_PASSWORD:
        log.warning("Solicitud %s guardada sin aviso: falta SMTP_PASSWORD", solicitud_id)
        return

    correo = EmailMessage()
    correo["From"] = config.SMTP_USER
    correo["To"] = config.CORREO_DESTINO
    correo["Reply-To"] = datos["email"]
    correo["Subject"] = f"Nueva solicitud web de {datos['nombre']}"
    correo.set_content(
        "Nueva solicitud desde el formulario de RAPTOR DEV.\n\n"
        f"Nombre: {datos['nombre']}\n"
        f"Correo: {datos['email']}\n"
        f"WhatsApp: {datos['whatsapp']}\n"
        f"Servicio: {datos['servicio'] or 'Sin indicar'}\n\n"
        f"{datos['mensaje']}\n"
    )
    try:
        with smtplib.SMTP(config.SMTP_SERVER, config.SMTP_PORT, timeout=15) as servidor:
            servidor.starttls()
            servidor.login(config.SMTP_USER, config.SMTP_PASSWORD)
            servidor.send_message(correo)
    except (OSError, smtplib.SMTPException) as error:
        # Sin datos personales en el registro
        log.error("Solicitud %s guardada, pero falló el aviso: %s", solicitud_id, type(error).__name__)
