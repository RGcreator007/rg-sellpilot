import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createCipheriv, randomBytes } from 'node:crypto';
export const runtime = 'nodejs';
const key = () => { const raw = process.env.MAGIC_HOUR_ENCRYPTION_KEY || ''; if (!/^[0-9a-fA-F]{64}$/.test(raw)) throw new Error('MAGIC_HOUR_ENCRYPTION_KEY must be 32 bytes in hex format.'); return Buffer.from(raw, 'hex'); };
const db = () => { const u = process.env.NEXT_PUBLIC_SUPABASE_URL || ''; const k = process.env.SUPABASE_SERVICE_ROLE_KEY || ''; if (!u || !k) throw new Error('Supabase server configuration is missing.'); return createClient(u, k, { auth: { persistSession: false } }); };
async function userFor(req: NextRequest) { const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ''; const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ''; const h = req.headers.get('authorization') || ''; const token = h.startsWith('Bearer ') ? h.slice(7) : ''; if (!url || !anon || !token) return null; const client = createClient(url, anon, { auth: { persistSession: false } }); const { data } = await client.auth.getUser(token); return data.user || null; }
export async function POST(req: NextRequest) {
 try { const user = await userFor(req); if (!user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 }); const { apiKey } = await req.json(); if (typeof apiKey !== 'string' || apiKey.trim().length < 12 || apiKey.length > 500) return NextResponse.json({ error: 'Enter a valid Magic Hour API key.' }, { status: 400 });
  const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', key(), iv); const encrypted = Buffer.concat([cipher.update(apiKey.trim(), 'utf8'), cipher.final()]); const payload = { user_id: user.id, ciphertext: encrypted.toString('base64'), iv: iv.toString('base64'), auth_tag: cipher.getAuthTag().toString('base64'), updated_at: new Date().toISOString() };
  const { error } = await db().from('rg_magic_hour_keys').upsert(payload, { onConflict: 'user_id' }); if (error) throw error; return NextResponse.json({ connected: true, message: 'Magic Hour key encrypted and saved securely.' });
 } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not save the API key.' }, { status: 500 }); }
}
export async function DELETE(req: NextRequest) { try { const user = await userFor(req); if (!user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 }); const { error } = await db().from('rg_magic_hour_keys').delete().eq('user_id', user.id); if (error) throw error; return NextResponse.json({ connected: false }); } catch { return NextResponse.json({ error: 'Could not disconnect Magic Hour.' }, { status: 500 }); } }
