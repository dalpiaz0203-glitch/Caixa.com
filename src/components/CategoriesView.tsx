import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import {
  CashTransaction,
  CustomCategory,
  FIELD_LIMITS,
  TRANSACTION_CATEGORIES,
  TransactionType,
} from '../types/finance';
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from '../services/firestoreService';
import { formatBRL } from '../utils/format';

interface CategoriesViewProps {
  uid: string;
  customCategories: CustomCategory[];
  transactions: CashTransaction[];
}

export function CategoriesView({
  uid,
  customCategories,
  transactions,
}: CategoriesViewProps) {
  const [filterType, setFilterType] = useState<'todos' | TransactionType>('todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CustomCategory | null>(null);

  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('saida');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const usageMap = useMemo(() => {
    const map = new Map<string, { count: number; totalEntradas: number; totalSaidas: number }>();
    transactions.forEach((tx) => {
      const curr = map.get(tx.category) || { count: 0, totalEntradas: 0, totalSaidas: 0 };
      curr.count += 1;
      if (tx.type === 'entrada') curr.totalEntradas += tx.amount;
      else curr.totalSaidas += tx.amount;
      map.set(tx.category, curr);
    });
    return map;
  }, [transactions]);

  const openNewModal = (defaultType: TransactionType = 'saida') => {
    setEditingCat(null);
    setName('');
    setType(defaultType);
    setDescription('');
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEditModal = (cat: CustomCategory) => {
    setEditingCat(cat);
    setName(cat.name);
    setType(cat.type);
    setDescription(cat.description || '');
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('Informe o nome da categoria.');
      return;
    }

    const existsInDefaults = TRANSACTION_CATEGORIES[type].some(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );
    const existsInCustom = customCategories.some(
      (c) =>
        c.id !== editingCat?.id &&
        c.type === type &&
        c.name.toLowerCase() === trimmed.toLowerCase()
    );

    if (existsInDefaults || existsInCustom) {
      setErrorMsg('Já existe uma categoria com esse nome para este tipo.');
      return;
    }

    setSaving(true);
    try {
      if (editingCat) {
        await updateCategory(editingCat.id, {
          name: trimmed,
          type,
          description: description.trim(),
        });
      } else {
        await createCategory(uid, {
          name: trimmed,
          type,
          description: description.trim(),
        });
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao salvar categoria.'
      );
    } finally {
      setSaving(false);
    }
  };

  const filteredCustom = useMemo(() => {
    return customCategories.filter((c) => filterType === 'todos' || c.type === filterType);
  }, [customCategories, filterType]);

  const defaultList = useMemo(() => {
    const items: { name: string; type: TransactionType }[] = [];
    if (filterType === 'todos' || filterType === 'saida') {
      TRANSACTION_CATEGORIES.saida.forEach((n) => items.push({ name: n, type: 'saida' }));
    }
    if (filterType === 'todos' || filterType === 'entrada') {
      TRANSACTION_CATEGORIES.entrada.forEach((n) => items.push({ name: n, type: 'entrada' }));
    }
    return items;
  }, [filterType]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Tag className="w-4 h-4 text-slate-700" />
            Categorias de Entradas e Saídas
          </h2>
          <p className="text-xs text-slate-500">
            Crie categorias personalizadas conforme a necessidade da sua empresa para classificar lançamentos e filtrar relatórios
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setFilterType('todos')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterType === 'todos'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Todas
            </button>
            <button
              type="button"
              onClick={() => setFilterType('saida')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterType === 'saida'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Saídas (Despesas)
            </button>
            <button
              type="button"
              onClick={() => setFilterType('entrada')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterType === 'entrada'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Entradas (Receitas)
            </button>
          </div>

          <button
            type="button"
            onClick={() => openNewModal(filterType === 'entrada' ? 'entrada' : 'saida')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Nova Categoria
          </button>
        </div>
      </div>

      {/* Custom Categories Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Categorias Personalizadas ({filteredCustom.length})
            </h3>
            <p className="text-xs text-slate-500">
              Categorias cadastradas por você e disponíveis imediatamente nos lançamentos e relatórios
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Nome da Categoria</th>
                <th className="py-3 px-4">Tipo</th>
                <th className="py-3 px-4">Descrição / Uso</th>
                <th className="py-3 px-4 text-right">Lançamentos</th>
                <th className="py-3 px-4 text-right">Total Movimentado</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredCustom.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    Nenhuma categoria personalizada cadastrada ainda. Clique em “Nova Categoria” para criar a primeira.
                  </td>
                </tr>
              ) : (
                filteredCustom.map((cat) => {
                  const usage = usageMap.get(cat.name) || {
                    count: 0,
                    totalEntradas: 0,
                    totalSaidas: 0,
                  };
                  const totalVal =
                    cat.type === 'entrada' ? usage.totalEntradas : usage.totalSaidas;

                  return (
                    <tr key={cat.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {cat.name}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium">
                        <span
                          className={
                            cat.type === 'entrada' ? 'text-emerald-700' : 'text-red-700'
                          }
                        >
                          {cat.type === 'entrada' ? 'Entrada' : 'Saída'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {cat.description || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-xs text-slate-600">
                        {usage.count}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono-num font-semibold ${
                          cat.type === 'entrada' ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {formatBRL(totalVal)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(cat)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                            title="Editar categoria"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === cat.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteCategory(cat.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 text-xs font-medium bg-red-600 text-white rounded"
                            >
                              Confirmar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(cat.id)}
                              className="p-1.5 text-slate-500 hover:text-red-700 rounded hover:bg-red-50"
                              title="Excluir categoria"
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

      {/* Default Categories Reference Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Categorias Padrão do Sistema ({defaultList.length})
          </h3>
          <p className="text-xs text-slate-500">
            Categorias já incluídas por padrão com o acumulado de lançamentos em cada uma
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Categoria</th>
                <th className="py-2.5 px-4">Tipo</th>
                <th className="py-2.5 px-4 text-right">Lançamentos</th>
                <th className="py-2.5 px-4 text-right">Total Movimentado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {defaultList.map((item) => {
                const usage = usageMap.get(item.name) || {
                  count: 0,
                  totalEntradas: 0,
                  totalSaidas: 0,
                };
                const totalVal =
                  item.type === 'entrada' ? usage.totalEntradas : usage.totalSaidas;
                return (
                  <tr key={`${item.type}-${item.name}`} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-slate-900">{item.name}</td>
                    <td className="py-2.5 px-4">
                      <span
                        className={
                          item.type === 'entrada' ? 'text-emerald-700' : 'text-red-700'
                        }
                      >
                        {item.type === 'entrada' ? 'Entrada' : 'Saída'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num text-slate-600">
                      {usage.count}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono-num font-semibold ${
                        item.type === 'entrada' ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {formatBRL(totalVal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Create / Edit Category */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                {editingCat ? 'Editar Categoria' : 'Nova Categoria'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tipo da Categoria *
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setType('saida')}
                    className={`py-2 px-3 rounded-md text-xs font-medium transition-colors ${
                      type === 'saida'
                        ? 'bg-red-700 text-white shadow-sm'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    Saída (Despesa / Custo)
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('entrada')}
                    className={`py-2 px-3 rounded-md text-xs font-medium transition-colors ${
                      type === 'entrada'
                        ? 'bg-emerald-700 text-white shadow-sm'
                        : 'text-slate-700 hover:text-slate-900'
                    }`}
                  >
                    Entrada (Receita)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nome da Categoria *
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.category.name}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Aluguel de Andaimes, Combustível, Laudos..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Descrição / Observação (opcional)
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.category.description}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Quando usar esta categoria..."
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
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
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg"
                >
                  {saving ? 'Salvando...' : editingCat ? 'Salvar Alterações' : 'Criar Categoria'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
