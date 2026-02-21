
import React, { useState } from 'react';
import { Check, RefreshCw, X, Save, Loader2 } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useToast } from '@/components/ui/use-toast';

/**
 * QuickActions — admin panel action buttons wired to PocketBase.
 *
 * Props:
 *   ticket  — the currently selected mensajes_entrantes record
 *   draft   — the human agent's typed response text from ResponseDraft
 */
const QuickActions = ({ ticket, draft }) => {
  const { toast } = useToast();
  const [loadingAction, setLoadingAction] = useState(null);

  const run = async (actionKey, fn) => {
    if (!ticket || loadingAction) return;
    setLoadingAction(actionKey);
    try {
      await fn();
    } catch (err) {
      console.error(`QuickAction ${actionKey} failed:`, err);
      toast({
        title: 'Error',
        description: `No se pudo ejecutar la acción: ${err?.message || actionKey}`,
        variant: 'destructive',
      });
    } finally {
      setLoadingAction(null);
    }
  };

  // ------------------------------------------------------------------
  // Aprobar Resolución
  //   1. Update respuesta_contenido.mensaje with the human agent's draft
  //   2. Mark estado='resuelto' — PB real-time pushes this to the user's
  //      SmartCommandHub subscription, showing the agent's reply
  //   3. Delete the record to remove it from the admin queue
  // ------------------------------------------------------------------
  const handleApprove = () =>
    run('approve', async () => {
      if (!draft.trim()) {
        toast({
          title: 'Borrador vacío',
          description: 'Escribe una respuesta en el borrador antes de aprobar.',
          variant: 'destructive',
        });
        return;
      }

      // Build the updated payload — preserve existing structure if present
      let existing = {};
      try {
        if (ticket.respuesta_contenido) {
          existing =
            typeof ticket.respuesta_contenido === 'object'
              ? ticket.respuesta_contenido
              : JSON.parse(ticket.respuesta_contenido);
        }
      } catch {
        existing = {};
      }

      const updatedPayload = JSON.stringify({
        ...existing,
        mensaje: draft.trim(),
      });

      // First update estado + response so the user sees the reply
      await pb.collection('mensajes_entrantes').update(ticket.id, {
        estado: 'resuelto',
        respuesta_contenido: updatedPayload,
        nota_humano: draft.trim(),
      });

      // Then delete from the admin queue
      await pb.collection('mensajes_entrantes').delete(ticket.id);

      toast({
        title: 'Ticket aprobado',
        description: 'La respuesta ha sido enviada al usuario y el ticket eliminado.',
      });
    });

  // ------------------------------------------------------------------
  // Devolver a la IA
  //   Reset estado='pendiente' and clear respuesta_contenido so the Python
  //   poller picks it up again with a clean slate.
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
  //   Mark as 'rechazado' and write a rejection message so the user's
  //   subscription fires and shows a polite denial.
  // ------------------------------------------------------------------
  const handleReject = () =>
    run('reject', async () => {
      const rejectionPayload = JSON.stringify({
        mensaje:
          draft.trim() ||
          'Lo sentimos, no hemos podido procesar tu solicitud en este momento. Por favor, contáctanos directamente.',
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
  //   Persist the agent's draft text without changing the ticket estado.
  //   Survives page refreshes — stored in nota_humano.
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

  const btn =
    'w-full flex items-center justify-center gap-2 p-4 rounded-lg font-medium transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed';

  const isLoading = (key) => loadingAction === key;
  const Icon = ({ actionKey, icon: Ic }) =>
    isLoading(actionKey) ? <Loader2 size={18} className="animate-spin" /> : <Ic size={18} />;

  return (
    <div className="bg-[#252526] rounded-xl p-5 h-full flex flex-col">
      <h3 className="text-base font-semibold text-white mb-6">Acciones Rápidas</h3>

      <div className="space-y-3 flex-1">
        <button
          onClick={handleApprove}
          disabled={!ticket || !!loadingAction}
          className={`${btn} bg-[#00A4EF] hover:bg-[#008AC9] text-white`}
        >
          <Icon actionKey="approve" icon={Check} />
          Aprobar Resolución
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
          className={`${btn} bg-transparent border border-[#00A4EF] text-[#00A4EF] hover:bg-[#00A4EF]/10 mt-auto`}
        >
          <Icon actionKey="draft" icon={Save} />
          Guardar Borrador
        </button>
      </div>
    </div>
  );
};

export default QuickActions;
