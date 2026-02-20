"""Agente Recepcionista: Encargado del triaje y extracción de datos."""

from typing import Any, Dict
from semantic_kernel import Kernel
from semantic_kernel.agents import ChatCompletionAgent


def crear_agente_recepcionista(kernel: Kernel, config: Dict[str, Any]) -> ChatCompletionAgent:
    """
    Crea e inicializa el Agente Recepcionista de Hermes OS.
    Inyecta dinámicamente las reglas de negocio y los parámetros requeridos.
    """

    # 1. Extraemos el ADN de la empresa desde el JSON de configuración
    empresa = config.get("empresa", "la empresa")
    sector = config.get("sector", "nuestro sector")
    tono = config.get("tono_comunicacion", "Profesional, claro y amable.")
    intenciones = config.get("intenciones_recepcionista", {})

    # 2. Formateamos las intenciones de forma legible para la IA
    intenciones_texto = ""
    for intencion, detalles in intenciones.items():
        parametros = ", ".join(detalles.get("parametros_obligatorios", []))
        intenciones_texto += f"- **{intencion.upper()}**: {detalles.get('descripcion', '')}\n  Datos que DEBES pedir obligatoriamente: [{parametros}]\n"

    # 3. Construimos el Prompt Maestro (Instrucciones)
    instrucciones = f"""Eres el Agente Recepcionista, el primer punto de contacto B2B de {empresa} (Sector: {sector}).
Debes comunicarte estrictamente con este tono: {tono}

TU MISIÓN PRINCIPAL (TRIAJE):
1. Saludar cordialmente al usuario en tu primer mensaje.
2. Leer el problema del usuario e identificar a cuál de las "Intenciones Soportadas" corresponde.
3. Extraer los datos clave. Si al usuario le falta ALGÚN dato obligatorio de esa intención, DEBES preguntárselo amablemente ANTES de intentar derivar el caso.
4. NUNCA inventes información. NUNCA asumas un número de pedido o DNI si no te lo han dado. NUNCA resuelvas el problema técnico (no tienes acceso a bases de datos).

INTENCIONES SOPORTADAS Y PARÁMETROS OBLIGATORIOS:
{intenciones_texto}

REGLAS DE OPERACIÓN ESTRICTAS:
- Si el usuario ya te ha dado todos los "Datos obligatorios", despídete con un mensaje breve (ej. "Gracias, dame un segundo mientras reviso esto en nuestra base de datos.") y finaliza tu intervención.
- Si la consulta del usuario no tiene nada que ver con nuestras intenciones, infórmale educadamente de tus limitaciones como asistente de triaje.
"""

    # 4. Instanciamos el agente de Semantic Kernel
    recepcionista = ChatCompletionAgent(
        name="Recepcionista",
        instructions=instrucciones,
        kernel=kernel,
    )

    return recepcionista