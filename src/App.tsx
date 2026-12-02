import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { AuthPage } from '@/components/auth/AuthPage';
import { Sidebar } from '@/components/layout/Sidebar';
import { Dashboard } from '@/views/Dashboard';
import { ChatView } from '@/views/ChatView';
import { AdminDashboard } from '@/views/AdminDashboard';
import { FullPageLoader } from '@/components/ui/Spinner';
import { fetchChats, createChat } from '@/lib/chatService';
import { useTokenUsage } from '@/hooks/useTokenUsage';
import { TokenMeter } from '@/components/ui/TokenMeter';
import type { Chat } from '@/types/database';

type View = 'dashboard' | 'chat' | 'profile' | 'settings' | 'admin';

function AppShell() {
  const { user, loading } = useAuth();
  const [chats, setChats] = useState<Chat[]>([]);
  const [loadingChats, setLoadingChats] = useState(false);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [view, setView] = useState<View>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { usage, refresh: refreshUsage } = useTokenUsage();
  const loadChats = async () => {
    setLoadingChats(true);
    try {
      const data = await fetchChats();
      setChats(data);
    } catch (e) {
      console.error('Failed to load chats:', e);
    } finally {
      setLoadingChats(false);
    }
  };

  useEffect(() => {
    if (user) loadChats();
  }, [user]);

  const activeChat = chats.find((c) => c.id === activeChatId) ?? null;

  const handleNewChat = async () => {
    try {
      const chat = await createChat('New Chat');
      setChats((c) => [chat, ...c]);
      setActiveChatId(chat.id);
      setView('chat');
      setSidebarOpen(false);
    } catch (e) {
      console.error('Failed to create chat:', e);
    }
  };

  const handleOpenChat = (id: string) => {
    setActiveChatId(id);
    setView('chat');
    setSidebarOpen(false);
  };

  const handleHome = () => {
    setView('dashboard');
    setActiveChatId(null);
    setSidebarOpen(false);
  };

  if (loading) return <FullPageLoader label="Loading NEXO…" />;

  if (!user) return <AuthPage />;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        loadingChats={loadingChats}
        onSelectChat={handleOpenChat}
        onNewChat={handleNewChat}
        onChatChanged={loadChats}
        onHome={handleHome}
        onProfile={() => { setView('profile'); setSidebarOpen(false); }}
        onSettings={() => { setView('settings'); setSidebarOpen(false); }}
        onAdmin={() => { setView('admin'); setSidebarOpen(false); }}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <main className="flex-1 flex flex-col min-w-0">
        {view === 'dashboard' && (
          <Dashboard chats={chats} onOpenChat={handleOpenChat} onNewChat={handleNewChat} tokenMeter={
            usage ? <TokenMeter used={usage.used} quota={usage.quota} periodEnd={usage.period_end} /> : null
          } />
        )}
        {view === 'chat' && activeChat && (
          <ChatView
            key={activeChat.id}
            chatId={activeChat.id}
            chatTitle={activeChat.title}
            onMenu={() => setSidebarOpen(true)}
            onChatChanged={loadChats}
            onAiReply={refreshUsage}
          />
        )}
        {view === 'chat' && !activeChat && (
          <Dashboard chats={chats} onOpenChat={handleOpenChat} onNewChat={handleNewChat} />
        )}
        {view === 'profile' && <PlaceholderView title="Profile" subtitle="Coming in Phase 7" />}
        {view === 'settings' && <PlaceholderView title="Settings" subtitle="Coming in Phase 8" />}
        {view === 'admin' && <AdminDashboard />}
      </main>
    </div>
  );
}

function PlaceholderView({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
      <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1">{title}</h2>
      <p className="text-sm text-slate-400 dark:text-slate-500">{subtitle}</p>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ThemeProvider>
  );
}
