
import React from 'react';

const TextCard = ({ message }) => {
  const time = new Date(message.timestamp || message.created).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  
  return (
    <div className="flex justify-start mb-4 w-full">
      <div className="bg-white border border-gray-200 text-gray-800 rounded-2xl rounded-tl-sm px-4 py-3 w-full shadow-sm">
        <p className="text-sm">{message.contenido || message.respuesta_contenido?.text}</p>
        <span className="text-[10px] text-gray-400 block text-left mt-2">{time}</span>
      </div>
    </div>
  );
};

export default TextCard;
