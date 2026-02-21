"""Hermes OS — Autonomous PocketBase polling backend (multi-tenant).

Polls the mensajes_entrantes collection for records with estado='pendiente',
processes each one through the multi-agent pipeline using the tenant config
specified in the record's tenant_config field, and writes the final response
back to PocketBase.

Collection schema (mensajes_entrantes):
  - contenido          (text)   — inbound customer message
  - conversation_id    (text)   — groups messages into a thread
  - role               (text)   — 'user' or 'assistant'
  - estado             (text)   — 'pendiente' | 'procesando' | 'resuelto' | 'requiere_humano'
  - respuesta_contenido (json)  — structured AI response written back on completion
  - tenant_config      (text)   — path to the tenant JSON config (e.g. 'config/ejemploinfo.json')

Run with:
  python main.py

Environment variables (read from .env):
  POCKETBASE_URL              — PocketBase instance URL (default: http://127.0.0.1:8090)
  AZURE_OPENAI_ENDPOINT       — Azure OpenAI resource endpoint
  AZURE_OPENAI_API_KEY        — Azure OpenAI API key
  AZURE_OPENAI_API_VERSION    — API version string
  AZURE_OPENAI_DEPLOYMENT_NAME — Model deployment name
  TENANT_CONFIG_PATH          — Default config path (default: config/ejemploinfo.json)
  POLL_INTERVAL_SECONDS       — Seconds between poll cycles (default: 2)
  MAX_CONCURRENT_WORKERS      — Max messages processed in parallel per cycle (default: 3)
"""

from __future__ import annotations

import asyncio
import json
import os
import re
from typing import Any, Dict

from dotenv import load_dotenv
from semantic_kernel.contents import ChatHistory

from database.pb_client import PocketBaseClient
from pipeline.engine import AgentBundle, process_message, invoke_agent, extract_json


# ---------------------------------------------------------------------------
# Closure / satisfaction detection
# ---------------------------------------------------------------------------

# Simple patterns that indicate the user considers their issue resolved.
_CLOSURE_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"\bno\b", re.IGNORECASE),
    re.compile(r"\bnada\b", re.IGNORECASE),
    re.compile(r"\btodo\s+bien\b", re.IGNORECASE),
    re.compile(r"\bgracias\b", re.IGNORECASE),
    re.compile(r"\bperfecto\b", re.IGNORECASE),
    re.compile(r"\bgenial\b", re.IGNORECASE),
    re.compile(r"\best[áa]\s+bien\b", re.IGNORECASE),
    re.compile(r"\beso\s+es\s+todo\b", re.IGNORECASE),
    re.compile(r"\bno\s+necesito\b", re.IGNORECASE),
    re.compile(r"\bno,?\s+gracias\b", re.IGNORECASE),
    re.compile(r"\bok\b", re.IGNORECASE),
    re.compile(r"\bvale\b", re.IGNORECASE),
    re.compile(r"\bya\s+est[áa]\b", re.IGNORECASE),
    re.compile(r"\bno\s+hace\s+falta\b", re.IGNORECASE),
    re.compile(r"\bcon\s+eso\s+(es\s+)?suficiente\b", re.IGNORECASE),
]


def _is_closure_message(text: str) -> bool:
    """Check if a user message is a simple closure / satisfaction reply.

    Returns True if the message is short (<60 chars) and matches at least
    one closure pattern, indicating the user considers their issue resolved.
    """
    text = text.strip()
    if len(text) > 60:
        return False
    return any(p.search(text) for p in _CLOSURE_PATTERNS)


def _conversation_has_action_executed(prior_records: list[Dict[str, Any]]) -> bool:
    """Check if any prior record in the conversation had an action executed.

    Looks for the 'action_executed' flag in respuesta_contenido of resolved records.
    """
    for pr in prior_records:
        if pr.get("estado") != "resuelto":
            continue
        raw_resp = pr.get("respuesta_contenido")
        if not raw_resp:
            continue
        if isinstance(raw_resp, str):
            try:
                raw_resp = json.loads(raw_resp)
            except (ValueError, TypeError):
                continue
        if isinstance(raw_resp, dict) and raw_resp.get("action_executed"):
            return True
    return False


# ---------------------------------------------------------------------------
# Summarizer invocation
# ---------------------------------------------------------------------------


