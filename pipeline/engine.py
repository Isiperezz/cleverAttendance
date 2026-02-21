"""Hermes OS — reusable pipeline engine (multi-tenant).

Provides build_kernel(), extract_json(), invoke_agent(), AgentBundle, and the
core process_message() orchestration loop.

process_message() has no input() or print() calls — it is a pure async
function that returns (response_text, estado, context_dict) so it can be
driven by any caller (interactive REPL, PocketBase polling loop, HTTP
endpoint, etc.).

context_dict schema:
  {
    "mensaje": str,            # user-facing Spanish message
    "contexto": list[str],     # bullet points for admin AIContextBlock (escalations)
    "escalation_reason": str,  # raw escalation reason (escalations only)
  }
"""

from __future__ import annotations

import json
import os
from typing import Any, Dict, List, Optional, Tuple

from dotenv import load_dotenv
from semantic_kernel import Kernel
from semantic_kernel.connectors.ai.open_ai import AzureChatCompletion
from semantic_kernel.contents import ChatHistory

from agents.receiver_agent import create_receiver_agent
from agents.orchestrator_agent import create_orchestrator_agent
from agents.action_supervisor_agent import create_action_supervisor_agent
from agents.action_commander_agent import create_action_commander_agent
from agents.human_handoff_agent import create_human_handoff_agent
from agents.summarizer_agent import create_summarizer_agent
from plugins.tenant_tools import TenantTools
from plugins.policy_tools import PolicyTools
from plugins.action_tools import ActionTools


# ---------------------------------------------------------------------------
# Kernel factory
# ---------------------------------------------------------------------------


def build_kernel(config_path: Optional[str] = None) -> Kernel:
    """Build and return a Kernel with Azure OpenAI and all plugins registered.

    Loads environment variables from .env automatically.

    Args:
        config_path: Path to the tenant JSON config file. If None, falls
            back to the TENANT_CONFIG_PATH environment variable, then to
            'config/ejemploinfo.json'.

    Returns:
        A fully configured Kernel instance ready for agent creation.
    """
    load_dotenv()
    kernel = Kernel()

    kernel.add_service(
        AzureChatCompletion(
            service_id="default",
            deployment_name=os.getenv("AZURE_OPENAI_DEPLOYMENT_NAME", ""),
            endpoint=os.getenv("AZURE_OPENAI_ENDPOINT", ""),
            api_key=os.getenv("AZURE_OPENAI_API_KEY", ""),
            api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2024-02-15-preview"),
        )
    )

    resolved_path = config_path or os.getenv("TENANT_CONFIG_PATH", "config/ejemploinfo.json")
    print(f"[INFO] Building kernel with config: {resolved_path}")
    kernel.add_plugin(TenantTools(config_path=resolved_path), plugin_name="tenant")
    kernel.add_plugin(PolicyTools(config_path=resolved_path), plugin_name="policy")
    kernel.add_plugin(ActionTools(config_path=resolved_path), plugin_name="action")

    return kernel


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def extract_json(text: str) -> Optional[Dict[str, Any]]:
    """Extract and parse the first JSON object found in a string.

    Handles markdown fences and leading/trailing text.

    Args:
        text: Raw agent response string.

    Returns:
        Parsed dict if JSON is found, otherwise None.
    """
    text = text.strip()
    if "```" in text:
        lines = text.splitlines()
        text = "\n".join(line for line in lines if not line.strip().startswith("```")).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    try:
        return json.loads(text[start : end + 1])
    except json.JSONDecodeError:
        return None


async def invoke_agent(agent: Any, history: ChatHistory) -> str:
    """Invoke an agent and return the full concatenated response.

    Args:
        agent: A ChatCompletionAgent instance.
        history: Chat history to pass to the agent.

    Returns:
        Full response text with leading/trailing whitespace stripped.
    """
    out = ""
    async for chunk in agent.invoke(history):
        out += str(chunk.content)
    return out.strip()


# ---------------------------------------------------------------------------
# Agent bundle — pre-built once and reused across requests
# ---------------------------------------------------------------------------


