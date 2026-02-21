
import React, { useState, useEffect, useRef } from 'react';
import { Send } from 'lucide-react';
import pb from '@/lib/pocketbaseClient';
import MessageBubble from '@/components/chat/MessageBubble.jsx';
import CardRenderer from '@/components/chat/CardRenderer.jsx';
import { mockChatData } from '@/data/mockChatData.js';

const ChatPage = () => {
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(true);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const records = await pb.collection('mensajes_entrantes').getFullList({
          sort: 'created',
          $autoCancel: false
        });
        
        if (records.length === 0) {
          setMessages(mockChatData);
        } else {
          setMessages(records);
        }
      } catch (error) {
        console.error('Error fetching messages:', error);
        setMessages(mockChatData); // Fallback to mock data on error
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();

    pb.collection('mensajes_entrantes').subscribe('*', function (e) {
      if (e.action === 'create') {
        setMessages(prev => [...prev, e.record]);
      }
    });

    return () => {
      pb.collection('mensajes_entrantes').unsubscribe('*');
    };
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const newMessage = {
      contenido: inputValue,
      estado: 'enviado',
      timestamp: new Date().toISOString(),
      // In a real app, we'd track user ID. For this demo, we assume messages without tipo_respuesta are from user if created by them.
      // We'll just add it to DB.
    };

    setInputValue('');

    try {
      await pb.collection('mensajes_entrantes').create(newMessage, { $autoCancel: false });
    } catch (error) {
      console.error('Error sending message:', error);
      // Optimistic UI fallback for demo if DB fails
      setMessages(prev => [...prev, { ...newMessage, id: Date.now().toString(), isUser: true }]);
    }
  };

  if (loading) {
    return <div className="flex h-screen items-center justify-center bg-gray-50">Cargando chat...</div>;
  }

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto bg-gray-50 shadow-xl overflow-hidden">
      {/* Header */}
      <div className="bg-white px-6 py-4 border-b border-gray-200 flex items-center gap-3 z-10">
        <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold">
          CS
        </div>
        <div>
          <h2 className="font-semibold text-gray-800">Soporte al Cliente</h2>
          <p className="text-xs text-green-500 flex items-center gap-1">
            <span className="w-2 h-2 bg-green-500 rounded-full inline-block"></span>
            En línea
          </p>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {messages.map((msg) => {
          // Determine if it's a user message. In mock data we use isUser. In DB, we might check if it lacks a response type or has a specific status.
          const isUserMessage = msg.isUser !== undefined ? msg.isUser : (!msg.tipo_respuesta || msg.tipo_respuesta === '');
          
          if (isUserMessage) {
            return <MessageBubble key={msg.id} message={msg} />;
          } else {
            return <CardRenderer key={msg.id} message={msg} />;
          }
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="bg-white p-4 border-t border-gray-200">
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Escribe un mensaje..."
            className="flex-1 bg-gray-100 text-gray-800 rounded-full px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={!inputValue.trim()}
            className="bg-blue-600 text-white p-3 rounded-full hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatPage;