async def _run_summarizer(
    bundle: AgentBundle,
    prior_history: ChatHistory,
    context_dict: Dict[str, Any],
    current_message: str,
) -> Dict[str, Any]:
    """Invoke the Summarizer agent to produce a human-readable summary.

    Builds a prompt containing the full conversation history and the
    structured case_state, then merges the Summarizer's JSON output
    into context_dict so the frontend can display it.

    Args:
        bundle: Pre-built AgentBundle with the Summarizer agent.
        prior_history: ChatHistory with all prior conversation turns.
        context_dict: The structured dict returned by process_message().
        current_message: The user's current (latest) message text.

    Returns:
        Updated context_dict enriched with the Summarizer's output.
    """
    try:
        # Build a textual transcript of the conversation for the Summarizer
        transcript_lines: list[str] = []
        for msg in prior_history.messages:
            role = msg.role.value if hasattr(msg.role, "value") else str(msg.role)
            transcript_lines.append(f"[{role}]: {msg.content}")
        transcript_lines.append(f"[user]: {current_message}")
        transcript = "\n".join(transcript_lines)

        # Extract case_state and handoff_output for the Summarizer
        case_state = context_dict.get("case_state", {})
        handoff_output = context_dict.get("handoff_output", {})

        summarizer_prompt = (
            "Generate a structured summary of this customer support conversation.\n\n"
            "== CONVERSATION TRANSCRIPT ==\n"
            f"{transcript}\n\n"
            "== CASE STATE (pipeline internal data) ==\n"
            f"{json.dumps(case_state, ensure_ascii=False, indent=2)}\n\n"
            "== HANDOFF AGENT OUTPUT ==\n"
            f"{json.dumps(handoff_output, ensure_ascii=False, indent=2)}\n\n"
            "== ESCALATION REASON ==\n"
            f"{context_dict.get('escalation_reason', 'unknown')}\n\n"
            "Produce the JSON summary now."
        )

        sum_history = ChatHistory()
        sum_history.add_user_message(summarizer_prompt)

        sum_out = await invoke_agent(bundle.summarizer, sum_history)
        sum_json = extract_json(sum_out)

        if sum_json:
            # Merge Summarizer fields into context_dict
            for key in (
                "resumen",
                "intencion",
                "parametros_recogidos",
                "estado_emocional",
                "motivo_escalado",
                "acciones_realizadas",
                "datos_relevantes",
            ):
                if key in sum_json:
                    context_dict[key] = sum_json[key]
            print("[INFO] Summarizer enriched the context successfully.")
        else:
            print(f"[WARN] Summarizer returned non-JSON: {sum_out!r}")

    except Exception as exc:
        print(f"[WARN] Summarizer failed (non-blocking): {exc}")

    return context_dict


# ---------------------------------------------------------------------------
# Single-record processor
# ---------------------------------------------------------------------------


async def process_record(
    record: Dict[str, Any],
    default_bundle: AgentBundle,
    client: PocketBaseClient,
) -> None:
    """Lock, process, and resolve a single PocketBase record.

    Locks the record to 'procesando' to prevent duplicate processing,
    loads any prior conversation turns to give the AI memory, selects the
    correct AgentBundle based on the record's tenant_config field, runs the
    message through the pipeline, then writes the structured result back.
    Any unhandled exception marks the record as 'requiere_humano' so it
    is never left stuck in 'procesando'.

    Args:
        record: Record dict with at least 'id', 'contenido', and 'conversation_id' keys.
        default_bundle: Fallback AgentBundle when no tenant_config is specified.
        client: Connected PocketBaseClient instance.
    """
    record_id: str = record["id"]
    mensaje: str = record.get("contenido", "")
    conversation_id: str = record.get("conversation_id", "")
    tenant_config: str = record.get("tenant_config", "")

    # Select the correct AgentBundle for this record's tenant
    if tenant_config:
        bundle = AgentBundle.get_or_create(config_path=tenant_config)
    else:
        bundle = default_bundle

    # Acquire the processing lock — skip if already claimed by another worker
    locked = await client.lock_message(record_id)
    if not locked:
        print(f"[INFO] Record {record_id} already locked. Skipping.")
        return

    print(f"[INFO] Processing record {record_id}")
    print(f"[INFO] Message: {mensaje!r}")

    try:
        # Build conversation history from prior turns so the AI has memory
        prior_history: ChatHistory = ChatHistory()
        prior_records_list: list[Dict[str, Any]] = []
        if conversation_id:
            prior_records_list = await client.fetch_conversation_history(conversation_id)
            for pr in prior_records_list:
                if pr.get("id") == record_id:
                    # Skip the current record — we haven't resolved it yet
                    continue
                user_msg = pr.get("contenido", "")
                if user_msg:
                    prior_history.add_user_message(user_msg)
                # Extract the AI's response text from the stored JSON payload
                raw_resp = pr.get("respuesta_contenido")
                if raw_resp:
                    if isinstance(raw_resp, dict):
                        ai_msg = raw_resp.get("mensaje", "")
                    elif isinstance(raw_resp, str):
                        try:
                            parsed = json.loads(raw_resp)
                            ai_msg = parsed.get("mensaje", raw_resp) if isinstance(parsed, dict) else raw_resp
                        except ValueError:
                            ai_msg = raw_resp
                    else:
                        ai_msg = str(raw_resp)
                    if ai_msg:
                        prior_history.add_assistant_message(ai_msg)

        # -------------------------------------------------------------------
        # Fast-path: if the conversation already had an action executed and
        # the user's new message is a simple closure ("no gracias", "todo
        # bien", etc.), close the conversation without running the full
        # pipeline again.
        # -------------------------------------------------------------------
        if (
            conversation_id
            and _conversation_has_action_executed(prior_records_list)
            and _is_closure_message(mensaje)
        ):
            farewell = "¡Gracias por contactarnos! Si necesitas algo más, aquí estaremos."
            context_dict = {
                "mensaje": farewell,
                "contexto": [],
                "escalation_reason": "",
            }
            await client.resolve_message(record_id, context_dict, "resuelto")
            await client.create_resolution_record(
                conversation_id=conversation_id,
                message="Caso resuelto por el asistente virtual.",
            )
            print(f"[INFO] Record {record_id} closed via satisfaction shortcut.")
            return

        response_text, estado, context_dict = await process_message(
            user_input=mensaje,
            bundle=bundle,
            prior_history=prior_history if prior_history.messages else None,
        )

        # If escalated to human, invoke the Summarizer to produce a
        # human-readable summary with the full conversation context.
        if estado == "requiere_humano":
            context_dict = await _run_summarizer(
                bundle=bundle,
                prior_history=prior_history,
                context_dict=context_dict,
                current_message=mensaje,
            )
            # Remove internal pipeline data that the frontend doesn't need
            context_dict.pop("case_state", None)
            context_dict.pop("handoff_output", None)

        await client.resolve_message(record_id, context_dict, estado)
        print(f"[INFO] Record {record_id} done | estado={estado}")
        print(f"[INFO] Response: {response_text!r}")

    except Exception as exc:  # noqa: BLE001
        reason = f"Pipeline error: {exc}"
        print(f"[WARN] Record {record_id} failed: {reason}")
        await client.mark_requires_human(record_id, reason)


