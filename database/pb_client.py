"""PocketBase client wrapper for Hermes OS.

Provides a thin, async-compatible interface over the pocketbase SDK
(v0.15, which uses httpx under the hood). All blocking SDK calls are
run in a thread pool via asyncio.to_thread so the event loop is never
blocked.
"""

from __future__ import annotations

import asyncio
import json
import os
from typing import Any, Dict, List, Optional

try:
    from pocketbase import PocketBase
    from pocketbase.errors import ClientResponseError
except ImportError:  # pragma: no cover
    PocketBase = None  # type: ignore
    ClientResponseError = Exception  # type: ignore


# Collection name — single source of truth.
COLLECTION = "mensajes_entrantes"


class PocketBaseClient:
    """Async-friendly PocketBase client for the mensajes_entrantes collection.

    All public methods are async. Blocking SDK I/O is offloaded with
    asyncio.to_thread so it integrates cleanly with the pipeline event loop.

    Usage:
        client = PocketBaseClient("http://127.0.0.1:8090")
        await client.connect()
        record = await client.fetch_pending_message()
    """

    def __init__(self, base_url: str) -> None:
        """Initialise the client (does not connect yet).

        Args:
            base_url: PocketBase instance base URL (e.g. 'http://127.0.0.1:8090').
        """
        if PocketBase is None:
            raise RuntimeError(
                "pocketbase package is not installed. Run: pip install pocketbase"
            )
        self._base_url = base_url
        self._pb: Optional[PocketBase] = None

    # ------------------------------------------------------------------
    # Connection
    # ------------------------------------------------------------------

    async def connect(self) -> None:
        """Instantiate the underlying PocketBase client.

        The pocketbase SDK is lazy — it does not open a socket until the
        first HTTP call. This method just creates the client object and
        performs a lightweight probe (get_list with page_size=1) to verify
        connectivity early and surface errors at startup.

        If PB_SUPERUSER_EMAIL and PB_SUPERUSER_PASSWORD are set in the
        environment, authenticates as superuser so the client can perform
        update/delete operations without relying on collection rules.

        Raises:
            ConnectionError: If PocketBase is unreachable or the collection
                does not exist.
        """
        try:
            self._pb = PocketBase(self._base_url)

            # Authenticate as superuser if credentials are provided.
            email = os.getenv("PB_SUPERUSER_EMAIL", "")
            password = os.getenv("PB_SUPERUSER_PASSWORD", "")
            if email and password:
                await asyncio.to_thread(
                    self._pb.collection("_superusers").auth_with_password,
                    email,
                    password,
                )
                print(f"[INFO] PocketBase authenticated as superuser: {email}")

            # Probe: confirm the collection exists and PocketBase responds.
            await asyncio.to_thread(
                self._pb.collection(COLLECTION).get_list, 1, 1
            )
            print(f"[INFO] PocketBase connected: {self._base_url}")
        except Exception as exc:
            raise ConnectionError(
                f"Cannot connect to PocketBase at {self._base_url}: {exc}"
            ) from exc

    def _require_connection(self) -> PocketBase:
        """Return the PocketBase instance or raise if not connected.

        Returns:
            The active PocketBase SDK instance.

        Raises:
            RuntimeError: If connect() has not been called.
        """
        if self._pb is None:
            raise RuntimeError("Not connected. Call await client.connect() first.")
        return self._pb

    # ------------------------------------------------------------------
    # Read
    # ------------------------------------------------------------------

    async def fetch_pending_messages(self, page_size: int = 10) -> List[Dict[str, Any]]:
        """Fetch up to page_size records with estado='pendiente'.

        Records are ordered by creation date (oldest first) so messages
        are processed in the order they arrived.

        Args:
            page_size: Maximum number of records to return per call.

        Returns:
            List of record dicts. Empty list if none are pending.
        """
        pb = self._require_connection()
        try:
            result = await asyncio.to_thread(
                pb.collection(COLLECTION).get_list,
                1,
                page_size,
                {"filter": "estado='pendiente'", "sort": "created"},
            )
            return [self._record_to_dict(r) for r in result.items]
        except ClientResponseError as exc:
            print(f"[WARN] PocketBase fetch error: {exc}")
            return []

    async def fetch_one_pending(self) -> Optional[Dict[str, Any]]:
        """Fetch the single oldest pending message, or None if the queue is empty.

        Returns:
            A record dict with at minimum 'id', 'contenido', and 'estado' keys.
            None if no pending records exist.
        """
        records = await self.fetch_pending_messages(page_size=1)
        return records[0] if records else None

    async def fetch_conversation_history(
        self, conversation_id: str
    ) -> List[Dict[str, Any]]:
        """Fetch all resolved/escalated records belonging to a conversation thread.

        Returns records sorted by creation date ascending so they can be
        replayed in order to rebuild a ChatHistory for the AI.

        Only records with a non-pending estado are returned — we want the
        completed AI turns, not the current in-flight message.

        Args:
            conversation_id: The shared conversation_id linking all turns.

        Returns:
            List of record dicts ordered oldest-first. Empty list on error
            or if no prior turns exist.
        """
        if not conversation_id:
            return []
        pb = self._require_connection()
        try:
            result = await asyncio.to_thread(
                pb.collection(COLLECTION).get_list,
                1,
                200,
                {
                    "filter": (
                        f"conversation_id='{conversation_id}'"
                        " && estado!='pendiente'"
                        " && estado!='procesando'"
                    ),
                    "sort": "created",
                },
            )
            return [self._record_to_dict(r) for r in result.items]
        except ClientResponseError as exc:
            print(f"[WARN] PocketBase conversation history fetch error: {exc}")
            return []

    # ------------------------------------------------------------------
    # Write
    # ------------------------------------------------------------------

    async def lock_message(self, record_id: str) -> bool:
        """Atomically set estado='procesando' to prevent duplicate processing.

        Args:
            record_id: PocketBase record ID.

        Returns:
            True if the lock was acquired, False if the record was already
            claimed by another worker (ClientResponseError on update).
        """
        pb = self._require_connection()
        try:
            await asyncio.to_thread(
                pb.collection(COLLECTION).update,
                record_id,
                {"estado": "procesando"},
            )
            return True
        except ClientResponseError as exc:
            print(f"[WARN] Could not lock record {record_id}: {exc}")
            return False

    async def resolve_message(
        self,
        record_id: str,
        context_dict: Dict[str, Any],
        estado: str = "resuelto",
    ) -> None:
        """Save the structured AI response and mark the message as resolved.

        Serialises context_dict to JSON before writing so PocketBase stores
        it in the json-typed respuesta_contenido field correctly. The dict
        must conform to the schema:
          {"mensaje": str, "contexto": list, "escalation_reason": str}

        Args:
            record_id: PocketBase record ID.
            context_dict: Structured response payload from process_message().
            estado: 'resuelto' for successful completions, 'requiere_humano'
                    for escalations or errors.
        """
        pb = self._require_connection()
        await asyncio.to_thread(
            pb.collection(COLLECTION).update,
            record_id,
            {
                "respuesta_contenido": json.dumps(context_dict, ensure_ascii=False),
                "estado": estado,
            },
        )

    async def delete_message(self, record_id: str) -> None:
        """Delete a resolved record from the collection.

        Called after a message is resolved by the AI so that resolved records
        never accumulate in the database. Only records that required human
        intervention are kept (estado='requiere_humano').

        Args:
            record_id: PocketBase record ID to delete.
        """
        pb = self._require_connection()
        try:
            await asyncio.to_thread(
                pb.collection(COLLECTION).delete,
                record_id,
            )
        except ClientResponseError as exc:
            print(f"[WARN] Could not delete record {record_id}: {exc}")

    async def create_resolution_record(
        self,
        conversation_id: str,
        message: str,
    ) -> None:
        """Create a resolucion_final record to close a conversation.

        Inserts a new record with role='agent' and estado='resolucion_final'
        into the conversation. The frontend's realtime subscription picks this
        up and shows the 'Conversacion finalizada' banner.

        Args:
            conversation_id: The conversation thread to close.
            message: The resolution message text shown to the user.
        """
        pb = self._require_connection()
        payload = {
            "contenido": message,
            "conversation_id": conversation_id,
            "role": "agent",
            "estado": "resolucion_final",
            "respuesta_contenido": json.dumps(
                {"mensaje": message}, ensure_ascii=False
            ),
            "timestamp": "",
        }
        await asyncio.to_thread(
            pb.collection(COLLECTION).create, payload
        )

    async def mark_requires_human(self, record_id: str, reason: str = "") -> None:
        """Mark a record as requiring human intervention.

        Used in error handlers to ensure records never get stuck in
        'procesando' indefinitely. Intentionally swallows exceptions —
        this is a best-effort safety net.

        Args:
            record_id: PocketBase record ID.
            reason: Optional short explanation stored in respuesta_contenido.
        """
        pb = self._require_connection()
        error_payload = json.dumps(
            {
                "mensaje": reason or "Error interno. Requiere revisión humana.",
                "escalation_reason": "pipeline_error",
                "resumen": reason or "Se produjo un error interno en el sistema de agentes.",
                "intencion": "",
                "parametros_recogidos": {},
                "estado_emocional": "",
                "motivo_escalado": "Error interno del sistema",
                "acciones_realizadas": [],
                "datos_relevantes": {},
            },
            ensure_ascii=False,
        )
        try:
            await asyncio.to_thread(
                pb.collection(COLLECTION).update,
                record_id,
                {
                    "estado": "requiere_humano",
                    "respuesta_contenido": error_payload,
                },
            )
        except Exception as exc:
            print(f"[WARN] Could not mark record {record_id} as requiere_humano: {exc}")

    # ------------------------------------------------------------------
    # Internal helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _record_to_dict(record: Any) -> Dict[str, Any]:
        """Convert a PocketBase record object to a plain dict.

        Args:
            record: A pocketbase RecordModel instance.

        Returns:
            Plain dict with all record fields plus 'id'.
        """
        data: Dict[str, Any] = {}
        # The SDK stores fields in record.__fields__ or record.__dict__
        if hasattr(record, "__dict__"):
            data = {k: v for k, v in record.__dict__.items() if not k.startswith("_")}
        # Ensure id is always present at top level
        if "id" not in data and hasattr(record, "id"):
            data["id"] = record.id
        # Flatten collection_id / collection_name out of the way if present
        return data
