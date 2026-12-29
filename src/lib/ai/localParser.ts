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

const SLANG_AMOUNTS: Array<[RegExp, number]> = [
  [/\bsetengah\s+juta\b/i, 500_000],
  [/\bsejuta\b/i, 1_000_000],
  [/\bseratus\s+ribu\b/i, 100_000],
  [/\bseribu\b/i, 1_000],
  [/\bgoban\b/i, 50_000],
  [/\bceban\b/i, 10_000],
  [/\bgoceng\b/i, 5_000],
  [/\bnoceng\b/i, 2_000],
  [/\bseceng\b/i, 1_000],
  [/\bgopek\b/i, 500],
  [/\bcepek\b/i, 100],
];

const TRANSFER_RE = /\b(transfer|tf|kirim\s+uang|top\s*up|topup|isi\s+saldo|tarik\s+tunai|pindah\s+saldo)\b/i;
const INCOME_RE =
  /\b(gaji|gajian|pemasukan|masuk|dapat|dapet|terima|diterima|bonus|thr|freelance|project|proyek|dividen|jual|jualan|hasil|refund|cashback|dikasih|pendapatan|komisi|fee|honor|insentif)\b/i;

const CATEGORY_KEYWORDS: Array<{ match: RegExp; categoryHints: string[] }> = [
  {
    match:
      /\b(makan|minum|kopi|nasi|goreng|ayam|bakso|mie|mi|soto|sate|geprek|padang|warteg|kafe|cafe|boba|teh|es|sarapan|siang|malam|jajan|cemilan|snack|roti|kue|martabak|seblak|pizza|burger|sushi|ramen|gofood|grabfood|shopeefood|warung|resto|restoran|kuliner|air\s+mineral|galon)\b/i,
    categoryHints: ['makan', 'minum', 'food'],
  },
  {
    match:
      /\b(bensin|pertamax|pertalite|solar|bbm|gojek|grab|maxim|ojol|ojek|taxi|taksi|parkir|tol|kereta|krl|mrt|lrt|bus|transjakarta|angkot|bajaj|pesawat|tiket|servis|service|bengkel|oli|ban|cuci\s+motor|cuci\s+mobil|transport|transportasi)\b/i,
    categoryHints: ['transport'],
  },
  {
    match:
      /\b(belanja|groceries|indomaret|alfamart|alfamidi|supermarket|minimarket|pasar|sayur|buah|sabun|shampoo|odol|detergen|baju|celana|sepatu|tas|baju|pakaian|shopee|tokopedia|tokped|lazada|blibli|skincare|kosmetik|perlengkapan|perabot|alat)\b/i,
    categoryHints: ['belanja', 'grocer'],
  },
  {
    match:
      /\b(listrik|pln|token|wifi|internet|indihome|biznet|pulsa|kuota|paket\s+data|air|pdam|kos|kost|kontrakan|sewa|tagihan|cicilan|kredit|bpjs|asuransi|pajak|iuran|utilitas|langganan)\b/i,
    categoryHints: ['tagihan', 'utilitas'],
  },
  {
    match:
      /\b(nonton|bioskop|xxi|cgv|netflix|spotify|youtube|game|steam|ps|playstation|ml|mobile\s+legends|valorant|hobi|nongkrong|karaoke|konser|liburan|wisata|hotel|villa|hiburan|biliar|futsal|badminton|gym)\b/i,
    categoryHints: ['hiburan', 'hobi'],
  },
  {
    match:
      /\b(obat|apotek|apotik|dokter|klinik|rumah\s+sakit|rs|vitamin|suplemen|kesehatan|cek\s+darah|lab|gigi|masker|berobat)\b/i,
    categoryHints: ['kesehatan', 'obat'],
  },
  {
    match:
      /\b(buku|kursus|kuliah|sekolah|spp|ukt|les|bimbel|edukasi|pendidikan|pelatihan|workshop|seminar|udemy|alat\s+tulis|fotokopi|print)\b/i,
    categoryHints: ['edukasi', 'pendidikan', 'buku'],
  },
  {
    match: /\b(gaji|gajian|upah)\b/i,
    categoryHints: ['gaji'],
  },
  {
    match: /\b(freelance|project|proyek|side\s+job|klien|client|jasa|desain|coding|honor|fee)\b/i,
    categoryHints: ['freelance', 'side'],
  },
  {
    match: /\b(bonus|thr|hadiah|angpao|insentif|cashback)\b/i,
    categoryHints: ['bonus', 'thr'],
  },
  {
    match: /\b(dividen|investasi|saham|reksadana|obligasi|crypto|kripto|bunga|profit)\b/i,
    categoryHints: ['investasi', 'dividen'],
  },
];

