export type SubscriptionPlan = 'trial' | 'student' | 'basic' | 'premium' | 'pro' | 'team';

export type ProfileRole = 'user' | 'admin';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  plan: SubscriptionPlan;
  role: ProfileRole;
  trial_starts_at: string | null;
  trial_ends_at: string | null;
  created_at: string;
}

export interface Chat {
  id: string;
  user_id: string;
  title: string;
  pinned: boolean;
  shared: boolean;
  created_at: string;
  updated_at: string;
}

export type MessageRole = 'user' | 'assistant';

export interface Message {
  id: string;
  chat_id: string;
  user_id: string;
  role: MessageRole;
  content: string;
  created_at: string;
}
