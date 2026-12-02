import { supabase } from '@/lib/supabase';
import type { Chat, Message } from '@/types/database';

export async function fetchChats(): Promise<Chat[]> {
  const { data, error } = await supabase
    .from('chats')
    .select('*')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return data as Chat[];
}

export async function createChat(title = 'New Chat'): Promise<Chat> {
  const { data, error } = await supabase
    .from('chats')
    .insert({ title })
    .select()
    .single();
  if (error) throw error;
  return data as Chat;
}

export async function fetchMessages(chatId: string): Promise<Message[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('chat_id', chatId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data as Message[];
}

export async function insertMessage(chatId: string, role: 'user' | 'assistant', content: string): Promise<Message> {
  const { data, error } = await supabase
    .from('messages')
    .insert({ chat_id: chatId, role, content })
    .select()
    .single();
  if (error) throw error;
  return data as Message;
}

export async function updateChatTitle(chatId: string, title: string): Promise<void> {
  const { error } = await supabase.from('chats').update({ title }).eq('id', chatId);
  if (error) throw error;
}

export async function touchChat(chatId: string): Promise<void> {
  const { error } = await supabase.from('chats').update({ updated_at: new Date().toISOString() }).eq('id', chatId);
  if (error) throw error;
}

const genericAiError = 'Temporary AI service issue. Please try again.';

export async function requestAiReply(
  messages: { role: 'user' | 'assistant'; content: string }[],
  onComplete: (text: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) throw new Error('Please sign in to continue.');

  const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-router`;
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ messages }),
    signal,
  });

  const payload = await response.json().catch(() => null) as {
    ok?: boolean;
    data?: { content?: unknown } | null;
    error?: { code?: string; message?: string } | null;
  } | null;

  if (!response.ok || !payload?.ok || typeof payload.data?.content !== 'string') {
    if (payload?.error?.code === 'TOKENS_EXHAUSTED') {
      throw new Error(payload.error.message || 'You have used all the tokens available in your plan. Upgrade or wait for your monthly reset to keep chatting.');
    }
    throw new Error(genericAiError);
  }

  onComplete(payload.data.content);
  return payload.data.content;
}
