
import React from 'react';
import {
  BrainCircuit,
  MessageSquare,
  Target,
  Package,
  Heart,
  AlertTriangle,
  ListChecks,
  Info,
} from 'lucide-react';

/**
 * Translates escalation_reason codes to human-readable Spanish labels.
 * Scalable — unknown codes fall through to a formatted version of the raw string.
 */
const ESCALATION_LABELS = {
  human_handoff: 'Derivado a humano',
  angry_user: 'Usuario enfadado',
  policy_requires_human: 'Política requiere humano',
  action_failed: 'Fallo en la acción',
  unknown_intent: 'Intención no identificada',
  needs_confirmation_or_2fa: 'Requiere confirmación / 2FA',
  routing_indeterminate: 'Enrutamiento indeterminado',
  max_iterations_exceeded: 'Máximo de intentos alcanzado',
  pipeline_error: 'Error del sistema',
  safety_concern: 'Contenido de seguridad',
};

/**
 * Returns a human-readable Spanish label for an escalation_reason string.
 */
const translateEscalation = (reason) => {
  if (!reason) return null;
  return ESCALATION_LABELS[reason] || reason.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

/**
 * Badge colors by escalation severity.
 */
const escalationColor = (reason) => {
  if (['angry_user', 'safety_concern'].includes(reason)) return 'bg-red-500/20 text-red-400';
  if (['pipeline_error', 'action_failed'].includes(reason)) return 'bg-orange-500/20 text-orange-400';
  return 'bg-[#3E3E42] text-[#AAAAAA]';
};

/**
 * A labeled field row used in the detail cards.
 */
const Field = ({ icon: Icon, label, children, className = '' }) => {
  if (!children) return null;
  return (
    <div className={`flex items-start gap-3 ${className}`}>
      {Icon && <Icon size={14} className="text-[#00A4EF] mt-0.5 flex-shrink-0" />}
      <div className="min-w-0">
        <span className="text-xs text-[#AAAAAA] font-medium block mb-0.5">{label}</span>
        <div className="text-sm text-white leading-relaxed">{children}</div>
      </div>
    </div>
  );
};

/**
 * AIContextBlock — shows the AI Summarizer's structured output in the
 * admin panel. Reads the enriched respuesta_contenido fields produced
 * by the Summarizer agent: resumen, intencion, parametros_recogidos,
 * estado_emocional, motivo_escalado, acciones_realizadas, datos_relevantes.
 *
 * Falls back gracefully to raw contextData if the Summarizer fields are absent
 * (e.g. for legacy records or non-escalated tickets).
 */
const AIContextBlock = ({ ticket }) => {
  if (!ticket) return null;

  // Parse respuesta_contenido (may be object or JSON string)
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

  const resumen = contextData.resumen || '';
  const intencion = contextData.intencion || '';
  const params = contextData.parametros_recogidos || {};
  const emocion = contextData.estado_emocional || '';
  const motivoEscalado = contextData.motivo_escalado || '';
  const acciones = contextData.acciones_realizadas || [];
  const datosRelevantes = contextData.datos_relevantes || {};
  const escalationReason = contextData.escalation_reason || '';
  const userMessage = ticket.contenido;

  // Check if we have Summarizer-enriched data
  const hasSummary = !!(resumen || intencion || motivoEscalado);

  // Legacy fallback: contexto bullet points (from old records)
  const legacyBullets = Array.isArray(contextData.contexto)
    ? contextData.contexto
    : typeof contextData.contexto === 'string' && contextData.contexto
    ? [contextData.contexto]
    : null;

  return (
    <div className="bg-[#252526] rounded-xl p-5 border border-[#00A4EF]/30 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4 pb-3 border-b border-[#3E3E42] flex-shrink-0">
        <BrainCircuit size={20} className="text-[#00A4EF]" />
        <h3 className="text-base font-semibold text-white">Contexto IA</h3>
        {escalationReason && (
          <span
            className={`ml-auto text-xs px-2 py-0.5 rounded-full font-medium ${escalationColor(escalationReason)}`}
          >
            {translateEscalation(escalationReason)}
          </span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {/* Resumen — the main summary paragraph */}
        {resumen && (
          <div className="bg-[#1E1E1E] rounded-lg p-3">
            <div className="flex items-center gap-2 mb-1.5">
              <BrainCircuit size={13} className="text-[#00A4EF]" />
              <span className="text-xs text-[#00A4EF] font-semibold uppercase tracking-wide">
                Resumen del caso
              </span>
            </div>
            <p className="text-sm text-white leading-relaxed">{resumen}</p>
          </div>
        )}

        {/* Último mensaje del usuario */}
        {userMessage && (
          <div className="bg-[#1E1E1E] rounded-lg p-3">
            <div className="flex items-center gap-2 mb-1.5">
              <MessageSquare size={13} className="text-[#AAAAAA]" />
              <span className="text-xs text-[#AAAAAA] font-medium">Último mensaje del usuario</span>
            </div>
            <p className="text-sm text-white leading-relaxed">{userMessage}</p>
          </div>
        )}

        {/* Structured fields grid */}
        {hasSummary && (
          <div className="bg-[#1E1E1E] rounded-lg p-3 space-y-3">
            {/* Intención */}
            <Field icon={Target} label="Intención detectada">
              {intencion}
            </Field>

            {/* Parámetros recogidos */}
            {Object.keys(params).length > 0 && (
              <Field icon={Package} label="Parámetros recogidos">
                <div className="flex flex-wrap gap-2 mt-1">
                  {Object.entries(params).map(([key, val]) => (
                    <span
                      key={key}
                      className="inline-flex items-center gap-1.5 bg-[#252526] text-xs px-2.5 py-1 rounded-md border border-[#3E3E42]"
                    >
                      <span className="text-[#AAAAAA]">{key}:</span>
                      <span className="text-white font-medium">{String(val)}</span>
                    </span>
                  ))}
                </div>
              </Field>
            )}

            {/* Estado emocional */}
            <Field icon={Heart} label="Estado emocional del usuario">
              {emocion}
            </Field>

            {/* Motivo de escalado */}
            {motivoEscalado && (
              <Field icon={AlertTriangle} label="Motivo de escalado">
                {motivoEscalado}
              </Field>
            )}
          </div>
        )}

        {/* Acciones realizadas por la IA */}
        {acciones.length > 0 && (
          <div className="bg-[#1E1E1E] rounded-lg p-3">
            <div className="flex items-center gap-2 mb-2">
              <ListChecks size={13} className="text-[#7FBA00]" />
              <span className="text-xs text-[#7FBA00] font-semibold uppercase tracking-wide">
                Acciones realizadas
              </span>
            </div>
            <ul className="space-y-1.5">
              {acciones.map((action, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-[#AAAAAA]">
                  <span className="text-[#7FBA00] mt-0.5 flex-shrink-0">✓</span>
                  <span className="leading-relaxed">{String(action)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Datos relevantes adicionales */}
        {Object.keys(datosRelevantes).length > 0 && (
          <div className="bg-[#1E1E1E] rounded-lg p-3">
            <div className="flex items-center gap-2 mb-2">
              <Info size={13} className="text-[#AAAAAA]" />
              <span className="text-xs text-[#AAAAAA] font-medium">Datos adicionales</span>
            </div>
            <div className="space-y-1.5">
              {Object.entries(datosRelevantes).map(([key, val]) => (
                <div key={key} className="flex items-start gap-2 text-sm">
                  <span className="text-[#AAAAAA] flex-shrink-0">{key}:</span>
                  <span className="text-white">{typeof val === 'object' ? JSON.stringify(val) : String(val)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Legacy fallback — old-style bullet points (for pre-Summarizer records) */}
        {!hasSummary && legacyBullets && legacyBullets.length > 0 && (
          <ul className="space-y-2">
            {legacyBullets.map((point, idx) => (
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
        )}

        {/* Absolutely no context available */}
        {!hasSummary && (!legacyBullets || legacyBullets.length === 0) && !userMessage && (
          <p className="text-sm text-[#AAAAAA] italic">
            Sin contexto adicional de la IA.
          </p>
        )}
      </div>
    </div>
  );
};

export default AIContextBlock;
