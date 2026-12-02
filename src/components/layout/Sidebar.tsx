import { Sparkles, Plus, Search, MessageSquare, Pin, Trash2, Pencil, Share2, LogOut, Sun, Moon, LayoutGrid, User as UserIcon, Settings, ShieldCheck, X, Check } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';
import type { Chat } from '@/types/database';

interface SidebarProps {
  chats: Chat[];
  activeChatId: string | null;
  loadingChats: boolean;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onChatChanged: () => void;
  onHome: () => void;
  onProfile: () => void;
  onSettings: () => void;
  onAdmin: () => void;
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ chats, activeChatId, loadingChats, onSelectChat, onNewChat, onChatChanged, onHome, onProfile, onSettings, onAdmin, open, onClose }: SidebarProps) {
  const { user, profile, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [search, setSearch] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const renameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renamingId) renameRef.current?.focus();
  }, [renamingId]);

  const filtered = chats
    .filter((c) => c.title.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });

  const pinned = filtered.filter((c) => c.pinned);
  const others = filtered.filter((c) => !c.pinned);

  const handleDelete = async (id: string) => {
    await supabase.from('chats').delete().eq('id', id);
    onChatChanged();
    if (activeChatId === id) onHome();
  };

  const handlePin = async (chat: Chat) => {
    await supabase.from('chats').update({ pinned: !chat.pinned }).eq('id', chat.id);
    onChatChanged();
  };

  const handleShare = async (chat: Chat) => {
    await supabase.from('chats').update({ shared: !chat.shared }).eq('id', chat.id);
    onChatChanged();
  };

  const startRename = (chat: Chat) => {
    setRenamingId(chat.id);
    setRenameValue(chat.title);
  };

  const commitRename = async () => {
    if (renamingId && renameValue.trim()) {
      await supabase.from('chats').update({ title: renameValue.trim() }).eq('id', renamingId);
      onChatChanged();
    }
    setRenamingId(null);
  };

  const initials = (profile?.full_name || user?.email || 'U')
    .split(/[\s@]/)
    .map((s) => s[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <>
      {/* Mobile overlay */}
      {open && <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={onClose} />}

      <aside className={`fixed lg:static inset-y-0 left-0 z-40 w-72 flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-transform duration-300 ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        {/* Logo + new chat */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center text-white">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">NE<span className="text-brand-600 dark:text-brand-400">X</span>O <span className="text-xs font-semibold tracking-[0.12em] text-slate-400 dark:text-slate-500">AI</span></span>
            <button onClick={onClose} className="ml-auto lg:hidden text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
              <X className="w-5 h-5" />
            </button>
          </div>
          <button
            onClick={onNewChat}
            className="w-full flex items-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 active:scale-[0.99] text-white font-medium py-2.5 px-4 transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-3">
          <div className="flex items-center gap-2 rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-2">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats…"
              className="w-full bg-transparent outline-none text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Chat list */}
        <div className="flex-1 overflow-y-auto scrollbar-thin px-2 pb-2">
          {loadingChats ? (
            <div className="space-y-2 px-2 py-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
              <p className="text-sm text-slate-400 dark:text-slate-500">
                {search ? 'No chats found' : 'No chats yet. Start a new conversation!'}
              </p>
            </div>
          ) : (
            <>
              {pinned.length > 0 && (
                <ChatSection label="Pinned" chats={pinned} activeChatId={activeChatId} onSelectChat={onSelectChat} renamingId={renamingId} setRenamingId={setRenamingId} renameValue={renameValue} setRenameValue={setRenameValue} commitRename={commitRename} renameRef={renameRef} onPin={handlePin} onDelete={handleDelete} onShare={handleShare} onRename={startRename} />
              )}
              {others.length > 0 && (
                <ChatSection label="Recent" chats={others} activeChatId={activeChatId} onSelectChat={onSelectChat} renamingId={renamingId} setRenamingId={setRenamingId} renameValue={renameValue} setRenameValue={setRenameValue} commitRename={commitRename} renameRef={renameRef} onPin={handlePin} onDelete={handleDelete} onShare={handleShare} onRename={startRename} />
              )}
            </>
          )}
        </div>

        {/* Footer: nav + user */}
        <div className="border-t border-slate-200 dark:border-slate-800 p-2 space-y-1">
          <NavButton icon={<LayoutGrid className="w-4 h-4" />} label="Dashboard" onClick={onHome} />
          <NavButton icon={<UserIcon className="w-4 h-4" />} label="Profile" onClick={onProfile} />
          <NavButton icon={<Settings className="w-4 h-4" />} label="Settings" onClick={onSettings} />
          {profile?.role === 'admin' && <NavButton icon={<ShieldCheck className="w-4 h-4" />} label="Admin console" onClick={onAdmin} />}
          <NavButton icon={theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />} label={theme === 'dark' ? 'Light mode' : 'Dark mode'} onClick={toggleTheme} />
          <div className="flex items-center gap-3 px-3 py-2 mt-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer group" onClick={() => signOut()}>
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center text-white text-xs font-semibold">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{profile?.full_name || 'User'}</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 truncate">{user?.email}</p>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span className="text-xs font-medium text-slate-400 group-hover:text-red-500 transition-colors">Sign out</span>
              <LogOut className="w-4 h-4 text-slate-400 group-hover:text-red-500 transition-colors" />
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

function ChatSection({ label, chats, activeChatId, onSelectChat, renamingId, setRenamingId, renameValue, setRenameValue, commitRename, renameRef, onPin, onDelete, onShare, onRename }: {
  label: string;
  chats: Chat[];
  activeChatId: string | null;
  onSelectChat: (id: string) => void;
  renamingId: string | null;
  setRenamingId: (id: string | null) => void;
  renameValue: string;
  setRenameValue: (v: string) => void;
  commitRename: () => void;
  renameRef: React.RefObject<HTMLInputElement>;
  onPin: (c: Chat) => void;
  onDelete: (id: string) => void;
  onShare: (c: Chat) => void;
  onRename: (c: Chat) => void;
}) {
  return (
    <div className="mb-2">
      <p className="px-3 py-1.5 text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide">{label}</p>
      {chats.map((chat) => (
        <div
          key={chat.id}
          className={`group flex items-center gap-2 rounded-lg px-3 py-2.5 cursor-pointer transition-colors mb-0.5 ${
            activeChatId === chat.id
              ? 'bg-brand-50 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
          }`}
          onClick={() => renamingId === chat.id ? undefined : onSelectChat(chat.id)}
        >
          {chat.pinned && <Pin className="w-3 h-3 flex-shrink-0 text-brand-500" fill="currentColor" />}
          {renamingId === chat.id ? (
            <input
              ref={renameRef}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenamingId(null); }}
              onClick={(e) => e.stopPropagation()}
              className="flex-1 bg-transparent outline-none text-sm text-slate-900 dark:text-white border-b border-brand-500"
            />
          ) : (
            <span className="flex-1 text-sm truncate">{chat.title}</span>
          )}

          {renamingId === chat.id ? (
            <button onClick={(e) => { e.stopPropagation(); commitRename(); }} className="text-emerald-500 hover:text-emerald-600">
              <Check className="w-4 h-4" />
            </button>
          ) : (
            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <IconAction title="Pin" onClick={(e) => { e.stopPropagation(); onPin(chat); }}><Pin className="w-3.5 h-3.5" /></IconAction>
              <IconAction title="Rename" onClick={(e) => { e.stopPropagation(); onRename(chat); }}><Pencil className="w-3.5 h-3.5" /></IconAction>
              <IconAction title="Share" onClick={(e) => { e.stopPropagation(); onShare(chat); }}><Share2 className="w-3.5 h-3.5" /></IconAction>
              <IconAction title="Delete" onClick={(e) => { e.stopPropagation(); onDelete(chat.id); }}><Trash2 className="w-3.5 h-3.5" /></IconAction>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function IconAction({ title, onClick, children }: { title: string; onClick: (e: React.MouseEvent) => void; children: React.ReactNode }) {
  return (
    <button title={title} onClick={onClick} className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
      {children}
    </button>
  );
}

function NavButton({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
      {icon}
      {label}
    </button>
  );
}
