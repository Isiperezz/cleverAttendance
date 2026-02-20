from __future__ import annotations
import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from semantic_kernel.functions import kernel_function


class TenantTools:
    """Tools para leer configuración y KB simple por tenant."""

    def __init__(self, config_path: str = "config/config_ecommerce.json"):
        self._config_path = config_path
        self._cache: Optional[Dict[str, Any]] = None

    def _load(self) -> Dict[str, Any]:
        if self._cache is None:
            self._cache = json.loads(Path(self._config_path).read_text(encoding="utf-8"))
        return self._cache

    @kernel_function(
        name="get_tenant_config",
        description="Devuelve configuración del tenant (empresa, tono, políticas, acciones)."
    )
    def get_tenant_config(self, tenant_id: str) -> str:
        cfg = self._load()
        tenant = cfg["tenants"][tenant_id]
        # Devuelve texto o JSON serializado (para hackatón, JSON string va bien)
        return json.dumps({
            "empresa": tenant.get("empresa"),
            "sector": tenant.get("sector"),
            "tono_comunicacion": tenant.get("tono_comunicacion"),
            "policies": tenant.get("policies", {}),
            "actions": tenant.get("actions", {}),
        }, ensure_ascii=False)

    @kernel_function(
        name="kb_lookup",
        description="Busca en la base de conocimiento del tenant por keywords/tags y devuelve top resultados."
    )
    def kb_lookup(self, tenant_id: str, query: str, top_k: int = 3) -> str:
        cfg = self._load()
        tenant = cfg["tenants"][tenant_id]
        kb: List[Dict[str, Any]] = tenant.get("kb", [])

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