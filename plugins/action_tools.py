from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, Optional

import requests
from semantic_kernel.functions import kernel_function


class ActionTools:
    """
    Tools de ejecución (Action Commander).
    Convierte action_name + params en llamada a API según mapping del JSON del tenant.
    Incluye modo MOCK si base_url == "https://mock.api" para hackatón.
    """

    def __init__(self, config_path: str = "config/tenant_config.json"):
        self._config_path = config_path
        self._cache: Optional[Dict[str, Any]] = None

    def _load(self) -> Dict[str, Any]:
        if self._cache is None:
            self._cache = json.loads(Path(self._config_path).read_text(encoding="utf-8"))
        return self._cache

    def _tenant(self, tenant_id: str) -> Dict[str, Any]:
        cfg = self._load()
        if "tenants" not in cfg or tenant_id not in cfg["tenants"]:
            raise ValueError(f"Tenant '{tenant_id}' no existe en config.")
        return cfg["tenants"][tenant_id]

    def _build_headers(self, api_cfg: Dict[str, Any]) -> Dict[str, str]:
        auth = api_cfg.get("auth", {"type": "none"})
        t = auth.get("type", "none").lower()
        headers: Dict[str, str] = {"Content-Type": "application/json"}

        # Hackatón: soporta "none" y "bearer"
        if t == "bearer":
            token = auth.get("token", "")
            if token:
                headers["Authorization"] = f"Bearer {token}"
        return headers

    @kernel_function(
        name="execute_action",
        description=(
            "Ejecuta una acción del tenant contra su API (o mock). "
            "Input: tenant_id, action_name, params_json. Output: JSON con resultado."
        )
    )
    def execute_action(self, tenant_id: str, action_name: str, params_json: str = "{}") -> str:
        """
        Ejecuta la acción usando mapping api.action_routes[action_name].
        Retorna JSON string con status, request y response.
        """
        t = self._tenant(tenant_id)
        api_cfg = t.get("api", {})
        routes = api_cfg.get("action_routes", {})

        try:
            params = json.loads(params_json) if params_json else {}
        except Exception:
            params = {}

        if action_name not in routes:
            return json.dumps({
                "status": "error",
                "reason": f"No existe route mapping para acción '{action_name}' en este tenant."
            }, ensure_ascii=False)

        route = routes[action_name]
        base_url = api_cfg.get("base_url", "")
        method = str(route.get("method", "POST")).upper()
        path_tmpl = str(route.get("path", ""))

        # Construir URL sustituyendo placeholders con params (ej. {order_id})
        try:
            path = path_tmpl.format(**params)
        except KeyError as e:
            return json.dumps({
                "status": "error",
                "reason": f"Falta parámetro para construir la URL: {str(e)}",
                "expected_path": path_tmpl,
                "params": params
            }, ensure_ascii=False)

        url = (base_url.rstrip("/") + "/" + path.lstrip("/")) if base_url else path

        # MODO MOCK (para hackatón)
        if base_url == "https://mock.api":
            return json.dumps({
                "status": "ok",
                "mock": True,
                "tenant_id": tenant_id,
                "action": action_name,
                "request": {"method": method, "url": url, "params": params},
                "response": {"message": f"Mock ejecutado: {action_name}", "result": params}
            }, ensure_ascii=False)

        # Llamada real HTTP (si tienes API)
        headers = self._build_headers(api_cfg)
        timeout_s = int(api_cfg.get("timeout_s", 10))

        try:
            resp = requests.request(
                method=method,
                url=url,
                headers=headers,
                json=params,
                timeout=timeout_s,
            )
            content_type = resp.headers.get("content-type", "")
            body: Any
            if "application/json" in content_type:
                body = resp.json()
            else:
                body = resp.text

            return json.dumps({
                "status": "ok" if resp.ok else "error",
                "tenant_id": tenant_id,
                "action": action_name,
                "request": {"method": method, "url": url, "params": params},
                "response": {"code": resp.status_code, "body": body}
            }, ensure_ascii=False)

        except requests.RequestException as e:
            return json.dumps({
                "status": "error",
                "tenant_id": tenant_id,
                "action": action_name,
                "request": {"method": method, "url": url, "params": params},
                "reason": f"HTTP error: {str(e)}"
            }, ensure_ascii=False)