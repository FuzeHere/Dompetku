'use client';

import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import { Account, Category, Transaction, TransactionType, UserProfile } from '../types';
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES, generateSeedTransactions } from './defaults';
import { calculateAccountBalances } from '../finance/calculations';

interface FinanceContextType {
  // Profil / Akun Lokal
  currentUser: UserProfile;
  profiles: UserProfile[];
  loginOrCreateProfile: (name: string, email?: string) => UserProfile;
  switchProfile: (profileId: string) => void;
  logoutToGuest: () => void;
  isProfileModalOpen: boolean;
  openProfileModal: () => void;
  closeProfileModal: () => void;

  // Backup File Lokal / Google Drive
  lastBackupAt: string | null;
  markBackupExported: () => void;

  // Akun / Dompet
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  totalBalance: number;
  isLoaded: boolean;

  // Transaksi Actions
  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => Transaction;
  addTransactions: (txs: Array<Omit<Transaction, 'id' | 'createdAt'>>) => Transaction[];
  updateTransaction: (tx: Transaction) => void;
  deleteTransaction: (id: string) => Transaction | null;
  deleteTransactions: (ids: string[]) => Transaction[];
  undoDeleteTransaction: () => boolean;
  lastDeletedTransaction: Transaction | null;

  // Akun Actions
  addAccount: (account: Omit<Account, 'id' | 'createdAt'>) => Account;
  updateAccount: (account: Account) => void;
  deleteAccount: (id: string) => { success: boolean; message?: string };
  hasLinkedTransactions: (accountId: string) => boolean;

  // Kategori & Backup
  addCategory: (category: Omit<Category, 'id'>) => Category;
  updateCategory: (category: Category) => void;
  deleteCategory: (id: string) => { success: boolean; message?: string };
  exportBackupJSON: () => string;
  importBackupJSON: (jsonString: string) => { ok: boolean; count?: number; message?: string };

  // Reset Actions
  resetAllData: () => void;
  hardResetCleanData: () => void;
  isResetModalOpen: boolean;
  openResetModal: () => void;
  closeResetModal: () => void;

  // Modal Control (Add & Edit)
  isAddModalOpen: boolean;
  openAddModal: (initialType?: TransactionType) => void;
  openEditModal: (transaction: Transaction) => void;
  closeAddModal: () => void;
  initialModalType: TransactionType;
  editingTransaction: Transaction | null;
}

const STORAGE_KEYS = {
  ACCOUNTS: 'pk_accounts_v1',
  CATEGORIES: 'pk_categories_v1',
  TRANSACTIONS: 'pk_transactions_v1',
  PROFILES: 'pk_profiles_v1',
  CURRENT_USER: 'pk_current_user_v1',
  LAST_BACKUP: 'pk_last_backup_v1',
  AUTH_TOKEN: 'pk_auth_token_v1',
};

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
    } else {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    }
  } catch {
    // ignore
  }
}

export function getApiBaseUrl(): string {
  return '';
}

const DEFAULT_GUEST_USER: UserProfile = {
  id: 'usr-guest',
  name: 'Dompet Saya',
  isGuest: true,
  provider: 'offline',
  createdAt: new Date().toISOString(),
};

