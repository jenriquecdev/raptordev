from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Integer, String, Text

from database import Base


def ahora_utc() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class ContactoModel(Base):
    __tablename__ = "contactos"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    nombre = Column(String(60), nullable=False)
    email = Column(String(100), nullable=False)
    whatsapp = Column(String(20), nullable=False)
    # Admiten vacío: las solicitudes antiguas no tienen estos datos
    servicio = Column(String(60), nullable=True)
    mensaje = Column(Text, nullable=True)
    fecha_registro = Column(DateTime, default=ahora_utc)
