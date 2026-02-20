# AGENTS.md — Hermes OS

Guidelines for agentic coding agents working in this repository.

---

## Project Overview

**Hermes OS** is a Python 3.13 multi-agent AI backend for B2B customer support.
It orchestrates four `ChatCompletionAgent` instances (Recepcionista, Investigador,
Supervisor, Resumidor) via Microsoft Semantic Kernel, backed by Azure OpenAI.
PocketBase is the database layer.

The codebase is entirely in **Spanish** — all identifiers, docstrings, comments,
and user-facing strings must be written in Spanish.

---

## Repository Layout

```
main.py                          # Entry point — orchestration flow
requirements.txt                 # Python dependencies (no build step needed)
agents/
  factory.py                     # crear_agentes(), _crear_kernel()
  recepcionista.py               # Alternative Recepcionista implementation (not used by main.py)
plugins/
  ecommerce_plugin.py            # Semantic Kernel tools (@kernel_function)
database/
  pb_client.py                   # PocketBaseClient wrapper
config/
  config_ecommerce.json          # Domain config: empresa, politicas_negocio, intenciones_usuario
ejemploinfo.json                 # Design-reference schema (multi-tenant prototype, not consumed by code)
prueba_agente_recepcionista.py   # Manual test harness for agents/recepcionista.py
```

---

## Setup

```bash
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env .env.bak                  # Back up .env before editing — no .env.example exists
```

---

## Running the Project

```bash
python main.py
```

Manual interactive test for the Recepcionista agent:

```bash
python prueba_agente_recepcionista.py
```

Note: `prueba_agente_recepcionista.py` reads `AZURE_OPENAI_DEPLOYMENT_NAME`
(not `AZURE_OPENAI_DEPLOYMENT` as `main.py` does). Both must be set if running both.

---

## Environment Variables

All secrets are read from `.env` via `python-dotenv`. Use `os.getenv("VAR", "")` — never hard-code credentials.

| Variable                    | Description                          | Used by                    |
|-----------------------------|--------------------------------------|----------------------------|
| `AZURE_OPENAI_ENDPOINT`     | Azure OpenAI resource endpoint URL   | main.py, factory.py        |
| `AZURE_OPENAI_API_KEY`      | Azure OpenAI API key                 | main.py, factory.py        |
| `AZURE_OPENAI_DEPLOYMENT`   | Model deployment name                | main.py, factory.py        |
| `AZURE_OPENAI_API_VERSION`  | API version (e.g. `2024-02-01`)      | main.py, factory.py        |
| `POCKETBASE_URL`            | PocketBase instance base URL         | main.py                    |
| `AZURE_OPENAI_DEPLOYMENT_NAME` | Deployment name (alt spelling)    | prueba_agente_recepcionista.py |

---

## Linting, Formatting, and Type Checking

No linter is configured yet. Recommended tools:

```bash
pip install ruff mypy pytest pytest-asyncio

ruff check .          # lint
ruff format .         # format (88-char line limit)
mypy .                # type checking
```

Follow PEP 8 manually until a linter is added: 4-space indentation, 88-char line limit,
one blank line between methods, two blank lines between top-level definitions.

---

## Testing

No formal test suite exists. `prueba_agente_recepcionista.py` is the only manual harness.
When adding tests, use `tests/` following pytest conventions:

```bash
pytest                                                        # all tests
pytest tests/test_factory.py -v                              # single file
pytest tests/test_factory.py::test_crear_agentes_returns_four -v  # single test
pytest -s tests/test_factory.py -v                           # with stdout
```

Use `pytest-asyncio` for `async` test functions.

---

## Code Style

### Imports

- First line of every non-empty module: `from __future__ import annotations` (PEP 563).
- Order: stdlib → third-party → local, each group separated by a blank line.
- Use absolute paths for internal imports: `from agents.factory import crear_agentes`.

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

| Construct            | Convention        | Example                  |
|----------------------|-------------------|--------------------------|
| Functions/variables  | `snake_case`      | `cargar_configuracion`   |
| Private helpers      | `_snake_case`     | `_crear_kernel`          |
| Classes              | `PascalCase`      | `PocketBaseClient`       |
| Constants / env vars | `SCREAMING_SNAKE` | `AZURE_OPENAI_ENDPOINT`  |
| Agent name strings   | `PascalCase`      | `"Recepcionista"`        |

All names must be in **Spanish**.

### Type Annotations

- Annotate all function parameters and return types.
- Use `typing` module types (`Dict`, `Tuple`, `Optional`, `Any`) — not `dict[...]` or `X | Y`.
- Always declare `-> None` explicitly on functions that return nothing.
- Enforce keyword-only args with `*,` in factory/helper functions:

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
- Guard optional imports at module level; mark fallback with `# type: ignore`.
- Tag hackathon shortcuts: `# En hackathon: seguimos en modo simulación si falla la conexión`

### Async

- `main()` is `async def`, invoked via `asyncio.run(main())`.
- Use `async for` for Semantic Kernel streaming responses.
- Do not call sync-blocking functions from inside async functions.

---

## Architecture Guidelines

**New agent:** add `ChatCompletionAgent` in `agents/factory.py`; if it needs tool-calling
create a dedicated kernel with `incluir_plugin=True` and `FunctionChoiceBehavior.Auto()`;
add it to the `crear_agentes()` return tuple and update `main.py`.

**New plugin function:** add a method to `EcommercePlugin` in `plugins/ecommerce_plugin.py`
decorated with `@kernel_function(name=..., description=...)`; return `Dict[str, str]`.
Simulated implementations are fine — note them in the docstring.

**New database operation:** add a method to `PocketBaseClient` in `database/pb_client.py`;
guard with `if self.client is None: raise RuntimeError(...)`; let SDK exceptions propagate.
