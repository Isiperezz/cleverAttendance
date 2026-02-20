"""Factoría de agentes para Hermes OS usando Semantic Kernel."""

from __future__ import annotations

import json
from typing import Any, Dict, Tuple

from semantic_kernel import Kernel, KernelArguments
from semantic_kernel.agents import ChatCompletionAgent
from semantic_kernel.connectors.ai import FunctionChoiceBehavior
from semantic_kernel.connectors.ai.open_ai import AzureChatCompletion

from plugins.ecommerce_plugin import EcommercePlugin


def cargar_configuracion(ruta_config: str) -> Dict[str, Any]:
    """Carga la configuración del dominio desde un archivo JSON."""
    with open(ruta_config, "r", encoding="utf-8") as archivo:
        return json.load(archivo)


def _crear_kernel(
    *,
    service_id: str,
    deployment: str,
    endpoint: str,
    api_key: str,
    api_version: str,
    incluir_plugin: bool,
) -> Kernel:
    """Crea un Kernel con Azure OpenAI y opcionalmente plugins."""
    kernel = Kernel()
    kernel.add_service(
        AzureChatCompletion(
            service_id=service_id,
            deployment_name=deployment,
            endpoint=endpoint,
            api_key=api_key,
            api_version=api_version,
        )
    )

    if incluir_plugin:
        kernel.add_plugin(EcommercePlugin(), plugin_name="ecommerce")

    return kernel


def crear_agentes(
    config: Dict[str, Any],
    azure_openai: Dict[str, str],
) -> Tuple[
    ChatCompletionAgent,
    ChatCompletionAgent,
    ChatCompletionAgent,
    ChatCompletionAgent,
]:
    """Crea los agentes del sistema usando la configuración del JSON.

    Returns:
        Tupla con: (recepcionista, investigador, supervisor, resumidor)
    """
    empresa = config.get("empresa", {})
    politicas = config.get("politicas_negocio", {})
    intenciones = config.get("intenciones_usuario", [])

    service_id = azure_openai["service_id"]

    kernel_base = _crear_kernel(
        service_id=service_id,
        deployment=azure_openai["deployment"],
        endpoint=azure_openai["endpoint"],
        api_key=azure_openai["api_key"],
        api_version=azure_openai["api_version"],
        incluir_plugin=False,
    )

    kernel_investigador = _crear_kernel(
        service_id=service_id,
        deployment=azure_openai["deployment"],
        endpoint=azure_openai["endpoint"],
        api_key=azure_openai["api_key"],
        api_version=azure_openai["api_version"],
        incluir_plugin=True,
    )

    settings_investigador = kernel_investigador.get_prompt_execution_settings_from_service_id(
        service_id=service_id
    )
    settings_investigador.function_choice_behavior = FunctionChoiceBehavior.Auto()

    recepcionista = ChatCompletionAgent(
        name="Recepcionista",
        instructions=(
            "Eres Recepcionista en un sistema B2B. "
            "Extrae datos del usuario y etiqueta la intención. "
            f"Empresa: {empresa}. "
            f"Intenciones conocidas: {intenciones}. "
            "No inventes políticas; todo debe estar basado en la configuración JSON."
        ),
        kernel=kernel_base,
    )

    investigador = ChatCompletionAgent(
        name="Investigador",
        instructions=(
            "Eres Investigador técnico. "
            "Solo tú puedes ejecutar funciones del plugin e-commerce. "
            "Usa function calling cuando lo necesites y devuelve resultados estructurados."
        ),
        kernel=kernel_investigador,
        arguments=KernelArguments(settings=settings_investigador),
    )

    supervisor = ChatCompletionAgent(
        name="Supervisor",
        instructions=(
            "Eres Supervisor. Evalúas políticas y sentimiento. "
            f"Políticas: {politicas}. "
            "Decides si el caso se resuelve con IA o se escala a humano. "
            "No inventes reglas; usa solo las del JSON."
        ),
        kernel=kernel_base,
    )

    resumidor = ChatCompletionAgent(
        name="Resumidor",
        instructions=(
            "Eres Resumidor. Si el caso se escala, sintetiza la conversación "
            "de forma breve y accionable para un humano."
        ),
        kernel=kernel_base,
    )

    return recepcionista, investigador, supervisor, resumidor
