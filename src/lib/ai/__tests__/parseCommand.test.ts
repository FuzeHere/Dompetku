import { describe, it, expect } from 'vitest';
import { sanitizeParsed } from '../parseCommand';
import type { Account, Category } from '../../types';

const accounts = [
  { id: 'a1', name: 'Cash', type: 'cash' },
  { id: 'a2', name: 'BCA', type: 'bank' },
] as Account[];
const categories = [
  { id: 'c1', name: 'Makan', type: 'expense' },
  { id: 'c2', name: 'Lain', type: 'expense' },
  { id: 'c3', name: 'Gaji', type: 'income' },
] as Category[];

describe('sanitizeParsed', () => {
  it('parses fenced JSON and falls back on unknown ids', () => {
    const raw =
      '```json\n{"transactions":[{"type":"expense","amount":25000,"accountId":"zzz","categoryId":"nope","date":"2026-01-02","note":"Kopi"}]}\n```';
    const r = sanitizeParsed(raw, accounts, categories, '2026-01-05');
    expect(r).toEqual([
      { type: 'expense', amount: 25000, accountId: 'a1', categoryId: 'c2', date: '2026-01-02', note: 'Kopi' },
    ]);
  });

  it('drops invalid amounts and same-account transfers', () => {
    const raw = JSON.stringify({
      transactions: [
        { type: 'expense', amount: -5, accountId: 'a1' },
        { type: 'transfer', amount: 1000, accountId: 'a1', toAccountId: 'a1' },
        { type: 'transfer', amount: 1000, accountId: 'a1', toAccountId: 'a2' },
      ],
    });
    const r = sanitizeParsed(raw, accounts, categories, '2026-01-05');
    expect(r).toHaveLength(1);
    expect(r[0].type).toBe('transfer');
  });

  it('throws on non-JSON', () => {
    expect(() => sanitizeParsed('maaf', accounts, categories, '2026-01-05')).toThrow();
  });
});
