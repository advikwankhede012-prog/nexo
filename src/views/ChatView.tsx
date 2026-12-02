import { useEffect, useRef, useState } from 'react';
import { Send, Sparkles, User as UserIcon, Loader2, AlertCircle, Menu, Square } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { fetchMessages, insertMessage, requestAiReply, touchChat } from '@/lib/chatService';
import { supabase } from '@/lib/supabase';
import type { Message } from '@/types/database';

interface ChatViewProps {
  chatId: string;
  chatTitle: string;
  onMenu: () => void;
  onChatChanged: () => void;
  onAiReply?: () => void;
}

export function ChatView({ chatId, chatTitle, onMenu, onChatChanged, onAiReply }: ChatViewProps) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    fetchMessages(chatId)
      .then((msgs) => mounted && setMessages(msgs))
      .catch(() => mounted && setError('Unable to load this conversation right now. Please try again.'))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, [chatId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, streamingText]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || sending) return;

    setError(null);
    setInput('');
    autoResize();

    // optimistic user message
    const userMsg = await insertMessage(chatId, 'user', text).catch(() => {
      setError('Unable to send that message right now. Please try again.');
      return null;
    });
    if (!userMsg) return;
    setMessages((m) => [...m, userMsg]);
    onChatChanged();

    // if this is the first message, rename chat from the prompt
    if (messages.length === 0) {
      const title = text.slice(0, 50) + (text.length > 50 ? '…' : '');
      await supabase.from('chats').update({ title }).eq('id', chatId);
      onChatChanged();
    }

    // build context for AI
    const history = [...messages, userMsg].map((m) => ({ role: m.role, content: m.content }));

    setSending(true);
    setStreamingText('');
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const full = await requestAiReply(
        history,
        (chunk) => setStreamingText((prev) => prev + chunk),
        controller.signal,
      );

      const aiMsg = await insertMessage(chatId, 'assistant', full || '');
      setMessages((m) => [...m, aiMsg]);
      setStreamingText('');
      await touchChat(chatId);
      onChatChanged();
      onAiReply?.();
    } catch (err) {
      if (controller.signal.aborted) {
        // user stopped — save partial
        if (streamingText) {
          const partial = await insertMessage(chatId, 'assistant', streamingText);
          setMessages((m) => [...m, partial]);
        }
      } else {
        setError(err instanceof Error ? err.message : 'Temporary AI service issue. Please try again.');
      }
      setStreamingText('');
    } finally {
      setSending(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const autoResize = () => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = Math.min(el.scrollHeight, 200) + 'px';
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-white dark:bg-slate-950">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex-shrink-0">
        <button onClick={onMenu} className="lg:hidden text-slate-500 hover:text-slate-700 dark:hover:text-slate-200">
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-brand-500 flex-shrink-0" />
          <span className="font-medium text-slate-900 dark:text-white truncate">{chatTitle}</span>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin">
        <div className="max-w-3xl mx-auto px-4 py-6">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : messages.length === 0 && !streamingText ? (
            <EmptyState />
          ) : (
            <div className="space-y-6">
              {messages.map((msg) => (
                <MessageBubble key={msg.id} role={msg.role} content={msg.content} userName={user?.email?.split('@')[0] || 'You'} />
              ))}
              {streamingText && (
                <MessageBubble role="assistant" content={streamingText} streaming userName="NEXO" />
              )}
              {sending && !streamingText && (
                <div className="flex items-center gap-2 text-slate-400 pl-11">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Thinking…</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="max-w-3xl w-full mx-auto px-4 pb-2">
          <div className="flex items-center gap-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-4 py-2.5 text-sm text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* Input */}
      <div className="flex-shrink-0 border-t border-slate-200 dark:border-slate-800 p-4">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-end gap-2 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20 transition-all">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => { setInput(e.target.value); autoResize(); }}
              onKeyDown={onKeyDown}
              placeholder="Send a message…"
              rows={1}
              className="flex-1 bg-transparent outline-none resize-none text-slate-900 dark:text-white placeholder:text-slate-400 max-h-48"
            />
            {sending ? (
              <button onClick={handleStop} className="flex-shrink-0 w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors">
                <Square className="w-4 h-4" fill="currentColor" />
              </button>
            ) : (
              <button
                onClick={handleSend}
                disabled={!input.trim()}
                className="flex-shrink-0 w-9 h-9 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-white transition-all active:scale-95"
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="text-center text-xs text-slate-400 dark:text-slate-600 mt-2">
            NEXO can make mistakes. Check important info.
          </p>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ role, content, streaming, userName }: { role: 'user' | 'assistant'; content: string; streaming?: boolean; userName: string }) {
  const isUser = role === 'user';
  return (
    <div className={`flex gap-3 animate-fade-in ${isUser ? 'flex-row-reverse' : ''}`}>
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isUser ? 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300' : 'bg-gradient-to-br from-brand-500 to-brand-700 text-white'}`}>
        {isUser ? <UserIcon className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
      </div>
      <div className={`flex-1 min-w-0 ${isUser ? 'flex flex-col items-end' : ''}`}>
        <p className="text-xs font-medium text-slate-400 dark:text-slate-500 mb-1">{isUser ? userName : 'NEXO'}</p>
        <div className={`rounded-2xl px-4 py-2.5 inline-block ${isUser ? 'bg-brand-600 text-white rounded-tr-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-tl-sm'}`}>
          <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
            {content}
            {streaming && <span className="inline-block w-1.5 h-4 ml-0.5 bg-brand-500 animate-pulse align-text-bottom" />}
          </p>
        </div>
      </div>
    </div>
  );
}

function EmptyState() {
  const suggestions = [
    'Explain quantum computing in simple terms',
    'Write a poem about the ocean',
    'Help me plan a weekend trip',
    'What are the latest AI trends?',
  ];
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white mb-4 shadow-xl shadow-brand-600/20">
        <Sparkles className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1">Start chatting</h2>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Send a message to begin your conversation</p>
      <div className="grid sm:grid-cols-2 gap-2 max-w-lg w-full">
        {suggestions.map((s) => (
          <div key={s} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 py-3 text-sm text-slate-600 dark:text-slate-400 text-left">
            {s}
          </div>
        ))}
      </div>
    </div>
  );
}
