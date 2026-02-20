from semantic_kernel import Kernel
from semantic_kernel.agents import ChatCompletionAgent
from semantic_kernel.connectors.ai.open_ai import AzureChatPromptExecutionSettings
from semantic_kernel.connectors.ai.function_choice_behavior import FunctionChoiceBehavior
from semantic_kernel.functions.kernel_arguments import KernelArguments

def crear_agente_action_supervisor(kernel: Kernel) -> ChatCompletionAgent:
    instrucciones = """
Eres el ActionSupervisor Agent. Tu trabajo es validar si una acción propuesta puede ejecutarse según políticas del tenant.

INPUT:
Recibirás un case_state con:
- tenant_id
- proposed_action { action_name, params }
- user_state

PROCEDIMIENTO:
1) Llama al tool:
   policy.validate_action_policy(tenant_id, action_name, params_json, user_state_json)
2) Devuelve EXACTAMENTE el JSON que retorna la tool (sin texto adicional).

REGLA:
- No inventes decisiones. La fuente de verdad es la tool.
"""
    settings = AzureChatPromptExecutionSettings(
        function_choice_behavior=FunctionChoiceBehavior.Auto()
    )

    return ChatCompletionAgent(
        name="ActionSupervisor",
        instructions=instrucciones.strip(),
        kernel=kernel,
        arguments=KernelArguments(settings=settings),
    )