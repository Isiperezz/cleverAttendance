
import React from 'react';
import { BrainCircuit, MessageSquare } from 'lucide-react';

/**
 * AIContextBlock — shows the AI's structured escalation context in the
 * admin panel. Reads respuesta_contenido.contexto (array of bullet strings)
 * and also surfaces the raw user message (contenido) for quick review.
 */
const AIContextBlock = ({ ticket }) => {
  if (!ticket) return null;

  // respuesta_contenido may arrive as a parsed object or a JSON string
  let contextData = {};
  try {
    if (ticket.respuesta_contenido) {
      contextData =
        typeof ticket.respuesta_contenido === 'object'
          ? ticket.respuesta_contenido
          : JSON.parse(ticket.respuesta_contenido);
    }
  } catch {
    contextData = {};
  }

  // contexto[] — the bullet points built by the HumanHandoff agent
  const bulletPoints = Array.isArray(contextData.contexto)
    ? contextData.contexto
    : typeof contextData.contexto === 'string' && contextData.contexto
    ? [contextData.contexto]
    : null;

  const escalationReason = contextData.escalation_reason;
  const userMessage = ticket.contenido;

  return (
    <div className="bg-[#252526] rounded-xl p-5 border border-[#00A4EF]/30 flex flex-col h-full">
      <div className="flex items-center gap-3 mb-4 pb-3 border-b border-[#3E3E42]">
        <BrainCircuit size={20} className="text-[#00A4EF]" />
        <h3 className="text-base font-semibold text-white">Contexto IA</h3>
        {escalationReason && (
          <span className="ml-auto text-xs text-[#AAAAAA] bg-[#3E3E42] px-2 py-0.5 rounded-full">
            {escalationReason}
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto space-y-4">
        {/* Original user message */}
        {userMessage && (
          <div className="bg-[#1E1E1E] rounded-lg p-3">
            <div className="flex items-center gap-2 mb-1.5">
              <MessageSquare size={13} className="text-[#AAAAAA]" />
              <span className="text-xs text-[#AAAAAA] font-medium">Mensaje del usuario</span>
            </div>
            <p className="text-sm text-white leading-relaxed">{userMessage}</p>
          </div>
        )}

        {/* AI context bullets */}
        {bulletPoints && bulletPoints.length > 0 ? (
          <ul className="space-y-2">
            {bulletPoints.map((point, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-[#AAAAAA]">
                <span className="text-[#00A4EF] mt-1 flex-shrink-0">•</span>
                <span className="leading-relaxed">
                  {typeof point === 'object' && point !== null
                    ? point.label
                      ? `${point.label}: ${point.value}`
                      : JSON.stringify(point)
                    : String(point)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[#AAAAAA] italic">
            Sin contexto adicional de la IA.
          </p>
        )}
      </div>
    </div>
  );
};

export default AIContextBlock;
