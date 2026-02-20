"""Factoría de agentes para Hermes OS."""

from __future__ import annotations

import json
import os
from typing import Any, Dict, List, Tuple

import autogen


def cargar_configuracion(ruta_config: str) -> Dict[str, Any]:
    """Carga la configuración del dominio desde un archivo JSON."""
    with open(ruta_config, "r", encoding="utf-8") as archivo:
        return json.load(archivo)


def _base_llm_config() -> Dict[str, Any]:
    """Construye un llm_config base desde variables de entorno."""
    return {
        "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        "api_key": os.getenv("OPENAI_API_KEY", ""),
        "temperature": 0.2,
    }


def crear_agentes(
    config: Dict[str, Any],
    tools: Dict[str, Any],
    llm_config: Dict[str, Any] | None = None,
) -> Tuple[
    autogen.AssistantAgent,
    autogen.AssistantAgent,
    autogen.AssistantAgent,
    autogen.AssistantAgent,
]:
    """Crea los agentes del sistema usando la configuración del JSON.

    Returns:
        Tupla con: (recepcionista, investigador, supervisor, resumidor)
    """
    llm_cfg = llm_config or _base_llm_config()

    empresa = config.get("empresa", {})
    politicas = config.get("politicas_negocio", {})
    intenciones = config.get("intenciones_usuario", [])

    recepcionista = autogen.AssistantAgent(
        name="Recepcionista",
        llm_config=llm_cfg,
        system_message=(
            "Eres Recepcionista en un sistema B2B. "
            "Extrae datos del usuario y etiqueta la intención. "
            f"Empresa: {empresa}. "
            f"Intenciones conocidas: {intenciones}. "
            "No inventes políticas; todo debe estar basado en la configuración JSON."
        ),
    )

    investigador = autogen.AssistantAgent(
        name="Investigador",
        llm_config=llm_cfg,
        system_message=(
            "Eres Investigador técnico. "
            "Solo tú puedes ejecutar herramientas inyectadas para buscar datos. "
            "Usa las tools cuando sean necesarias y devuelve resultados estructurados."
        ),
        function_map=tools,
    )

    supervisor = autogen.AssistantAgent(
        name="Supervisor",
        llm_config=llm_cfg,
        system_message=(
            "Eres Supervisor. Evalúas políticas y sentimiento. "
            f"Políticas: {politicas}. "
            "Decides si el caso se resuelve con IA o se escala a humano. "
            "No inventes reglas; usa solo las del JSON."
        ),
    )

    resumidor = autogen.AssistantAgent(
        name="Resumidor",
        llm_config=llm_cfg,
        system_message=(
            "Eres Resumidor. Si el caso se escala, sintetiza la conversación "
            "de forma breve y accionable para un humano."
        ),
    )

    return recepcionista, investigador, supervisor, resumidor
