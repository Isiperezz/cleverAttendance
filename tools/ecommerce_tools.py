"""Herramientas dummy para el dominio e-commerce."""

from __future__ import annotations

from typing import Dict


def consultar_estado_envio(id_pedido: str) -> Dict[str, str]:
    """Devuelve un estado de envío simulado."""
    # En el hackathon se conectaría a un sistema real.
    return {
        "id_pedido": id_pedido,
        "estado_envio": "en_transito",
        "ultima_actualizacion": "2026-02-20",
    }


def consultar_factura(id_factura: str) -> Dict[str, str]:
    """Devuelve una factura simulada."""
    return {
        "id_factura": id_factura,
        "estado": "pagada",
        "moneda": "USD",
        "monto": "1200.00",
    }
