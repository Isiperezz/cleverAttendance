
import React, { useState } from 'react';
import { Check, RefreshCw, X, Save, Loader2, Play, ChevronDown, ChevronUp, Zap } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useToast } from '@/components/ui/use-toast';

/**
 * QuickActions — admin panel action buttons wired to PocketBase.
 *
 * Props:
 *   ticket       — the currently selected mensajes_entrantes record
 *   draft        — the human agent's typed response text from ResponseDraft
 *   tenantConfig — parsed JSON config for the ticket's company (or null)
 */
const QuickActions = ({ ticket, draft, tenantConfig }) => {
  const { toast } = useToast();
  const [loadingAction, setLoadingAction] = useState(null);
  const [expandedAction, setExpandedAction] = useState(null);
  const [actionParams, setActionParams] = useState({});

  const run = async (actionKey, fn) => {
    if (!ticket || loadingAction) return;
    setLoadingAction(actionKey);
    try {
      await fn();
    } catch (err) {
      console.error(`QuickAction ${actionKey} failed:`, err);
      toast({
        title: 'Error',
        description: `No se pudo ejecutar la accion: ${err?.message || actionKey}`,
        variant: 'destructive',
      });
    } finally {
      setLoadingAction(null);
    }
  };

  // ------------------------------------------------------------------
  // Aprobar Resolucion
  // ------------------------------------------------------------------
  const handleApprove = () =>
    run('approve', async () => {
      if (!draft.trim()) {
        toast({
          title: 'Borrador vacio',
          description: 'Escribe una respuesta en el borrador antes de aprobar.',
          variant: 'destructive',
        });
        return;
      }

      await pb.collection('mensajes_entrantes').create(
        {
          contenido: draft.trim(),
          estado: 'resolucion_final',
          conversation_id: ticket.conversation_id || '',
          role: 'agent',
          tipo_respuesta: 'texto',
          respuesta_contenido: JSON.stringify({ mensaje: draft.trim() }),
          timestamp: new Date().toISOString(),
        },
        { $autoCancel: false }
      );

      await pb.collection('mensajes_entrantes').update(ticket.id, {
        estado: 'resuelto',
        nota_humano: draft.trim(),
      });

      await pb.collection('mensajes_entrantes').delete(ticket.id);

      toast({
        title: 'Ticket aprobado',
        description: 'La respuesta final ha sido enviada al usuario y el ticket eliminado.',
      });
    });

  // ------------------------------------------------------------------
  // Devolver a la IA
  // ------------------------------------------------------------------
  const handleReturnToAI = () =>
    run('returnAI', async () => {
      await pb.collection('mensajes_entrantes').update(ticket.id, {
        estado: 'pendiente',
        respuesta_contenido: null,
      });
      toast({
        title: 'Reenviado a la IA',
        description: 'El ticket ha sido devuelto a la cola de procesamiento.',
      });
    });

  // ------------------------------------------------------------------
  // Rechazar
  // ------------------------------------------------------------------
  const handleReject = () =>
    run('reject', async () => {
      const rejectionPayload = JSON.stringify({
        mensaje:
          draft.trim() ||
          'Lo sentimos, no hemos podido procesar tu solicitud en este momento. Por favor, contactanos directamente.',
      });

      await pb.collection('mensajes_entrantes').update(ticket.id, {
        estado: 'rechazado',
        respuesta_contenido: rejectionPayload,
        nota_humano: draft.trim() || null,
      });

      toast({
        title: 'Ticket rechazado',
        description: 'El usuario ha sido notificado.',
      });
    });

  // ------------------------------------------------------------------
  // Guardar Borrador
  // ------------------------------------------------------------------
  const handleSaveDraft = () =>
    run('draft', async () => {
      await pb.collection('mensajes_entrantes').update(ticket.id, {
        nota_humano: draft.trim(),
      });
      toast({
        title: 'Borrador guardado',
        description: 'El borrador ha sido guardado correctamente.',
      });
    });

  // ------------------------------------------------------------------
  // Execute a company-specific action (from config JSON)
  // ------------------------------------------------------------------
  const handleExecuteCompanyAction = (actionName, actionSpec) =>
    run(`company_${actionName}`, async () => {
      const params = actionParams[actionName] || {};

      // Validate required params
      const missing = (actionSpec.required_params || []).filter(
        (p) => !params[p] || params[p].trim() === ''
      );
      if (missing.length > 0) {
        toast({
          title: 'Parametros faltantes',
          description: `Faltan: ${missing.join(', ')}`,
          variant: 'destructive',
        });
        return;
      }

      // Build the action execution message for the conversation
      const actionMessage = `Accion ejecutada manualmente por agente humano: ${actionName}\nParametros: ${JSON.stringify(params, null, 2)}\nResultado: Accion completada exitosamente (modo simulacion).`;

      // Create a resolution record in the user's conversation
      await pb.collection('mensajes_entrantes').create(
        {
          contenido: actionMessage,
          estado: 'resolucion_final',
          conversation_id: ticket.conversation_id || '',
          role: 'agent',
          tipo_respuesta: 'texto',
          respuesta_contenido: JSON.stringify({
            mensaje: `Tu solicitud de "${formatActionName(actionName)}" ha sido procesada por nuestro equipo. ${draft.trim() ? draft.trim() : 'Gracias por tu paciencia.'}`,
            action_executed: true,
            action_name: actionName,
            action_params: params,
          }),
          timestamp: new Date().toISOString(),
        },
        { $autoCancel: false }
      );

      // Mark original ticket as resolved and remove from queue
      await pb.collection('mensajes_entrantes').update(ticket.id, {
        estado: 'resuelto',
        nota_humano: `Accion ejecutada: ${actionName} con params: ${JSON.stringify(params)}`,
      });

      await pb.collection('mensajes_entrantes').delete(ticket.id);

      // Reset the form
      setExpandedAction(null);
      setActionParams((prev) => ({ ...prev, [actionName]: {} }));

      toast({
        title: 'Accion ejecutada',
        description: `"${formatActionName(actionName)}" completada y ticket resuelto.`,
      });
    });

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------

  const formatActionName = (name) =>
    name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const getRiskColor = (risk) => {
    switch (risk) {
      case 'low': return 'text-[#7FBA00]';
      case 'medium': return 'text-[#FFB900]';
      case 'high': return 'text-[#F25022]';
      default: return 'text-[#AAAAAA]';
    }
  };

  const getRiskBg = (risk) => {
    switch (risk) {
      case 'low': return 'bg-[#7FBA00]/10 border-[#7FBA00]/30';
      case 'medium': return 'bg-[#FFB900]/10 border-[#FFB900]/30';
      case 'high': return 'bg-[#F25022]/10 border-[#F25022]/30';
      default: return 'bg-[#3E3E42]/50 border-[#3E3E42]';
    }
  };

  const getApprovalLabel = (approval) => {
    switch (approval) {
      case 'auto': return 'Auto';
      case 'confirm': return 'Confirmar';
      case '2fa': return '2FA';
      case 'human': return 'Humano';
      default: return approval;
    }
  };

  const btn =
    'w-full flex items-center justify-center gap-2 p-3 rounded-lg font-medium transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed text-sm';

  const isLoading = (key) => loadingAction === key;
  const Icon = ({ actionKey, icon: Ic }) =>
    isLoading(actionKey) ? <Loader2 size={16} className="animate-spin" /> : <Ic size={16} />;

  // Extract company actions from tenant config
  const companyActions = tenantConfig?.actions || {};
  const companyName = tenantConfig?.empresa || '';
  const hasCompanyActions = Object.keys(companyActions).length > 0;

  return (
    <div className="bg-[#252526] rounded-xl p-4 h-full flex flex-col overflow-hidden">
      <h3 className="text-base font-semibold text-white mb-3 flex-shrink-0">Acciones Rapidas</h3>

      <div className="flex-1 overflow-y-auto min-h-0 space-y-2">
        {/* ── Admin Actions ───────────────────────────────────── */}
        <button
          onClick={handleApprove}
          disabled={!ticket || !!loadingAction}
          className={`${btn} bg-[#00A4EF] hover:bg-[#008AC9] text-white`}
        >
          <Icon actionKey="approve" icon={Check} />
          Aprobar Resolucion
        </button>

        <button
          onClick={handleReturnToAI}
          disabled={!ticket || !!loadingAction}
          className={`${btn} bg-[#3E3E42] hover:bg-[#4E4E52] text-white`}
        >
          <Icon actionKey="returnAI" icon={RefreshCw} />
          Devolver a la IA
        </button>

        <button
          onClick={handleReject}
          disabled={!ticket || !!loadingAction}
          className={`${btn} bg-[#F25022] hover:bg-[#D8461E] text-white`}
        >
          <Icon actionKey="reject" icon={X} />
          Rechazar
        </button>

        <button
          onClick={handleSaveDraft}
          disabled={!ticket || !draft.trim() || !!loadingAction}
          className={`${btn} bg-transparent border border-[#00A4EF] text-[#00A4EF] hover:bg-[#00A4EF]/10`}
        >
          <Icon actionKey="draft" icon={Save} />
          Guardar Borrador
        </button>

        {/* ── Company Actions (dynamic from config) ───────────── */}
        {hasCompanyActions && (
          <>
            <div className="border-t border-[#3E3E42] my-3" />
            <div className="flex items-center gap-2 mb-2">
              <Zap size={14} className="text-[#FFB900]" />
              <h4 className="text-xs font-semibold text-[#AAAAAA] uppercase tracking-wider">
                Acciones de {companyName || 'Empresa'}
              </h4>
            </div>

            {Object.entries(companyActions).map(([actionName, spec]) => {
              if (!spec.enabled) return null;
              const isExpanded = expandedAction === actionName;
              const params = actionParams[actionName] || {};
              const requiredParams = spec.required_params || [];

              return (
                <div
                  key={actionName}
                  className={`rounded-lg border transition-colors ${
                    isExpanded ? getRiskBg(spec.risk) : 'bg-[#1E1E1E] border-[#3E3E42]'
                  }`}
                >
                  {/* Action header button */}
                  <button
                    onClick={() => setExpandedAction(isExpanded ? null : actionName)}
                    disabled={!ticket || !!loadingAction}
                    className="w-full flex items-center justify-between px-3 py-2.5 text-sm disabled:opacity-50"
                  >
                    <div className="flex items-center gap-2">
                      <Play size={12} className={getRiskColor(spec.risk)} />
                      <span className="text-white font-medium">
                        {formatActionName(actionName)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${getRiskColor(spec.risk)} bg-current/10`}>
                        <span className={getRiskColor(spec.risk)}>{spec.risk}</span>
                      </span>
                      <span className="text-[10px] text-[#AAAAAA]">
                        {getApprovalLabel(spec.approval)}
                      </span>
                      {isExpanded ? (
                        <ChevronUp size={14} className="text-[#AAAAAA]" />
                      ) : (
                        <ChevronDown size={14} className="text-[#AAAAAA]" />
                      )}
                    </div>
                  </button>

                  {/* Expanded parameter form */}
                  {isExpanded && (
                    <div className="px-3 pb-3 space-y-2">
                      {requiredParams.length > 0 ? (
                        requiredParams.map((paramName) => (
                          <div key={paramName}>
                            <label className="text-[10px] text-[#AAAAAA] uppercase tracking-wider mb-0.5 block">
                              {paramName.replace(/_/g, ' ')}
                            </label>
                            <input
                              type="text"
                              value={params[paramName] || ''}
                              onChange={(e) =>
                                setActionParams((prev) => ({
                                  ...prev,
                                  [actionName]: {
                                    ...prev[actionName],
                                    [paramName]: e.target.value,
                                  },
                                }))
                              }
                              placeholder={paramName}
                              className="w-full bg-[#111111] border border-[#3E3E42] rounded px-2.5 py-1.5 text-sm text-white placeholder-[#666] focus:outline-none focus:border-[#00A4EF] transition-colors"
                            />
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-[#AAAAAA]">Sin parametros requeridos</p>
                      )}

                      {/* Constraints hint */}
                      {spec.constraints?.cannot_if_status_in?.length > 0 && (
                        <p className="text-[10px] text-[#F25022]/70 mt-1">
                          No disponible si estado: {spec.constraints.cannot_if_status_in.join(', ')}
                        </p>
                      )}

                      <button
                        onClick={() => handleExecuteCompanyAction(actionName, spec)}
                        disabled={!!loadingAction}
                        className={`${btn} mt-2 ${
                          spec.risk === 'high'
                            ? 'bg-[#F25022] hover:bg-[#D8461E] text-white'
                            : spec.risk === 'medium'
                            ? 'bg-[#FFB900] hover:bg-[#E6A700] text-black'
                            : 'bg-[#7FBA00] hover:bg-[#6DA000] text-white'
                        }`}
                      >
                        <Icon actionKey={`company_${actionName}`} icon={Play} />
                        Ejecutar {formatActionName(actionName)}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
};

export default QuickActions;
