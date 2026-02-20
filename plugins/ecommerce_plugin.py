"""Plugin de Semantic Kernel para operaciones e-commerce (simuladas)."""

from __future__ import annotations

from typing import Dict

from semantic_kernel.functions import kernel_function


class EcommercePlugin:
    """Plugin con funciones dummy para el hackathon."""

    @kernel_function(name="consultar_estado_envio", description="Consulta estado de envio")
    def consultar_estado_envio(self, id_pedido: str) -> Dict[str, str]:
        """Devuelve un estado de envio simulado."""
        return {
            "id_pedido": id_pedido,
            "estado_envio": "en_transito",
            "ultima_actualizacion": "2026-02-20",
        }

    @kernel_function(name="consultar_factura", description="Consulta factura")
    def consultar_factura(self, id_factura: str) -> Dict[str, str]:
        """Devuelve una factura simulada."""
        return {
            "id_factura": id_factura,
            "estado": "pagada",
            "moneda": "USD",
            "monto": "1200.00",
        }
