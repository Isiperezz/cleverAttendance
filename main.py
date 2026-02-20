"""Punto de entrada para Hermes OS (backend) con Semantic Kernel."""

from __future__ import annotations

import asyncio
import os
from typing import Dict

from dotenv import load_dotenv
from semantic_kernel.agents import AgentGroupChat
from semantic_kernel.agents.strategies.termination.default_termination_strategy import (
    DefaultTerminationStrategy,
)
from semantic_kernel.contents import ChatMessageContent
from semantic_kernel.contents.utils.author_role import AuthorRole

from agents.factory import cargar_configuracion, crear_agentes
from database.pb_client import PocketBaseClient

from plugins.policy_tools import PolicyTools
from plugins.action_tools import ActionTools
from plugins.tenant_tools import TenantTools  # si ya lo creaste antes

kernel.add_plugin(TenantTools(config_path="config/tenant_config.json"), plugin_name="tenant")
kernel.add_plugin(PolicyTools(config_path="config/tenant_config.json"), plugin_name="policy")
kernel.add_plugin(ActionTools(config_path="config/tenant_config.json"), plugin_name="action")


def _azure_openai_config() -> Dict[str, str]:
    """Lee configuración de Azure OpenAI desde variables de entorno."""
    return {
        "service_id": "azure_openai",
        "endpoint": os.getenv("AZURE_OPENAI_ENDPOINT", ""),
        "api_key": os.getenv("AZURE_OPENAI_API_KEY", ""),
        "deployment": os.getenv("AZURE_OPENAI_DEPLOYMENT", ""),
        "api_version": os.getenv("AZURE_OPENAI_API_VERSION", ""),
    }


async def main() -> None:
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
    recepcionista, investigador, supervisor, resumidor = crear_agentes(
        config=config,
        azure_openai=_azure_openai_config(),
    )

    # Configurar chat grupal
    # El AgentGroupChat gestiona el flujo de mensajes entre Recepcionista,
    # Investigador y Supervisor, y decide cuándo activar al Resumidor si se escala.
    groupchat = AgentGroupChat(
        agents=[recepcionista, investigador, supervisor, resumidor],
        termination_strategy=DefaultTerminationStrategy(maximum_iterations=4),
    )

    # Mensaje entrante (simulado)
    await groupchat.add_chat_message(
        ChatMessageContent(role=AuthorRole.USER, content=mensaje["texto"])
    )

    print("[INFO] Iniciando flujo multi-agente...")
    async for _ in groupchat.invoke():
        # En una integración real se persistirían eventos y métricas aquí.
        pass

    # Persistir respuesta de ejemplo si existe id real
    try:
        if mensaje.get("id") and mensaje.get("id") != "simulado_001":
            pb_client.resolver_mensaje(
                mensaje_id=mensaje["id"],
                respuesta_contenido="Respuesta generada por el flujo multi-agente.",
                tipo_respuesta="Status Card",
            )
    except Exception as exc:
        print(f"[WARN] No se pudo actualizar mensaje en PocketBase: {exc}")


if __name__ == "__main__":
    asyncio.run(main())
