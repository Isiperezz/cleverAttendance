
export const mockChatData = [
  {
    id: 'mock1',
    contenido: 'Hola, ¿dónde está mi pedido?',
    estado: 'enviado',
    isUser: true,
    timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
  },
  {
    id: 'mock2',
    contenido: '¡Hola! Déjame revisar el estado de tu pedido.',
    estado: 'entregado',
    tipo_respuesta: 'texto',
    isUser: false,
    timestamp: new Date(Date.now() - 1000 * 60 * 4).toISOString(),
  },
  {
    id: 'mock3',
    contenido: '',
    estado: 'entregado',
    tipo_respuesta: 'tarjeta_estado_pedido',
    respuesta_contenido: {
      orderNumber: '12345',
      status: 'Enviado',
      step: 3,
      estimatedDelivery: 'Mañana, 14:00 - 18:00'
    },
    isUser: false,
    timestamp: new Date(Date.now() - 1000 * 60 * 3).toISOString(),
  },
  {
    id: 'mock4',
    contenido: 'Quiero cancelar el pedido #99999',
    estado: 'enviado',
    isUser: true,
    timestamp: new Date(Date.now() - 1000 * 60 * 2).toISOString(),
  },
  {
    id: 'mock5',
    contenido: '',
    estado: 'entregado',
    tipo_respuesta: 'tarjeta_cancelacion',
    respuesta_contenido: {
      orderNumber: '99999',
      reason: 'Solicitud del cliente antes del envío',
    },
    isUser: false,
    timestamp: new Date(Date.now() - 1000 * 60 * 1).toISOString(),
  }
];
