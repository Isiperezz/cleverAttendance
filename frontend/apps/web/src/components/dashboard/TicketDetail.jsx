
import React, { useEffect } from 'react';
import AIContextBlock from './AIContextBlock.jsx';
import ResponseDraft from './ResponseDraft.jsx';
import QuickActions from './QuickActions.jsx';

/**
 * TicketDetail — three-panel layout for a selected ticket.
 *
 * Props:
 *   ticket    — the currently selected mensajes_entrantes record (or null)
 *   draft     — current draft text (owned by HermesDashboard)
 *   setDraft  — setter for draft text
 */
const TicketDetail = ({ ticket, draft, setDraft }) => {
  // When the selected ticket changes, pre-populate the draft with any
  // previously saved nota_humano value (persisted by Guardar Borrador).
  useEffect(() => {
    setDraft(ticket?.nota_humano || '');
  }, [ticket?.id, setDraft]);

  if (!ticket) {
    return (
      <div className="col-span-3 bg-[#252526] rounded-xl flex items-center justify-center h-full min-h-[400px]">
        <div className="text-center text-[#AAAAAA]">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#3E3E42] flex items-center justify-center">
            <span className="text-2xl">👈</span>
          </div>
          <p className="text-lg font-medium text-white mb-2">Ningún ticket seleccionado</p>
          <p className="text-sm">Selecciona un ticket de la cola para ver los detalles</p>
        </div>
      </div>
    );
  }

  return (
    <div className="col-span-3 grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
      {/* Center Column (50% of total, 2/3 of this grid) */}
      <div className="col-span-1 lg:col-span-2 flex flex-col gap-6 h-full">
        <div className="flex-1 min-h-[250px]">
          <AIContextBlock ticket={ticket} />
        </div>
        <div className="flex-1 min-h-[300px]">
          <ResponseDraft draft={draft} setDraft={setDraft} />
        </div>
      </div>

      {/* Right Column (25% of total, 1/3 of this grid) */}
      <div className="col-span-1 h-full">
        <QuickActions ticket={ticket} draft={draft} />
      </div>
    </div>
  );
};

export default TicketDetail;
