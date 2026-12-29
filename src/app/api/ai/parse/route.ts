import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { buildSystemPrompt, sanitizeParsed } from '@/lib/ai/parseCommand';
import type { Account, Category } from '@/lib/types';

export const dynamic = 'force-dynamic';

const MAX_TEXT = 500;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: 'UNAUTHORIZED', message: 'Login ke server dulu untuk memakai fitur AI.' },
      { status: 401 }
    );
  }

  const model = process.env.NINEROUTER_MODEL;
  const apiKey = process.env.NINEROUTER_API_KEY || '';
  const baseUrl = (process.env.NINEROUTER_BASE_URL || 'http://localhost:20128/v1').replace(/\/+$/, '');
  if (!model) {
    return NextResponse.json(
      { error: 'AI_NOT_CONFIGURED', message: 'NINEROUTER_MODEL belum diatur di server (.env).' },
      { status: 503 }
    );
  }

  let body: { text?: unknown; accounts?: Account[]; categories?: Category[]; today?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'BAD_REQUEST', message: 'Body tidak valid.' }, { status: 400 });
  }

  const text = typeof body.text === 'string' ? body.text.trim().slice(0, MAX_TEXT) : '';
  const accounts = Array.isArray(body.accounts) ? body.accounts : [];
  const categories = Array.isArray(body.categories) ? body.categories : [];
  const today =
    typeof body.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.today)
      ? body.today
      : new Date().toISOString().slice(0, 10);

  if (!text || accounts.length === 0) {
    return NextResponse.json({ error: 'BAD_REQUEST', message: 'Teks atau akun kosong.' }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        stream: false,
        messages: [
          { role: 'system', content: buildSystemPrompt(accounts, categories, today) },
          { role: 'user', content: text },
        ],
      }),
    });

    if (!res.ok) {
      console.error('9router error', res.status, (await res.text()).slice(0, 300));
      return NextResponse.json(
        { error: 'AI_UPSTREAM', message: `9router membalas error (${res.status}).` },
        { status: 502 }
      );
    }

    const json = await res.json();
    const content: string = json?.choices?.[0]?.message?.content ?? '';
    const transactions = sanitizeParsed(content, accounts, categories, today);
    return NextResponse.json({ transactions });
  } catch (err) {
    console.error('AI parse failed:', err);
    const aborted = err instanceof Error && err.name === 'AbortError';
    return NextResponse.json(
      {
        error: 'AI_FAILED',
        message: aborted ? 'AI terlalu lama merespons.' : 'Gagal memproses perintah. Coba ulangi dengan kalimat lain.',
      },
      { status: 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}
