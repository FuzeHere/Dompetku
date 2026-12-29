import type { Account, Category, TransactionType } from '../types';

export interface ParsedTransaction {
  type: TransactionType;
  amount: number;
  accountId: string;
  toAccountId?: string;
  categoryId?: string;
  date: string;
  note: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function buildSystemPrompt(accounts: Account[], categories: Category[], today: string): string {
  const acc = accounts.map((a) => `- ${a.id} | ${a.name} (${a.type})`).join('\n');
  const cat = categories.map((c) => `- ${c.id} | ${c.name} (${c.type})`).join('\n');
  return [
    'Kamu adalah asisten pencatat keuangan pribadi berbahasa Indonesia.',
    'Ubah perintah pengguna menjadi daftar transaksi. Balas HANYA dengan JSON valid, tanpa markdown, tanpa penjelasan.',
    'Format: {"transactions":[{"type":"expense|income|transfer","amount":number,"accountId":string,"toAccountId":string|null,"categoryId":string|null,"date":"YYYY-MM-DD","note":string}]}',
    'Aturan:',
    '- amount = bilangan bulat Rupiah positif. "25rb"/"25 ribu"=25000, "2jt"/"2 juta"=2000000, "setengah juta"=500000, "goceng"=5000, "ceban"=10000, "gopek"=500.',
    `- Hari ini ${today}. "kemarin"=H-1, "kemarin lusa"=H-2, tanpa keterangan = hari ini.`,
    '- accountId/toAccountId/categoryId HARUS persis salah satu ID dari daftar. Jika akun tidak disebut, pakai akun pertama.',
    '- expense/income wajib categoryId sesuai tipe. transfer wajib accountId (sumber) dan toAccountId (tujuan), tanpa categoryId.',
    '- note singkat (maks 60 karakter), mis. "Makan siang nasi padang".',
    '- Satu kalimat bisa berisi beberapa transaksi. Jika tidak ada transaksi yang jelas, balas {"transactions":[]}.',
    '',
    'Daftar akun:',
    acc,
    '',
    'Daftar kategori:',
    cat,
  ].join('\n');
}

function extractJson(raw: string): unknown {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) text = fence[1].trim();
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start >= 0 && end > start) return JSON.parse(text.slice(start, end + 1));
    throw new Error('Respons AI bukan JSON valid');
  }
}

/** Validasi & normalisasi keluaran AI terhadap akun/kategori yang sebenarnya ada. */
export function sanitizeParsed(
  raw: string,
  accounts: Account[],
  categories: Category[],
  today: string
): ParsedTransaction[] {
  const data = extractJson(raw) as { transactions?: unknown };
  const list = Array.isArray(data?.transactions) ? data.transactions : [];
  const accIds = new Set(accounts.map((a) => a.id));
  const result: ParsedTransaction[] = [];

  for (const item of list as Record<string, unknown>[]) {
    const type = item.type;
    if (type !== 'expense' && type !== 'income' && type !== 'transfer') continue;

    const amount = Math.round(Number(item.amount));
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const accountId =
      typeof item.accountId === 'string' && accIds.has(item.accountId) ? item.accountId : accounts[0]?.id;
    if (!accountId) continue;

    const date = typeof item.date === 'string' && DATE_RE.test(item.date) ? item.date : today;
    const note = typeof item.note === 'string' ? item.note.trim().slice(0, 80) : '';

    if (type === 'transfer') {
      const toAccountId =
        typeof item.toAccountId === 'string' && accIds.has(item.toAccountId) ? item.toAccountId : undefined;
      if (!toAccountId || toAccountId === accountId) continue;
      result.push({ type, amount, accountId, toAccountId, date, note });
      continue;
    }

    const typed = categories.filter((c) => c.type === type);
    let category = typed.find((c) => c.id === item.categoryId);
    if (!category) category = typed[typed.length - 1];
    result.push({ type, amount, accountId, categoryId: category?.id, date, note });
  }

  return result;
}
