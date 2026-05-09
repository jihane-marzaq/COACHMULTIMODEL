'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, SendHorizonal, Sparkles, X, Minus } from 'lucide-react';
import { sendChatMessage } from '@/lib/api';
import { useAuthStore } from '@/context/authStore';

type ChatRole = 'user' | 'assistant';

interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  isError?: boolean;
}

const MAX_MESSAGES = 8;
const MAX_INPUT_LENGTH = 300;

export default function InterviewCoachChat() {
  const { user } = useAuthStore();
  // Récupère le premier nom de l'utilisateur ou 'there' par défaut
  const userName = user?.fullName?.split(' ')[0] || 'there';

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialisation dynamique du message de bienvenue
  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        {
          id: 'welcome',
          role: 'assistant',
          text: `Hi ${userName}! I'm your AI coach.\nHow can I help you today?`,
        }
      ]);
    }
  }, [userName, messages.length]);

  const canSend = useMemo(() => 
    input.trim().length > 0 &&
    !isSending &&
    input.trim().length <= MAX_INPUT_LENGTH, 
    [input, isSending]
  );

  // Auto scroll
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Focus input
  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 100);
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!canSend) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };

    const loadingMsg: ChatMessage = {
      id: `l-${Date.now()}`,
      role: 'assistant',
      text: '...',
    };

    setInput('');
    setIsSending(true);
    setMessages(prev => [...prev.slice(-(MAX_MESSAGES - 2)), userMsg, loadingMsg]);

    try {
      const result = await sendChatMessage(text);
      
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: result.reply,
      };

      setMessages(prev => 
        prev.map(m => m.id === loadingMsg.id ? assistantMsg : m)
      );
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Connection error';

      const assistantMsg: ChatMessage = {
        id: `e-${Date.now()}`,
        role: 'assistant',
        text: `⚠️ ${errorMsg}. Try again with a shorter question.`,
        isError: true,
      };

      setMessages(prev => 
        prev.map(m => m.id === loadingMsg.id ? assistantMsg : m)
      );
    } finally {
      setIsSending(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 font-sans">
      {isOpen ? (
        <div className="w-[360px] md:w-[380px] max-w-[calc(100vw-2rem)] h-[550px] max-h-[calc(100vh-5rem)] overflow-hidden rounded-[24px] border border-white/10 bg-[#0B0914] shadow-[0_20px_50px_-10px_rgba(0,0,0,0.8)] flex flex-col animate-chatbot-enter">
          
          {/* Header avec flex-shrink-0 pour ne JAMAIS être masqué ou réduit */}
          <div className="flex-shrink-0 flex items-center justify-between bg-gradient-to-r from-purple-900/40 to-transparent border-b border-white/5 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <Sparkles size={18} className="text-[#A855F7]" fill="currentColor" />
              <p className="text-[15px] font-medium text-white tracking-wide">AI Coach</p>
            </div>
            <div className="flex items-center gap-4 text-gray-400">
              <button onClick={() => setIsOpen(false)} className="hover:text-white transition-colors">
                <Minus size={18} />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="hover:text-white transition-colors"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Messages : flex-1 et overflow-y-auto pour que seul cet espace scrolle */}
          <div className="flex-1 overflow-y-auto space-y-6 p-5 bg-gradient-to-b from-[#0B0914] to-[#0A0812] custom-scrollbar relative">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start items-start gap-3'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#5B21B6] shadow-[0_0_15px_rgba(91,33,182,0.4)] mt-1">
                    <Sparkles size={14} className="text-black" fill="currentColor" />
                  </div>
                )}
                
                <div
                  className={`max-w-[82%] px-4 py-3 text-[14px] leading-relaxed whitespace-pre-line shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-[#6D28D9] text-white rounded-[20px] rounded-br-sm'
                      : msg.isError
                      ? 'bg-red-500/10 border border-red-500/20 text-red-200 rounded-[20px] rounded-tl-sm'
                      : 'bg-[#1A1C29] text-gray-200 border border-white/5 rounded-[20px] rounded-tl-sm'
                  }`}
                >
                  {msg.text === '...' && isSending ? (
                    <span className="flex items-center gap-1.5 py-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce"></span>
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{animationDelay: '0.15s'}}></span>
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{animationDelay: '0.3s'}}></span>
                    </span>
                  ) : (
                    msg.text
                  )}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} className="h-1" />
          </div>

          {/* Input : flex-shrink-0 pour qu'il reste toujours collé en bas */}
          <div className="flex-shrink-0 p-4 bg-[#0A0812] relative z-10 border-t border-white/5">
            <form onSubmit={handleSubmit} className="flex items-center gap-2 bg-[#13111C] border border-white/10 rounded-2xl p-1.5 pr-1.5 relative focus-within:border-purple-500/50 focus-within:bg-[#1A1825] transition-all shadow-inner">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, MAX_INPUT_LENGTH))}
                placeholder="Ask anything..."
                disabled={isSending}
                className="flex-1 bg-transparent px-3 py-2.5 text-sm text-white outline-none placeholder:text-gray-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!canSend}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-300 ${
                  canSend 
                    ? 'bg-purple-600 text-white shadow-[0_0_15px_rgba(147,51,234,0.5)] hover:bg-purple-500 hover:scale-105' 
                    : 'bg-white/5 text-gray-600 cursor-not-allowed'
                }`}
              >
                {isSending 
                  ? <Loader2 size={16} className="animate-spin text-purple-400" /> 
                  : <SendHorizonal size={16} className={canSend ? "ml-0.5" : ""} />}
              </button>
            </form>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2.5 rounded-full bg-purple-600 px-6 py-3.5 text-[15px] font-bold text-white shadow-[0_0_25px_rgba(147,51,234,0.4)] transition-all hover:bg-purple-500 hover:scale-105 active:scale-95 group animate-bounce-subtle"
        >
          <Sparkles size={18} className="group-hover:animate-spin-slow" fill="currentColor" />
          AI Coach
        </button>
      )}

      <style jsx global>{`
        @keyframes chatbot-enter {
          from { opacity: 0; transform: translateY(20px) scale(0.95); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes bounce-subtle {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        .animate-chatbot-enter {
          animation: chatbot-enter 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-bounce-subtle {
          animation: bounce-subtle 3s ease-in-out infinite;
        }
        
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.2);
        }
      `}</style>
    </div>
  );
}