import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  FileDown,
  HardHat,
  Landmark,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  BankAccount,
  CashTransaction,
  CompanyProfile,
  CostCenter,
} from '../types/finance';
import {
  formatBRL,
  formatDateBR,
  formatMonthFull,
  formatMonthShort,
  formatPercent,
  getMonthKeysForYear,
} from '../utils/format';
import {
  CategoryBreakdownChart,
  MonthlyCashFlowChart,
  ObraCostsChart,
} from './Charts';

interface DashboardViewProps {
  company: CompanyProfile | null;
  accountsWithBalance: { account: BankAccount; currentBalance: number }[];
  costCenters: CostCenter[];
  transactions: CashTransaction[];
  selectedMonthKey: string;
  onSelectMonthKey: (monthKey: string) => void;
  onNewTransaction: (costCenterId?: string) => void;
  onNavigate: (tab: 'fluxo' | 'obras' | 'contas' | 'relatorios' | 'empresa') => void;
  onExportQuickPdf: () => void;
  onSeedDemo: () => Promise<void>;
  seeding: boolean;
}

export function DashboardView({
  company,
  accountsWithBalance,
  costCenters,
  transactions,
  selectedMonthKey,
  onSelectMonthKey,
  onNewTransaction,
  onNavigate,
  onExportQuickPdf,
  onSeedDemo,
  seeding,
}: DashboardViewProps) {
  const [obraChartMode, setObraChartMode] = useState<'custos_orcamento' | 'receita_custo'>(
    'custos_orcamento'
  );
  const selectedYear = Number(selectedMonthKey.split('-')[0]) || new Date().getFullYear();

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.monthKey === selectedMonthKey),
    [transactions, selectedMonthKey]
  );

  const monthInflows = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.type === 'entrada')
        .reduce((sum, t) => sum + t.amount, 0),
    [monthTransactions]
  );

  const monthOutflows = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.type === 'saida')
        .reduce((sum, t) => sum + t.amount, 0),
    [monthTransactions]
  );

  const monthResult = monthInflows - monthOutflows;

  const totalAccountBalance = useMemo(
    () => accountsWithBalance.reduce((sum, a) => sum + a.currentBalance, 0),
    [accountsWithBalance]
  );

  const totalApplied = useMemo(
    () => accountsWithBalance.reduce((sum, a) => sum + a.account.appliedAmount, 0),
    [accountsWithBalance]
  );

  const monthlySeries = useMemo(() => {
    const keys = getMonthKeysForYear(selectedYear);
    let acc = 0;
    return keys.map((mk) => {
      const mTx = transactions.filter((t) => t.monthKey === mk);
      const entradas = mTx
        .filter((t) => t.type === 'entrada')
        .reduce((s, t) => s + t.amount, 0);
      const saidas = mTx
        .filter((t) => t.type === 'saida')
        .reduce((s, t) => s + t.amount, 0);
      const resultado = entradas - saidas;
      acc += resultado;
      return {
        monthKey: mk,
        label: formatMonthShort(mk),
        entradas,
        saidas,
        resultado,
        acumulado: acc,
      };
    });
  }, [transactions, selectedYear]);

  const obraChartData = useMemo(() => {
    const list = costCenters.map((cc) => {
      const ccTx = transactions.filter((t) => t.costCenterId === cc.id);
      return {
        id: cc.id,
        name: cc.name,
        code: cc.code,
        budget: cc.budget,
        realizedCost: ccTx
          .filter((t) => t.type === 'saida')
          .reduce((s, t) => s + t.amount, 0),
        realizedRevenue: ccTx
          .filter((t) => t.type === 'entrada')
          .reduce((s, t) => s + t.amount, 0),
      };
    });

    const geralTx = transactions.filter((t) => t.costCenterId === 'geral');
    if (geralTx.length > 0) {
      list.push({
        id: 'geral',
        name: 'Geral / Administrativo',
        code: 'ADM',
        budget: 0,
        realizedCost: geralTx
          .filter((t) => t.type === 'saida')
          .reduce((s, t) => s + t.amount, 0),
        realizedRevenue: geralTx
          .filter((t) => t.type === 'entrada')
          .reduce((s, t) => s + t.amount, 0),
      });
    }

    return list.sort((a, b) => b.realizedCost - a.realizedCost);
  }, [costCenters, transactions]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    monthTransactions
      .filter((t) => t.type === 'saida')
      .forEach((t) => {
        map.set(t.category, (map.get(t.category) || 0) + t.amount);
        total += t.amount;
      });
    const items = Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
    return { items, total };
  }, [monthTransactions]);

  const recentTransactions = useMemo(
    () => [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [transactions]
  );

  const isWorkspaceEmpty =
    transactions.length === 0 && costCenters.length === 0 && accountsWithBalance.length === 0;

  return (
    <div className="space-y-6">
      {/* Empty workspace onboarding bar */}
      {isWorkspaceEmpty && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              Comece configurando sua empresa, contas e obras
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl">
              Você pode cadastrar suas contas bancárias, centros de custo (obras) e lançamentos do zero ou carregar um conjunto demonstrativo inicial para explorar os gráficos e relatórios em PDF.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSeedDemo}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              {seeding ? 'Carregando exemplo...' : 'Carregar Dados de Exemplo'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('empresa')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Building2 className="w-4 h-4" />
              Cadastrar Empresa
            </button>
          </div>
        </div>
      )}

      {/* Period & Quick Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-xs font-medium text-slate-600" htmlFor="dash-month">
            Mês de Referência
          </label>
          <input
            id="dash-month"
            type="month"
            value={selectedMonthKey}
            onChange={(e) => {
              if (e.target.value) onSelectMonthKey(e.target.value);
            }}
            className="px-3 py-1.5 text-sm font-mono-num bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15"
          />
          {company?.razaoSocial && (
            <span className="text-xs text-slate-500">
              {company.nomeFantasia || company.razaoSocial}
              {company.cnpj ? ` · CNPJ ${company.cnpj}` : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onExportQuickPdf}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            Exportar PDF do Mês
          </button>
        </div>
      </div>

      {/* 4-column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Entradas · {formatMonthShort(selectedMonthKey)}</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold font-mono-num text-emerald-700">
            {formatBRL(monthInflows)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {monthTransactions.filter((t) => t.type === 'entrada').length} lançamentos no mês
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Saídas · {formatMonthShort(selectedMonthKey)}</span>
            <ArrowDownRight className="w-4 h-4 text-red-700" />
          </div>
          <div className="text-2xl font-bold font-mono-num text-red-700">
            {formatBRL(monthOutflows)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {monthTransactions.filter((t) => t.type === 'saida').length} despesas no mês
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Resultado Líquido Mensal</span>
            <span className="text-xs font-mono-num text-slate-500">
              {monthInflows > 0 ? formatPercent((monthResult / monthInflows) * 100) : '0,0%'}
            </span>
          </div>
          <div
            className={`text-2xl font-bold font-mono-num ${
              monthResult >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {formatBRL(monthResult)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Margem operacional · {formatMonthFull(selectedMonthKey)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Patrimônio em Contas + Aplicações</span>
            <Landmark className="w-4 h-4 text-slate-700" />
          </div>
          <div className="text-2xl font-bold font-mono-num text-slate-900">
            {formatBRL(totalAccountBalance + totalApplied)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 font-mono-num">
            Conta: {formatBRL(totalAccountBalance)} · Aplicado: {formatBRL(totalApplied)}
          </div>
        </div>
      </div>

      {/* Main Focal Chart: Monthly Cash Flow */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Entradas e Saídas por Mês ({selectedYear})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Clique em qualquer barra mensal para selecionar o mês de referência
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('fluxo')}
            className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap"
          >
            Ver livro-caixa completo
          </button>
        </div>

        <MonthlyCashFlowChart
          data={monthlySeries}
          selectedMonthKey={selectedMonthKey}
          onSelectMonth={onSelectMonthKey}
        />
      </div>

      {/* 2-Column Split: Obra Costs Chart + Category/Accounts Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <HardHat className="w-4 h-4 text-slate-700" />
                Custos por Obra (Centro de Custo)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Visão acumulada de todas as despesas alocadas em cada obra
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setObraChartMode('custos_orcamento')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  obraChartMode === 'custos_orcamento'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Custo vs Orçamento
              </button>
              <button
                type="button"
                onClick={() => setObraChartMode('receita_custo')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  obraChartMode === 'receita_custo'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Receita vs Custo
              </button>
            </div>
          </div>

          <div className="flex-1">
            <ObraCostsChart
              data={obraChartData}
              mode={obraChartMode}
              onSelectObra={() => onNavigate('obras')}
            />
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Despesas por Categoria ({formatMonthShort(selectedMonthKey)})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Distribuição das saídas no mês selecionado
                </p>
              </div>
            </div>
            <CategoryBreakdownChart
              items={categoryBreakdown.items}
              total={categoryBreakdown.total}
            />
          </div>

          <div className="pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Saldos Bancários & Aplicações
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('contas')}
                className="text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap"
              >
                Gerenciar contas
              </button>
            </div>
            {accountsWithBalance.length === 0 ? (
              <p className="text-xs text-slate-500">
                Nenhuma conta cadastrada ainda.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {accountsWithBalance.slice(0, 4).map(({ account, currentBalance }) => (
                  <div
                    key={account.id}
                    className="py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-800 truncate">
                        {account.name}
                      </div>
                      <div className="text-slate-500 truncate">
                        {account.institution || 'Instituição'} · Ref.{' '}
                        {formatDateBR(account.referenceDate)}
                      </div>
                    </div>
                    <div className="text-right font-mono-num shrink-0">
                      <div className="font-semibold text-slate-900">
                        {formatBRL(currentBalance + account.appliedAmount)}
                      </div>
                      {account.appliedAmount > 0 && (
                        <div className="text-slate-500">
                          Aplic.: {formatBRL(account.appliedAmount)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Últimos Lançamentos Registrados
            </h2>
            <p className="text-xs text-slate-500">
              Visão rápida das movimentações recentes
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNewTransaction()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Lançar
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Data</th>
                <th className="py-2.5 px-4">Descrição</th>
                <th className="py-2.5 px-4">Obra / Centro de Custo</th>
                <th className="py-2.5 px-4">Conta</th>
                <th className="py-2.5 px-4">Situação</th>
                <th className="py-2.5 px-4 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {recentTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    Nenhum lançamento encontrado. Clique em “+ Novo Lançamento” para registrar sua primeira movimentação.
                  </td>
                </tr>
              ) : (
                recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 font-mono-num text-xs text-slate-600 whitespace-nowrap">
                      {formatDateBR(tx.date)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{tx.description}</div>
                      <div className="text-xs text-slate-500">
                        {tx.category}
                        {tx.documentNumber ? ` · ${tx.documentNumber}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700">
                      {tx.costCenterName}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">
                      {tx.accountName}
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      <span
                        className={
                          tx.status === 'realizado'
                            ? 'text-emerald-700 font-medium'
                            : 'text-amber-700 font-medium'
                        }
                      >
                        {tx.status === 'realizado' ? 'Realizado' : 'Previsto'}
                      </span>
                    </td>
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
  );
}
