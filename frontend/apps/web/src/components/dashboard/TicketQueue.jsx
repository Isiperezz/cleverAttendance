
import React from 'react';
import { Clock, AlertCircle } from 'lucide-react';

const TicketQueue = ({ tickets, selectedTicketId, onSelectTicket, isLoading }) => {
  if (isLoading) {
    return (
      <div className="bg-[#252526] rounded-xl p-4 h-full flex flex-col">
        <h2 className="text-lg font-semibold text-white mb-4 px-2">Cola de Tickets</h2>
        <div className="flex-1 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-[#00A4EF] border-t-transparent rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#252526] rounded-xl p-4 h-full flex flex-col max-h-[calc(100vh-120px)]">
      <div className="flex items-center justify-between mb-4 px-2">
        <h2 className="text-lg font-semibold text-white">Cola de Tickets</h2>
        <span className="bg-[#3E3E42] text-white text-xs px-2 py-1 rounded-full font-medium">
          {tickets.length}
        </span>
      </div>
      
      <div className="flex-1 overflow-y-auto pr-2 space-y-2 custom-scrollbar">
        {tickets.length === 0 ? (
          <div className="text-center text-[#AAAAAA] py-8 text-sm">
            No hay tickets pendientes.
          </div>
        ) : (
          tickets.map((ticket) => {
            const isSelected = ticket.id === selectedTicketId;
            // Simulate urgency based on content length or random for demo purposes
            const isUrgent = ticket.contenido?.length > 100;
            
            return (
              <button
                key={ticket.id}
                onClick={() => onSelectTicket(ticket)}
                className={`w-full text-left p-4 rounded-xl transition-all duration-200 border ${
                  isSelected 
                    ? 'bg-[#3E3E42] border-[#00A4EF]' 
                    : 'bg-[#181818] border-transparent hover:bg-[#3E3E42]/50 hover:border-[#3E3E42]'
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <span className="text-xs font-mono text-[#AAAAAA]">#{ticket.id.slice(0, 8)}</span>
                  <div className={`w-2.5 h-2.5 rounded-full ${isUrgent ? 'bg-[#F25022]' : 'bg-[#FFB900]'}`} />
                </div>
                <p className="text-sm text-white line-clamp-2 leading-relaxed">
                  {ticket.contenido || 'Sin contenido'}
                </p>
                <div className="flex items-center gap-2 mt-3 text-xs text-[#AAAAAA]">
                  <Clock size={12} />
                  <span>{new Date(ticket.created).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export default TicketQueue;
