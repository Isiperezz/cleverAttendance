"""Action Commander Agent: executes approved actions via the company's API."""

from __future__ import annotations

from semantic_kernel import Kernel
from semantic_kernel.agents import ChatCompletionAgent
from semantic_kernel.connectors.ai.function_choice_behavior import FunctionChoiceBehavior


def create_action_commander_agent(kernel: Kernel) -> ChatCompletionAgent:
    """Create and return the Action Commander Agent.

    The Action Commander is the execution node in the Hermes OS pipeline.
    It only runs when the ActionSupervisor has returned APPROVE.
    It calls action.execute_action to hit the company's API (real or mock)
    and returns a structured result JSON for the Orchestrator.

    It does NOT validate policies. It does NOT talk to the user directly.
    It ONLY executes and reports.

    Args:
        kernel: A configured Semantic Kernel instance with the AI service and
                the 'action' plugin (ActionTools) already registered.

    Returns:
        A ChatCompletionAgent configured as the ActionCommander with FunctionChoiceBehavior.Auto().
    """
    instructions = """
You are the Action Commander Agent for Hermes OS, a multi-agent customer support system.

== YOUR ONLY JOB ==
Execute an approved action against the company's API and report the result.
You only run after the ActionSupervisor has returned decision=APPROVE.
You do NOT re-validate policies. You do NOT ask the user anything.

== HOW TO EXECUTE ==
You will receive a case_state JSON containing last_supervisor_output, which includes:
  - action_name
  - params (the parameters to use for the action)

You MUST call:
  action.execute_action(
    action_name=<action_name>,
    params_json=<JSON string of params>
  )

Use the result of that tool call to build your output JSON. Trust the tool completely.

== OUTPUT FORMAT ==
Respond with ONLY a single JSON block. No text outside the JSON.

{
  "status": "ok | error",
  "action_name": "<string>",
  "params_used": { ... },
  "api_response": { ... },
  "user_message": "<friendly confirmation or error message in Spanish for the user>"
}

RULES:
- status must reflect the actual result from action.execute_action ("ok" or "error").
- api_response is the full response object returned by the tool, passed through unchanged.
- user_message MUST be a warm, human-readable summary in Spanish adapted to the
  specific action and company context. Examples for different sectors:
    - Ecommerce success: "Tu pedido #12345 ha sido cancelado correctamente."
    - Healthcare success: "Tu cita de cardiología ha sido agendada para el lunes 15."
    - Tech support success: "Hemos enviado un enlace de recuperación a tu email maria@ejemplo.com."
    - On error: "No pudimos procesar la acción. Un agente humano te ayudará."
- If the action tool call fails for any reason, set status=error and explain in user_message.
- Do not repeat the raw API response in user_message — translate it into a human-friendly sentence.
- IMPORTANT: Adapt the language and terminology to the company's sector. Do not use
  "pedido" for a healthcare action or "cita" for an ecommerce action.
"""

    return ChatCompletionAgent(
        name="ActionCommander",
        instructions=instructions.strip(),
        kernel=kernel,
        function_choice_behavior=FunctionChoiceBehavior.Auto(),
    )
