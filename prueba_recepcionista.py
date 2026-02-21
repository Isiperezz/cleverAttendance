"""
Hermes OS — Interactive REPL (single-tenant).

Orchestrator-driven multi-agent loop for manual testing:
  User -> Receiver -> Orchestrator -> ActionSupervisor -> Orchestrator
       -> ActionCommander -> Orchestrator -> (DONE | HumanHandoff)

Run with:
  python prueba_recepcionista.py
"""

from __future__ import annotations

import asyncio
import json
from typing import Any, Dict

from pipeline.engine import AgentBundle, build_kernel, extract_json, invoke_agent
from semantic_kernel.contents import ChatHistory


async def run_pipeline() -> None:
    """Run the full multi-agent pipeline in an interactive REPL."""
    kernel = build_kernel()
    bundle = AgentBundle(kernel)

    print("\n" + "=" * 70)
    print("  Hermes OS  |  Soporte al cliente")
    print("  Escribe 'salir' para terminar.")
    print("=" * 70 + "\n")

    # Shared case state — travels between agents
    case_state: Dict[str, Any] = {
        "last_receiver_output": None,
        "last_supervisor_output": None,
        "last_commander_output": None,
        "needs_confirmation": False,
        "needs_2fa": False,
        "denial_reason": None,
    }

    # User-facing chat history (only the Receiver sees this)
    user_history = ChatHistory()

    while True:
        # ----------------------------------------------------------------
        # Get user input
        # ----------------------------------------------------------------
        user_input = input("Tú: ").strip()
        if user_input.lower() in ("salir", "exit"):
            print("Hasta luego.")
            break

        user_history.add_user_message(user_input)

        # Inject orchestrator flags so the Receiver knows the context
        if case_state.get("needs_confirmation"):
            user_history.add_system_message("needs_confirmation=true")
        elif case_state.get("needs_2fa"):
            user_history.add_system_message("needs_2fa=true")
        elif case_state.get("denial_reason"):
            user_history.add_system_message(
                f"denial_reason={case_state['denial_reason']}"
            )

        # Run the Receiver
        rec_out = await invoke_agent(bundle.receiver, user_history)
        user_history.add_assistant_message(rec_out)

        rec_json = extract_json(rec_out)
        handoff_ready = (
            rec_json is not None
            and rec_json.get("needs_handoff") is True
            and rec_json.get("missing_params") == []
        )

        if not handoff_ready:
            # Still conversational — show the Receiver's reply
            print(f"\nSoporte: {rec_out}\n" + "-" * 70)
            case_state["needs_confirmation"] = False
            case_state["needs_2fa"] = False
            case_state["denial_reason"] = None
            continue

        # Handoff JSON received — update case state silently
        case_state["last_receiver_output"] = rec_json
        case_state["needs_confirmation"] = False
        case_state["needs_2fa"] = False
        case_state["denial_reason"] = None

        # ----------------------------------------------------------------
        # Orchestrator-driven internal loop (silent to the user)
        # ----------------------------------------------------------------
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
                print(f"[WARN] Orchestrator returned non-JSON. Escalating.")
                orch_json = {"next_agent": "HumanHandoff", "reason": "Orchestrator parse error"}

            next_agent = orch_json.get("next_agent", "HumanHandoff")

            # ---- DONE ----
            if next_agent == "DONE":
                last_cmd = case_state.get("last_commander_output") or {}
                user_msg = last_cmd.get(
                    "user_message",
                    "Tu solicitud ha sido procesada correctamente."
                )
                print(f"\nSoporte: {user_msg}\n" + "-" * 70)
                break

            # ---- Receiver re-entry ----
            elif next_agent == "Receiver":
                new_cs = orch_json.get("input_to_next", {}).get("case_state", {})
                case_state["needs_confirmation"] = new_cs.get("needs_confirmation", False)
                case_state["needs_2fa"] = new_cs.get("needs_2fa", False)
                case_state["denial_reason"] = new_cs.get("denial_reason", None)
                break  # Return to outer loop so user can respond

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
                        "reason": "Supervisor returned invalid response."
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
                        "user_message": "No se pudo procesar la acción."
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

                user_msg = "Un agente humano se pondrá en contacto contigo pronto. Gracias por tu paciencia."
                if hh_json:
                    user_msg = hh_json.get("user_message", user_msg)

                print(f"\nSoporte: {user_msg}\n" + "-" * 70)
                return  # Terminal — exit the pipeline entirely

            else:
                print(f"[WARN] Unknown agent '{next_agent}'. Escalating.")
                next_agent = "HumanHandoff"


async def main() -> None:
    """Entry point."""
    await run_pipeline()


if __name__ == "__main__":
    asyncio.run(main())
