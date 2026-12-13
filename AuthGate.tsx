
'use client';

import React, { FormEvent, useEffect, useState } from 'react';
import { createClient, User } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabase = url && key ? createClient(url, key) : null;

type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';

export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setMessage('Supabase configuration is missing. Please check your environment variables.');
      return;
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setMessage(error.message);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === 'PASSWORD_RECOVERY') {
        setMode('reset');
        setMessage('Enter your new password below.');
      }
    });

    return () => data.subscription.unsubscribe();
  }, []);

  async function signInWithGoogle() {
    if (!supabase) return;
    setBusy(true);
    setMessage('');
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Google sign-in could not start. Please try again.');
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMessage('');

    try {
      if (mode === 'forgot') {
        if (!email.trim()) throw new Error('Please enter your email address.');
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo: window.location.origin }
        );
        if (error) throw error;
        setMessage('Password recovery email sent. Open the latest email and follow its link.');
      } else if (mode === 'reset') {
        if (password.length < 8) throw new Error('Password must contain at least 8 characters.');
        if (password !== confirmPassword) throw new Error('Passwords do not match.');
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        await supabase.auth.signOut();
        setUser(null);
        setPassword('');
        setConfirmPassword('');
        setMode('login');
        setMessage('Password updated successfully! Please log in with your new password.');
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: name.trim() } },
        });
        if (error) throw error;
        if (data.session) {
          setUser(data.session.user);
        } else {
          setMode('login');
          setMessage('Account created! Please check your email to confirm your account, then log in.');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setUser(data.user);
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="modernAuthLoading">Loading your workspace...</div>;
  if (user && mode !== 'reset') return <>{children}</>;

  const heading =
    mode === 'signup' ? 'Create your account' :
    mode === 'forgot' ? 'Reset your password' :
    mode === 'reset' ? 'Create new password' : 'Welcome back!';

  return (
    <main className="modernAuth">
      <section className="modernAuthVisual">
        <div className="modernBrand">
          <div className="modernBrandIcon">RG</div>
          <span>RG SELLPILOT</span>
        </div>
        <div className="visualContent">
          <span className="visualTag">✦ YOUR BUSINESS, SUPERCHARGED</span>
          <h1>Create more.<br />Sell smarter.<br /><span>Grow faster.</span></h1>
          <p>Your all-in-one AI workspace to create content, manage products and grow your business.</p>
          <div className="visualFeatures">
            <div><span>✦</span> AI-powered content creation</div>
            <div><span>↗</span> Smarter social growth</div>
            <div><span>◈</span> One workspace for your business</div>
          </div>
        </div>
        <div className="visualFooter">CREATE <i>•</i> SELL <i>•</i> GROW</div>
        <div className="visualOrb orbOne" />
        <div className="visualOrb orbTwo" />
      </section>

      <section className="modernAuthPanel">
        <div className="authTopBrand">RG SELLPILOT <span>AI</span></div>
        <div className="modernAuthForm">
          <div className="formEyebrow">WELCOME TO YOUR WORKSPACE</div>
          <h2>{heading}</h2>
          <p className="formDescription">
            {mode === 'login' && 'Enter your details to access your workspace.'}
            {mode === 'signup' && 'Start building and growing your business today.'}
            {mode === 'forgot' && 'Enter your registered email to receive a password reset link.'}
            {mode === 'reset' && 'Choose a new password for your account.'}
          </p>

          {(mode === 'login' || mode === 'signup') && (
            <div className="authModeTabs">
              <button type="button" className={mode === 'login' ? 'active' : ''}
                onClick={() => { setMode('login'); setMessage(''); }}>Log in</button>
              <button type="button" className={mode === 'signup' ? 'active' : ''}
                onClick={() => { setMode('signup'); setMessage(''); }}>Sign up</button>
            </div>
          )}

          {(mode === 'login' || mode === 'signup') && (
            <>
              <button className="googleAuthButton" type="button" onClick={signInWithGoogle} disabled={busy}>
                <span className="googleMark">G</span> Continue with Google
              </button>
              <div className="authDivider"><span>or continue with email</span></div>
            </>
          )}

          <form onSubmit={submit}>
            {mode === 'signup' && (
              <label className="modernField">Full name
                <input value={name} onChange={e => setName(e.target.value)}
                  placeholder="Enter your full name" autoComplete="name" required />
              </label>
            )}
            {mode !== 'reset' && (
              <label className="modernField">Email address
                <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com" autoComplete="email" required />
              </label>
            )}
            {(mode === 'login' || mode === 'signup' || mode === 'reset') && (
              <label className="modernField">
                {mode === 'reset' ? 'New password' : 'Password'}
                <div className="passwordWrap">
                  <input type={showPassword ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder={mode === 'reset' ? 'Enter new password' : 'Enter your password'}
                    minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
                  <button type="button" className="showPassword"
                    onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button>
                </div>
                {mode !== 'login' && <small>Use at least 8 characters.</small>}
              </label>
            )}
            {mode === 'reset' && (
              <label className="modernField">Confirm new password
                <input type={showPassword ? 'text' : 'password'} value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Enter password again" minLength={8} autoComplete="new-password" required />
              </label>
            )}
            <button className="modernSubmit" type="submit" disabled={busy}>
              {busy ? 'Please wait...' :
                mode === 'login' ? 'Log in to workspace  →' :
                mode === 'signup' ? 'Create free account  →' :
                mode === 'forgot' ? 'Send recovery email  →' : 'Update password  →'}
            </button>
          </form>

          {mode === 'login' && <div className="forgotLink">
            <button type="button" onClick={() => { setMode('forgot'); setMessage(''); }}>Forgot password?</button>
          </div>}
          {message && <div className="modernAuthMessage">{message}</div>}
          <div className="modernAuthSwitch">
            {mode === 'login' && <>Don't have an account?
              <button type="button" onClick={() => { setMode('signup'); setMessage(''); }}>Create account</button></>}
            {mode === 'signup' && <>Already have an account?
              <button type="button" onClick={() => { setMode('login'); setMessage(''); }}>Log in</button></>}
            {(mode === 'forgot' || mode === 'reset') && <button type="button"
              onClick={() => { setMode('login'); setMessage(''); }}>← Back to login</button>}
          </div>
          <div className="modernSecurity">◈ Secure authentication powered by Supabase</div>
          <div className="modernFreeNote">Free account · No automatic billing</div>
        </div>
      </section>

      <style jsx global>{`
        .modernAuth, .modernAuth * { box-sizing: border-box; }
        .modernAuth { min-height:100vh; display:grid; grid-template-columns:1fr 1fr; background:#fff; color:#17213b; font-family:Arial,sans-serif; }
        .modernAuthVisual { position:relative; overflow:hidden; min-height:100vh; padding:42px 8%; display:flex; flex-direction:column; justify-content:space-between; background:linear-gradient(145deg,#111b3b 0%,#29205f 55%,#5932d8 100%); color:white; }
        .modernBrand { display:flex; align-items:center; gap:12px; font-size:18px; font-weight:800; letter-spacing:1px; z-index:2; }
        .modernBrandIcon { width:43px; height:43px; border-radius:13px; display:grid; place-items:center; background:#fff; color:#5932d8; font-weight:900; }
        .visualContent { position:relative; z-index:2; max-width:510px; margin:55px 0; }
        .visualTag { display:inline-block; padding:10px 14px; border:1px solid #ffffff45; border-radius:30px; font-size:10px; letter-spacing:1.5px; color:#ded6ff; }
        .visualContent h1 { font-size:clamp(42px,5vw,68px); line-height:1.08; letter-spacing:-2px; margin:26px 0 20px; }
        .visualContent h1 span { color:#b9a7ff; }
        .visualContent p { color:#d0cbed; line-height:1.8; max-width:420px; font-size:15px; }
        .visualFeatures { display:grid; gap:17px; margin-top:35px; color:#eeeaff; font-size:14px; }
        .visualFeatures span { color:#c2afff; margin-right:10px; }
        .visualFooter { position:relative; z-index:2; color:#d7ceff; font-size:11px; letter-spacing:3px; }
        .visualFooter i { color:#b8a4ff; font-style:normal; }
        .visualOrb { position:absolute; border:1px solid #ffffff16; border-radius:50%; pointer-events:none; }
        .orbOne { width:420px; height:420px; right:-180px; top:12%; box-shadow:0 0 0 45px #ffffff08,0 0 0 90px #ffffff06; }
        .orbTwo { width:260px; height:260px; right:10%; bottom:-150px; background:#ffffff08; }
        .modernAuthPanel { display:flex; flex-direction:column; align-items:center; justify-content:center; padding:45px 8%; }
        .authTopBrand { display:none; }
        .modernAuthForm { width:100%; max-width:430px; }
        .formEyebrow { color:#6946df; font-size:10px; font-weight:800; letter-spacing:1.8px; }
        .modernAuthForm h2 { font-size:34px; letter-spacing:-1px; margin:13px 0 9px; color:#17213b; }
        .formDescription { color:#8490a5; font-size:14px; line-height:1.6; margin:0 0 28px; }
        .authModeTabs { display:grid; grid-template-columns:1fr 1fr; background:#f3f4fa; border-radius:12px; padding:5px; margin-bottom:26px; }
        .authModeTabs button { border:0; background:transparent; border-radius:9px; padding:12px; color:#7d879b; font-weight:700; cursor:pointer; }
        .authModeTabs button.active { background:#fff; color:#6039dc; box-shadow:0 2px 9px #20264a12; }
        .modernField { display:block; margin:0 0 19px; color:#34405a; font-size:13px; font-weight:700; }
        .modernField input { display:block; width:100%; height:51px; margin-top:9px; padding:0 15px; border:1px solid #e1e5ef; border-radius:10px; outline:none; background:#fff; color:#17213b; font-size:14px; }
        .modernField input:focus { border-color:#7049e8; box-shadow:0 0 0 3px #7049e817; }
        .modernField small { display:block; color:#929bad; margin-top:7px; font-weight:400; }
        .passwordWrap { position:relative; }
        .passwordWrap input { padding-right:65px; }
        .showPassword { position:absolute; right:13px; top:24px; border:0; background:none; color:#6946df; font-size:12px; font-weight:700; cursor:pointer; }
        .googleAuthButton { width:100%; height:50px; display:flex; align-items:center; justify-content:center; gap:12px; border:1px solid #dce1eb; border-radius:10px; background:#fff; color:#26324a; font-weight:700; font-size:14px; cursor:pointer; }
        .googleAuthButton:disabled { opacity:.6; cursor:wait; }
        .googleMark { font-size:19px; font-weight:900; color:#4285f4; }
        .authDivider { display:flex; align-items:center; gap:12px; margin:18px 0; color:#8993a7; font-size:12px; }
        .authDivider:before,.authDivider:after { content:''; flex:1; height:1px; background:#e8ebf2; }
        .modernSubmit { width:100%; border:0; border-radius:10px; height:53px; background:linear-gradient(100deg,#5934d7,#7951ef); color:white; font-weight:800; font-size:14px; cursor:pointer; box-shadow:0 8px 20px #6946df30; }
        .modernSubmit:disabled { opacity:.65; cursor:wait; }
        .modernAuthMessage { margin-top:17px; padding:13px; border-radius:9px; background:#f2efff; color:#5134b3; font-size:13px; line-height:1.6; }
        .modernAuthSwitch { text-align:center; margin-top:25px; color:#8490a5; font-size:13px; }
        .modernAuthSwitch button, .forgotLink button { border:0; background:none; color:#6946df; font-weight:800; cursor:pointer; margin-left:5px; }
        .forgotLink { text-align:right; margin-top:14px; font-size:13px; }
        .forgotLink button { margin:0; }
        .modernSecurity { text-align:center; margin-top:35px; color:#8993a6; font-size:11px; }
        .modernFreeNote { text-align:center; margin-top:12px; color:#a0a8b6; font-size:11px; }
        .modernAuthLoading { min-height:100vh; display:grid; place-items:center; color:#6541db; font-family:Arial,sans-serif; }
        @media(max-width:800px) {
          .modernAuth { grid-template-columns:1fr; }
          .modernAuthVisual { display:none; }
          .modernAuthPanel { min-height:100vh; padding:30px 22px; background:linear-gradient(180deg,#f7f5ff,#fff 38%); }
          .authTopBrand { display:block; margin-bottom:42px; color:#242044; font-weight:900; letter-spacing:1px; }
          .authTopBrand span { color:#7049e8; font-size:11px; }
          .modernAuthForm h2 { font-size:30px; }
        }
      `}</style>
    </main>
  );
}
