
import React from 'react';
import StatusCard from './StatusCard.jsx';
import ActionCard from './ActionCard.jsx';
import InfoCard from './InfoCard.jsx';
import ThinkingIndicator from './ThinkingIndicator.jsx';

const CardRenderer = ({ message }) => {
  if (!message) return null;
  
  if (message.estado === 'pendiente') {
    return <ThinkingIndicator />;
  }

  const type = message.tipo_respuesta;
  const data = message.respuesta_contenido || {};

  switch (type) {
    case 'status_card':
      return <StatusCard data={data} />;
    case 'action_card':
      return <ActionCard data={data} />;
    case 'info_card':
      return <InfoCard data={data} />;
    default:
      return (
        <div className="w-full max-w-[600px] mx-auto bg-secondary-bg border border-border-subtle rounded-2xl p-6 animate-fade-in-up my-8 shadow-xl flex items-start gap-4">
          <div className="w-2.5 h-2.5 rounded-full bg-text-secondary mt-2 flex-shrink-0"></div>
          <p className="text-text-primary text-sm leading-relaxed">{message.contenido || data.text || 'Respuesta recibida.'}</p>
        </div>
      );
  }
};

export default CardRenderer;
