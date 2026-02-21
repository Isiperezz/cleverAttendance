
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, X, User, MessageCircle, AlertTriangle, ShieldCheck, RotateCcw, Building2, ChevronDown, Lock } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import InputBar from '@/components/hub/InputBar.jsx';
import { useToast } from '@/components/ui/use-toast';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SESSION_KEY = 'hermes_conversation_id';
const TENANT_KEY = 'hermes_tenant_config';
const DEFAULT_TENANT = 'config/ejemploinfo.json';
const API_BASE = '/hcgi/api';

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

/** Get or create a conversation_id persisted in sessionStorage. */
function getOrCreateConversationId() {
  const stored = sessionStorage.getItem(SESSION_KEY);
  if (stored) return stored;
  const id = generateUUID();
  sessionStorage.setItem(SESSION_KEY, id);
  return id;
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

/**
 * Convert a PocketBase record into the local message shape used by the UI.
 * Returns null for records that should not be displayed (e.g. pending with no
 * response yet — those are "loading" placeholders managed separately).
 */
function recordToMessage(record) {
  if (record.role === 'user') {
    return {
      id: record.id,
      role: 'user',
      text: record.contenido || '',
      estado: null,
      isLoading: false,
    };
  }

  if (record.role === 'agent') {
    const msg = extractMessage(record.respuesta_contenido) || record.contenido || '';
    return {
      id: record.id,
      role: 'agent',
      text: msg,
      estado: record.estado === 'resolucion_final' ? 'resolucion_final' : null,
      isLoading: false,
    };
  }

  // AI / assistant response — only show if it has been resolved or escalated
  if (
    record.estado === 'resuelto' ||
    record.estado === 'requiere_humano' ||
    record.estado === 'rechazado'
  ) {
    const aiText =
      extractMessage(record.respuesta_contenido) ||
      (record.estado === 'requiere_humano'
        ? 'Un agente humano atendera tu caso pronto.'
        : 'Solicitud procesada.');
    return {
      id: `resp-${record.id}`,
      role: 'assistant',
      text: aiText,
      estado: record.estado,
      isLoading: false,
    };
  }

  // Pending record that hasn't been answered yet — show as loading
  if (record.estado === 'pendiente') {
    return {
      id: `loading-${record.id}`,
      role: 'assistant',
      text: '',
      estado: null,
      isLoading: true,
      _pendingRecordId: record.id,
    };
  }

  return null;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

const MessageBubble = ({ role, text, estado, isLoading }) => {
  const isUser = role === 'user';
  const isAgent = role === 'agent';
  const isEscalated = estado === 'requiere_humano';
  const isResolution = estado === 'resolucion_final';

  return (
    <div className={`flex w-full mb-4 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className={`flex-shrink-0 w-8 h-8 rounded-full border flex items-center justify-center mr-3 mt-1 ${
          isAgent
            ? 'bg-[#1E1E1E] border-[#7B68EE]'
            : isResolution
            ? 'bg-[#1E1E1E] border-[#00C853]'
            : 'bg-[#1E1E1E] border-[#3E3E42]'
        }`}>
          {isEscalated ? (
            <AlertTriangle size={14} className="text-[#FFD700]" />
          ) : isAgent ? (
            <User size={14} className="text-[#7B68EE]" />
          ) : isResolution ? (
            <ShieldCheck size={14} className="text-[#00C853]" />
          ) : (
            <MessageCircle size={14} className="text-[#00A4EF]" />
          )}
        </div>
      )}

      <div
        className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? 'bg-[#00A4EF] text-white rounded-tr-sm'
            : isResolution
            ? 'bg-[#1E1E1E] border border-[#00C853]/50 text-white rounded-tl-sm'
            : isAgent
            ? 'bg-[#1E1E1E] border border-[#7B68EE]/50 text-white rounded-tl-sm'
            : isEscalated
            ? 'bg-[#1E1E1E] border border-[#FFD700]/50 text-[#FFD700] rounded-tl-sm'
            : 'bg-[#252526] text-white rounded-tl-sm'
        }`}
      >
        {isAgent && !isLoading && (
          <p className="text-xs text-[#7B68EE] font-medium mb-1">Agente humano</p>
        )}
        {isResolution && !isLoading && (
          <p className="text-xs text-[#00C853] font-medium mb-1">Resolucion del caso</p>
        )}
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
            Un agente humano atendera este caso pronto.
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
  const [conversationEnded, setConversationEnded] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

  // Tenant selector state
  const [availableConfigs, setAvailableConfigs] = useState([]);
  const [selectedTenant, setSelectedTenant] = useState(
    () => sessionStorage.getItem(TENANT_KEY) || DEFAULT_TENANT
  );
  const [tenantDropdownOpen, setTenantDropdownOpen] = useState(false);

  // conversation_id persisted in sessionStorage so it survives navigation
  const conversationIdRef = useRef(getOrCreateConversationId());
  const subscriptionsRef = useRef({});  // record_id → unsubscribe fn
  const conversationUnsubRef = useRef(null);  // conversation-level subscription
  const knownRecordIdsRef = useRef(new Set()); // track records we already show
  const bottomRef = useRef(null);
  const tenantDropdownRef = useRef(null);
  const { toast } = useToast();

  // Whether switching is locked (conversation has started)
  const isTenantLocked = hasInteracted && !conversationEnded;

  // Auto-scroll to bottom whenever messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Fetch available configs from the API on mount
  useEffect(() => {
    const fetchConfigs = async () => {
      try {
        const resp = await fetch(`${API_BASE}/configs`);
        if (resp.ok) {
          const data = await resp.json();
          setAvailableConfigs(data);
        }
      } catch (err) {
        console.error('Error fetching configs:', err);
      }
    };
    fetchConfigs();
  }, []);

  // Close tenant dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (tenantDropdownRef.current && !tenantDropdownRef.current.contains(e.target)) {
        setTenantDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // -----------------------------------------------------------------------
  // On mount: load existing conversation history from PocketBase and
  // re-subscribe to pending records that haven't been answered yet.
  // -----------------------------------------------------------------------
  useEffect(() => {
    const loadHistory = async () => {
      const convId = conversationIdRef.current;
      try {
        const result = await pb.collection('mensajes_entrantes').getFullList({
          filter: `conversation_id="${convId}"`,
          sort: 'created',
          $autoCancel: false,
        });

        if (result.length === 0) {
          setIsLoadingHistory(false);
          return;
        }

        setHasInteracted(true);

        const restored = [];
        let ended = false;
        let hasPending = false;

        for (const record of result) {
          knownRecordIdsRef.current.add(record.id);

          // For user records, also show the AI response (which lives in the
          // same record's respuesta_contenido / estado fields).
          if (record.role === 'user') {
            // User message
            restored.push({
              id: record.id,
              role: 'user',
              text: record.contenido || '',
              estado: null,
              isLoading: false,
            });

            // Corresponding AI / escalation response (if resolved)
            if (
              record.estado === 'resuelto' ||
              record.estado === 'requiere_humano' ||
              record.estado === 'rechazado'
            ) {
              const aiText =
                extractMessage(record.respuesta_contenido) ||
                (record.estado === 'requiere_humano'
                  ? 'Un agente humano atendera tu caso pronto.'
                  : 'Solicitud procesada.');
              restored.push({
                id: `resp-${record.id}`,
                role: 'assistant',
                text: aiText,
                estado: record.estado,
                isLoading: false,
              });
            } else if (record.estado === 'pendiente') {
              // Still waiting for an answer — show loading and re-subscribe
              hasPending = true;
              const loadingId = `loading-${record.id}`;
              restored.push({
                id: loadingId,
                role: 'assistant',
                text: '',
                estado: null,
                isLoading: true,
              });

              // Re-subscribe to this specific record
              try {
                const unsub = await pb.collection('mensajes_entrantes').subscribe(
                  record.id,
                  (event) => {
                    const updated = event.record || event;
                    if (updated.estado === 'resuelto' || updated.estado === 'requiere_humano') {
                      const aiText =
                        extractMessage(updated.respuesta_contenido) ||
                        (updated.estado === 'requiere_humano'
                          ? 'Un agente humano atendera tu caso pronto.'
                          : 'Solicitud procesada.');
                      setMessages((prev) =>
                        prev.map((m) =>
                          m.id === loadingId
                            ? { id: record.id, role: 'assistant', text: aiText, estado: updated.estado, isLoading: false }
                            : m
                        )
                      );
                      setIsProcessing(false);
                      if (subscriptionsRef.current[record.id]) {
                        subscriptionsRef.current[record.id]();
                        delete subscriptionsRef.current[record.id];
                      }
                      if (updated.estado === 'requiere_humano') {
                        toast({
                          title: 'Caso escalado',
                          description: 'Un agente humano revisara tu solicitud.',
                        });
                      }
                    }
                  },
                  { $autoCancel: false }
                );
                subscriptionsRef.current[record.id] = unsub;
              } catch (err) {
                console.error('Error re-subscribing to pending record:', err);
              }
            }
          } else if (record.role === 'agent') {
            // Agent direct message or resolution
            const msg = extractMessage(record.respuesta_contenido) || record.contenido || '';
            if (record.estado === 'resolucion_final') {
              restored.push({
                id: record.id,
                role: 'agent',
                text: msg,
                estado: 'resolucion_final',
                isLoading: false,
              });
              ended = true;
            } else {
              restored.push({
                id: record.id,
                role: 'agent',
                text: msg,
                estado: null,
                isLoading: false,
              });
            }
          }
        }

        setMessages(restored);
        if (ended) setConversationEnded(true);
        if (hasPending) setIsProcessing(true);
      } catch (err) {
        console.error('Error loading conversation history:', err);
      } finally {
        setIsLoadingHistory(false);
      }
    };

    loadHistory();
  }, [toast]);

  // -----------------------------------------------------------------------
  // Subscribe to the entire collection to pick up agent messages and
  // resolution markers for the current conversation_id.
  // -----------------------------------------------------------------------
  useEffect(() => {
    const setupConversationSubscription = async () => {
      try {
        const unsub = await pb.collection('mensajes_entrantes').subscribe(
          '*',
          (event) => {
            const record = event.record || event;

            // Only care about records in our conversation
            if (record.conversation_id !== conversationIdRef.current) return;

            // Skip records we already rendered
            if (knownRecordIdsRef.current.has(record.id)) return;

            if (event.action === 'create') {
              // Agent direct message — role='agent', estado='resuelto'
              if (record.role === 'agent' && record.estado === 'resuelto') {
                const msg = extractMessage(record.respuesta_contenido) || record.contenido || '';
                knownRecordIdsRef.current.add(record.id);
                setMessages((prev) => [
                  ...prev,
                  { id: record.id, role: 'agent', text: msg, estado: null, isLoading: false },
                ]);
              }

              // Resolution final message
              if (record.role === 'agent' && record.estado === 'resolucion_final') {
                const msg = extractMessage(record.respuesta_contenido) || record.contenido || '';
                knownRecordIdsRef.current.add(record.id);
                setMessages((prev) => [
                  ...prev,
                  { id: record.id, role: 'agent', text: msg, estado: 'resolucion_final', isLoading: false },
                ]);
                setIsProcessing(false);
                setConversationEnded(true);
              }
            }
          },
          { $autoCancel: false }
        );
        conversationUnsubRef.current = unsub;
      } catch (err) {
        console.error('Error subscribing to conversation:', err);
      }
    };

    setupConversationSubscription();

    return () => {
      if (conversationUnsubRef.current) {
        conversationUnsubRef.current();
      }
    };
  }, []);

  // Cleanup all per-record subscriptions on unmount
  useEffect(() => {
    return () => {
      Object.values(subscriptionsRef.current).forEach((unsub) => {
        if (typeof unsub === 'function') unsub();
      });
    };
  }, []);

  // -----------------------------------------------------------------------
  // Send a new message
  // -----------------------------------------------------------------------
  const handleSubmit = useCallback(async (text) => {
    if (isProcessing || conversationEnded) return;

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
          tenant_config: selectedTenant,
          timestamp: new Date().toISOString(),
        },
        { $autoCancel: false }
      );

      // Mark this record as known so the conversation subscription skips it
      knownRecordIdsRef.current.add(record.id);

      // Subscribe to this record — fires when the Python poller writes back
      const unsub = await pb.collection('mensajes_entrantes').subscribe(
        record.id,
        (event) => {
          const updated = event.record || event;
          if (updated.estado === 'resuelto' || updated.estado === 'requiere_humano') {
            const aiText =
              extractMessage(updated.respuesta_contenido) ||
              (updated.estado === 'requiere_humano'
                ? 'Un agente humano atendera tu caso pronto.'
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
                description: 'Un agente humano revisara tu solicitud.',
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
  }, [isProcessing, conversationEnded, toast]);

  const handleCancelLast = () => {
    setMessages((prev) => prev.filter((m) => !m.isLoading));
    setIsProcessing(false);
    toast({ title: 'Cancelado', description: 'La solicitud ha sido cancelada.' });
  };

  // -----------------------------------------------------------------------
  // Tenant selector
  // -----------------------------------------------------------------------
  const handleSelectTenant = (configPath) => {
    if (isTenantLocked) return;
    setSelectedTenant(configPath);
    sessionStorage.setItem(TENANT_KEY, configPath);
    setTenantDropdownOpen(false);
    const cfg = availableConfigs.find((c) => c.path === configPath);
    toast({
      title: 'Empresa seleccionada',
      description: cfg ? cfg.empresa : configPath,
    });
  };

  // Helper to get the selected company's display name
  const selectedCompanyName = (() => {
    const cfg = availableConfigs.find((c) => c.path === selectedTenant);
    return cfg ? cfg.empresa : selectedTenant.replace('config/', '').replace('.json', '');
  })();

  // -----------------------------------------------------------------------
  // Reset conversation — new ID, clean state, fresh subscriptions
  // -----------------------------------------------------------------------
  const handleResetChat = () => {
    // Clean up all subscriptions
    Object.values(subscriptionsRef.current).forEach((unsub) => {
      if (typeof unsub === 'function') unsub();
    });
    subscriptionsRef.current = {};
    knownRecordIdsRef.current = new Set();

    if (conversationUnsubRef.current) {
      conversationUnsubRef.current();
      conversationUnsubRef.current = null;
    }

    // Generate new conversation ID and persist it
    const newId = generateUUID();
    conversationIdRef.current = newId;
    sessionStorage.setItem(SESSION_KEY, newId);

    // Reset all state
    setMessages([]);
    setHasInteracted(false);
    setIsProcessing(false);
    setConversationEnded(false);

    // Re-subscribe for the new conversation
    (async () => {
      try {
        const unsub = await pb.collection('mensajes_entrantes').subscribe(
          '*',
          (event) => {
            const record = event.record || event;
            if (record.conversation_id !== conversationIdRef.current) return;
            if (knownRecordIdsRef.current.has(record.id)) return;

            if (event.action === 'create') {
              if (record.role === 'agent' && record.estado === 'resuelto') {
                const msg = extractMessage(record.respuesta_contenido) || record.contenido || '';
                knownRecordIdsRef.current.add(record.id);
                setMessages((prev) => [
                  ...prev,
                  { id: record.id, role: 'agent', text: msg, estado: null, isLoading: false },
                ]);
              }
              if (record.role === 'agent' && record.estado === 'resolucion_final') {
                const msg = extractMessage(record.respuesta_contenido) || record.contenido || '';
                knownRecordIdsRef.current.add(record.id);
                setMessages((prev) => [
                  ...prev,
                  { id: record.id, role: 'agent', text: msg, estado: 'resolucion_final', isLoading: false },
                ]);
                setIsProcessing(false);
                setConversationEnded(true);
              }
            }
          },
          { $autoCancel: false }
        );
        conversationUnsubRef.current = unsub;
      } catch (err) {
        console.error('Error re-subscribing to conversation:', err);
      }
    })();

    toast({ title: 'Chat reiniciado', description: 'Puedes iniciar una nueva conversacion.' });
  };

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------
  return (
    <div className="min-h-screen bg-primary-bg flex flex-col font-sans text-text-primary selection:bg-ms-blue selection:text-white">
      {/* Header */}
      <header className="flex-shrink-0 w-full px-6 py-4 flex justify-between items-center border-b border-border-subtle bg-primary-bg/95 backdrop-blur-sm z-50">
        <h1 className="text-lg font-semibold text-white tracking-tight">
          Asistencia al Cliente
        </h1>

        <div className="flex items-center gap-4">
          {/* Tenant selector */}
          <div className="relative" ref={tenantDropdownRef}>
            <button
              onClick={() => !isTenantLocked && setTenantDropdownOpen((v) => !v)}
              disabled={isTenantLocked}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                isTenantLocked
                  ? 'bg-[#1E1E1E] border-[#3E3E42] text-[#666] cursor-not-allowed'
                  : 'bg-secondary-bg hover:bg-[#3E3E42] border-border-subtle text-white cursor-pointer'
              }`}
              title={isTenantLocked ? 'No puedes cambiar de empresa durante una conversacion activa' : 'Seleccionar empresa'}
            >
              {isTenantLocked ? (
                <Lock size={14} className="text-[#666]" />
              ) : (
                <Building2 size={14} className="text-[#7FBA00]" />
              )}
              <span className="max-w-[160px] truncate">{selectedCompanyName}</span>
              {!isTenantLocked && <ChevronDown size={14} className="text-[#AAAAAA]" />}
            </button>

            {tenantDropdownOpen && !isTenantLocked && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-[#252526] border border-[#3E3E42] rounded-xl shadow-xl overflow-hidden z-50">
                <div className="px-3 py-2 border-b border-[#3E3E42]">
                  <p className="text-xs text-[#AAAAAA] font-medium">Seleccionar empresa</p>
                </div>
                {availableConfigs.map((cfg) => (
                  <button
                    key={cfg.path}
                    onClick={() => handleSelectTenant(cfg.path)}
                    className={`w-full text-left px-4 py-3 text-sm transition-colors hover:bg-[#3E3E42] flex flex-col gap-0.5 ${
                      cfg.path === selectedTenant ? 'bg-[#00A4EF]/10 border-l-2 border-[#00A4EF]' : ''
                    }`}
                  >
                    <span className="text-white font-medium">{cfg.empresa}</span>
                    {cfg.sector && (
                      <span className="text-[#AAAAAA] text-xs">{cfg.sector}</span>
                    )}
                  </button>
                ))}
                {availableConfigs.length === 0 && (
                  <p className="px-4 py-3 text-sm text-[#AAAAAA]">Cargando...</p>
                )}
              </div>
            )}
          </div>

          <Link
            to="/dashboard"
            className="flex items-center gap-2 bg-secondary-bg hover:bg-[#3E3E42] text-white px-4 py-2 rounded-lg transition-colors border border-border-subtle text-sm font-medium"
          >
            <LayoutDashboard size={16} className="text-ms-blue" />
            Hermes Dashboard
          </Link>
        </div>
      </header>

      {/* Chat thread */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 max-w-3xl w-full mx-auto">
        {isLoadingHistory ? (
          <div className="flex items-center justify-center h-full min-h-[50vh]">
            <div className="w-6 h-6 border-2 border-[#00A4EF] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : !hasInteracted ? (
          <div className="flex flex-col items-center justify-center h-full min-h-[50vh] text-center animate-fade-in-up">
            <MessageCircle size={48} className="text-[#00A4EF] mb-4 opacity-60" />
            <p className="text-[#AAAAAA] text-base">
              ¿En qué puedo ayudarte hoy?
            </p>
          </div>
        ) : null}

        {messages.map((msg) => (
          <MessageBubble
            key={msg.id}
            role={msg.role}
            text={msg.text}
            estado={msg.estado}
            isLoading={msg.isLoading}
          />
        ))}

        {/* Conversation ended banner */}
        {conversationEnded && (
          <div className="flex flex-col items-center py-6 animate-fade-in-up">
            <div className="bg-[#1E1E1E] border border-[#00C853]/30 rounded-2xl px-6 py-4 text-center max-w-md">
              <ShieldCheck size={28} className="text-[#00C853] mx-auto mb-2" />
              <p className="text-white font-medium text-sm mb-1">Conversacion finalizada</p>
              <p className="text-[#AAAAAA] text-xs mb-4">Tu caso ha sido resuelto. Gracias por contactarnos.</p>
              <button
                onClick={handleResetChat}
                className="flex items-center gap-2 mx-auto px-4 py-2 rounded-lg bg-[#00A4EF] hover:bg-[#008AC9] text-white text-sm font-medium transition-colors"
              >
                <RotateCcw size={14} />
                Nueva conversacion
              </button>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div className="flex-shrink-0 border-t border-border-subtle bg-primary-bg/95 backdrop-blur-sm px-4 sm:px-8 py-4">
        <div className="max-w-3xl mx-auto">
          {conversationEnded ? (
            <div className="text-center">
              <button
                onClick={handleResetChat}
                className="flex items-center gap-2 mx-auto px-4 py-2 rounded-lg bg-[#3E3E42] hover:bg-[#4E4E52] text-white text-sm font-medium transition-colors"
              >
                <RotateCcw size={14} />
                Iniciar nueva conversacion
              </button>
            </div>
          ) : (
            <>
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
            </>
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
