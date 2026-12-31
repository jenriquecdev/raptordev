from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from config import url_base_datos

# pool_pre_ping: MySQL cierra las conexiones inactivas y sin esto fallaría la primera solicitud del día
engine = create_engine(url_base_datos(), pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