class AgentBundle:
    """Holds all six agents and the shared Kernel for a single tenant config.

    Create one instance per tenant config at process startup and reuse it
    for every process_message() call to avoid redundant kernel/agent
    construction.

    Attributes:
        kernel: The shared Semantic Kernel instance.
        config_path: The tenant config file path this bundle was built for.
        receiver: Receiver agent.
        orchestrator: Orchestrator agent.
        supervisor: ActionSupervisor agent.
        commander: ActionCommander agent.
        handoff: HumanHandoff agent.
        summarizer: Summarizer agent.
    """

    # Class-level cache: config_path -> AgentBundle
    _cache: Dict[str, "AgentBundle"] = {}

    def __init__(self, kernel: Kernel, config_path: str = "") -> None:
        """Initialise all agents from a pre-built Kernel.

        Args:
            kernel: A Kernel already configured with Azure OpenAI and plugins.
            config_path: The tenant config file path used to build this kernel.
        """
        self.kernel = kernel
        self.config_path = config_path
        self.receiver = create_receiver_agent(kernel)
        self.orchestrator = create_orchestrator_agent(kernel)
        self.supervisor = create_action_supervisor_agent(kernel)
        self.commander = create_action_commander_agent(kernel)
        self.handoff = create_human_handoff_agent(kernel)
        self.summarizer = create_summarizer_agent(kernel)

    @classmethod
    def from_env(cls, config_path: Optional[str] = None) -> "AgentBundle":
        """Build kernel from environment then create the bundle.

        Args:
            config_path: Optional tenant config file path. If None, uses
                the TENANT_CONFIG_PATH environment variable.

        Returns:
            A fully initialised AgentBundle.
        """
        resolved = config_path or os.getenv("TENANT_CONFIG_PATH", "config/ejemploinfo.json")
        return cls(build_kernel(config_path=resolved), config_path=resolved)

    @classmethod
    def get_or_create(cls, config_path: Optional[str] = None) -> "AgentBundle":
        """Return a cached AgentBundle for the given config, or create one.

        This avoids rebuilding the kernel and agents for every message when
        multiple messages use the same tenant config.

        Args:
            config_path: Tenant config file path. If None, uses the default.

        Returns:
            A cached or freshly built AgentBundle.
        """
        resolved = config_path or os.getenv("TENANT_CONFIG_PATH", "config/ejemploinfo.json")
        if resolved not in cls._cache:
            print(f"[INFO] Creating new AgentBundle for config: {resolved}")
            cls._cache[resolved] = cls.from_env(config_path=resolved)
        return cls._cache[resolved]


# ---------------------------------------------------------------------------
# Core pipeline — no I/O, pure async logic
# ---------------------------------------------------------------------------


