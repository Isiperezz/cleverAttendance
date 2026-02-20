# AGENTS.md — Hermes OS

Guidelines for agentic coding agents working in this repository.

---

## Project Overview

**Hermes OS** is a Python 3.13 multi-agent AI backend for B2B customer support.
It uses Microsoft Semantic Kernel with Azure OpenAI and follows a multi-tenant
orchestrator-driven architecture. PocketBase is the database layer.

The codebase is entirely in **Spanish** — all identifiers, docstrings, comments,
and user-facing strings must be written in Spanish.

---

## Repository Layout

```
main.py                        # Legacy entry point (currently broken — see Known Issues)
prueba_recepcionista.py        # Primary runnable harness: orchestrator-driven multi-agent loop
requirements.txt               # Python dependencies (no build step needed)
agents/
  factory.py                   # crear_agentes(), _crear_kernel() — legacy 4-agent flat chat
  receiver.py                  # crear_agente_recepcionista() — triaje multi-tenant
  orchestrator.py              # crear_agente_orchestrator() — routing logic
  action_supervisor.py         # crear_agente_action_supervisor() — policy validation
  action_commander.py          # crear_agente_action_commander() — action execution
plugins/
  ecommerce_plugin.py          # Legacy EcommercePlugin with @kernel_function tools (simulated)
  tenant_tools.py              # TenantTools: get_tenant_config, kb_lookup
  policy_tools.py              # PolicyTools: validate_action_policy (deterministic)
  action_tools.py              # ActionTools: execute_action (mock or real HTTP)
database/
  pb_client.py                 # PocketBaseClient wrapper
config/
  config_ecommerce.json        # Legacy domain config used by factory.py / main.py
  ejemploinfo.json             # Live multi-tenant config consumed by all three plugin tools
```

### Architecture Note

Two architectures coexist:

- **Legacy** (`factory.py` + `main.py`): flat `AgentGroupChat` with 4 agents
  (Recepcionista, Investigador, Supervisor, Resumidor), reads `config_ecommerce.json`.
  `main.py` is currently broken (see Known Issues below).

- **Active** (`receiver.py`, `orchestrator.py`, `action_supervisor.py`,
  `action_commander.py` + `prueba_recepcionista.py`): Orchestrator routes between
  agents in a loop, multi-tenant, reads `config/ejemploinfo.json` via plugin tools.
  **This is the only currently runnable path.**

---

## Known Issues

- **`main.py` crashes on import**: lines 24–26 call `kernel.add_plugin(...)` at module
  level before `kernel` is defined. Also references `config/tenant_config.json` which
  does not exist. Do not run `main.py` without fixing these first.
- **`AZURE_OPENAI_DEPLOYMENT`** (needed by `factory.py`) is absent from `.env`.
  Only `AZURE_OPENAI_DEPLOYMENT_NAME` (used by `prueba_recepcionista.py`) is set.
- **`requests`** is not listed in `requirements.txt` but is imported by `action_tools.py`.

---

## Setup

```bash
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
pip install requests              # missing from requirements.txt — install manually
cp .env .env.bak                  # no .env.example exists; back up before editing
```

---

## Running the Project

Primary interactive harness (orchestrator-driven architecture):

```bash
python prueba_recepcionista.py
```

Legacy entry point (requires fixing `main.py` first):

```bash
python main.py
```

---

## Environment Variables

All secrets are read from `.env` via `python-dotenv`. Use `os.getenv("VAR", "")` —
never hard-code credentials.

| Variable                       | Description                        | Used by                      |
|--------------------------------|------------------------------------|------------------------------|
| `AZURE_OPENAI_ENDPOINT`        | Azure OpenAI resource endpoint URL | all entry points             |
| `AZURE_OPENAI_API_KEY`         | Azure OpenAI API key               | all entry points             |
| `AZURE_OPENAI_API_VERSION`     | API version (e.g. `2024-02-15-preview`) | all entry points        |
| `AZURE_OPENAI_DEPLOYMENT_NAME` | Model deployment name              | prueba_recepcionista.py      |
| `AZURE_OPENAI_DEPLOYMENT`      | Model deployment name (alt)        | main.py, factory.py          |
| `POCKETBASE_URL`               | PocketBase instance base URL       | main.py                      |
| `TENANT_CONFIG_PATH`           | Path to tenant JSON config         | prueba_recepcionista.py      |

---

## Linting, Formatting, and Type Checking

No linter is configured. Recommended tools:

```bash
pip install ruff mypy pytest pytest-asyncio

ruff check .          # lint
ruff format .         # format (88-char line limit)
mypy .                # type checking
```

