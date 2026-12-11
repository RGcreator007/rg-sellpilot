'use client';
import React, { FormEvent, useEffect, useState } from 'react';
import { createClient, SupabaseClient, User } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
let supabase: SupabaseClient | null = null;
if (url && key) supabase = createClient(url, key);

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'login'|'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setLoading(false); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true); setMessage('');
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { full_name: name.trim() } }
        });
        if (error) throw error;
        if (data.session) setUser(data.session.user);
        else setMessage('Signup successful. Please check your email and confirm your account, then log in.');
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        setUser(data.user);
      }
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.'); }
    finally { setBusy(false); }
  }

  if (loading) return <div className="authScreen"><div className="authCard">Loading RG SELLPILOT…</div></div>;
  if (!supabase) return <div className="authScreen"><div className="authCard"><div className="authBrand">RG SELLPILOT <span>AI</span></div><h1>Supabase setup required</h1><p>Add the Supabase Project URL and Publishable key as Vercel environment variables, then redeploy.</p><p className="authHint">Required names: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</p></div></div>;
  if (user) return <>{children}</>;

  return <main className="authScreen"><section className="authCard">
    <div className="authBrand">RG SELLPILOT <span>AI</span></div>
    <p className="authTag">Create · Sell · Grow</p>
    <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
    <p className="authSub">{mode === 'login' ? 'Log in to continue to your workspace.' : 'Sign up to create your RG SELLPILOT workspace.'}</p>
    <form onSubmit={submit}>
      {mode === 'signup' && <label>Full name<input value={name} onChange={e=>setName(e.target.value)} autoComplete="name" required /></label>}
      <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required /></label>
      <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==='login'?'current-password':'new-password'} minLength={8} required /></label>
      <button className="authSubmit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
    </form>
    {message && <p className="authMessage" role="status">{message}</p>}
    <p className="authSwitch">{mode === 'login' ? "Don't have an account?" : 'Already have an account?'} <button onClick={()=>{setMode(mode==='login'?'signup':'login');setMessage('');}}> {mode==='login'?'Sign up':'Log in'}</button></p>
    <p className="authFoot">Free account · No automatic billing</p>
  </section></main>;
}
