"""Action tools plugin for Hermes OS (single-tenant).

Executes approved actions against the company's API (real or mock).
Reads routing and auth config directly from the root of ejemploinfo.json —
no tenant routing required.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, Optional

import requests
from semantic_kernel.functions import kernel_function


class ActionTools:
    """Plugin that executes approved actions for the Action Commander agent.

    Supports a mock mode (base_url == "https://mock.api") for local development
    and hackathon demos, as well as real HTTP calls for production deployments.
    """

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

    def _build_headers(self, api_cfg: Dict[str, Any]) -> Dict[str, str]:
        """Build HTTP headers from the api.auth config block.

        Args:
            api_cfg: The 'api' sub-dict from the config file.

        Returns:
            Dict of HTTP headers (always includes Content-Type: application/json).
        """
        auth = api_cfg.get("auth", {"type": "none"})
        auth_type = auth.get("type", "none").lower()
        headers: Dict[str, str] = {"Content-Type": "application/json"}
        if auth_type == "bearer":
            token = auth.get("token", "")
            if token:
                headers["Authorization"] = f"Bearer {token}"
        return headers

    @kernel_function(
        name="execute_action",
        description=(
            "Executes an approved action against the company API (real or mock). "
            "Input: action_name and params_json. Output: JSON with status and result."
        ),
    )
    def execute_action(self, action_name: str, params_json: str = "{}") -> str:
        """Execute an action using the route mapping from the config file.

        Args:
            action_name: Name of the action to execute (e.g. 'cancel_order').
            params_json: JSON string of the parameters collected by the Receiver.

        Returns:
            JSON string with 'status', 'action', 'request', 'response', and
            optionally 'mock': true.
        """
        cfg = self._load()
        api_cfg: Dict[str, Any] = cfg.get("api", {})
        routes: Dict[str, Any] = api_cfg.get("action_routes", {})

        try:
            params: Dict[str, Any] = json.loads(params_json) if params_json else {}
        except Exception:
            params = {}

        if action_name not in routes:
            return json.dumps(
                {
                    "status": "error",
                    "reason": f"No route mapping found for action '{action_name}'.",
                },
                ensure_ascii=False,
            )

        route: Dict[str, Any] = routes[action_name]
        base_url: str = api_cfg.get("base_url", "")
        method: str = str(route.get("method", "POST")).upper()
        path_tmpl: str = str(route.get("path", ""))

        # Substitute path placeholders with collected params (e.g. {order_id})
        try:
            path = path_tmpl.format(**params)
        except KeyError as exc:
            return json.dumps(
                {
                    "status": "error",
                    "reason": f"Missing parameter for URL construction: {exc}",
                    "expected_path": path_tmpl,
                    "params": params,
                },
                ensure_ascii=False,
            )

        url = (base_url.rstrip("/") + "/" + path.lstrip("/")) if base_url else path

        # Mock mode — used during development and hackathon demos
        if base_url == "https://mock.api":
            return json.dumps(
                {
                    "status": "ok",
                    "mock": True,
                    "action": action_name,
                    "request": {"method": method, "url": url, "params": params},
                    "response": {
                        "message": f"Mock executed: {action_name}",
                        "result": params,
                    },
                },
                ensure_ascii=False,
            )

        # Real HTTP call
        headers = self._build_headers(api_cfg)
        timeout_s: int = int(api_cfg.get("timeout_s", 10))

        try:
            resp = requests.request(
                method=method,
                url=url,
                headers=headers,
                json=params,
                timeout=timeout_s,
            )
            content_type = resp.headers.get("content-type", "")
            body: Any = resp.json() if "application/json" in content_type else resp.text

            return json.dumps(
                {
                    "status": "ok" if resp.ok else "error",
                    "action": action_name,
                    "request": {"method": method, "url": url, "params": params},
                    "response": {"code": resp.status_code, "body": body},
                },
                ensure_ascii=False,
            )

        except requests.RequestException as exc:
            return json.dumps(
                {
                    "status": "error",
                    "action": action_name,
                    "request": {"method": method, "url": url, "params": params},
                    "reason": f"HTTP error: {exc}",
                },
                ensure_ascii=False,
            )
