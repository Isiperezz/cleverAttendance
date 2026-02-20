"""Cliente simple para PocketBase."""

from __future__ import annotations

from typing import Any, Dict, Optional

try:
    from pocketbase import PocketBase
except Exception:  # pragma: no cover - evita romper import si la lib no está instalada aún
    PocketBase = None  # type: ignore


class PocketBaseClient:
    """Cliente de acceso a PocketBase.

    Maneja la conexión y operaciones básicas para la colección
    `mensajes_entrantes`.
    """

    def __init__(self, base_url: str) -> None:
        """Inicializa el cliente.

        Args:
            base_url: URL base de PocketBase.
        """
        self.base_url = base_url
        self.client = None

    def connect(self) -> None:
        """Conecta con PocketBase con manejo básico de errores."""
        try:
            if PocketBase is None:
                raise RuntimeError("PocketBase no está instalado.")
            self.client = PocketBase(self.base_url)
        except Exception as exc:
            # En un entorno real se loguearía a un sistema de monitoreo.
            raise ConnectionError(
                f"No se pudo conectar a PocketBase en {self.base_url}"
            ) from exc

    def get_mensaje_pendiente(self) -> Optional[Dict[str, Any]]:
        """Obtiene un mensaje con estado 'pendiente'."""
        if self.client is None:
            raise RuntimeError("Cliente no conectado. Llama a connect() primero.")

        result = self.client.collection("mensajes_entrantes").get_first_list_item(
            "estado='pendiente'"
        )
        return result

    def resolver_mensaje(
        self, mensaje_id: str, respuesta_contenido: str, tipo_respuesta: str
    ) -> Dict[str, Any]:
        """Actualiza el mensaje con la respuesta y estado 'resuelto'."""
        if self.client is None:
            raise RuntimeError("Cliente no conectado. Llama a connect() primero.")

        data = {
            "respuesta_contenido": respuesta_contenido,
            "tipo_respuesta": tipo_respuesta,
            "estado": "resuelto",
        }
        return self.client.collection("mensajes_entrantes").update(mensaje_id, data)
