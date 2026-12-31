from pydantic import BaseModel, ConfigDict, EmailStr, Field


class ContactoCreate(BaseModel):
    """Los límites coinciden con el formulario y con las columnas de la base de datos."""

    model_config = ConfigDict(str_strip_whitespace=True)

    # Sin saltos de línea: el nombre va en el asunto del correo
    nombre: str = Field(min_length=2, max_length=60, pattern=r"^[^\r\n]+$")
    email: EmailStr = Field(max_length=100)
    whatsapp: str = Field(min_length=7, max_length=20, pattern=r"^[+0-9 ()\-]+$")
    servicio: str = Field(default="", max_length=60, pattern=r"^[^\r\n]*$")
    mensaje: str = Field(min_length=5, max_length=800)
