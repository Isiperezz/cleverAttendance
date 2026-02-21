
import React, { useEffect } from 'react';
import AIContextBlock from './AIContextBlock.jsx';
import ResponseDraft from './ResponseDraft.jsx';
import QuickActions from './QuickActions.jsx';

/**
 * TicketDetail — three-panel layout for a selected ticket.
 *
 * The entire component is constrained to the viewport height so that
 * ResponseDraft and QuickActions never overflow below the screen.
 *
 * Props:
 *   ticket       — the currently selected mensajes_entrantes record (or null)
 *   draft        — current draft text (owned by HermesDashboard)
 *   setDraft     — setter for draft text
 *   tenantConfig — parsed JSON content of the ticket's tenant config (or null)
 */
const TicketDetail = ({ ticket, draft, setDraft, tenantConfig }) => {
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
    <div className="col-span-3 grid grid-cols-1 lg:grid-cols-3 gap-4 h-full overflow-hidden">
      {/* Left 2/3 — AI context + response draft, stacked with fixed proportions */}
      <div className="col-span-1 lg:col-span-2 flex flex-col gap-4 min-h-0 overflow-hidden">
        {/* AI Context — takes up to 55% of available space, scrolls internally */}
        <div className="flex-[55] min-h-0 overflow-hidden">
          <AIContextBlock ticket={ticket} />
        </div>
        {/* Response Draft — takes up to 45% of available space */}
        <div className="flex-[45] min-h-0 overflow-hidden">
          <ResponseDraft draft={draft} setDraft={setDraft} ticket={ticket} />
        </div>
      </div>

      {/* Right 1/3 — Quick Actions */}
      <div className="col-span-1 min-h-0 overflow-hidden">
        <QuickActions ticket={ticket} draft={draft} tenantConfig={tenantConfig} />
      </div>
    </div>
  );
};

export default TicketDetail;
