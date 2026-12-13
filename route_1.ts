import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createCipheriv, randomBytes } from 'node:crypto';

export const runtime = 'nodejs';
const key = () => {
  const raw = process.env.MAGIC_HOUR_ENCRYPTION_KEY || '';
  if (!/^[0-9a-fA-F]{64}$/.test(raw)) throw new Error('MAGIC_HOUR_ENCRYPTION_KEY must be 64 hexadecimal characters (32 bytes).');
  return Buffer.from(raw, 'hex');
};
const supabaseKey = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
async function getUser(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const anon = supabaseKey();
  const bearer = req.headers.get('authorization') || '';
  const token = bearer.startsWith('Bearer ') ? bearer.slice(7).trim() : '';
  if (!url || !anon || !token) return null;
  const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.getUser(token);
  return error ? null : data.user;
}
function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !service) throw new Error('Supabase server configuration is missing.');
  return createClient(url, service, { auth: { persistSession: false } });
}
export async function POST(req: NextRequest) {
  try {
    const user = await getUser(req);
    if (!user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
    const body = await req.json();
    const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
    if (apiKey.length < 12 || apiKey.length > 500) return NextResponse.json({ error: 'Enter a valid Magic Hour API key.' }, { status: 400 });
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key(), iv);
    const encrypted = Buffer.concat([cipher.update(apiKey, 'utf8'), cipher.final()]);
    const { error } = await adminClient().from('rg_magic_hour_keys').upsert({
      user_id: user.id, ciphertext: encrypted.toString('base64'), iv: iv.toString('base64'),
      auth_tag: cipher.getAuthTag().toString('base64'), updated_at: new Date().toISOString()
    }, { onConflict: 'user_id' });
    if (error) throw error;
    return NextResponse.json({ connected: true, message: 'Magic Hour key encrypted and saved securely.' });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not save the API key.' }, { status: 500 });
  }
}
export async function DELETE(req: NextRequest) {
  try {
    const user = await getUser(req);
    if (!user) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
    const { error } = await adminClient().from('rg_magic_hour_keys').delete().eq('user_id', user.id);
    if (error) throw error;
    return NextResponse.json({ connected: false });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not disconnect Magic Hour.' }, { status: 500 });
  }
}
