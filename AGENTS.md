# AGENTS.md — Hermes OS

Guidelines for agentic coding agents working in this repository.

---

## Project Overview

**Hermes OS** is a Python 3.13 multi-agent AI backend for B2B customer support.
It uses Microsoft Semantic Kernel with Azure OpenAI in an orchestrator-driven
multi-agent architecture. PocketBase is the database layer.

User-facing output strings must be in **Spanish**. Code identifiers, docstrings,
and agent instruction strings are in **English** (as established by the active codebase).

---

## Repository Layout

```
main.py                        # Autonomous PocketBase polling loop (entry point)
prueba_recepcionista.py        # Interactive REPL harness (primary runnable for dev)
requirements.txt               # Python dependencies (no build step needed)
pipeline/
  engine.py                    # build_kernel(), AgentBundle, process_message(), invoke_agent()
agents/
  receiver_agent.py            # create_receiver_agent()     — triage / param collection
  orchestrator_agent.py        # create_orchestrator_agent() — routing logic
  action_supervisor_agent.py   # create_action_supervisor_agent() — policy validation
  action_commander_agent.py    # create_action_commander_agent() — action execution
  human_handoff_agent.py       # create_human_handoff_agent() — escalation
plugins/
  tenant_tools.py              # TenantTools: get_company_config, kb_lookup
  policy_tools.py              # PolicyTools: validate_action_policy (deterministic)
  action_tools.py              # ActionTools: execute_action (mock or real HTTP)
database/
  pb_client.py                 # PocketBaseClient — async wrapper around PocketBase SDK
config/
  ejemploinfo.json             # Active tenant config (ACME Shop / ecommerce, mock API)
  clinica_salud.json           # Template: healthcare tenant
  logistica_express.json       # Template: logistics tenant
  config_ecommerce.json        # Legacy config (unused — kept for reference)
```

### Architecture

`pipeline/engine.py` is the single reusable core. `process_message(user_input, bundle)`
has no I/O and can be driven by any caller. `AgentBundle` is constructed once at startup
and reused across all messages.

Message flow: **Receiver** → **Orchestrator** (up to 8 routing iterations) → one of:
**ActionSupervisor** → **ActionCommander**, **HumanHandoff**, or back to **Receiver**.

`main.py` drives the pipeline from a PocketBase polling loop (autonomous mode).
`prueba_recepcionista.py` drives it interactively (dev/test mode).

---

## Setup

```bash
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
pip install requests              # missing from requirements.txt — install manually
cp .env .env.bak                  # back up secrets before editing
```

---

## Running the Project

Interactive REPL (recommended for development):

```bash
python prueba_recepcionista.py
```

Autonomous polling loop (requires PocketBase running at `POCKETBASE_URL`):

```bash
python main.py
```

---

## Environment Variables

All secrets are loaded from `.env` via `python-dotenv`. Use `os.getenv("VAR", "")` —
never hard-code credentials.

| Variable                       | Description                             | Used by          |
|--------------------------------|-----------------------------------------|------------------|
| `AZURE_OPENAI_ENDPOINT`        | Azure OpenAI resource endpoint URL      | all entry points |
| `AZURE_OPENAI_API_KEY`         | Azure OpenAI API key                    | all entry points |
| `AZURE_OPENAI_API_VERSION`     | API version (e.g. `2024-02-15-preview`) | all entry points |
| `AZURE_OPENAI_DEPLOYMENT_NAME` | Model deployment name                   | all entry points |
| `POCKETBASE_URL`               | PocketBase instance base URL            | main.py          |
| `TENANT_CONFIG_PATH`           | Path to tenant JSON config file         | pipeline/engine  |

---

## Linting, Formatting, and Type Checking

No linter is configured. Recommended tools:

```bash
pip install ruff mypy pytest pytest-asyncio

ruff check .          # lint
ruff format .         # format (88-char line limit)
mypy .                # type checking
```

Follow PEP 8: 4-space indentation, 88-char line limit, one blank line between methods,
two blank lines between top-level definitions.

---

## Testing

No formal test suite exists. `prueba_recepcionista.py` is the manual harness.
When adding tests, place them in `tests/` following pytest conventions:

```bash
pytest                                                              # all tests
pytest tests/test_engine.py -v                                     # single file
pytest tests/test_engine.py::test_process_message_resolves -v      # single test
pytest -s tests/test_engine.py -v                                  # with stdout
```

Use `pytest-asyncio` for async test functions and mark them with `@pytest.mark.asyncio`.

---

## Code Style

### Imports

- First line of every non-empty module: `from __future__ import annotations` (PEP 563).
- Order: stdlib → third-party → local, each group separated by a blank line.
- Use absolute imports for all internal modules.
- Guard optional/platform imports at module level with `# type: ignore` on the fallback.

