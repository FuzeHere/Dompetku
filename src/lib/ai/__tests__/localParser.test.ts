import { describe, it, expect } from 'vitest';
import { parseLocalCommand } from '../localParser';
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES } from '../../store/defaults';

const TODAY = '2026-12-30';

describe('parseLocalCommand (100% offline Indonesian parser)', () => {
  it('parses simple expense with rb unit and food category', () => {
    const res = parseLocalCommand('40rb makan nasi goreng', DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES, TODAY);
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({
      type: 'expense',
      amount: 40000,
      accountId: 'acc-cash',
      categoryId: 'cat-makan',
      date: TODAY,
      note: 'Makan nasi goreng',
    });
  });

  it('parses multi-transaction sentence with different accounts', () => {
    const res = parseLocalCommand(
      'tadi makan siang 35 ribu pakai cash, terus isi bensin 50rb pakai gopay',
      DEFAULT_ACCOUNTS,
      DEFAULT_CATEGORIES,
      TODAY
    );
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({
      type: 'expense',
      amount: 35000,
      accountId: 'acc-cash',
      categoryId: 'cat-makan',
    });
    expect(res[1]).toMatchObject({
      type: 'expense',
      amount: 50000,
      accountId: 'acc-gopay',
      categoryId: 'cat-transport',
    });
  });

  it('parses income with juta unit and bank account', () => {
    const res = parseLocalCommand('gaji masuk 5,5 juta ke bca', DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES, TODAY);
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({
      type: 'income',
      amount: 5500000,
      accountId: 'acc-bca',
      categoryId: 'cat-gaji',
    });
  });

  it('parses transfer between two accounts', () => {
    const res = parseLocalCommand('transfer 200rb dari bca ke dana', DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES, TODAY);
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({
      type: 'transfer',
      amount: 200000,
      accountId: 'acc-bca',
      toAccountId: 'acc-dana',
    });
  });

  it('parses top up shortcut with only destination account', () => {
    const res = parseLocalCommand('top up dana 150rb', DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES, TODAY);
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({
      type: 'transfer',
      amount: 150000,
      accountId: 'acc-bca',
      toAccountId: 'acc-dana',
    });
  });

  it('parses relative dates and Indonesian slang amounts', () => {
    const res = parseLocalCommand('kemarin beli kopi ceban', DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES, TODAY);
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({
      type: 'expense',
      amount: 10000,
      date: '2026-12-29',
      categoryId: 'cat-makan',
    });
  });

  it('returns empty array when no amount is present', () => {
    const res = parseLocalCommand('halo tes mikrofon', DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES, TODAY);
    expect(res).toEqual([]);
  });
});
