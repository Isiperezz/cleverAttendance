"""Policy tools plugin for Hermes OS (multi-tenant).

Validates whether a requested action is permitted under the company's
configured policies. Reads from the tenant config file specified at
construction time.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from semantic_kernel.functions import kernel_function


class PolicyTools:
    """Plugin that enforces action policies for the Action Supervisor agent."""

    def __init__(self, config_path: str = "config/ejemploinfo.json") -> None:
        """Initialise the plugin.

        Args:
            config_path: Path to the tenant JSON config file.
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
        name="validate_action_policy",
        description=(
            "Validates whether an action can be executed under company policies. "
            "Returns decision: APPROVE | NEED_CONFIRMATION | NEED_2FA | NEED_HUMAN | DENY, "
            "and a reason string."
        ),
    )
    def validate_action_policy(
        self,
        action_name: str,
        params_json: str = "{}",
        user_state_json: str = "{}",
    ) -> str:
        """Deterministically validate an action against company policy.

        Args:
            action_name: Name of the action to validate (e.g. 'cancel_order').
            params_json: JSON string of the action's collected parameters.
            user_state_json: JSON string of user state flags
                             (e.g. {"explicit_confirmation": true, "angry": false}).

        Returns:
            JSON string with 'decision', 'reason', and optionally 'missing_params'.
        """
        cfg = self._load()
        actions: Dict[str, Any] = cfg.get("actions", {})
        policies: Dict[str, Any] = cfg.get("policies", {})

        try:
            params: Dict[str, Any] = json.loads(params_json) if params_json else {}
        except Exception:
            params = {}

        try:
            user_state: Dict[str, Any] = json.loads(user_state_json) if user_state_json else {}
        except Exception:
            user_state = {}

        # 1) Does the action exist and is it enabled?
        if action_name not in actions:
            return json.dumps(
                {
                    "decision": "DENY",
                    "reason": f"Action '{action_name}' is not configured for this company.",
                },
                ensure_ascii=False,
            )

        spec: Dict[str, Any] = actions[action_name]
        if not spec.get("enabled", False):
            return json.dumps(
                {
                    "decision": "DENY",
                    "reason": f"Action '{action_name}' is disabled in company configuration.",
                },
                ensure_ascii=False,
            )

        # 2) Required parameters present?
        required: List[str] = spec.get("required_params", [])
        missing = [p for p in required if p not in params or params.get(p) in (None, "", [])]
        if missing:
            return json.dumps(
                {
                    "decision": "DENY",
                    "reason": "Missing required parameters for this action.",
                    "missing_params": missing,
                },
                ensure_ascii=False,
            )

        # 3) Escalate angry users if policy requires it
        escalation: Dict[str, Any] = policies.get("escalation", {})
        if escalation.get("if_user_angry", False) and user_state.get("angry", False):
            return json.dumps(
                {
                    "decision": "NEED_HUMAN",
                    "reason": "User is distressed; company policy requires human handoff.",
                },
                ensure_ascii=False,
            )

        # 4) Action-level approval mode
        approval_mode: str = spec.get("approval", "auto")  # auto | confirm | 2fa | human
        explicit_confirmation: bool = bool(user_state.get("explicit_confirmation", False))

        if approval_mode == "human":
            return json.dumps(
                {
                    "decision": "NEED_HUMAN",
                    "reason": "This action requires human approval per company configuration.",
                },
                ensure_ascii=False,
            )

        if approval_mode == "2fa":
            if not user_state.get("passed_2fa", False):
                return json.dumps(
                    {
                        "decision": "NEED_2FA",
                        "reason": "This action requires 2FA which has not been completed.",
                    },
                    ensure_ascii=False,
                )

        if approval_mode == "confirm":
            if not explicit_confirmation:
                return json.dumps(
                    {
                        "decision": "NEED_CONFIRMATION",
                        "reason": "Explicit user confirmation is required before executing this action.",
                    },
                    ensure_ascii=False,
                )

        # 5) Constraint checks (e.g. cannot cancel a shipped order, cannot
        #    cancel an appointment that is in progress, etc.)
        #    The config specifies which param holds the status value via
        #    constraints.status_param (defaults to checking all params against
        #    the list when status_param is not set).
        constraints: Dict[str, Any] = spec.get("constraints", {})
        cannot_if_status_in: List[str] = constraints.get("cannot_if_status_in", [])
        if cannot_if_status_in:
            status_param: Optional[str] = constraints.get("status_param")
            if status_param:
                # Check the specific status parameter
                status = params.get(status_param)
                if status and status in cannot_if_status_in:
                    return json.dumps(
                        {
                            "decision": "DENY",
                            "reason": (
                                f"Cannot execute '{action_name}' when "
                                f"'{status_param}' is '{status}'."
                            ),
                        },
                        ensure_ascii=False,
                    )
            else:
                # No specific status_param — check all param values
                for p_name, p_val in params.items():
                    if isinstance(p_val, str) and p_val in cannot_if_status_in:
                        return json.dumps(
                            {
                                "decision": "DENY",
                                "reason": (
                                    f"Cannot execute '{action_name}' when "
                                    f"'{p_name}' is '{p_val}'."
                                ),
                            },
                            ensure_ascii=False,
                        )

        # All checks passed
        return json.dumps(
            {
                "decision": "APPROVE",
                "reason": "Action passes all policy checks and can be executed.",
            },
            ensure_ascii=False,
        )
