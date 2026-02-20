# AGENTS.md — Hermes OS

Guidelines for agentic coding agents working in this repository.

---

## Project Overview

**Hermes OS** is a Python 3.13 multi-agent AI backend for B2B customer support.
It orchestrates four specialized `ChatCompletionAgent` instances (Recepcionista,
Investigador, Supervisor, Resumidor) via Microsoft Semantic Kernel, backed by
Azure OpenAI. PocketBase is used as the database layer.

The codebase is entirely in **Spanish** — all identifiers, docstrings, comments,
and user-facing strings must be written in Spanish.

---

## Repository Layout

```
main.py                    # Entry point — orchestration flow
requirements.txt           # Python dependencies
.env.example               # Environment variable template
agents/
  factory.py               # crear_agentes(), _crear_kernel() — agent/kernel factory
plugins/
  ecommerce_plugin.py      # Semantic Kernel tools (@kernel_function)
database/
  pb_client.py             # PocketBaseClient wrapper
config/
  config_ecommerce.json    # Domain config: empresa, politicas_negocio, intenciones_usuario
```

---

## Setup

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env               # Fill in real credentials
```

---

## Running the Project

```bash
python main.py
```

No build step is required. The project is pure Python with no compilation.

---

## Environment Variables

All secrets are read from `.env` via `python-dotenv`. Required variables:

| Variable                    | Description                          |
|-----------------------------|--------------------------------------|
| `AZURE_OPENAI_ENDPOINT`     | Azure OpenAI resource endpoint URL   |
| `AZURE_OPENAI_API_KEY`      | Azure OpenAI API key                 |
| `AZURE_OPENAI_DEPLOYMENT`   | Model deployment name                |
| `AZURE_OPENAI_API_VERSION`  | API version string (e.g. 2024-02-01) |
| `POCKETBASE_URL`            | PocketBase instance base URL         |

Always use `os.getenv("VAR_NAME", "")` — never hard-code credentials.

---

## Linting and Formatting

No linter or formatter is currently configured. The recommended tools for this
stack are:

```bash
# Install dev tools (not yet in requirements.txt)
pip install ruff mypy pytest

# Lint and format
ruff check .
ruff format .

# Type checking
mypy .
```

Follow PEP 8 manually until a linter is added: 4-space indentation, 88-char
line limit, blank lines between top-level definitions.

---

## Testing

No tests currently exist. When adding tests, place them in a `tests/` directory
following pytest conventions.

```bash
# Run all tests
pytest

# Run a single test file
pytest tests/test_factory.py -v

# Run a single test function
pytest tests/test_factory.py::test_crear_agentes_returns_four -v

# Run with output captured (useful for async tests)
pytest -s tests/test_factory.py -v
```

Use `pytest-asyncio` for testing `async` functions.

---

## Code Style Guidelines

### Imports

- Always place `from __future__ import annotations` as the **first import** in
  every non-empty module. This enables PEP 563 postponed annotation evaluation.
- Order: standard library → third-party → local (PEP 8). Separate groups with a
  blank line.
- Use absolute import paths for internal modules:
  `from agents.factory import crear_agentes` (not relative `from .factory`).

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

### Naming Conventions

| Construct            | Convention        | Example                 |
|----------------------|-------------------|-------------------------|
| Functions/variables  | `snake_case`      | `cargar_configuracion`  |
| Private helpers      | `_snake_case`     | `_crear_kernel`         |
| Classes              | `PascalCase`      | `PocketBaseClient`      |
| Constants / env vars | `SCREAMING_SNAKE` | `AZURE_OPENAI_ENDPOINT` |
| Agent names (string) | `PascalCase`      | `"Recepcionista"`       |

All names must be in **Spanish**.

### Type Annotations

- Annotate **all** function parameters and return types.
- Use `typing` module types (`Dict`, `Tuple`, `Optional`, `Any`) — not
  `dict[...]` or `X | Y` union syntax.
- Return `None` explicitly: `def connect(self) -> None:`.

```python
def resolver_mensaje(
    self, mensaje_id: str, respuesta_contenido: str, tipo_respuesta: str
) -> Dict[str, Any]:
```

### Docstrings

- Every module, class, and public function must have a docstring.
- Use **Google style**: one-sentence summary, then `Args:` / `Returns:` sections
  for non-trivial functions.
- Module-level docstrings are single-line where possible.

```python
"""Factoría de agentes para Hermes OS usando Semantic Kernel."""

def crear_agentes(config: Dict[str, Any], azure_openai: Dict[str, str]) -> Tuple[...]:
    """Crea los agentes del sistema usando la configuración del JSON.

    Args:
        config: Diccionario con configuración del dominio.
        azure_openai: Credenciales y parámetros de Azure OpenAI.

    Returns:
        Tupla con: (recepcionista, investigador, supervisor, resumidor)
    """
```

### Error Handling

- Broad `except Exception as exc:` blocks are acceptable in a hackathon context.
- Always preserve exception chains with `raise ... from exc`.
- Log warnings with `print(f"[WARN] ...")` and info with `print(f"[INFO] ...")`.
- Guard optional library imports at module level:
  ```python
  try:
      from pocketbase import PocketBase
  except Exception:
      PocketBase = None  # type: ignore
  ```
- Mark intentional hackathon shortcuts with an inline comment:
  `# En hackathon: seguimos en modo simulación si falla la conexión`

### Async

- The entry point `main()` is `async def`, run via `asyncio.run(main())`.
- Use `async for` for streaming Semantic Kernel agent responses.
- Do not mix sync blocking calls inside async functions.

### Keyword-Only Arguments

Use `*,` to enforce keyword-only arguments in factory/helper functions with
multiple parameters of the same type:

```python
def _crear_kernel(*, service_id: str, deployment: str, endpoint: str, ...) -> Kernel:
```

---

## Architecture Guidelines

### Adding a New Agent

1. Define the agent's `ChatCompletionAgent` in `agents/factory.py`.
2. Decide if it needs tool-calling; if so, create a dedicated kernel with
   `incluir_plugin=True` and configure `FunctionChoiceBehavior.Auto()`.
3. Add it to the return tuple of `crear_agentes()` and update the caller in
   `main.py`.
4. Add its role and instructions to `config/config_ecommerce.json` if it
   requires domain-specific policy or intent data.

### Adding a New Tool (Plugin Function)

1. Add a method to `EcommercePlugin` in `plugins/ecommerce_plugin.py`.
2. Decorate it with `@kernel_function(name="...", description="...")`.
3. Annotate parameters and return type. Return a `Dict[str, str]` for structured
   results.
4. Simulated/dummy implementations are acceptable; note them in the docstring.

### Adding a New Database Operation

1. Add a method to `PocketBaseClient` in `database/pb_client.py`.
2. Guard against `self.client is None` and raise `RuntimeError` if not connected.
3. Let PocketBase SDK exceptions propagate; do not swallow them silently.
