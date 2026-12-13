-- RG SELLPILOT: app-side daily quota and encrypted BYOK storage.
-- Apply in Supabase SQL Editor. Provider credits/billing are separate from these internal credits.
create table if not exists public.rg_ai_credit_balances (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 100 check (balance >= 0 and balance <= 100),
  reset_at timestamptz not null default (date_trunc('day', now() at time zone 'UTC') at time zone 'UTC'),
  updated_at timestamptz not null default now()
);
create table if not exists public.rg_magic_hour_keys (
  user_id uuid primary key references auth.users(id) on delete cascade,
  ciphertext text not null,
  iv text not null,
  auth_tag text not null,
  updated_at timestamptz not null default now()
);
alter table public.rg_ai_credit_balances enable row level security;
alter table public.rg_magic_hour_keys enable row level security;
revoke all on public.rg_ai_credit_balances from anon, authenticated;
revoke all on public.rg_magic_hour_keys from anon, authenticated;
create or replace function public.rg_consume_ai_credits(p_user_id uuid, p_amount integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.rg_ai_credit_balances%rowtype; today_start timestamptz;
begin
 if p_amount is null or p_amount < 1 or p_amount > 100 then raise exception 'Invalid credit amount'; end if;
 today_start := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
 insert into public.rg_ai_credit_balances(user_id,balance,reset_at) values(p_user_id,100,today_start) on conflict(user_id) do nothing;
 select * into r from public.rg_ai_credit_balances where user_id=p_user_id for update;
 if r.reset_at < today_start then update public.rg_ai_credit_balances set balance=100,reset_at=today_start,updated_at=now() where user_id=p_user_id returning * into r; end if;
 if r.balance < p_amount then return jsonb_build_object('ok',false,'remaining',r.balance,'resetAt',r.reset_at); end if;
 update public.rg_ai_credit_balances set balance=balance-p_amount,updated_at=now() where user_id=p_user_id returning * into r;
 return jsonb_build_object('ok',true,'remaining',r.balance,'resetAt',r.reset_at);
end; $$;
create or replace function public.rg_refund_ai_credits(p_user_id uuid, p_amount integer)
returns void language sql security definer set search_path = public as $$
 update public.rg_ai_credit_balances set balance=least(100,balance+greatest(0,least(p_amount,100))),updated_at=now()
 where user_id=p_user_id and reset_at >= (date_trunc('day', now() at time zone 'UTC') at time zone 'UTC');
$$;
revoke all on function public.rg_consume_ai_credits(uuid,integer) from public, anon, authenticated;
revoke all on function public.rg_refund_ai_credits(uuid,integer) from public, anon, authenticated;
grant execute on function public.rg_consume_ai_credits(uuid,integer) to service_role;
grant execute on function public.rg_refund_ai_credits(uuid,integer) to service_role;
