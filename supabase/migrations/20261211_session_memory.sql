-- Add session memory columns to profiles table
alter table profiles
  add column if not exists last_session_summary text,
  add column if not exists last_session_context jsonb,
  add column if not exists last_session_at timestamptz;
