
import React from 'react';
import TextCard from './TextCard.jsx';
import OrderStatusCard from './OrderStatusCard.jsx';
import CancellationCard from './CancellationCard.jsx';

const CardRenderer = ({ message }) => {
  const type = message.tipo_respuesta || 'texto';
  const data = message.respuesta_contenido || {};

  switch (type) {
    case 'tarjeta_estado_pedido':
      return <OrderStatusCard data={data} />;
    case 'tarjeta_cancelacion':
      return <CancellationCard data={data} />;
    case 'texto':
    default:
      return <TextCard message={message} />;
  }
};

export default CardRenderer;
