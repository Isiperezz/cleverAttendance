from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, Optional, List

from semantic_kernel.functions import kernel_function


class PolicyTools:
    """
    Tools de políticas (Action Supervisor determinista).
    Lee acciones/políticas desde el JSON del tenant.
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

    @kernel_function(
        name="validate_action_policy",
        description=(
            "Valida si una acción puede ejecutarse según políticas del tenant. "
            "Devuelve decision: APPROVE | NEED_CONFIRMATION | NEED_2FA | NEED_HUMAN | DENY, y reason."
        )
    )
    def validate_action_policy(
        self,
        tenant_id: str,
        action_name: str,
        params_json: str = "{}",
        user_state_json: str = "{}"
    ) -> str:
        """
        Parametros:
          - tenant_id: id empresa
          - action_name: nombre acción (ej 'cancel_order')
          - params_json: JSON string con parámetros
          - user_state_json: JSON string con estado usuario (ej. {"explicit_confirmation": true, "angry": false})

        Retorna JSON string:
          {"decision": "...", "reason": "...", "missing_params": [...]} (si aplica)
        """
        t = self._tenant(tenant_id)
        actions: Dict[str, Any] = t.get("actions", {})
        policies: Dict[str, Any] = t.get("policies", {})

        try:
            params = json.loads(params_json) if params_json else {}
        except Exception:
            params = {}

        try:
            user_state = json.loads(user_state_json) if user_state_json else {}
        except Exception:
            user_state = {}

        # 1) ¿Acción existe y está habilitada?
        if action_name not in actions:
            return json.dumps({
                "decision": "DENY",
                "reason": f"Acción '{action_name}' no existe para este tenant."
            }, ensure_ascii=False)

        spec = actions[action_name]
        if not spec.get("enabled", False):
            return json.dumps({
                "decision": "DENY",
                "reason": f"Acción '{action_name}' deshabilitada por el tenant."
            }, ensure_ascii=False)

        # 2) Parámetros obligatorios
        required: List[str] = spec.get("required_params", [])
        missing = [p for p in required if p not in params or params.get(p) in (None, "", [])]
        if missing:
            return json.dumps({
                "decision": "DENY",
                "reason": "Faltan parámetros obligatorios para ejecutar la acción.",
                "missing_params": missing
            }, ensure_ascii=False)

        # 3) Escalado por estado emocional (si el tenant lo quiere)
        escalation = policies.get("escalation", {})
        if escalation.get("if_user_angry", False) and user_state.get("angry", False):
            return json.dumps({
                "decision": "NEED_HUMAN",
                "reason": "El usuario está alterado; la política del tenant requiere handoff a humano."
            }, ensure_ascii=False)

        # 4) Reglas de aprobación de la acción
        approval_mode = spec.get("approval", "auto")  # auto | confirm | 2fa | human
        explicit_confirmation = bool(user_state.get("explicit_confirmation", False))

        if approval_mode == "human":
            return json.dumps({
                "decision": "NEED_HUMAN",
                "reason": "Esta acción requiere aprobación humana según configuración del tenant."
            }, ensure_ascii=False)

        if approval_mode == "2fa":
            if not user_state.get("passed_2fa", False):
                return json.dumps({
                    "decision": "NEED_2FA",
                    "reason": "Esta acción requiere 2FA y aún no está completado."
                }, ensure_ascii=False)

        if approval_mode == "confirm":
            if not explicit_confirmation:
                return json.dumps({
                    "decision": "NEED_CONFIRMATION",
                    "reason": "Necesito confirmación explícita del usuario para ejecutar esta acción."
                }, ensure_ascii=False)

        # 5) Constraints simples (ej. no cancelar si status está en shipped/delivered)
        # En hackatón normalmente no tienes status real; pero puedes validar si te lo pasan en params.
        constraints = spec.get("constraints", {})
        cannot_if_status_in = constraints.get("cannot_if_status_in", [])
        status = params.get("order_status")
        if status and status in cannot_if_status_in:
            return json.dumps({
                "decision": "DENY",
                "reason": f"No se puede ejecutar '{action_name}' si el pedido está en estado '{status}'."
            }, ensure_ascii=False)

        # OK
        return json.dumps({
            "decision": "APPROVE",
            "reason": "La acción cumple las políticas y puede ejecutarse."
        }, ensure_ascii=False)