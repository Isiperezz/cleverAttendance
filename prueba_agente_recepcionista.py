import asyncio
import os
from dotenv import load_dotenv

# Importaciones del Microsoft Agent Framework (Semantic Kernel)
from semantic_kernel import Kernel
from semantic_kernel.connectors.ai.open_ai import AzureChatCompletion
from semantic_kernel.contents import ChatHistory

# Importamos la función que acabamos de crear
from agents.recepcionista import crear_agente_recepcionista


async def main():
    # 1. Cargar variables de entorno (claves de API)
    load_dotenv()

    # 2. Inicializar el Kernel
    kernel = Kernel()
    servicio_ia = AzureChatCompletion(
        service_id="default",
        deployment_name=os.getenv("AZURE_OPENAI_DEPLOYMENT_NAME", ""),
        endpoint=os.getenv("AZURE_OPENAI_ENDPOINT", ""),
        api_key=os.getenv("AZURE_OPENAI_API_KEY", ""),
        api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2024-02-15-preview"),
    )
    kernel.add_service(servicio_ia)

    # 3. Creamos un "Pasaporte" (configuración) simulado rápido para la prueba
    config_prueba = {
        "empresa": "ZapasGo",
        "sector": "eCommerce",
        "tono_comunicacion": "Muy amable, resolutivo y profesional.",
        "intenciones_recepcionista": {
            "estado_pedido": {
                "descripcion": "El cliente quiere saber dónde está su paquete.",
                "parametros_obligatorios": ["id_pedido"]
            },
            "devolucion": {
                "descripcion": "El cliente quiere devolver un artículo.",
                "parametros_obligatorios": ["id_pedido", "motivo_devolucion"]
            }
        }
    }

    # 4. Instanciamos nuestro Agente Recepcionista
    recepcionista = crear_agente_recepcionista(kernel, config_prueba)

    # 5. Iniciamos el bucle de chat en la terminal
    print("🤖 Agente Recepcionista inicializado. ¡Escribe algo para probarlo!")
    print("   (Escribe 'salir' para terminar la prueba)\n")
    print("-" * 50)

    # El historial de chat es donde el agente guarda la memoria de la conversación
    history = ChatHistory()

    while True:
        user_input = input("Tú: ")
        if user_input.lower() == 'salir':
            print("Saliendo de la prueba...")
            break

        # Añadimos lo que dice el usuario al historial
        history.add_user_message(user_input)

        print(f"{recepcionista.name}: ", end="")

        # Llamamos al agente para que piense y responda
        async for response in recepcionista.invoke(history):
            print(response.content, end="")
            # Cambiamos esto para usar el método seguro de Semantic Kernel
            history.add_assistant_message(str(response.content))
        print("\n" + "-" * 50)


if __name__ == "__main__":
    # Semantic Kernel es asíncrono, necesitamos asyncio para correrlo
    asyncio.run(main())