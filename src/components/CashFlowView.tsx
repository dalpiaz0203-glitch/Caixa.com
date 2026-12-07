import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  BankAccount,
  CashTransaction,
  CostCenter,
  CustomCategory,
  TRANSACTION_CATEGORIES,
} from '../types/finance';
import {
  deleteTransaction,
  toggleTransactionStatus,
} from '../services/firestoreService';
import { formatBRL, formatDateBR, formatMonthFull } from '../utils/format';

interface CashFlowViewProps {
  transactions: CashTransaction[];
  costCenters: CostCenter[];
  accounts: BankAccount[];
  customCategories: CustomCategory[];
  selectedMonthKey: string;
  onSelectMonthKey: (monthKey: string) => void;
  onNewTransaction: () => void;
  onEditTransaction: (tx: CashTransaction) => void;
}

export function CashFlowView({
  transactions,
  costCenters,
  accounts,
  customCategories,
  selectedMonthKey,
  onSelectMonthKey,
  onNewTransaction,
  onEditTransaction,
}: CashFlowViewProps) {
  const [periodScope, setPeriodScope] = useState<'mes' | 'ano' | 'todos'>('mes');
  const [typeFilter, setTypeFilter] = useState<'todos' | 'entrada' | 'saida'>('todos');
  const [categoryFilter, setCategoryFilter] = useState<string>('todos');
  const [costCenterFilter, setCostCenterFilter] = useState<string>('todos');
  const [accountFilter, setAccountFilter] = useState<string>('todos');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'realizado' | 'previsto'>('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const selectedYear = selectedMonthKey.slice(0, 4);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    TRANSACTION_CATEGORIES.saida.forEach((c) => set.add(c));
    TRANSACTION_CATEGORIES.entrada.forEach((c) => set.add(c));
    customCategories.forEach((c) => set.add(c.name));
    transactions.forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [customCategories, transactions]);

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (periodScope === 'mes' && tx.monthKey !== selectedMonthKey) return false;
        if (periodScope === 'ano' && !tx.monthKey.startsWith(selectedYear)) return false;
        if (typeFilter !== 'todos' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'todos' && tx.category !== categoryFilter) return false;
        if (costCenterFilter !== 'todos' && tx.costCenterId !== costCenterFilter) return false;
        if (accountFilter !== 'todos' && tx.accountId !== accountFilter) return false;
        if (statusFilter !== 'todos' && tx.status !== statusFilter) return false;
        if (term) {
          const hay = `${tx.description} ${tx.category} ${tx.costCenterName} ${tx.accountName} ${tx.documentNumber}`.toLowerCase();
          if (!hay.includes(term)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [
    transactions,
    periodScope,
    selectedMonthKey,
    selectedYear,
    typeFilter,
    categoryFilter,
    costCenterFilter,
    accountFilter,
    statusFilter,
    searchTerm,
  ]);

  const totals = useMemo(() => {
    const entradas = filtered
      .filter((t) => t.type === 'entrada')
      .reduce((s, t) => s + t.amount, 0);
    const saidas = filtered
      .filter((t) => t.type === 'saida')
      .reduce((s, t) => s + t.amount, 0);
    return {
      entradas,
      saidas,
      saldo: entradas - saidas,
    };
  }, [filtered]);

  const handleDelete = async (id: string) => {
    await deleteTransaction(id);
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setPeriodScope('mes')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  periodScope === 'mes'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Por Mês
              </button>
              <button
                type="button"
                onClick={() => setPeriodScope('ano')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  periodScope === 'ano'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ano {selectedYear}
              </button>
              <button
                type="button"
                onClick={() => setPeriodScope('todos')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  periodScope === 'todos'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Todo Período
              </button>
            </div>

            {periodScope !== 'todos' && (
              <input
                type="month"
                value={selectedMonthKey}
                onChange={(e) => {
                  if (e.target.value) onSelectMonthKey(e.target.value);
                }}
                className="px-3 py-1.5 text-sm font-mono-num border border-slate-300 rounded-lg bg-white"
              />
            )}
          </div>

          <button
            type="button"
            onClick={onNewTransaction}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Novo Lançamento
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar descrição, NF..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'todos' | 'entrada' | 'saida')}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="todos">Tipo: Entradas e Saídas</option>
            <option value="entrada">Somente Entradas</option>
            <option value="saida">Somente Saídas</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="todos">Categoria: Todas</option>
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={costCenterFilter}
            onChange={(e) => setCostCenterFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="todos">Obra: Todas</option>
            <option value="geral">Geral / Administrativo</option>
            {costCenters.map((cc) => (
              <option key={cc.id} value={cc.id}>
                {cc.code ? `${cc.code} · ${cc.name}` : cc.name}
              </option>
            ))}
          </select>

          <select
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="todos">Conta: Todas</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'todos' | 'realizado' | 'previsto')
            }
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="todos">Status: Todos</option>
            <option value="realizado">Realizado</option>
            <option value="previsto">Previsto</option>
          </select>
        </div>
      </div>

      {/* Totals Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">
            Entradas ({periodScope === 'mes' ? formatMonthFull(selectedMonthKey) : periodScope === 'ano' ? selectedYear : 'Total'})
          </span>
          <span className="text-lg font-bold font-mono-num text-emerald-700">
            {formatBRL(totals.entradas)}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">Saídas Filtradas</span>
          <span className="text-lg font-bold font-mono-num text-red-700">
            {formatBRL(totals.saidas)}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600">Saldo do Filtro</span>
          <span
            className={`text-lg font-bold font-mono-num ${
              totals.saldo >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {formatBRL(totals.saldo)}
          </span>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Data</th>
                <th className="py-3 px-4">Descrição / Documento</th>
                <th className="py-3 px-4">Obra / Centro de Custo</th>
                <th className="py-3 px-4">Categoria</th>
                <th className="py-3 px-4">Conta (Origem / Destino)</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Valor</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-slate-500">
                    Nenhum lançamento encontrado para os filtros aplicados.
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                      {formatDateBR(tx.date)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{tx.description}</div>
                      <div className="text-xs text-slate-500">
                        {tx.paymentMethod || 'Transferência'}
                        {tx.documentNumber ? ` · ${tx.documentNumber}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium text-slate-700">
                      {tx.costCenterName}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{tx.category}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{tx.accountName}</td>
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() =>
                          toggleTransactionStatus(
                            tx.id,
                            tx.status === 'realizado' ? 'previsto' : 'realizado'
                          )
                        }
                        title="Clique para alternar entre Realizado e Previsto"
                        className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                          tx.status === 'realizado'
                            ? 'text-emerald-700 hover:text-emerald-900'
                            : 'text-amber-700 hover:text-amber-900'
                        }`}
                      >
                        {tx.status === 'realizado' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {tx.status === 'realizado' ? 'Realizado' : 'Previsto'}
                      </button>
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono-num font-semibold whitespace-nowrap ${
                        tx.type === 'entrada' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {tx.type === 'entrada' ? '+' : '-'} {formatBRL(tx.amount)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 transition-colors"
                          title="Editar"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === tx.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(tx.id)}
                            className="px-2 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700"
                          >
                            Confirmar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(tx.id)}
                            className="p-1.5 text-slate-500 hover:text-red-700 rounded hover:bg-red-50 transition-colors"
                            title="Excluir"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
