
export const mockSmartHubData = [
  {
    id: 'mock_status_1',
    tipo_respuesta: 'status_card',
    respuesta_contenido: {
      title: 'Estado de tu Pedido #88291',
      status: 'En tránsito',
      step: 3,
      steps: ['Confirmado', 'Preparando', 'Enviado', 'Entregado'],
      detail: 'Tu paquete está en camino y llegará hoy antes de las 20:00 hrs.'
    }
  },
  {
    id: 'mock_action_1',
    tipo_respuesta: 'action_card',
    respuesta_contenido: {
      icon: 'alert',
      title: 'Actualización de Seguridad Requerida',
      summary: 'Hemos detectado un inicio de sesión inusual. Por favor, verifica tu identidad para continuar usando tu cuenta de forma segura.',
      buttons: [
        { label: 'Verificar ahora', action: 'verify', primary: true },
        { label: 'Fui yo, ignorar', action: 'ignore', primary: false }
      ]
    }
  },
  {
    id: 'mock_info_1',
    tipo_respuesta: 'info_card',
    respuesta_contenido: {
      title: 'Detalles de tu Suscripción',
      items: [
        { label: 'Plan Actual', value: 'Premium Anual' },
        { label: 'Próximo Cobro', value: '15 de Marzo, 2026' },
        { label: 'Método de Pago', value: 'Visa terminada en 4242' },
        { label: 'Estado', value: 'Activo' }
      ]
    }
  }
];
