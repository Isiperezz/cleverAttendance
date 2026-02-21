
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, X, User, Bot, AlertTriangle } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import InputBar from '@/components/hub/InputBar.jsx';
import { useToast } from '@/components/ui/use-toast';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Generate a simple UUID v4 for conversation grouping. */
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Extract the user-facing message string from a respuesta_contenido value.
 * PocketBase may return it as a parsed object, a JSON string, or a plain string.
 */
function extractMessage(respuestaContenido) {
  if (!respuestaContenido) return null;
  if (typeof respuestaContenido === 'object') {
    return respuestaContenido.mensaje || JSON.stringify(respuestaContenido, null, 2);
  }
  if (typeof respuestaContenido === 'string') {
    try {
      const parsed = JSON.parse(respuestaContenido);
      if (parsed && typeof parsed === 'object') {
        return parsed.mensaje || JSON.stringify(parsed, null, 2);
      }
    } catch {
      // Not JSON — treat as plain text
    }
    return respuestaContenido;
  }
  return String(respuestaContenido);
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

const MessageBubble = ({ role, text, estado, isLoading }) => {
  const isUser = role === 'user';
  const isEscalated = estado === 'requiere_humano';

  return (
    <div className={`flex w-full mb-4 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#1E1E1E] border border-[#3E3E42] flex items-center justify-center mr-3 mt-1">
          {isEscalated ? (
            <AlertTriangle size={14} className="text-[#FFD700]" />
          ) : (
            <Bot size={14} className="text-[#00A4EF]" />
          )}
        </div>
      )}

      <div
        className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-[#00A4EF] text-white rounded-tr-sm'
            : isEscalated
            ? 'bg-[#1E1E1E] border border-[#FFD700]/50 text-[#FFD700] rounded-tl-sm'
            : 'bg-[#252526] text-white rounded-tl-sm'
        }`}
      >
        {isLoading ? (
          <div className="flex items-center gap-2 py-1">
            <span className="w-2 h-2 bg-current rounded-full animate-pulse-dot" />
            <span className="w-2 h-2 bg-current rounded-full animate-pulse-dot" style={{ animationDelay: '0.2s' }} />
            <span className="w-2 h-2 bg-current rounded-full animate-pulse-dot" style={{ animationDelay: '0.4s' }} />
            <span className="ml-1 text-[#AAAAAA] text-xs">Procesando...</span>
          </div>
        ) : (
          <span className="whitespace-pre-wrap">{text}</span>
        )}
        {isEscalated && !isLoading && (
          <p className="mt-2 text-xs text-[#FFD700]/70 border-t border-[#FFD700]/20 pt-2">
            Un agente humano atenderá este caso pronto.
          </p>
        )}
      </div>

      {isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#00A4EF] flex items-center justify-center ml-3 mt-1">
          <User size={14} className="text-white" />
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

const SmartCommandHub = () => {
  // Each entry: { id, role, text, estado, isLoading }
  const [messages, setMessages] = useState([]);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // conversation_id persists for the lifetime of this page mount
  const conversationIdRef = useRef(generateUUID());
  const subscriptionsRef = useRef({});  // record_id → unsubscribe fn
  const bottomRef = useRef(null);
  const { toast } = useToast();

  // Auto-scroll to bottom whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Cleanup all subscriptions on unmount
  useEffect(() => {
    return () => {
      Object.values(subscriptionsRef.current).forEach((unsub) => {
        if (typeof unsub === 'function') unsub();
      });
    };
  }, []);

  const handleSubmit = useCallback(async (text) => {
    if (isProcessing) return;

    setHasInteracted(true);
    setIsProcessing(true);

    const userMsgId = `user-${Date.now()}`;
    const loadingMsgId = `loading-${Date.now()}`;

    // Append user bubble immediately
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', text, estado: null, isLoading: false },
    ]);

    // Append loading AI bubble
    setMessages((prev) => [
      ...prev,
      { id: loadingMsgId, role: 'assistant', text: '', estado: null, isLoading: true },
    ]);

    try {
      // Create a PocketBase record for this message
      const record = await pb.collection('mensajes_entrantes').create(
        {
          contenido: text,
          estado: 'pendiente',
          conversation_id: conversationIdRef.current,
          role: 'user',
          timestamp: new Date().toISOString(),
        },
        { $autoCancel: false }
      );

      // Subscribe to this record — fires when the Python poller writes back
      const unsub = await pb.collection('mensajes_entrantes').subscribe(
        record.id,
        (event) => {
          const updated = event.record || event;
          if (updated.estado === 'resuelto' || updated.estado === 'requiere_humano') {
            const aiText =
              extractMessage(updated.respuesta_contenido) ||
              (updated.estado === 'requiere_humano'
                ? 'Un agente humano atenderá tu caso pronto.'
                : 'Solicitud procesada.');

            // Replace the loading bubble with the real response
            setMessages((prev) =>
              prev.map((m) =>
                m.id === loadingMsgId
                  ? { id: record.id, role: 'assistant', text: aiText, estado: updated.estado, isLoading: false }
                  : m
              )
            );
            setIsProcessing(false);

            // Clean up this subscription
            if (subscriptionsRef.current[record.id]) {
              subscriptionsRef.current[record.id]();
              delete subscriptionsRef.current[record.id];
            }

            if (updated.estado === 'requiere_humano') {
              toast({
                title: 'Caso escalado',
                description: 'Un agente humano revisará tu solicitud.',
              });
            }
          }
        },
        { $autoCancel: false }
      );

      subscriptionsRef.current[record.id] = unsub;
    } catch (error) {
      console.error('Error creating message:', error);
      setIsProcessing(false);
      // Remove the loading bubble on error
      setMessages((prev) => prev.filter((m) => m.id !== loadingMsgId));
      toast({
        title: 'Error',
        description: 'No se pudo enviar el mensaje. Por favor, intenta de nuevo.',
        variant: 'destructive',
      });
    }
  }, [isProcessing, toast]);

  const handleCancelLast = () => {
    // Remove the pending loading bubble and unblock input
    setMessages((prev) => prev.filter((m) => !m.isLoading));
    setIsProcessing(false);
    toast({ title: 'Cancelado', description: 'La solicitud ha sido cancelada.' });
  };

  return (
    <div className="min-h-screen bg-primary-bg flex flex-col font-sans text-text-primary selection:bg-ms-blue selection:text-white">
      {/* Header */}
      <header className="flex-shrink-0 w-full px-6 py-4 flex justify-between items-center border-b border-border-subtle bg-primary-bg/95 backdrop-blur-sm z-50">
        <h1 className="text-lg font-semibold text-white tracking-tight">
          Asistencia al Cliente
        </h1>
        <Link
          to="/dashboard"
          className="flex items-center gap-2 bg-secondary-bg hover:bg-[#3E3E42] text-white px-4 py-2 rounded-lg transition-colors border border-border-subtle text-sm font-medium"
        >
          <LayoutDashboard size={16} className="text-ms-blue" />
          Hermes Dashboard
        </Link>
      </header>

      {/* Chat thread */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 max-w-3xl w-full mx-auto">
        {!hasInteracted && (
          <div className="flex flex-col items-center justify-center h-full min-h-[50vh] text-center animate-fade-in-up">
            <Bot size={48} className="text-[#00A4EF] mb-4 opacity-60" />
            <p className="text-[#AAAAAA] text-base">
              ¿En qué puedo ayudarte hoy?
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            role={msg.role}
            text={msg.text}
            estado={msg.estado}
            isLoading={msg.isLoading}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div className="flex-shrink-0 border-t border-border-subtle bg-primary-bg/95 backdrop-blur-sm px-4 sm:px-8 py-4">
        <div className="max-w-3xl mx-auto">
          <InputBar onSubmit={handleSubmit} disabled={isProcessing} />
          {isProcessing && (
            <div className="flex justify-center mt-2">
              <button
                onClick={handleCancelLast}
                className="flex items-center gap-1 text-[#AAAAAA] hover:text-white transition-colors text-xs"
              >
                <X size={12} />
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes pulse-dot {
          0%, 100% { opacity: 0.3; transform: scale(0.8); }
          50%       { opacity: 1;   transform: scale(1.2); }
        }
        @keyframes fade-in-up {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .animate-pulse-dot { animation: pulse-dot 1.5s ease-in-out infinite; }
        .animate-fade-in-up { animation: fade-in-up 0.4s ease-out; }
      `}</style>
    </div>
  );
};

export default SmartCommandHub;
