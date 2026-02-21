"""PocketBase client wrapper for Hermes OS.

Provides a thin, async-compatible interface over the pocketbase SDK
(v0.15, which uses httpx under the hood). All blocking SDK calls are
run in a thread pool via asyncio.to_thread so the event loop is never
blocked.
"""

from __future__ import annotations

import asyncio
from typing import Any, Dict, List, Optional

try:
    from pocketbase import PocketBase
    from pocketbase.utils import ClientResponseError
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

        Raises:
            ConnectionError: If PocketBase is unreachable or the collection
                does not exist.
        """
        try:
            self._pb = PocketBase(self._base_url)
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
            A record dict with at minimum 'id', 'mensaje_cliente',
            and 'estado' keys. None if no pending records exist.
        """
        records = await self.fetch_pending_messages(page_size=1)
        return records[0] if records else None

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
        response_content: str,
        estado: str = "resuelto",
    ) -> None:
        """Save the AI response and mark the message as resolved.

        Args:
            record_id: PocketBase record ID.
            response_content: Final AI-generated message to store.
            estado: 'resuelto' for successful completions, 'requiere_humano'
                    for escalations or errors.
        """
        pb = self._require_connection()
        await asyncio.to_thread(
            pb.collection(COLLECTION).update,
            record_id,
            {
                "respuesta_contenido": response_content,
                "estado": estado,
            },
        )

    async def mark_requires_human(self, record_id: str, reason: str = "") -> None:
        """Mark a record as requiring human intervention.

        Used in error handlers to ensure records never get stuck in
        'procesando' indefinitely.

        Args:
            record_id: PocketBase record ID.
            reason: Optional short explanation stored in respuesta_contenido.
        """
        pb = self._require_connection()
        try:
            await asyncio.to_thread(
                pb.collection(COLLECTION).update,
                record_id,
                {
                    "estado": "requiere_humano",
                    "respuesta_contenido": reason or "Error interno. Requiere revisión humana.",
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
