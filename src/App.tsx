import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowLeftRight,
  Building2,
  FileBarChart2,
  HardHat,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Tag,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  BankAccount,
  CashTransaction,
  CompanyProfile,
  CostCenter,
  CustomCategory,
} from './types/finance';
import { getCurrentMonthKey } from './utils/format';
import { seedDemoWorkspace } from './services/firestoreService';
import { exportMonthlyReportPDF } from './utils/pdfExport';
import { DashboardView } from './components/DashboardView';
import { CashFlowView } from './components/CashFlowView';
import { CostCentersView } from './components/CostCentersView';
import { AccountsView } from './components/AccountsView';
import { CategoriesView } from './components/CategoriesView';
import { ReportsView } from './components/ReportsView';
import { CompanyView } from './components/CompanyView';
import { TransactionModal } from './components/TransactionModal';

type NavTab =
  | 'visao'
  | 'fluxo'
  | 'obras'
  | 'contas'
  | 'categorias'
  | 'relatorios'
  | 'empresa';

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'visao', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'fluxo', label: 'Fluxo de Caixa', icon: ArrowLeftRight },
  { id: 'obras', label: 'Centros de Custo', icon: HardHat },
  { id: 'contas', label: 'Contas e Aplicações', icon: Landmark },
  { id: 'categorias', label: 'Categorias', icon: Tag },
  { id: 'relatorios', label: 'Relatórios e PDF', icon: FileBarChart2 },
  { id: 'empresa', label: 'Cadastro da Empresa', icon: Building2 },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('visao');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(getCurrentMonthKey());

  const [company, setCompany] = useState<CompanyProfile | null>(null);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenter[]>([]);
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>([]);
  const [transactions, setTransactions] = useState<CashTransaction[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<CashTransaction | null>(null);
  const [defaultCostCenterId, setDefaultCostCenterId] = useState<string | undefined>(undefined);
  const [seeding, setSeeding] = useState(false);

  if (fatalError) {
    throw fatalError;
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setCompany(null);
        setAccounts([]);
        setCostCenters([]);
        setCustomCategories([]);
        setTransactions([]);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? '';

  useEffect(() => {
    if (!authReady || !uid) return;
    setDataLoading(true);

    let pendingListeners = 5;
    const markLoaded = () => {
      pendingListeners -= 1;
      if (pendingListeners <= 0) setDataLoading(false);
    };

    const companyPath = `companies/${uid}`;
    const unsubCompany = onSnapshot(
      doc(db, 'companies', uid),
      (snap) => {
        if (snap.exists()) {
          setCompany({ id: snap.id, ...(snap.data() as Omit<CompanyProfile, 'id'>) });
        } else {
          setCompany(null);
        }
        markLoaded();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, companyPath);
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const accountsQ = query(
      collection(db, 'accounts'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const unsubAccounts = onSnapshot(
      accountsQ,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BankAccount, 'id'>),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setAccounts(list);
        markLoaded();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'accounts');
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const costCentersQ = query(
      collection(db, 'costCenters'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubCostCenters = onSnapshot(
      costCentersQ,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CostCenter, 'id'>),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setCostCenters(list);
        markLoaded();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'costCenters');
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const categoriesQ = query(
      collection(db, 'categories'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubCategories = onSnapshot(
      categoriesQ,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CustomCategory, 'id'>),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        setCustomCategories(list);
        markLoaded();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'categories');
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const txQ = query(
      collection(db, 'transactions'),
      where('ownerId', '==', uid),
      limit(500)
    );
    const unsubTransactions = onSnapshot(
      txQ,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CashTransaction, 'id'>),
        }));
        setTransactions(list);
        markLoaded();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'transactions');
        } catch (wrapped) {
          setFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    return () => {
      unsubCompany();
      unsubAccounts();
      unsubCostCenters();
      unsubCategories();
      unsubTransactions();
    };
  }, [authReady, uid]);

  const accountsWithBalance = useMemo(() => {
    return accounts.map((account) => {
      const realizedTx = transactions.filter(
        (t) => t.accountId === account.id && t.status === 'realizado'
      );
      const inflows = realizedTx
        .filter((t) => t.type === 'entrada')
        .reduce((s, t) => s + t.amount, 0);
      const outflows = realizedTx
        .filter((t) => t.type === 'saida')
        .reduce((s, t) => s + t.amount, 0);
      const movementsNet = inflows - outflows;
      return {
        account,
        movementsNet,
        currentBalance: account.initialBalance + movementsNet,
      };
    });
  }, [accounts, transactions]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Falha ao autenticar com o Google.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const openNewTransaction = (costCenterId?: string) => {
    setEditingTx(null);
    setDefaultCostCenterId(costCenterId);
    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: CashTransaction) => {
    setEditingTx(tx);
    setDefaultCostCenterId(undefined);
    setTxModalOpen(true);
  };

  const handleSeedDemo = async () => {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      await seedDemoWorkspace(uid);
    } finally {
      setSeeding(false);
    }
  };

  const handleQuickExportMonthlyPdf = () => {
    const monthTxs = transactions.filter((t) => t.monthKey === selectedMonthKey);
    exportMonthlyReportPDF({
      company,
      monthKey: selectedMonthKey,
      costCenterFilterName: 'Todos os Centros de Custo e Obras',
      transactions: monthTxs,
      costCenters,
      accounts: accountsWithBalance,
    });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Carregando ambiente financeiro...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              CaixaObra
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Controle empresarial de fluxo de caixa, centros de custo por obra, saldos bancários, valores aplicados e exportação de relatórios comparativos em PDF.
            </p>
          </div>

          <div className="border-t border-b border-slate-100 py-4 space-y-2 text-xs text-slate-600">
            <div>· Lançamentos mensais de entradas e saídas por obra e categoria</div>
            <div>· Gráfico consolidado de custos por obra versus orçamento previsto</div>
            <div>· Controle de saldos disponíveis em conta e valores aplicados</div>
            <div>· Relatórios mensais e comparativos consolidados em PDF</div>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            className="w-full py-3 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2.5"
          >
            Entrar com Conta Google
          </button>
        </div>
      </div>
    );
  }

  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-100 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800">
            <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              CaixaObra
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-slate-400 hover:text-white"
              aria-label="Fechar menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">
              {company?.nomeFantasia || company?.razaoSocial || user.displayName || 'Minha Empresa'}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {user.email}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair da Conta
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base font-semibold text-slate-900 truncate">
              {currentNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openNewTransaction()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Novo Lançamento
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          {dataLoading ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'visao' && (
                <DashboardView
                  company={company}
                  accountsWithBalance={accountsWithBalance}
                  costCenters={costCenters}
                  transactions={transactions}
                  selectedMonthKey={selectedMonthKey}
                  onSelectMonthKey={setSelectedMonthKey}
                  onNewTransaction={openNewTransaction}
                  onNavigate={(tab) => setActiveTab(tab)}
                  onExportQuickPdf={handleQuickExportMonthlyPdf}
                  onSeedDemo={handleSeedDemo}
                  seeding={seeding}
                />
              )}

              {activeTab === 'fluxo' && (
                <CashFlowView
                  transactions={transactions}
                  costCenters={costCenters}
                  accounts={accounts}
                  customCategories={customCategories}
                  selectedMonthKey={selectedMonthKey}
                  onSelectMonthKey={setSelectedMonthKey}
                  onNewTransaction={() => openNewTransaction()}
                  onEditTransaction={openEditTransaction}
                />
              )}

              {activeTab === 'obras' && (
                <CostCentersView
                  uid={uid}
                  costCenters={costCenters}
                  transactions={transactions}
                  onNewTransactionForObra={(ccId) => openNewTransaction(ccId)}
                />
              )}

              {activeTab === 'contas' && (
                <AccountsView
                  uid={uid}
                  accountsWithBalance={accountsWithBalance}
                  transactions={transactions}
                />
              )}

              {activeTab === 'categorias' && (
                <CategoriesView
                  uid={uid}
                  customCategories={customCategories}
                  transactions={transactions}
                />
              )}

              {activeTab === 'relatorios' && (
                <ReportsView
                  company={company}
                  accountsWithBalance={accountsWithBalance}
                  costCenters={costCenters}
                  customCategories={customCategories}
                  transactions={transactions}
                  selectedMonthKey={selectedMonthKey}
                  onSelectMonthKey={setSelectedMonthKey}
                />
              )}

              {activeTab === 'empresa' && (
                <CompanyView uid={uid} company={company} />
              )}
            </>
          )}
        </main>
      </div>

      <TransactionModal
        isOpen={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        uid={uid}
        accountsWithBalance={accountsWithBalance}
        costCenters={costCenters}
        customCategories={customCategories}
        editingTx={editingTx}
        defaultCostCenterId={defaultCostCenterId}
      />
    </div>
  );
}