# ---------------------------------------------------------------------------
# Polling loop
# ---------------------------------------------------------------------------


async def polling_loop(
    client: PocketBaseClient,
    default_bundle: AgentBundle,
    *,
    poll_interval: float,
    max_concurrent: int,
) -> None:
    """Continuously poll PocketBase and dispatch pending messages.

    Fetches up to max_concurrent pending records per cycle, dispatches them
    in parallel with asyncio.gather, then waits poll_interval seconds.

    Args:
        client: Connected PocketBaseClient instance.
        default_bundle: Fallback AgentBundle used when records have no tenant_config.
        poll_interval: Seconds to wait between poll cycles.
        max_concurrent: Maximum records processed concurrently per cycle.
    """
    print(
        f"[INFO] Polling loop started "
        f"(interval={poll_interval}s, max_concurrent={max_concurrent})"
    )

    while True:
        try:
            records = await client.fetch_pending_messages(page_size=max_concurrent)

            if records:
                print(f"[INFO] Found {len(records)} pending record(s). Dispatching.")
                tasks = [process_record(record, default_bundle, client) for record in records]
                await asyncio.gather(*tasks, return_exceptions=True)
            else:
                print(f"[INFO] Queue empty. Next poll in {poll_interval}s.")

        except Exception as exc:  # noqa: BLE001
            print(f"[WARN] Polling cycle error: {exc}")

        await asyncio.sleep(poll_interval)


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------


async def main() -> None:
    """Bootstrap Hermes OS and start the autonomous polling loop."""
    load_dotenv()

    pb_url: str = os.getenv("POCKETBASE_URL", "http://127.0.0.1:8090")
    poll_interval: float = float(os.getenv("POLL_INTERVAL_SECONDS", "2"))
    max_concurrent: int = int(os.getenv("MAX_CONCURRENT_WORKERS", "3"))
    default_config: str = os.getenv("TENANT_CONFIG_PATH", "config/ejemploinfo.json")

    print("=" * 70)
    print("  Hermes OS — Autonomous Backend (multi-tenant)")
    print(f"  PocketBase : {pb_url}")
    print(f"  Default config : {default_config}")
    print(f"  Poll interval : {poll_interval}s  |  Max concurrent : {max_concurrent}")
    print("=" * 70)

    # Connect to PocketBase first — fail fast if unreachable
    client = PocketBaseClient(pb_url)
    await client.connect()

    # Build the default bundle — used when records don't specify a tenant_config
    print("[INFO] Building default kernel and agents...")
    default_bundle = AgentBundle.from_env()
    print("[INFO] Default agents ready. Starting polling loop.")

    try:
        await polling_loop(
            client,
            default_bundle,
            poll_interval=poll_interval,
            max_concurrent=max_concurrent,
        )
    except KeyboardInterrupt:
        print("\n[INFO] Shutting down. Goodbye.")


if __name__ == "__main__":
    asyncio.run(main())