Follow PEP 8 manually until a linter is added: 4-space indentation, 88-char line
limit, one blank line between methods, two blank lines between top-level definitions.

---

## Testing

No formal test suite exists. `prueba_recepcionista.py` is the only manual harness.
When adding tests, use `tests/` following pytest conventions:

```bash
pytest                                                          # all tests
pytest tests/test_factory.py -v                                # single file
pytest tests/test_factory.py::test_crear_agentes_returns_four -v  # single test
pytest -s tests/test_factory.py -v                             # with stdout
```

Use `pytest-asyncio` for `async` test functions. Mark async tests with
`@pytest.mark.asyncio`.

---

## Code Style

### Imports

- First line of every non-empty module: `from __future__ import annotations` (PEP 563).
- Order: stdlib → third-party → local, each group separated by a blank line.
- Use absolute imports for internal modules: `from agents.factory import crear_agentes`.

```python
from __future__ import annotations

import asyncio
import json
from typing import Any, Dict, Optional

from semantic_kernel import Kernel
from semantic_kernel.agents import ChatCompletionAgent

from agents.factory import crear_agentes
from database.pb_client import PocketBaseClient
```

### Naming

| Construct            | Convention        | Example                   |
|----------------------|-------------------|---------------------------|
| Functions/variables  | `snake_case`      | `cargar_configuracion`    |
| Private helpers      | `_snake_case`     | `_crear_kernel`           |
| Classes              | `PascalCase`      | `PocketBaseClient`        |
| Constants / env vars | `SCREAMING_SNAKE` | `AZURE_OPENAI_ENDPOINT`   |
| Agent name strings   | `PascalCase`      | `"Recepcionista"`         |

All names must be in **Spanish**.

### Type Annotations

- Annotate all function parameters and return types.
- Use `typing` module types (`Dict`, `Tuple`, `Optional`, `Any`) — not `dict[...]`
  or `X | Y` union syntax (target Python 3.9-compatible style).
- Always declare `-> None` explicitly on functions that return nothing.
- Use keyword-only args (`*,`) in factory/helper functions:

```python
def _crear_kernel(*, service_id: str, deployment: str, endpoint: str) -> Kernel: ...
```

### Docstrings

- Every module, class, and public function must have a docstring.
- Google style: one-line summary, then `Args:` / `Returns:` for non-trivial functions.
- Module docstrings are single-line where possible.

### Error Handling

- Broad `except Exception as exc:` is acceptable; always chain with `raise ... from exc`.
- Log with `print(f"[WARN] ...")` or `print(f"[INFO] ...")`.
- Guard optional imports at module level and mark the fallback: `# type: ignore`.
- Tag hackathon shortcuts with a comment:
  `# En hackathon: seguimos en modo simulación si falla la conexión`

### Async

- `main()` must be `async def`, invoked via `asyncio.run(main())`.
- Use `async for` for Semantic Kernel streaming / invoke responses.
- Do not call sync-blocking I/O from inside async functions.

---

## Architecture Guidelines

### Adding a New Agent

Create a `crear_agente_<nombre>(kernel: Kernel) -> ChatCompletionAgent` function in a
new file under `agents/`. Register the agent in `prueba_recepcionista.py` and add a
routing case in `agents/orchestrator.py`. If the agent needs tool-calling, pass it a
kernel that already has the relevant plugin registered and set
`FunctionChoiceBehavior.Auto()` on its execution settings.

### Adding a New Plugin Tool

Add a method to the appropriate plugin class in `plugins/` decorated with:

```python
@kernel_function(name="nombre_tool", description="Descripción en español.")
def nombre_tool(self, param: str) -> str: ...
```

Return type for `@kernel_function` methods should be `str` (JSON-serialised) or
`Dict[str, str]`. Simulated implementations are acceptable — note them in the
docstring. Load tenant config via `self._load()` / `self._tenant(tenant_id)` using the
`_cache` pattern already established in `TenantTools`, `PolicyTools`, and `ActionTools`.

### Adding a New Database Operation

Add a method to `PocketBaseClient` in `database/pb_client.py`. Guard with
`if self.client is None: raise RuntimeError(...)` at the top of the method.
Let SDK exceptions propagate (do not swallow them silently).

### Tenant Configuration (`config/ejemploinfo.json`)

This file is **live code**, not a design reference. It is loaded by `TenantTools`,
`PolicyTools`, and `ActionTools`. Structure per tenant:

```
tenants.<tenant_id>
  empresa, sector, tono_comunicacion
  policies.escalation, policies.pii
  actions.<action_name> { enabled, risk, approval, required_params, constraints }
  kb[ { id, title, tags, content } ]
  api { base_url, auth, action_routes }
```
