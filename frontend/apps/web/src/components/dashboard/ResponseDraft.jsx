
import React, { useState } from 'react';
import { MessageSquare, Send, Loader2 } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import { useToast } from '@/components/ui/use-toast';

/**
 * ResponseDraft — textarea for the human agent's response with a send button.
 *
 * Props:
 *   draft     — current draft text (owned by HermesDashboard)
 *   setDraft  — setter for draft text
 *   ticket    — the currently selected mensajes_entrantes record
 */
const ResponseDraft = ({ draft, setDraft, ticket }) => {
  const { toast } = useToast();
  const [isSending, setIsSending] = useState(false);

  const handleSend = async () => {
    if (!draft.trim() || !ticket || isSending) return;

    setIsSending(true);
    try {
      // Create a new record in the same conversation so the user's
      // SmartCommandHub picks it up via its conversation subscription.
      await pb.collection('mensajes_entrantes').create(
        {
          contenido: draft.trim(),
          estado: 'resuelto',
          conversation_id: ticket.conversation_id || '',
          role: 'agent',
          tipo_respuesta: 'texto',
          respuesta_contenido: JSON.stringify({ mensaje: draft.trim() }),
          timestamp: new Date().toISOString(),
        },
        { $autoCancel: false }
      );

      toast({
        title: 'Mensaje enviado',
        description: 'El mensaje ha sido enviado al chat del usuario.',
      });
      setDraft('');
    } catch (err) {
      console.error('Error sending agent message:', err);
      toast({
        title: 'Error',
        description: `No se pudo enviar el mensaje: ${err?.message || 'error desconocido'}`,
        variant: 'destructive',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="bg-[#252526] rounded-xl p-5 flex flex-col h-full overflow-hidden">
      <div className="flex items-center gap-3 mb-3 flex-shrink-0">
        <MessageSquare size={20} className="text-white" />
        <h3 className="text-base font-semibold text-white">Borrador de Respuesta</h3>
      </div>
      
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Escribe tu respuesta aquí..."
        className="flex-1 w-full bg-[#181818] text-white text-sm p-4 rounded-lg border-b-2 border-transparent focus:border-[#00A4EF] focus:outline-none resize-none transition-colors placeholder-[#AAAAAA] min-h-0"
      />

      <button
        onClick={handleSend}
        disabled={!draft.trim() || !ticket || isSending}
        className="mt-2 w-full flex items-center justify-center gap-2 p-2.5 rounded-lg font-medium transition-colors duration-200 bg-[#00A4EF] hover:bg-[#008AC9] text-white disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0"
      >
        {isSending ? (
          <Loader2 size={16} className="animate-spin" />
        ) : (
          <Send size={16} />
        )}
        Enviar al usuario
      </button>
      <span className="text-xs text-[#AAAAAA] mt-1 text-center flex-shrink-0">Ctrl+Enter para enviar</span>
    </div>
  );
};

export default ResponseDraft;
