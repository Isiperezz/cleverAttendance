"""Punto de entrada para Hermes OS (backend)."""

from __future__ import annotations

import os
from typing import Any, Dict

import autogen
from dotenv import load_dotenv

from agents.factory import cargar_configuracion, crear_agentes
from database.pb_client import PocketBaseClient
from tools import ecommerce_tools


def _build_tools() -> Dict[str, Any]:
    """Registra las tools disponibles para el Investigador."""
    return {
        "consultar_estado_envio": ecommerce_tools.consultar_estado_envio,
        "consultar_factura": ecommerce_tools.consultar_factura,
    }


def main() -> None:
    """Inicializa componentes y ejecuta un flujo de ejemplo."""
    load_dotenv()

    # Cargar configuración de dominio desde JSON
    config = cargar_configuracion("config/config_ecommerce.json")

    # Conexión a PocketBase con manejo de errores
    pb_url = os.getenv("POCKETBASE_URL", "")
    pb_client = PocketBaseClient(pb_url)
    try:
        pb_client.connect()
    except Exception as exc:
        # En hackathon: seguimos en modo simulación si falla la conexión
        print(f"[WARN] Conexión a PocketBase falló: {exc}")

    # Cargar mensaje pendiente o usar simulación
    mensaje = {
        "id": "simulado_001",
        "texto": "Hola, necesito saber el estado del pedido 12345.",
        "estado": "pendiente",
    }

    try:
        mensaje_db = pb_client.get_mensaje_pendiente()
        if mensaje_db:
            mensaje = {
                "id": mensaje_db.get("id"),
                "texto": mensaje_db.get("texto", ""),
                "estado": mensaje_db.get("estado", "pendiente"),
            }
    except Exception as exc:
        print(f"[WARN] No se pudo leer mensaje de PocketBase: {exc}")

    # Instanciar agentes
    tools = _build_tools()
    recepcionista, investigador, supervisor, resumidor = crear_agentes(
        config=config,
        tools=tools,
    )

    # Configurar chat grupal
    groupchat = autogen.GroupChat(
        agents=[recepcionista, investigador, supervisor, resumidor],
        messages=[],
        max_round=4,
    )
    manager = autogen.GroupChatManager(groupchat=groupchat)

    # Procesar mensaje entrante simulado
    print("[INFO] Iniciando flujo multi-agente...")
    recepcionista.initiate_chat(
        manager,
        message=f"Mensaje entrante: {mensaje['texto']}",
    )

    # Persistir respuesta de ejemplo si existe id real
    try:
        if mensaje.get("id") and mensaje.get("id") != "simulado_001":
            pb_client.resolver_mensaje(
                mensaje_id=mensaje["id"],
                respuesta_ia="Respuesta generada por el flujo multi-agente.",
            )
    except Exception as exc:
        print(f"[WARN] No se pudo actualizar mensaje en PocketBase: {exc}")


if __name__ == "__main__":
    main()
