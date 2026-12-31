"""Pone la versión de cada CSS y JS en las páginas: /styles.css?v=1a2b3c4d.

Ejecutar tras modificar un CSS o JS, antes de publicar: python3 versionar.py
Así el navegador nunca mezcla una página nueva con estilos guardados de otra versión.
"""
import hashlib
import re
from pathlib import Path

SITIO = Path(__file__).parent / "frontend"
REFERENCIA = re.compile(r'((?:href|src)=")(/[^"?]+\.(?:css|js))(?:\?v=[0-9a-f]+)?(")')


def con_version(m):
    huella = hashlib.sha256((SITIO / m[2].lstrip("/")).read_bytes()).hexdigest()[:8]
    return f"{m[1]}{m[2]}?v={huella}{m[3]}"


for pagina in sorted(SITIO.rglob("*.html")):
    antes = pagina.read_bytes().decode("utf-8")
    despues = REFERENCIA.sub(con_version, antes)
    if despues != antes:
        pagina.write_bytes(despues.encode("utf-8"))
        print("actualizada", pagina.relative_to(SITIO))
