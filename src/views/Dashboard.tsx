import { Sparkles, MessageSquare, FileText, Search as SearchIcon, Mic, Image, Video, ArrowRight, Clock, Pin } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import type { Chat } from '@/types/database';

interface DashboardProps {
  chats: Chat[];
  onOpenChat: (id: string) => void;
  onNewChat: () => void;
  tokenMeter?: React.ReactNode;
}

const quickActions = [
  { icon: MessageSquare, label: 'New Chat', desc: 'Start a conversation', color: 'bg-brand-500', action: 'chat' },
  { icon: SearchIcon, label: 'Web Search', desc: 'Search the web', color: 'bg-emerald-500', action: 'search' },
  { icon: FileText, label: 'Document AI', desc: 'Analyze documents', color: 'bg-amber-500', action: 'docs' },
  { icon: Mic, label: 'Voice Mode', desc: 'Talk with AI', color: 'bg-rose-500', action: 'voice' },
  { icon: Image, label: 'Image Gen', desc: 'Create images', color: 'bg-violet-500', action: 'image' },
  { icon: Video, label: 'Video Gen', desc: 'Create videos', color: 'bg-cyan-500', action: 'video' },
];

export function Dashboard({ chats, onOpenChat, onNewChat, tokenMeter }: DashboardProps) {
  const { profile, user } = useAuth();
  const firstName = profile?.full_name?.split(' ')[0] || 'there';
  const trialActive = profile?.plan === 'trial' && profile?.trial_ends_at && new Date(profile.trial_ends_at) > new Date();
  const daysLeft = trialActive ? Math.ceil((new Date(profile!.trial_ends_at!).getTime() - Date.now()) / 86400000) : 0;
  const recent = [...chats].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()).slice(0, 6);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
        {/* Welcome */}
        <div className="mb-10 animate-slide-up">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white shadow-lg shadow-brand-600/20">
              <Sparkles className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                {greeting}, {firstName}!
              </h1>
              <p className="text-slate-500 dark:text-slate-400">How can I help you today?</p>
            </div>
          </div>
          {trialActive && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-4 py-2 text-sm text-amber-700 dark:text-amber-300">
              <Clock className="w-4 h-4" />
              <span className="font-medium">Free trial</span>
              <span>· {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left</span>
            </div>
          )}
        </div>

        {/* Token usage */}
        {tokenMeter}

        {/* Quick start prompt */}
        <button
          onClick={onNewChat}
          className="w-full mb-10 group flex items-center gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-brand-400 dark:hover:border-brand-600 hover:shadow-lg transition-all text-left animate-slide-up"
        >
          <div className="w-10 h-10 rounded-xl bg-brand-100 dark:bg-brand-950/50 flex items-center justify-center text-brand-600 dark:text-brand-400 group-hover:scale-110 transition-transform">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <p className="font-medium text-slate-900 dark:text-white">Start a new conversation</p>
            <p className="text-sm text-slate-400 dark:text-slate-500">Ask anything, brainstorm ideas, or get help with a task</p>
          </div>
          <ArrowRight className="w-5 h-5 text-slate-300 group-hover:text-brand-500 group-hover:translate-x-1 transition-all" />
        </button>

        {/* Quick actions */}
        <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mb-10">
          {quickActions.map((action, i) => (
            <button
              key={action.label}
              onClick={() => action.action === 'chat' && onNewChat()}
              className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:shadow-lg hover:-translate-y-0.5 transition-all text-left animate-slide-up"
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <div className={`w-10 h-10 rounded-xl ${action.color} flex items-center justify-center text-white mb-3 group-hover:scale-110 transition-transform`}>
                <action.icon className="w-5 h-5" />
              </div>
              <p className="font-medium text-slate-900 dark:text-white text-sm">{action.label}</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{action.desc}</p>
            </button>
          ))}
        </div>

        {/* Recent chats */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Recent Chats</h2>
          {chats.length > 0 && (
            <button onClick={onNewChat} className="text-sm text-brand-600 dark:text-brand-400 hover:underline">
              View all
            </button>
          )}
        </div>

        {recent.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-12 text-center">
            <MessageSquare className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
            <p className="text-slate-500 dark:text-slate-400 mb-1">No conversations yet</p>
            <p className="text-sm text-slate-400 dark:text-slate-500">Start your first chat to see it here</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {recent.map((chat, i) => (
              <button
                key={chat.id}
                onClick={() => onOpenChat(chat.id)}
                className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-brand-400 dark:hover:border-brand-600 hover:shadow-md transition-all text-left animate-slide-up"
                style={{ animationDelay: `${i * 30}ms` }}
              >
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 group-hover:bg-brand-50 dark:group-hover:bg-brand-950/40 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors flex-shrink-0">
                    {chat.pinned ? <Pin className="w-4 h-4" fill="currentColor" /> : <MessageSquare className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white text-sm truncate">{chat.title}</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{formatRelative(chat.updated_at)}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-brand-500 group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                </div>
              </button>
            ))}
          </div>
        )}

        <p className="text-center text-xs text-slate-400 dark:text-slate-600 mt-12">
          Signed in as {user?.email}
        </p>
      </div>
    </div>
  );
}

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(iso).toLocaleDateString();
}