```python
from __future__ import annotations

import asyncio
import json
from typing import Any, Dict, List, Optional, Tuple

from semantic_kernel import Kernel
from semantic_kernel.agents import ChatCompletionAgent

from agents.receiver_agent import create_receiver_agent
from database.pb_client import PocketBaseClient
```

### Naming

| Construct            | Convention        | Example                        |
|----------------------|-------------------|--------------------------------|
| Functions/variables  | `snake_case`      | `build_kernel`, `invoke_agent` |
| Private helpers      | `_snake_case`     | `_load`, `_build_headers`      |
| Classes              | `PascalCase`      | `AgentBundle`, `TenantTools`   |
| Constants / env vars | `SCREAMING_SNAKE` | `AZURE_OPENAI_DEPLOYMENT_NAME` |
| Agent name strings   | `PascalCase`      | `"Receiver"`, `"ActionSupervisor"` |

### Type Annotations

- Annotate all function parameters and return types.
- Use `typing` module types: `Dict`, `List`, `Tuple`, `Optional`, `Any` — not
  `dict[...]` or `X | Y` union syntax (target Python 3.9-compatible style).
- Always declare `-> None` explicitly on functions that return nothing.

```python
def build_kernel() -> Kernel: ...
async def invoke_agent(agent: ChatCompletionAgent, history: ChatHistory) -> str: ...
```

### Docstrings

- Every module, class, and public function must have a docstring.
- Google style: one-line summary, then `Args:` / `Returns:` sections for non-trivial
  functions.
- Module docstrings are single-line where possible.

### Error Handling

- Use `print(f"[INFO] ...")` and `print(f"[WARN] ...")` for logging — no `logging`
  module is used.
- Broad `except Exception as exc:` is acceptable; chain with `raise ... from exc` when
  re-raising.
- `except SomeSpecificError` is preferred when the error type is known (e.g.,
  `requests.RequestException`, `ClientResponseError`).
- Methods that are safety nets (e.g., `mark_requires_human`) may swallow exceptions
  with a `[WARN]` log — document this intent in the docstring.
- Tag hackathon shortcuts: `# En hackathon: seguimos en modo simulación si falla`

### Async

- `main()` must be `async def`, invoked via `asyncio.run(main())`.
- Use `asyncio.to_thread()` to wrap all blocking SDK calls inside async methods
  (see `database/pb_client.py`).
- Use `async for chunk in agent.invoke(history)` for Semantic Kernel streaming.
- Do not call sync-blocking I/O directly inside async functions.
- Use `asyncio.gather(*tasks, return_exceptions=True)` for concurrent fan-out.

---

## Architecture Guidelines

### Adding a New Agent

1. Create `agents/<name>_agent.py` with a `create_<name>_agent(kernel: Kernel) -> ChatCompletionAgent` factory function.
2. Add the agent to `AgentBundle` in `pipeline/engine.py` and wire it in `process_message()`.
3. Add a routing case to `agents/orchestrator_agent.py` instructions.
4. If tool-calling is required, pass a kernel with the relevant plugin registered and set `FunctionChoiceBehavior.Auto()` on its `AzureChatPromptExecutionSettings`.
5. Agent output must be pure JSON — no mixed prose. Define the exact output schema in the instruction string.

### Adding a New Plugin Tool

Add a method to the appropriate class in `plugins/`, decorated with:

```python
@kernel_function(name="tool_name", description="What this tool does.")
def tool_name(self, param: str) -> str: ...
```

Return type must be `str` (JSON-serialised). Use the `_cache` / `_load()` lazy-load
pattern established in all three plugin classes. Simulated implementations are
acceptable — note them in the docstring.

### Adding a New Database Operation

Add a method to `PocketBaseClient` in `database/pb_client.py`. Call
`self._require_connection()` at the top to guard against a disconnected client. Wrap
blocking SDK calls with `await asyncio.to_thread(...)`. Let SDK exceptions propagate
unless the operation is a best-effort fire-and-forget.

### Tenant Configuration (`config/ejemploinfo.json`)

This file is **live code**, loaded by all three plugins via `TENANT_CONFIG_PATH`.
Schema per tenant entry:

```
tenants.<tenant_id>
  empresa, sector, tono_comunicacion
  policies.escalation, policies.pii
  actions.<name> { enabled, risk, approval, required_params, constraints }
  kb[ { id, title, tags, content } ]
  api { base_url, auth, action_routes }
```

Set `api.base_url = "https://mock.api"` to enable mock mode in `ActionTools` without
making real HTTP requests.
