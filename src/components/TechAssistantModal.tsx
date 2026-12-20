import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Bot, Send, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface Message {
  role: 'assistant' | 'user';
  text: string;
  suggestedRoute?: string;
  mode?: 'gemini' | 'faq-fallback' | 'unavailable';
  /** Set when the request itself failed; shows a Try again button. */
  retryText?: string;
}

const MAX_MESSAGE_LENGTH = 600;

export function TechAssistantModal({ onClose }: { onClose: () => void }) {
  const { integrations, settings } = useStore();
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const displayPhone = settings.phone || '+91 7378158386';

  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      text: 'Namaste! I am Dipali Tech Assistant. Ask me in English, Hindi, or Hinglish about smartphone issues, repair services, accessory compatibility, or shop hours.',
    },
  ]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim().slice(0, MAX_MESSAGE_LENGTH);
    if (!trimmed || sending) return;

    const historyToSend = messages.slice(1).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, history: historyToSend }),
      });
      let data: {
        reply?: string;
        suggestedRoute?: string;
        mode?: Message['mode'];
        error?: string;
      } = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }
      if (!res.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text:
              data.error ||
              `Could not process your question right now. Please call ${displayPhone} or visit our Contact Us page.`,
            suggestedRoute: '/contact',
            mode: 'unavailable',
            retryText: trimmed,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: data.reply!,
            suggestedRoute: data.suggestedRoute,
            mode: data.mode,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `The assistant is currently unavailable. Please call Dipali Telecom directly at ${displayPhone} (Monday to Sunday, 10:30 AM – 9:30 PM IST) or send an enquiry on our Contact Us page.`,
          suggestedRoute: '/contact',
          mode: 'unavailable',
          retryText: trimmed,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const lastAssistantMode = [...messages].reverse().find((m) => m.role === 'assistant' && m.mode)?.mode;

  const quickPrompts = [
    'My phone screen cracked, what should I do?',
    'Meri phone battery jaldi drain ho rahi hai',
    'Which fast charger fits iPhone 15?',
    'What are your shop hours and contact number?',
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Dipali Tech Assistant"
      className="fixed inset-0 z-50 bg-[#18181B]/50 flex items-end sm:items-center justify-end sm:p-6"
    >
      <div className="w-full sm:max-w-md bg-white border border-[#E4E4E7] shadow-2xl flex flex-col h-[80vh] sm:h-[560px]">
        <div className="px-5 py-4 bg-[#18181B] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Bot className="w-5 h-5 text-[#EA580C]" />
            <div>
              <h2 className="font-display text-sm font-bold leading-tight">Dipali Tech Assistant</h2>
              <p className="text-[11px] text-[#A1A1AA]">
                {integrations.aiAssistantLive && lastAssistantMode !== 'faq-fallback' && lastAssistantMode !== 'unavailable'
                  ? 'Grounded AI helper · EN / HI / Hinglish'
                  : 'Guided FAQ Assistant · EN / HI / Hinglish'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Dipali Tech Assistant"
            className="p-1.5 text-[#A1A1AA] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          role="log"
          aria-live="polite"
          aria-label="Conversation with Dipali Tech Assistant"
          className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF9F6]"
        >
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] px-3.5 py-2.5 text-sm leading-relaxed border ${
                  msg.role === 'user'
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-white text-[#18181B] border-[#E4E4E7]'
                }`}
              >
                <p className="whitespace-pre-line break-words">{msg.text}</p>
                {msg.retryText && (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => sendQuestion(msg.retryText!)}
                    className="mt-2 mr-3 inline-flex items-center text-xs font-semibold text-[#18181B] underline hover:text-[#C2410C] disabled:opacity-50"
                  >
                    Try again
                  </button>
                )}
                {msg.suggestedRoute && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(msg.suggestedRoute!);
                    }}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] hover:underline"
                  >
                    Open recommended page <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
          {sending && (
            <div className="text-xs text-[#71717A] px-2" role="status">Thinking…</div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="px-4 py-2 border-t border-[#E4E4E7] bg-white flex flex-wrap gap-1.5">
          {quickPrompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => sendQuestion(p)}
              className="text-xs px-2.5 py-1 bg-[#FAF9F6] border border-[#E4E4E7] text-[#18181B] hover:border-[#EA580C] truncate max-w-full"
            >
              {p}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(input);
          }}
          className="p-3 border-t border-[#E4E4E7] bg-white flex items-center gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            maxLength={MAX_MESSAGE_LENGTH}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe a phone issue or ask about accessories..."
            aria-label="Message Dipali Tech Assistant"
            className="flex-1 px-3 py-2 text-sm border border-[#E4E4E7] focus:outline-none focus:border-[#18181B]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="px-3.5 py-2 bg-[#C2410C] hover:bg-[#9A3412] disabled:bg-[#E4E4E7] text-white"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
