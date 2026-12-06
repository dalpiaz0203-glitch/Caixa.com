import React, { useMemo, useState } from 'react';
import {
  HardHat,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  CashTransaction,
  COST_CENTER_STATUS_LABELS,
  CostCenter,
  CostCenterStatus,
  FIELD_LIMITS,
} from '../types/finance';
import {
  createCostCenter,
  deleteCostCenter,
  updateCostCenter,
} from '../services/firestoreService';
import {
  formatBRL,
  formatDateBR,
  formatPercent,
  getTodayIso,
} from '../utils/format';
import { CategoryBreakdownChart, ObraCostsChart } from './Charts';

interface CostCentersViewProps {
  uid: string;
  costCenters: CostCenter[];
  transactions: CashTransaction[];
  onNewTransactionForObra: (costCenterId: string) => void;
}

export function CostCentersView({
  uid,
  costCenters,
  transactions,
  onNewTransactionForObra,
}: CostCentersViewProps) {
  const [selectedObraId, setSelectedObraId] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<'custos_orcamento' | 'receita_custo'>(
    'custos_orcamento'
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCc, setEditingCc] = useState<CostCenter | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [clientName, setClientName] = useState('');
  const [budgetStr, setBudgetStr] = useState('');
  const [contractStr, setContractStr] = useState('');
  const [status, setStatus] = useState<CostCenterStatus>('em_andamento');
  const [startDate, setStartDate] = useState(getTodayIso());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openNewModal = () => {
    setEditingCc(null);
    setCode(`OBR-${String(costCenters.length + 1).padStart(2, '0')}`);
    setName('');
    setClientName('');
    setBudgetStr('');
    setContractStr('');
    setStatus('em_andamento');
    setStartDate(getTodayIso());
    setNotes('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEditModal = (cc: CostCenter) => {
    setEditingCc(cc);
    setCode(cc.code);
    setName(cc.name);
    setClientName(cc.clientName);
    setBudgetStr(String(cc.budget));
    setContractStr(String(cc.contractValue));
    setStatus(cc.status);
    setStartDate(cc.startDate);
    setNotes(cc.notes);
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim()) {
      setErrorMsg('Informe o nome da obra / centro de custo.');
      return;
    }

    const payload = {
      code: code.trim(),
      name: name.trim(),
      clientName: clientName.trim(),
      budget: Math.max(0, Number(budgetStr.replace(',', '.')) || 0),
      contractValue: Math.max(0, Number(contractStr.replace(',', '.')) || 0),
      status,
      startDate,
      notes: notes.trim(),
    };

    setSaving(true);
    try {
      if (editingCc) {
        await updateCostCenter(editingCc.id, payload);
      } else {
        await createCostCenter(uid, payload);
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao salvar centro de custo.'
      );
    } finally {
      setSaving(false);
    }
  };

  const obraMetrics = useMemo(() => {
    return costCenters.map((cc) => {
      const ccTx = transactions.filter((t) => t.costCenterId === cc.id);
      const custos = ccTx
        .filter((t) => t.type === 'saida')
        .reduce((s, t) => s + t.amount, 0);
      const receitas = ccTx
        .filter((t) => t.type === 'entrada')
        .reduce((s, t) => s + t.amount, 0);
      return {
        cc,
        custos,
        receitas,
        resultado: receitas - custos,
        txCount: ccTx.length,
        transactions: ccTx.sort((a, b) => b.date.localeCompare(a.date)),
      };
    });
  }, [costCenters, transactions]);

  const chartData = useMemo(() => {
    const items = obraMetrics.map((m) => ({
      id: m.cc.id,
      name: m.cc.name,
      code: m.cc.code,
      budget: m.cc.budget,
      realizedCost: m.custos,
      realizedRevenue: m.receitas,
    }));

    const geralTx = transactions.filter((t) => t.costCenterId === 'geral');
    if (geralTx.length > 0) {
      items.push({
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
    return items.sort((a, b) => b.realizedCost - a.realizedCost);
  }, [obraMetrics, transactions]);

  const activeDrilldown = useMemo(() => {
    if (!selectedObraId) return null;
    if (selectedObraId === 'geral') {
      const txList = transactions
        .filter((t) => t.costCenterId === 'geral')
        .sort((a, b) => b.date.localeCompare(a.date));
      const custos = txList
        .filter((t) => t.type === 'saida')
        .reduce((s, t) => s + t.amount, 0);
      const receitas = txList
        .filter((t) => t.type === 'entrada')
        .reduce((s, t) => s + t.amount, 0);
      return {
        id: 'geral',
        title: 'Geral / Administrativo',
        subtitle: 'Despesas e receitas administrativas não vinculadas a obras específicas',
        custos,
        receitas,
        budget: 0,
        transactions: txList,
      };
    }

    const found = obraMetrics.find((m) => m.cc.id === selectedObraId);
    if (!found) return null;
    return {
      id: found.cc.id,
      title: found.cc.code ? `${found.cc.code} · ${found.cc.name}` : found.cc.name,
      subtitle: found.cc.clientName
        ? `Cliente: ${found.cc.clientName} · ${COST_CENTER_STATUS_LABELS[found.cc.status]}`
        : COST_CENTER_STATUS_LABELS[found.cc.status],
      custos: found.custos,
      receitas: found.receitas,
      budget: found.cc.budget,
      transactions: found.transactions,
    };
  }, [selectedObraId, obraMetrics, transactions]);

  const drilldownCategories = useMemo(() => {
    if (!activeDrilldown) return { items: [], total: 0 };
    const map = new Map<string, number>();
    let total = 0;
    activeDrilldown.transactions
      .filter((t) => t.type === 'saida')
      .forEach((t) => {
        map.set(t.category, (map.get(t.category) || 0) + t.amount);
        total += t.amount;
      });
    return {
      items: Array.from(map.entries())
        .map(([category, amount]) => ({ category, amount }))
        .sort((a, b) => b.amount - a.amount),
      total,
    };
  }, [activeDrilldown]);

  return (
    <div className="space-y-6">
      {/* Top Header & Action */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Centros de Custo & Obras
          </h2>
          <p className="text-xs text-slate-500">
            Cadastre cada obra para alocar custos nos lançamentos e acompanhar orçamento versus realizado
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nova Obra / Centro de Custo
        </button>
      </div>

      {/* Obra Costs Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <HardHat className="w-4 h-4 text-slate-700" />
              Gráfico Consolidado de Custos por Obra
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Clique em qualquer obra no gráfico para abrir o detalhamento de custos por categoria e lançamentos
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setChartMode('custos_orcamento')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                chartMode === 'custos_orcamento'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Custo vs Orçamento
            </button>
            <button
              type="button"
              onClick={() => setChartMode('receita_custo')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                chartMode === 'receita_custo'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Receita vs Custo
            </button>
          </div>
        </div>

        <ObraCostsChart
          data={chartData}
          mode={chartMode}
          selectedId={selectedObraId}
          onSelectObra={(id) => setSelectedObraId(id === selectedObraId ? null : id)}
        />
      </div>

      {/* Drill-down Panel when an Obra is selected */}
      {activeDrilldown && (
        <div className="bg-white border border-slate-900 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Detalhamento: {activeDrilldown.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{activeDrilldown.subtitle}</p>
            </div>
            <div className="flex items-center gap-2">
              {activeDrilldown.id !== 'geral' && (
                <button
                  type="button"
                  onClick={() => onNewTransactionForObra(activeDrilldown.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Lançar Custo nesta Obra
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedObraId(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                aria-label="Fechar detalhamento"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5">
              <h4 className="text-xs font-semibold text-slate-700 mb-3">
                Composição dos Custos por Categoria
              </h4>
              <CategoryBreakdownChart
                items={drilldownCategories.items}
                total={drilldownCategories.total}
              />
            </div>

            <div className="lg:col-span-7 overflow-x-auto">
              <h4 className="text-xs font-semibold text-slate-700 mb-3">
                Lançamentos da Obra ({activeDrilldown.transactions.length})
              </h4>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3">Data</th>
                    <th className="py-2 pr-3">Descrição</th>
                    <th className="py-2 pr-3">Categoria</th>
                    <th className="py-2 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeDrilldown.transactions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500">
                        Nenhum lançamento vinculado a esta obra ainda.
                      </td>
                    </tr>
                  ) : (
                    activeDrilldown.transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2 pr-3 font-mono-num text-slate-600 whitespace-nowrap">
                          {formatDateBR(tx.date)}
                        </td>
                        <td className="py-2 pr-3 font-medium text-slate-900">
                          {tx.description}
                        </td>
                        <td className="py-2 pr-3 text-slate-600">{tx.category}</td>
                        <td
                          className={`py-2 text-right font-mono-num font-semibold whitespace-nowrap ${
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
      )}

      {/* Obras Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Obra / Código</th>
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Orçamento Previsto</th>
                <th className="py-3 px-4 text-right">Custo Realizado</th>
                <th className="py-3 px-4 text-right">% Orç.</th>
                <th className="py-3 px-4 text-right">Receita Realizada</th>
                <th className="py-3 px-4 text-right">Resultado</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {obraMetrics.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-slate-500">
                    Nenhuma obra cadastrada. Clique em “Nova Obra / Centro de Custo” para começar.
                  </td>
                </tr>
              ) : (
                obraMetrics.map(({ cc, custos, receitas, resultado, txCount }) => {
                  const pctBudget = cc.budget > 0 ? (custos / cc.budget) * 100 : 0;
                  return (
                    <tr
                      key={cc.id}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                      onClick={() =>
                        setSelectedObraId(cc.id === selectedObraId ? null : cc.id)
                      }
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {cc.code ? `${cc.code} · ${cc.name}` : cc.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          Início {formatDateBR(cc.startDate)} · {txCount} lançamentos
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {cc.clientName || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700">
                        {COST_CENTER_STATUS_LABELS[cc.status]}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-xs text-slate-700">
                        {formatBRL(cc.budget)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-red-700">
                        {formatBRL(custos)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-num text-xs font-semibold ${
                          cc.budget > 0 && custos > cc.budget
                            ? 'text-red-700'
                            : 'text-slate-600'
                        }`}
                      >
                        {cc.budget > 0 ? formatPercent(pctBudget) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-emerald-700">
                        {formatBRL(receitas)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-num font-semibold ${
                          resultado >= 0 ? 'text-slate-900' : 'text-red-700'
                        }`}
                      >
                        {formatBRL(resultado)}
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onNewTransactionForObra(cc.id)}
                            className="p-1.5 text-slate-600 hover:text-slate-900 rounded hover:bg-slate-100"
                            title="Lançar custo nesta obra"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(cc)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                            title="Editar obra"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === cc.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteCostCenter(cc.id);
                                setConfirmDeleteId(null);
                                if (selectedObraId === cc.id) setSelectedObraId(null);
                              }}
                              className="px-2 py-1 text-xs font-medium bg-red-600 text-white rounded"
                            >
                              Confirmar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(cc.id)}
                              className="p-1.5 text-slate-500 hover:text-red-700 rounded hover:bg-red-50"
                              title="Excluir obra"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Create / Edit Cost Center */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingCc ? 'Editar Obra / Centro de Custo' : 'Nova Obra / Centro de Custo'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Código
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.costCenter.code}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="OBR-01"
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nome da Obra / Centro de Custo *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.costCenter.name}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Residencial Bela Vista"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Cliente / Contratante
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.costCenter.clientName}
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Nome do cliente"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Status da Obra
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as CostCenterStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {Object.entries(COST_CENTER_STATUS_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Orçamento Previsto de Custos (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={budgetStr}
                    onChange={(e) => setBudgetStr(e.target.value)}
                    placeholder="0,00"
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Valor Contratado / Receita Prevista (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={contractStr}
                    onChange={(e) => setContractStr(e.target.value)}
                    placeholder="0,00"
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Data de Início
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Observações / Escopo
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.costCenter.notes}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg"
                >
                  {saving ? 'Salvando...' : editingCc ? 'Salvar Alterações' : 'Cadastrar Obra'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