function getInitialState<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  // Profile State
  const [currentUser, setCurrentUser] = useState<UserProfile>(() =>
    getInitialState(STORAGE_KEYS.CURRENT_USER, DEFAULT_GUEST_USER)
  );
  const [profiles, setProfiles] = useState<UserProfile[]>(() =>
    getInitialState(STORAGE_KEYS.PROFILES, [DEFAULT_GUEST_USER])
  );
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  // Backup State
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() =>
    getInitialState(STORAGE_KEYS.LAST_BACKUP, null)
  );

  // Core Data States
  const [accounts, setAccounts] = useState<Account[]>(() =>
    getInitialState(STORAGE_KEYS.ACCOUNTS, DEFAULT_ACCOUNTS)
  );
  const [categories, setCategories] = useState<Category[]>(() =>
    getInitialState(STORAGE_KEYS.CATEGORIES, DEFAULT_CATEGORIES)
  );
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    getInitialState(STORAGE_KEYS.TRANSACTIONS, generateSeedTransactions())
  );
  const [isLoaded, setIsLoaded] = useState(false);

  // Undo buffer
  const [lastDeletedTransaction, setLastDeletedTransaction] = useState<Transaction | null>(null);

  // Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [initialModalType, setInitialModalType] = useState<TransactionType>('expense');
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);

  // Hydrate immediately (100% offline, no server check)
  useEffect(() => {
    const timer = setTimeout(() => setIsLoaded(true), 0);
    return () => clearTimeout(timer);
  }, []);

  const saveAccounts = useCallback((newAccounts: Account[]) => {
    setAccounts(newAccounts);
    try {
      localStorage.setItem(STORAGE_KEYS.ACCOUNTS, JSON.stringify(newAccounts));
    } catch {
      // ignore
    }
  }, []);

  const saveCategories = useCallback((newCategories: Category[]) => {
    setCategories(newCategories);
    try {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(newCategories));
    } catch {
      // ignore
    }
  }, []);

  const saveTransactions = useCallback((newTransactions: Transaction[]) => {
    setTransactions(newTransactions);
    try {
      localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(newTransactions));
    } catch {
      // ignore
    }
  }, []);

  const markBackupExported = useCallback(() => {
    const now = new Date().toISOString();
    setLastBackupAt(now);
    try {
      localStorage.setItem(STORAGE_KEYS.LAST_BACKUP, JSON.stringify(now));
    } catch {
      // ignore
    }
  }, []);

  // Profil Actions: Buat / Ganti Profil Lokal
  const loginOrCreateProfile = useCallback((name: string, email?: string): UserProfile => {
    const existing = profiles.find(
      (p) => p.name.toLowerCase() === name.toLowerCase() || (email && p.email?.toLowerCase() === email.toLowerCase())
    );

    let user: UserProfile;
    if (existing) {
      user = existing;
    } else {
      user = {
        id: `usr-${Date.now()}`,
        name: name.trim(),
        email: email?.trim() || undefined,
        isGuest: false,
        provider: 'offline',
        createdAt: new Date().toISOString(),
      };
      const updatedProfiles = [...profiles, user];
      setProfiles(updatedProfiles);
      localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(updatedProfiles));
    }

    setCurrentUser(user);
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    return user;
  }, [profiles]);

  const switchProfile = useCallback((profileId: string) => {
    const target = profiles.find((p) => p.id === profileId);
    if (target) {
      setCurrentUser(target);
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(target));
    }
  }, [profiles]);

  const logoutToGuest = useCallback(() => {
    setCurrentUser(DEFAULT_GUEST_USER);
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(DEFAULT_GUEST_USER));
  }, []);

  const openProfileModal = useCallback(() => setIsProfileModalOpen(true), []);
  const closeProfileModal = useCallback(() => setIsProfileModalOpen(false), []);

  // Perhitungan saldo tiap akun & saldo total (Memoized)
  const { accountsWithBalance, totalBalance } = useMemo(() => {
    return calculateAccountBalances(accounts, transactions);
  }, [accounts, transactions]);

  // Transaksi CRUD
  const addTransactions = useCallback((txList: Array<Omit<Transaction, 'id' | 'createdAt'>>): Transaction[] => {
    if (txList.length === 0) return [];
    const now = Date.now();
    const createdAt = new Date(now).toISOString();
    const created: Transaction[] = txList.map((txData, idx) => ({
      ...txData,
      id: `tx-${now + idx}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt,
    }));
    saveTransactions([...created, ...transactions]);
    return created;
  }, [transactions, saveTransactions]);

  const addTransaction = useCallback((txData: Omit<Transaction, 'id' | 'createdAt'>): Transaction => {
    return addTransactions([txData])[0];
  }, [addTransactions]);

  const updateTransaction = useCallback((updatedTx: Transaction) => {
    const updated = transactions.map((t) =>
      t.id === updatedTx.id ? { ...updatedTx, updatedAt: new Date().toISOString() } : t
    );
    saveTransactions(updated);
  }, [transactions, saveTransactions]);

  const deleteTransactions = useCallback((ids: string[]): Transaction[] => {
    if (ids.length === 0) return [];
    const idSet = new Set(ids);
    const targets = transactions.filter((t) => idSet.has(t.id));
    if (targets.length === 0) return [];

    setLastDeletedTransaction(targets[0]);
    const updated = transactions.filter((t) => !idSet.has(t.id));
    saveTransactions(updated);
    return targets;
  }, [transactions, saveTransactions]);

  const deleteTransaction = useCallback((id: string): Transaction | null => {
    return deleteTransactions([id])[0] ?? null;
  }, [deleteTransactions]);

  const undoDeleteTransaction = useCallback((): boolean => {
    if (!lastDeletedTransaction) return false;

    saveTransactions([lastDeletedTransaction, ...transactions]);
    setLastDeletedTransaction(null);
    return true;
  }, [lastDeletedTransaction, transactions, saveTransactions]);

  const hasLinkedTransactions = useCallback((accountId: string): boolean => {
    return transactions.some((t) => t.accountId === accountId || t.toAccountId === accountId);
  }, [transactions]);

  const addAccount = useCallback((accData: Omit<Account, 'id' | 'createdAt'>): Account => {
    const newAcc: Account = {
      ...accData,
      id: `acc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    saveAccounts([...accounts, newAcc]);
    return newAcc;
  }, [accounts, saveAccounts]);

  const updateAccount = useCallback((updatedAcc: Account) => {
    const updated = accounts.map((a) => (a.id === updatedAcc.id ? updatedAcc : a));
    saveAccounts(updated);
  }, [accounts, saveAccounts]);

  const deleteAccount = useCallback((id: string): { success: boolean; message?: string } => {
    if (accounts.length <= 1) {
      return { success: false, message: 'Minimal harus ada satu dompet/rekening aktif.' };
    }

    if (hasLinkedTransactions(id)) {
      return {
        success: false,
        message: 'Tidak dapat menghapus dompet yang memiliki riwayat transaksi aktif.',
      };
    }

    const updated = accounts.filter((a) => a.id !== id);
    saveAccounts(updated);
    return { success: true };
  }, [accounts, hasLinkedTransactions, saveAccounts]);

  const addCategory = useCallback((catData: Omit<Category, 'id'>): Category => {
    const newCat: Category = {
      ...catData,
      name: catData.name.trim(),
      id: `cat-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    };
    saveCategories([...categories, newCat]);
    return newCat;
  }, [categories, saveCategories]);

  const updateCategory = useCallback((updatedCat: Category) => {
    const trimmedName = updatedCat.name.trim();
    if (!trimmedName) return;
    const updated = categories.map((c) =>
      c.id === updatedCat.id ? { ...updatedCat, name: trimmedName } : c
    );
    saveCategories(updated);
  }, [categories, saveCategories]);

  const deleteCategory = useCallback((id: string): { success: boolean; message?: string } => {
    const target = categories.find((c) => c.id === id);
    if (!target) return { success: false, message: 'Kategori tidak ditemukan.' };

    const sameTypeCount = categories.filter((c) => c.type === target.type).length;
    if (sameTypeCount <= 1) {
      return {
        success: false,
        message: 'Minimal harus ada satu kategori aktif untuk tipe ini.',
      };
    }

    saveCategories(categories.filter((c) => c.id !== id));
    return { success: true };
  }, [categories, saveCategories]);

  const resetAllData = useCallback(() => {
    const seedTxs = generateSeedTransactions();
    saveAccounts(DEFAULT_ACCOUNTS);
    saveCategories(DEFAULT_CATEGORIES);
    saveTransactions(seedTxs);
    setLastDeletedTransaction(null);
    setIsResetModalOpen(false);
  }, [saveAccounts, saveCategories, saveTransactions]);

  const hardResetCleanData = useCallback(() => {
    const cleanAccounts: Account[] = [
      {
        id: 'acc-cash',
        name: 'Uang Tunai',
        type: 'cash',
        initialBalance: 0,
        color: '#273043',
        createdAt: new Date().toISOString(),
      },
    ];
    saveAccounts(cleanAccounts);
    saveCategories(DEFAULT_CATEGORIES);
    saveTransactions([]);
    setLastDeletedTransaction(null);
    setIsResetModalOpen(false);
  }, [saveAccounts, saveCategories, saveTransactions]);

  const openResetModal = useCallback(() => setIsResetModalOpen(true), []);
  const closeResetModal = useCallback(() => setIsResetModalOpen(false), []);

  const exportBackupJSON = useCallback((): string => {
    const data = {
      app: 'DompetKu',
      version: 1,
      exportedAt: new Date().toISOString(),
      user: currentUser,
      accounts,
      categories,
      transactions,
    };
    return JSON.stringify(data, null, 2);
  }, [currentUser, accounts, categories, transactions]);

  const importBackupJSON = useCallback((jsonString: string): { ok: boolean; count?: number; message?: string } => {
    try {
      const data = JSON.parse(jsonString);
      if (data && Array.isArray(data.accounts) && Array.isArray(data.transactions)) {
        saveAccounts(data.accounts);
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          saveCategories(data.categories);
        }
        saveTransactions(data.transactions);
        if (data.user && typeof data.user.name === 'string') {
          setCurrentUser(data.user);
          try {
            localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(data.user));
          } catch {
            // ignore
          }
        }
        return { ok: true, count: data.transactions.length };
      }
      return { ok: false, message: 'Format file bukan backup DompetKu yang valid.' };
    } catch {
      return { ok: false, message: 'File JSON rusak atau tidak bisa dibaca.' };
    }
  }, [saveAccounts, saveCategories, saveTransactions]);

  const openAddModal = useCallback((initialType: TransactionType = 'expense') => {
    setEditingTransaction(null);
    setInitialModalType(initialType);
    setIsAddModalOpen(true);
  }, []);

  const openEditModal = useCallback((transaction: Transaction) => {
    setEditingTransaction(transaction);
    setInitialModalType(transaction.type);
    setIsAddModalOpen(true);
  }, []);

  const closeAddModal = useCallback(() => {
    setIsAddModalOpen(false);
    setEditingTransaction(null);
  }, []);

  return (
    <FinanceContext.Provider
      value={{
        currentUser,
        profiles,
        loginOrCreateProfile,
        switchProfile,
        logoutToGuest,
        isProfileModalOpen,
        openProfileModal,
        closeProfileModal,
        lastBackupAt,
        markBackupExported,
        accounts: accountsWithBalance,
        categories,
        transactions,
        totalBalance,
        isLoaded,
        addTransaction,
        addTransactions,
        updateTransaction,
        deleteTransaction,
        deleteTransactions,
        undoDeleteTransaction,
        lastDeletedTransaction,
        addAccount,
        updateAccount,
        deleteAccount,
        hasLinkedTransactions,
        addCategory,
        updateCategory,
        deleteCategory,
        exportBackupJSON,
        importBackupJSON,
        resetAllData,
        hardResetCleanData,
        isResetModalOpen,
        openResetModal,
        closeResetModal,
        isAddModalOpen,
        openAddModal,
        openEditModal,
        closeAddModal,
        initialModalType,
        editingTransaction,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance() {
  const context = useContext(FinanceContext);
  if (!context) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return context;
}