function shiftDate(todayIso: string, deltaDays: number): string {
  const [y, m, d] = todayIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function extractDate(clause: string, today: string): { date: string; cleaned: string } {
  if (/\bkemarin\s+lusa\b/i.test(clause)) {
    return {
      date: shiftDate(today, -2),
      cleaned: clause.replace(/\bkemarin\s+lusa\b/gi, ' '),
    };
  }
  if (/\bkemarin\b/i.test(clause)) {
    return {
      date: shiftDate(today, -1),
      cleaned: clause.replace(/\bkemarin\b/gi, ' '),
    };
  }
  return {
    date: today,
    cleaned: clause.replace(/\b(hari\s+ini|tadi\s+pagi|tadi\s+siang|tadi\s+sore|tadi\s+malam|tadi|barusan)\b/gi, ' '),
  };
}

function parseNumericToken(rawNum: string, unit?: string): number {
  const clean = rawNum.trim();
  const u = (unit || '').toLowerCase();

  if (u === 'jt' || u === 'juta') {
    const normalized = /^\d+[.,]\d{1,2}$/.test(clean)
      ? clean.replace(',', '.')
      : clean.replace(/[.,]/g, '');
    const val = parseFloat(normalized);
    return Number.isFinite(val) ? Math.round(val * 1_000_000) : 0;
  }

  if (u === 'rb' || u === 'ribu' || u === 'k') {
    // Handle "1.5rb" or "1,5rb" vs "1.000rb"
    let normalized = clean;
    if (/^\d+[.,]\d{1,2}$/.test(clean)) {
      normalized = clean.replace(',', '.');
    } else {
      normalized = clean.replace(/[.,]/g, '');
    }
    const val = parseFloat(normalized);
    return Number.isFinite(val) ? Math.round(val * 1_000) : 0;
  }

  // Plain number like "35.000" or "35000" or "35,000"
  const digitsOnly = clean.replace(/[.,\s]/g, '');
  const val = parseInt(digitsOnly, 10);
  return Number.isFinite(val) ? val : 0;
}

function extractAmount(clause: string): { amount: number; cleaned: string } {
  // 1. Slang amounts first
  for (const [re, value] of SLANG_AMOUNTS) {
    if (re.test(clause)) {
      return { amount: value, cleaned: clause.replace(re, ' ') };
    }
  }

  // 2. Number with unit (rb, ribu, k, jt, juta) — optionally preceded by Rp
  const unitRe = /(?:rp\.?\s*)?(\d+(?:[.,]\d+)?)\s*(juta|jt|ribu|rb|k)\b/i;
  const unitMatch = clause.match(unitRe);
  if (unitMatch) {
    const amount = parseNumericToken(unitMatch[1], unitMatch[2]);
    if (amount > 0) {
      return { amount, cleaned: clause.replace(unitRe, ' ') };
    }
  }

  // 3. Explicit Rp amount like "Rp 40.000" or "Rp40000"
  const rpRe = /\brp\.?\s*(\d{1,3}(?:[.,]\d{3})+|\d+)\b/i;
  const rpMatch = clause.match(rpRe);
  if (rpMatch) {
    const amount = parseNumericToken(rpMatch[1]);
    if (amount > 0) {
      return { amount, cleaned: clause.replace(rpRe, ' ') };
    }
  }

  // 4. Plain formatted number like "40.000" or >= 3 digits like "40000" / "500"
  const plainRe = /\b(\d{1,3}(?:[.,]\d{3})+|\d{3,})\b/;
  const plainMatch = clause.match(plainRe);
  if (plainMatch) {
    const amount = parseNumericToken(plainMatch[1]);
    if (amount > 0) {
      return { amount, cleaned: clause.replace(plainRe, ' ') };
    }
  }

  return { amount: 0, cleaned: clause };
}

function buildAccountPatterns(acc: Account): RegExp[] {
  const patterns: RegExp[] = [];
  const lower = acc.name.toLowerCase();
  const escapedFull = lower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  patterns.push(new RegExp(`\\b${escapedFull}\\b`, 'i'));

  // Split tokens inside name, e.g. "Uang Tunai (Cash)" -> "uang", "tunai", "cash"
  const tokens = lower.split(/[^a-z0-9]+/).filter((t) => t.length >= 2 && t !== 'uang' && t !== 'rekening' && t !== 'bank');
  for (const token of tokens) {
    const esc = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    patterns.push(new RegExp(`\\b${esc}\\b`, 'i'));
  }

  if (acc.type === 'cash') {
    patterns.push(/\b(cash|tunai|kontan|dompet)\b/i);
  }
  return patterns;
}

interface AccountHit {
  account: Account;
  index: number;
  matchedText: string;
}

function findAccountHits(clause: string, accounts: Account[]): AccountHit[] {
  const hits: AccountHit[] = [];
  for (const acc of accounts) {
    const patterns = buildAccountPatterns(acc);
    let best: { index: number; text: string } | null = null;
    for (const re of patterns) {
      const m = re.exec(clause);
      if (m && (best === null || m.index < best.index || (m.index === best.index && m[0].length > best.text.length))) {
        best = { index: m.index, text: m[0] };
      }
    }
    if (best) {
      hits.push({ account: acc, index: best.index, matchedText: best.text });
    }
  }
  return hits.sort((a, b) => a.index - b.index);
}

function stripAccountMentions(clause: string, hits: AccountHit[]): string {
  let out = clause;
  for (const hit of hits) {
    const esc = hit.matchedText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(
      new RegExp(`\\b(?:pakai|pake|via|lewat|dari|ke|di|menggunakan|dengan)?\\s*${esc}\\b`, 'gi'),
      ' '
    );
  }
  return out;
}

function matchCategory(clause: string, type: 'income' | 'expense', categories: Category[]): string | undefined {
  const typed = categories.filter((c) => c.type === type);
  if (typed.length === 0) return undefined;

  // 1. Direct match against user's category names
  for (const cat of typed) {
    const tokens = cat.name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3 && t !== 'dan' && t !== 'lain' && t !== 'pengeluaran' && t !== 'pemasukan');
    for (const token of tokens) {
      const esc = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${esc}\\b`, 'i').test(clause)) {
        return cat.id;
      }
    }
  }

  // 2. Keyword dictionary
  for (const entry of CATEGORY_KEYWORDS) {
    if (entry.match.test(clause)) {
      const found = typed.find((c) =>
        entry.categoryHints.some((hint) => c.name.toLowerCase().includes(hint))
      );
      if (found) return found.id;
    }
  }

  // 3. Fallback to "Lain" category or last category
  const other = typed.find((c) => /lain/i.test(c.name));
  return (other || typed[typed.length - 1]).id;
}

function cleanNote(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/\b(beli|bayar|buat|untuk|sebesar|senilai|seharga|pakai|pake|via|lewat|dengan|terus|trus|lalu|kemudian)\b/gi, ' ')
    .replace(/[^\p{L}\p{N}\s&/+-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return fallback;
  return (cleaned.charAt(0).toUpperCase() + cleaned.slice(1)).slice(0, 60);
}

function hasAmount(segment: string): boolean {
  return extractAmount(segment).amount > 0;
}

function splitClauses(text: string): string[] {
  // Split first on explicit separators (newline, semicolon, comma not inside decimals like 5,5, or "terus/lalu/kemudian")
  const primaryParts = text
    .split(/[\n;]+|,(?!\d)\s*|\b(?:terus|trus|lalu|kemudian|selanjutnya)\b/i)
    .map((p) => p.trim())
    .filter(Boolean);

  // Merge adjacent parts if one doesn't have an amount (e.g. "kemarin, makan 40rb")
  const merged: string[] = [];
  for (const part of primaryParts) {
    if (merged.length > 0 && !hasAmount(part)) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${part}`;
    } else if (merged.length > 0 && !hasAmount(merged[merged.length - 1])) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${part}`;
    } else {
      merged.push(part);
    }
  }

  // Secondary split on "dan" / "sama" ONLY when both sides contain an amount
  const finalClauses: string[] = [];
  for (const clause of merged) {
    const subParts = clause.split(/\s+\b(?:dan|sama|plus)\b\s+/i).map((s) => s.trim()).filter(Boolean);
    if (subParts.length > 1 && subParts.every((s) => hasAmount(s))) {
      finalClauses.push(...subParts);
    } else {
      finalClauses.push(clause);
    }
  }

  return finalClauses;
}

/**
 * Parser 100% lokal & offline untuk mengubah kalimat/suara Bahasa Indonesia menjadi transaksi.
 */
export function parseLocalCommand(
  input: string,
  accounts: Account[],
  categories: Category[],
  today: string
): ParsedTransaction[] {
  const trimmed = input.trim();
  if (!trimmed || accounts.length === 0) return [];

  const clauses = splitClauses(trimmed);
  const results: ParsedTransaction[] = [];

  for (const rawClause of clauses) {
    const { date, cleaned: afterDate } = extractDate(rawClause, today);
    const { amount, cleaned: afterAmount } = extractAmount(afterDate);
    if (amount <= 0) continue;

    const hits = findAccountHits(rawClause, accounts);

    // Check transfer first
    if (TRANSFER_RE.test(rawClause) && accounts.length >= 2) {
      let fromAcc: Account | undefined = hits[0]?.account;
      let toAcc: Account | undefined = hits[1]?.account;

      // Handle "top up dana 100rb" (only destination mentioned) or "ke X dari Y"
      const keMatch = rawClause.match(/\bke\s+([a-z0-9]+)/i);
      const dariMatch = rawClause.match(/\bdari\s+([a-z0-9]+)/i);

      if (dariMatch) {
        const foundDari = findAccountHits(dariMatch[1], accounts)[0]?.account;
        if (foundDari) fromAcc = foundDari;
      }
      if (keMatch) {
        const foundKe = findAccountHits(keMatch[1], accounts)[0]?.account;
        if (foundKe) toAcc = foundKe;
      }

      // If only 1 account matched and it's a "top up" / "isi saldo" / "ke X", treat it as destination
      if (hits.length === 1 && (/\b(top\s*up|topup|isi\s+saldo)\b/i.test(rawClause) || keMatch)) {
        toAcc = hits[0].account;
        fromAcc = accounts.find((a) => a.id !== toAcc?.id && a.type === 'bank') || accounts.find((a) => a.id !== toAcc?.id);
      } else if (hits.length === 1 && /\btarik\s+tunai\b/i.test(rawClause)) {
        fromAcc = hits[0].account;
        toAcc = accounts.find((a) => a.id !== fromAcc?.id && a.type === 'cash') || accounts.find((a) => a.id !== fromAcc?.id);
      }

      if (fromAcc && toAcc && fromAcc.id !== toAcc.id) {
        const note = cleanNote(rawClause.replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:juta|jt|ribu|rb|k)?/gi, ' '), `Transfer ${fromAcc.name} ke ${toAcc.name}`);
        results.push({
          type: 'transfer',
          amount,
          accountId: fromAcc.id,
          toAccountId: toAcc.id,
          date,
          note,
        });
        continue;
      }
    }

    const type: 'income' | 'expense' = INCOME_RE.test(rawClause) ? 'income' : 'expense';
    const accountId = hits[0]?.account.id || accounts[0].id;
    const categoryId = matchCategory(rawClause, type, categories);
    const categoryName = categories.find((c) => c.id === categoryId)?.name || (type === 'income' ? 'Pemasukan' : 'Pengeluaran');
    const noteBase = stripAccountMentions(afterAmount, hits);
    const note = cleanNote(noteBase, categoryName);

    results.push({
      type,
      amount,
      accountId,
      categoryId,
      date,
      note,
    });
  }

  return results;
}
