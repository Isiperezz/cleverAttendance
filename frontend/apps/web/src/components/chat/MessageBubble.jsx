
import React from 'react';

const MessageBubble = ({ message }) => {
  const time = new Date(message.timestamp || message.created).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  
  return (
    <div className="flex justify-end mb-4">
      <div className="bg-gray-100 text-gray-800 rounded-2xl rounded-tr-sm px-4 py-2 max-w-[80%] shadow-sm">
        <p className="text-sm">{message.contenido}</p>
        <span className="text-[10px] text-gray-400 block text-right mt-1">{time}</span>
      </div>
    </div>
  );
};

export default MessageBubble;
