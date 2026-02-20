import asyncio
import json
import os
from dotenv import load_dotenv

from semantic_kernel import Kernel
from semantic_kernel.connectors.ai.open_ai import AzureChatCompletion
from semantic_kernel.contents import ChatHistory

from agents.receiver import crear_agente_recepcionista
from agents.orchestrator import crear_agente_orchestrator
from agents.action_supervisor import crear_agente_action_supervisor
from agents.action_commander import crear_agente_action_commander

from plugins.tenant_tools import TenantTools
from plugins.policy_tools import PolicyTools
from plugins.action_tools import ActionTools


def crear_kernel() -> Kernel:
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

    config_path = os.getenv("TENANT_CONFIG_PATH", "config/ejemploinfo.json")
    kernel.add_plugin(TenantTools(config_path=config_path), plugin_name="tenant")
    kernel.add_plugin(PolicyTools(config_path=config_path), plugin_name="policy")
    kernel.add_plugin(ActionTools(config_path=config_path), plugin_name="action")

    return kernel


def extract_json_block(text: str) -> str:
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        raise ValueError("No JSON found in text.")
    return text[start:end + 1]


async def invoke_agent(agent, history: ChatHistory) -> str:
    out = ""
    async for response in agent.invoke(history):
        out += str(response.content)
    return out.strip()


async def main():
    kernel = crear_kernel()

    orchestrator = crear_agente_orchestrator(kernel)
    recepcionista = crear_agente_recepcionista(kernel)
    supervisor = crear_agente_action_supervisor(kernel)
    commander = crear_agente_action_commander(kernel)

    tenant_id = input("Tenant ID (ej: acme): ").strip() or "acme"
    print("\nEscribe 'salir' para terminar.\n" + "-" * 70)

    # Estado compartido del caso (lo que “viaja” entre agentes)
    case_state = {
        "tenant_id": tenant_id,
        "last_receptionist_json": None,
        "last_policy_json": None,
        "last_exec_json": None,
        "proposed_action": None,
        "user_state": {"angry": False, "explicit_confirmation": False, "passed_2fa": False},
    }

    # Historial principal con el usuario (lo verá Recepcionista)
    user_history = ChatHistory()
    user_history.add_system_message(f"tenant_id={tenant_id}")

    while True:
        user_input = input("Tú: ").strip()
        if user_input.lower() == "salir":
            break

        user_history.add_user_message(user_input)

        handoff_triggered = False

        # --- INICIO DEL BUCLE INTERNO DE ORQUESTACIÓN ---
        while True:
            # 1) Orchestrator decide qué agente ejecutar
            orch_history = ChatHistory()
            orch_history.add_system_message(f"tenant_id={tenant_id}")
            orch_history.add_user_message(
                "Decide next_agent según este case_state (JSON):\n"
                + json.dumps(case_state, ensure_ascii=False)
            )

            orch_out = await invoke_agent(orchestrator, orch_history)
            try:
                orch_decision = json.loads(extract_json_block(orch_out))
            except Exception as e:
                print("Orchestrator devolvió algo no parseable. Output:\n", orch_out)
                break # Rompe el bucle interno si hay fallo grave

            next_agent = orch_decision.get("next_agent")
            reason = orch_decision.get("reason", "")

            if next_agent == "HumanHandoff":
                print(f"\n👉 HANDOFF A HUMANO. Motivo: {reason}\n")
                handoff_triggered = True
                break # Rompe el bucle interno para salir del programa

            # 2) Ejecutar el agente elegido
            if next_agent == "Recepcionista":
                # Ejecuta con el historial real del usuario
                rec_out = await invoke_agent(recepcionista, user_history)
                print(f"Recepcionista: {rec_out}\n" + "-" * 70)
                user_history.add_assistant_message(rec_out)

                # Si devuelve JSON final, actualiza case_state
                try:
                    rec_json = json.loads(extract_json_block(rec_out))
                    case_state["last_receptionist_json"] = rec_json
                    case_state["proposed_action"] = (rec_json.get("proposed_action") or None)

                    us = rec_json.get("user_state", {})
                    if "angry" in us:
                        case_state["user_state"]["angry"] = bool(us["angry"])

                    if us.get("explicit_confirmation") is True:
                        case_state["user_state"]["explicit_confirmation"] = True

                except Exception:
                    pass
                
                # CRÍTICO: Rompemos el bucle interno porque el Recepcionista ya ha hablado.
                # Ahora el programa volverá al 'input("Tú: ")' del bucle principal.
                break 

            elif next_agent == "ActionSupervisor":
                sup_history = ChatHistory()
                sup_history.add_system_message(f"tenant_id={tenant_id}")
                sup_history.add_user_message(json.dumps(case_state, ensure_ascii=False))

                sup_out = await invoke_agent(supervisor, sup_history)
                try:
                    sup_json = json.loads(extract_json_block(sup_out))
                except Exception:
                    print("Supervisor no devolvió JSON válido:", sup_out)
                    break # Rompe si hay error

                case_state["last_policy_json"] = sup_json
                print(f"🛡️ ActionSupervisor: {json.dumps(sup_json, ensure_ascii=False)}\n" + "-" * 70)
                
                # CRÍTICO: NO HAY BREAK. El bucle interno vuelve al principio.
                # El Orchestrator leerá el nuevo case_state actualizado.

            elif next_agent == "ActionCommander":
                pol = case_state.get("last_policy_json") or {}
                if pol.get("decision") != "APPROVE":
                    print("⚠️ No se ejecuta: no hay APPROVE.\n" + "-" * 70)
                    break # Rompe por seguridad si no había aprobación

                cmd_history = ChatHistory()
                cmd_history.add_system_message(f"tenant_id={tenant_id}")
                cmd_history.add_user_message(json.dumps(case_state, ensure_ascii=False))

                cmd_out = await invoke_agent(commander, cmd_history)
                try:
                    cmd_json = json.loads(extract_json_block(cmd_out))
                except Exception:
                    print("Commander no devolvió JSON válido:", cmd_out)
                    break # Rompe si hay error

                case_state["last_exec_json"] = cmd_json
                print(f"⚡ ActionCommander: {json.dumps(cmd_json, ensure_ascii=False)}\n" + "-" * 70)

                user_history.add_system_message(
                    "La acción ha sido ejecutada. Informa al usuario de forma clara con el resultado:\n"
                    + json.dumps(cmd_json, ensure_ascii=False)
                )
                
                # CRÍTICO: NO HAY BREAK. El bucle interno vuelve al principio para que 
                # el Orchestrator vea que ya se ejecutó y mande al Recepcionista a informar.

            else:
                print("Orchestrator pidió un agente desconocido:", next_agent)
                break

        # --- FIN DEL BUCLE INTERNO ---

        # Si el Orquestador pidió Handoff, salimos también del bucle principal
        if handoff_triggered:
            break
    

if __name__ == "__main__":
    asyncio.run(main())