async def process_message(
    user_input: str,
    bundle: AgentBundle,
    prior_history: Optional[ChatHistory] = None,
) -> Tuple[str, str, Dict[str, Any]]:
    """Run a single user message through the full multi-agent pipeline.

    This is the core reusable unit. It has no input() or print() calls and
    is suitable for use from any caller (REPL, polling loop, HTTP handler).

    Args:
        user_input: The customer's raw message text.
        bundle: A pre-built AgentBundle (kernel + all 5 agents).
        prior_history: Optional ChatHistory built from prior conversation
            turns, prepended before the current user message so the AI has
            full conversational context.

    Returns:
        A tuple of (response_text, estado, context_dict) where:
          - response_text is the final Spanish message for the customer.
          - estado is 'resuelto' or 'requiere_humano'.
          - context_dict is a structured dict ready to write to
            respuesta_contenido in PocketBase:
            {"mensaje": str, "contexto": list, "escalation_reason": str}
    """
    # Initialise case state — no tenant_id in single-tenant mode
    case_state: Dict[str, Any] = {
        "last_receiver_output": None,
        "last_supervisor_output": None,
        "last_commander_output": None,
        "needs_confirmation": False,
        "needs_2fa": False,
        "denial_reason": None,
    }

    # Build user-facing history — prepend prior turns if provided
    user_history = ChatHistory()
    if prior_history is not None:
        for msg in prior_history.messages:
            user_history.messages.append(msg)
    user_history.add_user_message(user_input)

    # Run the Receiver to extract intent + params
    rec_out = await invoke_agent(bundle.receiver, user_history)
    user_history.add_assistant_message(rec_out)

    rec_json = extract_json(rec_out)
    handoff_ready = (
        rec_json is not None
        and rec_json.get("needs_handoff") is True
        and rec_json.get("missing_params") == []
    )

    if not handoff_ready:
        # Receiver responded conversationally (e.g. asked for a missing param)
        return rec_out, "resuelto", {"mensaje": rec_out, "contexto": [], "escalation_reason": ""}

    # Handoff JSON ready — enter the orchestrator-driven internal loop
    case_state["last_receiver_output"] = rec_json

    max_internal = 8
    for _ in range(max_internal):
        orch_history = ChatHistory()
        orch_history.add_user_message(
            "Decide next_agent based on this case_state:\n"
            + json.dumps(case_state, ensure_ascii=False, indent=2)
        )

        orch_out = await invoke_agent(bundle.orchestrator, orch_history)
        orch_json = extract_json(orch_out)

        if not orch_json:
            print(f"[WARN] Orchestrator returned non-JSON: {orch_out!r}")
            orch_json = {"next_agent": "HumanHandoff", "reason": "Orchestrator parse error"}

        next_agent: str = orch_json.get("next_agent", "HumanHandoff")

        # ---- DONE ----
        if next_agent == "DONE":
            last_cmd: Dict[str, Any] = case_state.get("last_commander_output") or {}
            user_msg: str = last_cmd.get(
                "user_message",
                "Tu solicitud ha sido procesada correctamente.",
            )
            # Append a satisfaction question so the user can confirm closure
            user_msg += "\n\n¿Hay algo más en lo que pueda ayudarte?"
            return user_msg, "resuelto", {
                "mensaje": user_msg,
                "contexto": [],
                "escalation_reason": "",
                "action_executed": True,
            }

        # ---- Receiver re-entry (confirmation / 2FA / denial) ----
        elif next_agent == "Receiver":
            new_cs = orch_json.get("input_to_next", {})
            if not isinstance(new_cs, dict):
                new_cs = {}
            new_cs = new_cs.get("case_state", {})
            if not isinstance(new_cs, dict):
                new_cs = {}

            # needs_confirmation: in the autonomous pipeline we treat the
            # user's original request as implicit confirmation and re-route
            # to ActionSupervisor with explicit_confirmation=true.
            if new_cs.get("needs_confirmation"):
                rec = case_state.get("last_receiver_output") or {}
                us = rec.get("user_state", {})
                us["explicit_confirmation"] = True
                rec["user_state"] = us
                case_state["last_receiver_output"] = rec
                # Clear supervisor output so a fresh validation runs
                case_state["last_supervisor_output"] = None
                case_state["needs_confirmation"] = False
                continue

            # needs_2fa: cannot be handled autonomously — escalate
            if new_cs.get("needs_2fa"):
                msg = (
                    "La solicitud requiere verificación adicional (2FA). "
                    "Un agente humano tomará el caso."
                )
                return (
                    msg,
                    "requiere_humano",
                    {
                        "mensaje": msg,
                        "escalation_reason": "needs_2fa",
                        "case_state": case_state,
                        "handoff_output": {},
                        "resumen": "",
                        "intencion": "",
                        "parametros_recogidos": {},
                        "estado_emocional": "",
                        "motivo_escalado": "",
                        "acciones_realizadas": [],
                        "datos_relevantes": {},
                    },
                )

            if new_cs.get("denial_reason"):
                denial = new_cs["denial_reason"]
                msg = f"La acción no pudo completarse: {denial}"
                return msg, "resuelto", {"mensaje": msg, "escalation_reason": ""}

            msg = "No se pudo determinar el siguiente paso. Un agente humano revisará."
            return (
                msg,
                "requiere_humano",
                {
                    "mensaje": msg,
                    "escalation_reason": "routing_indeterminate",
                    "case_state": case_state,
                    "handoff_output": {},
                    "resumen": "",
                    "intencion": "",
                    "parametros_recogidos": {},
                    "estado_emocional": "",
                    "motivo_escalado": "",
                    "acciones_realizadas": [],
                    "datos_relevantes": {},
                },
            )

        # ---- ActionSupervisor ----
        elif next_agent == "ActionSupervisor":
            sup_history = ChatHistory()
            sup_history.add_user_message(
                "Validate the proposed action from this case_state:\n"
                + json.dumps(case_state, ensure_ascii=False, indent=2)
            )

            sup_out = await invoke_agent(bundle.supervisor, sup_history)
            sup_json = extract_json(sup_out)

            if not sup_json:
                sup_json = {
                    "decision": "NEED_HUMAN",
                    "reason": "Supervisor returned invalid response.",
                }

            case_state["last_supervisor_output"] = sup_json

        # ---- ActionCommander ----
        elif next_agent == "ActionCommander":
            cmd_history = ChatHistory()
            cmd_history.add_user_message(
                "Execute the approved action from this case_state:\n"
                + json.dumps(case_state, ensure_ascii=False, indent=2)
            )

            cmd_out = await invoke_agent(bundle.commander, cmd_history)
            cmd_json = extract_json(cmd_out)

            if not cmd_json:
                cmd_json = {
                    "status": "error",
                    "user_message": "No se pudo procesar la acción.",
                }

            case_state["last_commander_output"] = cmd_json

        # ---- HumanHandoff ----
        elif next_agent == "HumanHandoff":
            hh_history = ChatHistory()
            hh_history.add_user_message(
                "Escalate this case:\n"
                + json.dumps(case_state, ensure_ascii=False, indent=2)
            )

            hh_out = await invoke_agent(bundle.handoff, hh_history)
            hh_json = extract_json(hh_out)

            default_msg = (
                "Un agente humano se pondrá en contacto contigo pronto. "
                "Gracias por tu paciencia."
            )
            user_msg = default_msg
            escalation_reason = "human_handoff"

            if hh_json:
                user_msg = hh_json.get("user_message", default_msg)
                escalation_reason = hh_json.get("escalation_reason", "human_handoff")

            # Build enriched context_dict with full structured data for
            # the Summarizer agent (invoked in main.py with conversation
            # history).  The frontend AIContextBlock reads these fields.
            context_dict: Dict[str, Any] = {
                "mensaje": user_msg,
                "escalation_reason": escalation_reason,
                # Structured data for the Summarizer — raw pipeline state
                "case_state": case_state,
                "handoff_output": hh_json or {},
                # Placeholder fields that the Summarizer will populate
                "resumen": "",
                "intencion": "",
                "parametros_recogidos": {},
                "estado_emocional": "",
                "motivo_escalado": "",
                "acciones_realizadas": [],
                "datos_relevantes": {},
            }

            return (
                user_msg,
                "requiere_humano",
                context_dict,
            )

        else:
            print(f"[WARN] Unknown agent '{next_agent}'. Escalating to HumanHandoff.")
            case_state["last_supervisor_output"] = {
                "decision": "NEED_HUMAN",
                "reason": f"Unknown agent routing: {next_agent}",
            }

    # Exhausted max_internal iterations without a terminal state
    print("[WARN] Pipeline exceeded max internal iterations. Escalating.")
    msg = "No se pudo completar la solicitud. Un agente humano revisará el caso."
    return (
        msg,
        "requiere_humano",
        {
            "mensaje": msg,
            "escalation_reason": "max_iterations_exceeded",
            "case_state": case_state,
            "handoff_output": {},
            "resumen": "",
            "intencion": "",
            "parametros_recogidos": {},
            "estado_emocional": "",
            "motivo_escalado": "",
            "acciones_realizadas": [],
            "datos_relevantes": {},
        },
    )
