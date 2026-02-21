"""Tenant tools plugin for Hermes OS (single-tenant).

Reads company config and knowledge base directly from the root of
ejemploinfo.json. There is no tenant routing — one deployment = one company.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from semantic_kernel.functions import kernel_function


class TenantTools:
    """Plugin that exposes company configuration and KB lookup to agents."""

    def __init__(self, config_path: str = "config/ejemploinfo.json") -> None:
        """Initialise the plugin.

        Args:
            config_path: Path to the single-tenant JSON config file.
        """
        self._config_path = config_path
        self._cache: Optional[Dict[str, Any]] = None

    def _load(self) -> Dict[str, Any]:
        """Load and cache the config file.

        Returns:
            Parsed config dict.
        """
        if self._cache is None:
            self._cache = json.loads(Path(self._config_path).read_text(encoding="utf-8"))
        return self._cache

    @kernel_function(
        name="get_company_config",
        description=(
            "Returns the company configuration: name, sector, communication tone, "
            "available actions and their required parameters."
        ),
    )
    def get_company_config(self) -> str:
        """Return a JSON string with the company's core config.

        Returns:
            JSON string with empresa, sector, tono_comunicacion, policies, actions.
        """
        cfg = self._load()
        return json.dumps(
            {
                "empresa": cfg.get("empresa"),
                "sector": cfg.get("sector"),
                "tono_comunicacion": cfg.get("tono_comunicacion"),
                "policies": cfg.get("policies", {}),
                "actions": cfg.get("actions", {}),
            },
            ensure_ascii=False,
        )

    @kernel_function(
        name="kb_lookup",
        description=(
            "Searches the company knowledge base by keywords/tags and returns "
            "the top matching articles."
        ),
    )
    def kb_lookup(self, query: str, top_k: int = 3) -> str:
        """Search the knowledge base for articles relevant to a query.

        Args:
            query: Free-text search query.
            top_k: Maximum number of results to return.

        Returns:
            JSON string with a 'results' list of matching KB articles.
        """
        cfg = self._load()
        kb: List[Dict[str, Any]] = cfg.get("kb", [])

        q = query.lower()
        scored = []
        for item in kb:
            score = 0
            for tag in item.get("tags", []):
                if tag.lower() in q:
                    score += 2
            if item.get("title", "").lower() in q:
                score += 1
            if q in item.get("content", "").lower():
                score += 1
            scored.append((score, item))

        scored.sort(key=lambda x: x[0], reverse=True)
        results = [it for s, it in scored if s > 0][:top_k]
        return json.dumps({"results": results}, ensure_ascii=False)
