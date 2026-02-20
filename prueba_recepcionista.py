import asyncio
import os
from dotenv import load_dotenv

from semantic_kernel import Kernel
from semantic_kernel.connectors.ai.open_ai import AzureChatCompletion
from semantic_kernel.contents import ChatHistory

# Agente
from agents.receiver import crear_agente_recepcionista

# Plugins (tools)
from plugins.tenant_tools import TenantTools
from plugins.policy_tools import PolicyTools
from plugins.action_tools import ActionTools


def crear_kernel() -> Kernel:
    """
    Crea el Kernel, añade el servicio de IA (Azure OpenAI Chat),
    y registra los plugins/tools.
    """
    load_dotenv()

    kernel = Kernel()

    servicio_ia = AzureChatCompletion(
        service_id="default",
        deployment_name=os.getenv("AZURE_OPENAI_DEPLOYMENT_NAME", ""),
        endpoint=os.getenv("AZURE_OPENAI_ENDPOINT", ""),
        api_key=os.getenv("AZURE_OPENAI_API_KEY", ""),
        api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2024-02-15-preview"),
    )
    kernel.add_service(servicio_ia)

    # Tools Layer: plugins SK
    config_path = os.getenv("TENANT_CONFIG_PATH", "config/ejemploinfo.json")

    kernel.add_plugin(TenantTools(config_path=config_path), plugin_name="tenant")
    kernel.add_plugin(PolicyTools(config_path=config_path), plugin_name="policy")
    kernel.add_plugin(ActionTools(config_path=config_path), plugin_name="action")

    return kernel


async def main():
    kernel = crear_kernel()

    # Crea el agente recepcionista (genérico, usa tools)
    recepcionista = crear_agente_recepcionista(kernel)

    # Selección de tenant para la demo (hackatón-friendly)
    tenant_id = input("Tenant ID (ej: acme): ").strip() or "acme"

    print("\n🤖 Recepcionista inicializado.")
    print("   Escribe 'salir' para terminar.\n")
    print("-" * 60)

    history = ChatHistory()
    # Muy útil: meter tenant_id en system para que el agente siempre lo tenga a mano
    history.add_system_message(f"tenant_id={tenant_id}")

    while True:
        user_input = input("Tú: ").strip()
        if user_input.lower() == "salir":
            print("Saliendo...")
            break

        history.add_user_message(user_input)

        print(f"{recepcionista.name}: ", end="")

        # invoke() produce un stream de respuestas
        async for response in recepcionista.invoke(history):
            text = str(response.content)
            print(text, end="")
            # Guardamos respuesta en historial
            history.add_assistant_message(text)

        print("\n" + "-" * 60)


if __name__ == "__main__":
    asyncio.run(main())