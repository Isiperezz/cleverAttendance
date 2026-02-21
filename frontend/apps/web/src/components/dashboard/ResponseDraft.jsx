
import React from 'react';
import { MessageSquare } from 'lucide-react';

const ResponseDraft = ({ draft, setDraft }) => {
  return (
    <div className="bg-[#252526] rounded-xl p-5 flex flex-col h-full">
      <div className="flex items-center gap-3 mb-4">
        <MessageSquare size={20} className="text-white" />
        <h3 className="text-base font-semibold text-white">Borrador de Respuesta</h3>
      </div>
      
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Escribe tu respuesta aquí..."
        className="flex-1 w-full bg-[#181818] text-white text-sm p-4 rounded-lg border-b-2 border-transparent focus:border-[#00A4EF] focus:outline-none resize-none transition-colors placeholder-[#AAAAAA]"
        style={{ minHeight: '200px' }}
      />
    </div>
  );
};

export default ResponseDraft;
