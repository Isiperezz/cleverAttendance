from semantic_kernel import Kernel
from semantic_kernel.agents import ChatCompletionAgent
from semantic_kernel.connectors.ai.open_ai import AzureChatPromptExecutionSettings
from semantic_kernel.connectors.ai.function_choice_behavior import FunctionChoiceBehavior
from semantic_kernel.functions.kernel_arguments import KernelArguments

def crear_agente_action_commander(kernel: Kernel) -> ChatCompletionAgent:
    instrucciones = """
Eres el ActionCommander Agent. Ejecutas acciones aprobadas.

INPUT:
Recibirás un case_state con:
- tenant_id
- proposed_action { action_name, params }
- last_policy_json con decision=APPROVE

PROCEDIMIENTO:
1) Llama al tool:
   action.execute_action(tenant_id, action_name, params_json)
2) Devuelve EXACTAMENTE el JSON que retorna la tool (sin texto adicional).

REGLA:
- Si no hay APPROVE, no ejecutes nada (y devuelve un JSON de error simple).
"""
    settings = AzureChatPromptExecutionSettings(
        function_choice_behavior=FunctionChoiceBehavior.Auto()
    )
    
    return ChatCompletionAgent(
        name="ActionCommander",
        instructions=instrucciones.strip(),
        kernel=kernel,
        arguments=KernelArguments(settings=settings),
    )