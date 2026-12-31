import logging
from contextlib import asynccontextmanager

from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

import config
from correo import enviar_alerta
from database import Base, engine, get_db
from models import ContactoModel
from schemas import ContactoCreate

log = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def preparar(app: FastAPI):
    Base.metadata.create_all(bind=engine)  # crea la tabla si no existe; no modifica una existente
    yield


# Límite de envíos por IP contra el spam
limiter = Limiter(key_func=get_remote_address)

app = FastAPI(title="RAPTOR DEV API", version="1.1.0", lifespan=preparar)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


@app.middleware("http")
async def cabeceras_de_seguridad(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


# Se añade al final para envolver todo: así los errores también llegan legibles al navegador
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.ORIGENES,
    allow_methods=["POST"],
    allow_headers=["Content-Type", "Accept"],
)


@app.get("/")
def estado():
    return {"mensaje": "API de RAPTOR DEV en funcionamiento"}


@app.post("/api/contacto", status_code=201)
@limiter.limit("3/minute")
def guardar_contacto(
    request: Request,
    contacto: ContactoCreate,
    tareas: BackgroundTasks,
    db: Session = Depends(get_db),
):
    datos = contacto.model_dump()
    solicitud = ContactoModel(**datos)
    try:
        db.add(solicitud)
        db.commit()
        db.refresh(solicitud)
    except SQLAlchemyError as error:
        db.rollback()
        log.error("No se pudo guardar una solicitud: %s", type(error).__name__)
        raise HTTPException(status_code=503, detail="No se pudo guardar la solicitud") from None

    # El correo sale después de responder: el visitante no espera por él
    tareas.add_task(enviar_alerta, solicitud.id, datos)
    return {"estado": "success", "mensaje": "Solicitud recibida"}
