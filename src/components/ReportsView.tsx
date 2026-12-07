import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  FileDown,
  FileSpreadsheet,
  Filter,
  RotateCcw,
} from 'lucide-react';
import {
  BankAccount,
  CashTransaction,
  CompanyProfile,
  CostCenter,
  CustomCategory,
  TRANSACTION_CATEGORIES,
} from '../types/finance';
import {
  formatBRL,
  formatDateBR,
  formatMonthFull,
  formatMonthShort,
  formatPercent,
  getMonthKeysForYear,
  getPreviousMonthKey,
  getSameMonthLastYearKey,
} from '../utils/format';
import {
  exportComparativeReportPDF,
  exportMonthlyReportPDF,
} from '../utils/pdfExport';
import { CategoryBreakdownChart, ComparativeTrendChart } from './Charts';

interface ReportsViewProps {
  company: CompanyProfile | null;
  accountsWithBalance: { account: BankAccount; currentBalance: number }[];
  costCenters: CostCenter[];
  customCategories: CustomCategory[];
  transactions: CashTransaction[];
  selectedMonthKey: string;
  onSelectMonthKey: (monthKey: string) => void;
}

export function ReportsView({
  company,
  accountsWithBalance,
  costCenters,
  customCategories,
  transactions,
  selectedMonthKey,
  onSelectMonthKey,
}: ReportsViewProps) {
  const [activeTab, setActiveTab] = useState<'mensal' | 'comparativo'>('mensal');
  const [periodMode, setPeriodMode] = useState<'mes' | 'periodo' | 'ano'>('mes');
  const [startDate, setStartDate] = useState<string>(() => `${selectedMonthKey}-01`);
  const [endDate, setEndDate] = useState<string>(() => {
    const [y, m] = selectedMonthKey.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    return `${selectedMonthKey}-${String(lastDay).padStart(2, '0')}`;
  });
  const [typeFilter, setTypeFilter] = useState<'todos' | 'entrada' | 'saida'>('todos');
  const [categoryFilter, setCategoryFilter] = useState<string>('todos');
  const [costCenterFilter, setCostCenterFilter] = useState<string>('todos');
  const [accountFilter, setAccountFilter] = useState<string>('todos');
  const [statusFilter, setStatusFilter] = useState<'todos' | 'realizado' | 'previsto'>('todos');

  const referenceYear = Number(selectedMonthKey.split('-')[0]) || new Date().getFullYear();
  const previousYear = referenceYear - 1;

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

  const periodLabel = useMemo(() => {
    if (periodMode === 'mes') return formatMonthFull(selectedMonthKey);
    if (periodMode === 'ano') return `Exercício ${referenceYear}`;
    const startText = startDate ? formatDateBR(startDate) : 'Início';
    const endText = endDate ? formatDateBR(endDate) : 'Fim';
    return `${startText} a ${endText}`;
  }, [periodMode, selectedMonthKey, referenceYear, startDate, endDate]);

  // Filtered transactions for detailed report
  const monthlyTransactions = useMemo(() => {
    return transactions
      .filter((t) => {
        if (periodMode === 'mes' && t.monthKey !== selectedMonthKey) return false;
        if (periodMode === 'ano' && !t.monthKey.startsWith(String(referenceYear))) return false;
        if (periodMode === 'periodo') {
          if (startDate && t.date < startDate) return false;
          if (endDate && t.date > endDate) return false;
        }
        if (typeFilter !== 'todos' && t.type !== typeFilter) return false;
        if (categoryFilter !== 'todos' && t.category !== categoryFilter) return false;
        if (costCenterFilter !== 'todos' && t.costCenterId !== costCenterFilter) return false;
        if (accountFilter !== 'todos' && t.accountId !== accountFilter) return false;
        if (statusFilter !== 'todos' && t.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [
    transactions,
    periodMode,
    selectedMonthKey,
    referenceYear,
    startDate,
    endDate,
    typeFilter,
    categoryFilter,
    costCenterFilter,
    accountFilter,
    statusFilter,
  ]);

  const monthlyTotals = useMemo(() => {
    const entradas = monthlyTransactions
      .filter((t) => t.type === 'entrada')
      .reduce((s, t) => s + t.amount, 0);
    const saidas = monthlyTransactions
      .filter((t) => t.type === 'saida')
      .reduce((s, t) => s + t.amount, 0);
    return {
      entradas,
      saidas,
      resultado: entradas - saidas,
      margem: entradas > 0 ? ((entradas - saidas) / entradas) * 100 : 0,
    };
  }, [monthlyTransactions]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { count: number; entradas: number; saidas: number }>();
    monthlyTransactions.forEach((tx) => {
      const key = tx.category || 'Sem categoria';
      const curr = map.get(key) || { count: 0, entradas: 0, saidas: 0 };
      curr.count += 1;
      if (tx.type === 'entrada') curr.entradas += tx.amount;
      else curr.saidas += tx.amount;
      map.set(key, curr);
    });
    return Array.from(map.entries())
      .map(([category, stats]) => ({
        category,
        count: stats.count,
        entradas: stats.entradas,
        saidas: stats.saidas,
        saldo: stats.entradas - stats.saidas,
      }))
      .sort((a, b) => b.saidas - a.saidas || b.entradas - a.entradas);
  }, [monthlyTransactions]);

  const costCenterFilterName = useMemo(() => {
    if (costCenterFilter === 'todos') return 'Todos os Centros de Custo e Obras';
    if (costCenterFilter === 'geral') return 'Geral / Administrativo';
    const found = costCenters.find((c) => c.id === costCenterFilter);
    return found ? (found.code ? `${found.code} · ${found.name}` : found.name) : 'Selecionado';
  }, [costCenterFilter, costCenters]);

  const accountFilterName = useMemo(() => {
    if (accountFilter === 'todos') return 'Todas';
    if (accountFilter === 'sem_conta') return 'Caixa Geral';
    const found = accountsWithBalance.find((a) => a.account.id === accountFilter);
    return found ? found.account.name : 'Selecionada';
  }, [accountFilter, accountsWithBalance]);

  const filterSummary = useMemo(() => {
    const parts: string[] = [];
    parts.push(`Período: ${periodLabel}`);
    if (typeFilter !== 'todos') {
      parts.push(`Tipo: ${typeFilter === 'entrada' ? 'Entradas' : 'Saídas (Gastos)'}`);
    }
    if (categoryFilter !== 'todos') {
      parts.push(`Categoria: ${categoryFilter}`);
    }
    if (costCenterFilter !== 'todos') {
      parts.push(`Obra: ${costCenterFilterName}`);
    }
    if (accountFilter !== 'todos') {
      parts.push(`Conta: ${accountFilterName}`);
    }
    if (statusFilter !== 'todos') {
      parts.push(`Status: ${statusFilter === 'realizado' ? 'Realizado' : 'Previsto'}`);
    }
    return parts.join('  ·  ');
  }, [
    periodLabel,
    typeFilter,
    categoryFilter,
    costCenterFilter,
    costCenterFilterName,
    accountFilter,
    accountFilterName,
    statusFilter,
  ]);

  const hasActiveFilters =
    periodMode !== 'mes' ||
    typeFilter !== 'todos' ||
    categoryFilter !== 'todos' ||
    costCenterFilter !== 'todos' ||
    accountFilter !== 'todos' ||
    statusFilter !== 'todos';

  const resetFilters = () => {
    setPeriodMode('mes');
    setTypeFilter('todos');
    setCategoryFilter('todos');
    setCostCenterFilter('todos');
    setAccountFilter('todos');
    setStatusFilter('todos');
  };

  // Comparative Metrics (MoM, YoY, YTD)
  const comparativeStats = useMemo(() => {
    const prevMonthKey = getPreviousMonthKey(selectedMonthKey);
    const sameMonthLastYearKey = getSameMonthLastYearKey(selectedMonthKey);

    const sumMonth = (mk: string) => {
      const list = transactions.filter((t) => t.monthKey === mk);
      const entradas = list.filter((t) => t.type === 'entrada').reduce((s, t) => s + t.amount, 0);
      const saidas = list.filter((t) => t.type === 'saida').reduce((s, t) => s + t.amount, 0);
      return { entradas, saidas, resultado: entradas - saidas };
    };

    const current = sumMonth(selectedMonthKey);
    const prevMonth = sumMonth(prevMonthKey);
    const lastYearMonth = sumMonth(sameMonthLastYearKey);

    const calcDeltaPct = (curr: number, base: number) => {
      if (base === 0) return curr === 0 ? 0 : null;
      return ((curr - base) / Math.abs(base)) * 100;
    };

    // 12-month table for referenceYear vs previousYear
    const monthsCurr = getMonthKeysForYear(referenceYear);
    let accCurr = 0;
    const annualSeries = monthsCurr.map((mk, idx) => {
      const mm = String(idx + 1).padStart(2, '0');
      const curr = sumMonth(mk);
      const prev = sumMonth(`${previousYear}-${mm}`);
      accCurr += curr.resultado;
      return {
        monthKey: mk,
        label: formatMonthShort(mk).split('/')[0],
        currIn: curr.entradas,
        currOut: curr.saidas,
        currRes: curr.resultado,
        accCurr,
        prevIn: prev.entradas,
        prevOut: prev.saidas,
        prevRes: prev.resultado,
      };
    });

    const ytdCurrIn = annualSeries.reduce((s, r) => s + r.currIn, 0);
    const ytdCurrOut = annualSeries.reduce((s, r) => s + r.currOut, 0);
    const ytdPrevIn = annualSeries.reduce((s, r) => s + r.prevIn, 0);
    const ytdPrevOut = annualSeries.reduce((s, r) => s + r.prevOut, 0);

    return {
      prevMonthKey,
      sameMonthLastYearKey,
      current,
      prevMonth,
      lastYearMonth,
      momInDelta: calcDeltaPct(current.entradas, prevMonth.entradas),
      momOutDelta: calcDeltaPct(current.saidas, prevMonth.saidas),
      momResDelta: calcDeltaPct(current.resultado, prevMonth.resultado),
      yoyResDelta: calcDeltaPct(current.resultado, lastYearMonth.resultado),
      annualSeries,
      ytdCurrRes: ytdCurrIn - ytdCurrOut,
      ytdPrevRes: ytdPrevIn - ytdPrevOut,
      ytdCurrIn,
      ytdCurrOut,
    };
  }, [transactions, selectedMonthKey, referenceYear, previousYear]);

  const consolidatedObras = useMemo(() => {
    const totalCostsAll = transactions
      .filter((t) => t.type === 'saida')
      .reduce((s, t) => s + t.amount, 0);

    return costCenters.map((cc) => {
      const list = transactions.filter((t) => t.costCenterId === cc.id);
      const receitas = list.filter((t) => t.type === 'entrada').reduce((s, t) => s + t.amount, 0);
      const custos = list.filter((t) => t.type === 'saida').reduce((s, t) => s + t.amount, 0);
      const execPct = cc.budget > 0 ? (custos / cc.budget) * 100 : 0;
      const sharePct = totalCostsAll > 0 ? (custos / totalCostsAll) * 100 : 0;
      const margem = receitas > 0 ? ((receitas - custos) / receitas) * 100 : 0;
      return {
        cc,
        receitas,
        custos,
        resultado: receitas - custos,
        execPct,
        sharePct,
        margem,
      };
    });
  }, [costCenters, transactions]);

  const handleExportMonthly = () => {
    exportMonthlyReportPDF({
      company,
      monthKey: selectedMonthKey,
      periodLabel,
      filterSummary,
      costCenterFilterName,
      transactions: monthlyTransactions,
      costCenters,
      accounts: accountsWithBalance,
    });
  };

  const handleExportComparative = () => {
    exportComparativeReportPDF({
      company,
      referenceYear,
      referenceMonthKey: selectedMonthKey,
      allTransactions: transactions,
      costCenters,
      accounts: accountsWithBalance,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('mensal')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'mensal'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            Relatório Detalhado (Entradas e Saídas)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('comparativo')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              activeTab === 'comparativo'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            Comparativo Consolidado
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {(activeTab === 'comparativo' || periodMode !== 'periodo') && (
            <input
              type="month"
              value={selectedMonthKey}
              onChange={(e) => {
                if (e.target.value) onSelectMonthKey(e.target.value);
              }}
              className="px-3 py-2 text-sm font-mono-num bg-white border border-slate-300 rounded-lg"
            />
          )}

          {activeTab === 'mensal' ? (
            <button
              type="button"
              onClick={handleExportMonthly}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="w-4 h-4" />
              Exportar PDF Filtrado
            </button>
          ) : (
            <button
              type="button"
              onClick={handleExportComparative}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="w-4 h-4" />
              Exportar PDF Consolidado
            </button>
          )}
        </div>
      </div>

      {activeTab === 'mensal' ? (
        <div className="space-y-6">
          {/* Rich Report Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Filter className="w-3.5 h-3.5 text-slate-600" />
                  Filtros do Relatório
                </span>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPeriodMode('mes')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      periodMode === 'mes'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Por Mês
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodMode('periodo')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      periodMode === 'periodo'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Por Período (Datas)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodMode('ano')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      periodMode === 'ano'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Ano {referenceYear}
                  </button>
                </div>

                {periodMode === 'periodo' && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-slate-500">De:</span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="px-2.5 py-1.5 text-xs font-mono-num border border-slate-300 rounded-lg bg-white"
                    />
                    <span className="text-slate-500">Até:</span>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="px-2.5 py-1.5 text-xs font-mono-num border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                )}
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Limpar Filtros
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Tipo de Movimentação
                </label>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as 'todos' | 'entrada' | 'saida')}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="todos">Entradas e Saídas</option>
                  <option value="saida">Somente Saídas (Gastos)</option>
                  <option value="entrada">Somente Entradas (Receitas)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Categoria (Ver o que foi gasto)
                </label>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="todos">Todas as Categorias</option>
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Obra / Centro de Custo
                </label>
                <select
                  value={costCenterFilter}
                  onChange={(e) => setCostCenterFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="todos">Todas as Obras e Geral</option>
                  <option value="geral">Geral / Administrativo</option>
                  {costCenters.map((cc) => (
                    <option key={cc.id} value={cc.id}>
                      {cc.code ? `${cc.code} · ${cc.name}` : cc.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Conta Bancária
                </label>
                <select
                  value={accountFilter}
                  onChange={(e) => setAccountFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="todos">Todas as Contas</option>
                  <option value="sem_conta">Caixa Geral</option>
                  {accountsWithBalance.map(({ account }) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Situação (Status)
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as 'todos' | 'realizado' | 'previsto')
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="todos">Todos (Realizado + Previsto)</option>
                  <option value="realizado">Somente Realizado</option>
                  <option value="previsto">Somente Previsto</option>
                </select>
              </div>
            </div>
          </div>

          {/* Institutional Sheet Preview */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Sheet Header */}
            <div className="bg-slate-900 text-white px-6 py-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-lg font-bold">
                    {company?.nomeFantasia || company?.razaoSocial || 'Cadastro da Empresa Não Informado'}
                  </div>
                  <div className="text-xs text-slate-300 mt-1">
                    {company?.razaoSocial || 'Preencha os dados na aba Cadastro da Empresa'}
                    {company?.cnpj ? ` · CNPJ ${company.cnpj}` : ''}
                    {company?.regimeTributario ? ` · ${company.regimeTributario}` : ''}
                  </div>
                </div>
                <div className="text-right text-xs text-slate-300">
                  <div className="font-semibold text-white">
                    Relatório Financeiro de Entradas e Saídas
                  </div>
                  <div>{periodLabel}</div>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-800 text-[11px] text-slate-300">
                {filterSummary}
              </div>
            </div>

            {/* Summary KPIs inside sheet */}
            <div className="grid grid-cols-1 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200">
              <div className="p-4">
                <div className="text-xs text-slate-500">Entradas no Filtro</div>
                <div className="text-lg font-bold font-mono-num text-emerald-700 mt-1">
                  {formatBRL(monthlyTotals.entradas)}
                </div>
              </div>
              <div className="p-4">
                <div className="text-xs text-slate-500">Saídas (Gastos) no Filtro</div>
                <div className="text-lg font-bold font-mono-num text-red-700 mt-1">
                  {formatBRL(monthlyTotals.saidas)}
                </div>
              </div>
              <div className="p-4">
                <div className="text-xs text-slate-500">Resultado Operacional</div>
                <div
                  className={`text-lg font-bold font-mono-num mt-1 ${
                    monthlyTotals.resultado >= 0 ? 'text-slate-900' : 'text-red-700'
                  }`}
                >
                  {formatBRL(monthlyTotals.resultado)}
                </div>
              </div>
              <div className="p-4">
                <div className="text-xs text-slate-500">Margem Líquida</div>
                <div className="text-lg font-bold font-mono-num text-slate-900 mt-1">
                  {formatPercent(monthlyTotals.margem)}
                </div>
              </div>
            </div>

            {/* Category Breakdown (Gastos e Receitas por Categoria) */}
            {categoryBreakdown.length > 0 && (
              <div className="p-6 border-b border-slate-200 bg-slate-50/40">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Gastos e Receitas por Categoria ({categoryBreakdown.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Clique em uma categoria na tabela para filtrar os lançamentos abaixo ou ver o total gasto nela
                    </p>
                  </div>
                  {categoryFilter !== 'todos' && (
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('todos')}
                      className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-2"
                    >
                      Mostrar todas as categorias
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
                  <div className="lg:col-span-3 bg-white border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                          <th className="py-2 px-3">Categoria</th>
                          <th className="py-2 px-3 text-right">Qtd.</th>
                          <th className="py-2 px-3 text-right">Entradas</th>
                          <th className="py-2 px-3 text-right">Saídas (Gastos)</th>
                          <th className="py-2 px-3 text-right">% Gastos</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {categoryBreakdown.map((item) => {
                          const sharePct =
                            monthlyTotals.saidas > 0
                              ? (item.saidas / monthlyTotals.saidas) * 100
                              : 0;
                          const isSelected = categoryFilter === item.category;
                          return (
                            <tr
                              key={item.category}
                              onClick={() =>
                                setCategoryFilter((prev) =>
                                  prev === item.category ? 'todos' : item.category
                                )
                              }
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-slate-100 font-semibold'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-2 px-3 text-slate-900">{item.category}</td>
                              <td className="py-2 px-3 text-right font-mono-num text-slate-600">
                                {item.count}
                              </td>
                              <td className="py-2 px-3 text-right font-mono-num text-emerald-700">
                                {formatBRL(item.entradas)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono-num font-semibold text-red-700">
                                {formatBRL(item.saidas)}
                              </td>
                              <td className="py-2 px-3 text-right font-mono-num text-slate-600">
                                {formatPercent(sharePct)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-4">
                    <div className="text-xs font-semibold text-slate-800 mb-3">
                      {typeFilter === 'entrada'
                        ? 'Distribuição de Entradas por Categoria'
                        : 'Distribuição de Gastos (Saídas) por Categoria'}
                    </div>
                    <CategoryBreakdownChart
                      items={
                        typeFilter === 'entrada'
                          ? categoryBreakdown
                              .filter((c) => c.entradas > 0)
                              .map((c) => ({ category: c.category, amount: c.entradas }))
                          : categoryBreakdown
                              .filter((c) => c.saidas > 0)
                              .map((c) => ({ category: c.category, amount: c.saidas }))
                      }
                      total={
                        typeFilter === 'entrada'
                          ? monthlyTotals.entradas
                          : monthlyTotals.saidas
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Ledger inside sheet */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Data</th>
                    <th className="py-2.5 px-4">Tipo</th>
                    <th className="py-2.5 px-4">Descrição</th>
                    <th className="py-2.5 px-4">Obra / Centro de Custo</th>
                    <th className="py-2.5 px-4">Categoria</th>
                    <th className="py-2.5 px-4">Conta</th>
                    <th className="py-2.5 px-4 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {monthlyTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                        Nenhum lançamento registrado em {periodLabel} para os filtros selecionados.
                      </td>
                    </tr>
                  ) : (
                    monthlyTransactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2.5 px-4 font-mono-num text-slate-600 whitespace-nowrap">
                          {formatDateBR(tx.date)}
                        </td>
                        <td className="py-2.5 px-4 font-medium">
                          <span
                            className={
                              tx.type === 'entrada' ? 'text-emerald-700' : 'text-red-700'
                            }
                          >
                            {tx.type === 'entrada' ? 'Entrada' : 'Saída'}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {tx.description}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">{tx.costCenterName}</td>
                        <td className="py-2.5 px-4 text-slate-600">{tx.category}</td>
                        <td className="py-2.5 px-4 text-slate-600">{tx.accountName}</td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono-num font-semibold whitespace-nowrap ${
                            tx.type === 'entrada' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {tx.type === 'entrada' ? '+' : '-'} {formatBRL(tx.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* MoM / YoY / YTD Comparison Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500 mb-2">
                Mês Atual vs Mês Anterior ({formatMonthShort(comparativeStats.prevMonthKey)})
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-bold font-mono-num text-slate-900">
                  {formatBRL(comparativeStats.current.resultado)}
                </span>
                {comparativeStats.momResDelta !== null && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-mono-num font-semibold ${
                      comparativeStats.momResDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {comparativeStats.momResDelta >= 0 ? (
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    ) : (
                      <ArrowDownRight className="w-3.5 h-3.5" />
                    )}
                    {formatPercent(comparativeStats.momResDelta)}
                  </span>
                )}
              </div>
              <div className="mt-2 text-xs text-slate-500 font-mono-num">
                Anterior: {formatBRL(comparativeStats.prevMonth.resultado)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500 mb-2">
                Mesmo Mês Ano Anterior ({formatMonthShort(comparativeStats.sameMonthLastYearKey)})
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xl font-bold font-mono-num text-slate-900">
                  {formatBRL(comparativeStats.current.resultado)}
                </span>
                {comparativeStats.yoyResDelta !== null && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-mono-num font-semibold ${
                      comparativeStats.yoyResDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {comparativeStats.yoyResDelta >= 0 ? (
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    ) : (
                      <ArrowDownRight className="w-3.5 h-3.5" />
                    )}
                    {formatPercent(comparativeStats.yoyResDelta)}
                  </span>
                )}
              </div>
              <div className="mt-2 text-xs text-slate-500 font-mono-num">
                Ano ant.: {formatBRL(comparativeStats.lastYearMonth.resultado)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500 mb-2">
                Acumulado Consolidado {referenceYear} vs {previousYear}
              </div>
              <div className="text-xl font-bold font-mono-num text-slate-900">
                {formatBRL(comparativeStats.ytdCurrRes)}
              </div>
              <div className="mt-2 text-xs text-slate-500 font-mono-num">
                Entradas: {formatBRL(comparativeStats.ytdCurrIn)} · Saídas:{' '}
                {formatBRL(comparativeStats.ytdCurrOut)}
              </div>
            </div>
          </div>

          {/* Comparative Trend Chart */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h3 className="text-base font-semibold text-slate-900 mb-1">
              Evolução Comparativa de Resultado Líquido ({referenceYear} vs {previousYear})
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Comparação mensal consolidada entre o exercício atual e o ano anterior
            </p>
            <ComparativeTrendChart
              data={comparativeStats.annualSeries.map((r) => ({
                label: r.label,
                currentResult: r.currRes,
                previousResult: r.prevRes,
              }))}
              currentYear={referenceYear}
              previousYear={previousYear}
            />
          </div>

          {/* 12-Month Comparative Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                Demonstrativo Consolidado Mês a Mês ({referenceYear} vs {previousYear})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Mês</th>
                    <th className="py-2.5 px-4 text-right">Entradas {referenceYear}</th>
                    <th className="py-2.5 px-4 text-right">Saídas {referenceYear}</th>
                    <th className="py-2.5 px-4 text-right">Resultado {referenceYear}</th>
                    <th className="py-2.5 px-4 text-right">Saldo Acumulado</th>
                    <th className="py-2.5 px-4 text-right">Resultado {previousYear}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {comparativeStats.annualSeries.map((row) => (
                    <tr key={row.monthKey} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {formatMonthShort(row.monthKey)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-emerald-700">
                        {formatBRL(row.currIn)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-red-700">
                        {formatBRL(row.currOut)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono-num font-semibold ${
                          row.currRes >= 0 ? 'text-slate-900' : 'text-red-700'
                        }`}
                      >
                        {formatBRL(row.currRes)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-slate-700">
                        {formatBRL(row.accCurr)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-slate-500">
                        {formatBRL(row.prevRes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Consolidated Obra Matrix */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                Desempenho Financeiro Consolidado por Obra / Centro de Custo
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Obra</th>
                    <th className="py-2.5 px-4 text-right">Orçamento</th>
                    <th className="py-2.5 px-4 text-right">Custo Realizado</th>
                    <th className="py-2.5 px-4 text-right">% Orçamento</th>
                    <th className="py-2.5 px-4 text-right">% Participação</th>
                    <th className="py-2.5 px-4 text-right">Receita Realizada</th>
                    <th className="py-2.5 px-4 text-right">Resultado</th>
                    <th className="py-2.5 px-4 text-right">Margem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {consolidatedObras.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                        Nenhuma obra cadastrada para comparativo.
                      </td>
                    </tr>
                  ) : (
                    consolidatedObras.map((item) => (
                      <tr key={item.cc.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          {item.cc.code ? `${item.cc.code} · ${item.cc.name}` : item.cc.name}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num text-slate-600">
                          {formatBRL(item.cc.budget)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num font-semibold text-red-700">
                          {formatBRL(item.custos)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num text-slate-700">
                          {item.cc.budget > 0 ? formatPercent(item.execPct) : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num text-slate-600">
                          {formatPercent(item.sharePct)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num font-semibold text-emerald-700">
                          {formatBRL(item.receitas)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono-num font-semibold ${
                            item.resultado >= 0 ? 'text-slate-900' : 'text-red-700'
                          }`}
                        >
                          {formatBRL(item.resultado)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num text-slate-700">
                          {item.receitas > 0 ? formatPercent(item.margem) : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
