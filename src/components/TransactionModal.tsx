import React, { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  AccountType,
  BankAccount,
  CashTransaction,
  CostCenter,
  CustomCategory,
  FIELD_LIMITS,
  PAYMENT_METHODS,
  TRANSACTION_CATEGORIES,
  TransactionStatus,
  TransactionType,
} from '../types/finance';
import {
  createAccount,
  createCategory,
  createTransaction,
  updateTransaction,
} from '../services/firestoreService';
import { formatBRL, getTodayIso } from '../utils/format';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  uid: string;
  accountsWithBalance: { account: BankAccount; currentBalance: number }[];
  costCenters: CostCenter[];
  customCategories: CustomCategory[];
  editingTx?: CashTransaction | null;
  defaultCostCenterId?: string;
}

export function TransactionModal({
  isOpen,
  onClose,
  uid,
  accountsWithBalance,
  costCenters,
  customCategories,
  editingTx,
  defaultCostCenterId,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>('saida');
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [category, setCategory] = useState(TRANSACTION_CATEGORIES.saida[0]);
  const [costCenterId, setCostCenterId] = useState('geral');
  const [accountId, setAccountId] = useState('sem_conta');
  const [status, setStatus] = useState<TransactionStatus>('realizado');
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [documentNumber, setDocumentNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Inline quick bank account creation
  const [showQuickAccount, setShowQuickAccount] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [newAccBank, setNewAccBank] = useState('');
  const [newAccAgency, setNewAccAgency] = useState('');
  const [newAccNumber, setNewAccNumber] = useState('');
  const [newAccType, setNewAccType] = useState<AccountType>('corrente');
  const [newAccBalance, setNewAccBalance] = useState('0');
  const [creatingAccount, setCreatingAccount] = useState(false);

  // Inline quick category creation
  const [showQuickCategory, setShowQuickCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setShowQuickAccount(false);
    setShowQuickCategory(false);
    setNewCategoryName('');
    if (editingTx) {
      setType(editingTx.type);
      setDescription(editingTx.description);
      setAmountStr(String(editingTx.amount));
      setDate(editingTx.date);
      setCategory(editingTx.category);
      setCostCenterId(editingTx.costCenterId);
      setAccountId(editingTx.accountId);
      setStatus(editingTx.status);
      setPaymentMethod(editingTx.paymentMethod || PAYMENT_METHODS[0]);
      setDocumentNumber(editingTx.documentNumber || '');
      setNotes(editingTx.notes || '');
    } else {
      setType('saida');
      setDescription('');
      setAmountStr('');
      setDate(getTodayIso());
      setCategory(TRANSACTION_CATEGORIES.saida[0]);
      setCostCenterId(defaultCostCenterId || (costCenters[0]?.id ?? 'geral'));
      setAccountId(accountsWithBalance[0]?.account.id ?? 'sem_conta');
      setStatus('realizado');
      setPaymentMethod(PAYMENT_METHODS[0]);
      setDocumentNumber('');
      setNotes('');
    }
  }, [isOpen, editingTx, costCenters, defaultCostCenterId, accountsWithBalance.length]);

  const selectedAccountItem = useMemo(
    () => accountsWithBalance.find((a) => a.account.id === accountId) || null,
    [accountsWithBalance, accountId]
  );

  const parsedAmountPreview = Number(amountStr.replace(',', '.')) || 0;

  const getCategoriesForType = (targetType: TransactionType): string[] => {
    const defaults = TRANSACTION_CATEGORIES[targetType];
    const customs = customCategories
      .filter((c) => c.type === targetType)
      .map((c) => c.name);
    const merged: string[] = [];
    const seen = new Set<string>();
    [...defaults, ...customs].forEach((name) => {
      const key = name.trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        merged.push(name);
      }
    });
    if (
      editingTx &&
      editingTx.type === targetType &&
      editingTx.category &&
      !seen.has(editingTx.category.trim().toLowerCase())
    ) {
      merged.push(editingTx.category);
    }
    return merged;
  };

  const availableCategories = useMemo(
    () => getCategoriesForType(type),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [type, customCategories, editingTx]
  );

  if (!isOpen) return null;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const list = getCategoriesForType(nextType);
    if (!list.includes(category)) {
      setCategory(list[0] || '');
    }
  };

  const handleQuickCreateCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setErrorMsg('Informe o nome da nova categoria.');
      return;
    }
    const existing = availableCategories.find(
      (c) => c.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      setCategory(existing);
      setShowQuickCategory(false);
      setNewCategoryName('');
      return;
    }
    setErrorMsg('');
    setCreatingCategory(true);
    try {
      await createCategory(uid, {
        name: trimmed,
        type,
        description: '',
      });
      setCategory(trimmed);
      setShowQuickCategory(false);
      setNewCategoryName('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao cadastrar categoria.'
      );
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleQuickCreateAccount = async () => {
    if (!newAccName.trim()) {
      setErrorMsg('Informe o nome da nova conta bancária.');
      return;
    }
    setErrorMsg('');
    setCreatingAccount(true);
    try {
      const createdId = await createAccount(uid, {
        name: newAccName.trim(),
        institution: newAccBank.trim(),
        agency: newAccAgency.trim(),
        accountNumber: newAccNumber.trim(),
        accountType: newAccType,
        initialBalance: Number(newAccBalance.replace(',', '.')) || 0,
        appliedAmount: 0,
        yieldRateText: '',
        referenceDate: getTodayIso(),
        notes: '',
        active: true,
      });
      setAccountId(createdId);
      setShowQuickAccount(false);
      setNewAccName('');
      setNewAccBank('');
      setNewAccAgency('');
      setNewAccNumber('');
      setNewAccBalance('0');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao cadastrar conta bancária.'
      );
    } finally {
      setCreatingAccount(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const parsedAmount = Number(amountStr.replace(',', '.'));
    if (!description.trim()) {
      setErrorMsg('Informe a descrição do lançamento.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Informe um valor válido maior que zero.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setErrorMsg('Informe uma data válida.');
      return;
    }

    const selectedCc = costCenters.find((c) => c.id === costCenterId);
    const costCenterName = selectedCc
      ? selectedCc.code
        ? `${selectedCc.code} · ${selectedCc.name}`
        : selectedCc.name
      : 'Geral / Administrativo';

    const selectedAcc = accountsWithBalance.find((a) => a.account.id === accountId)?.account;
    const accountName = selectedAcc ? selectedAcc.name : 'Caixa Geral';

    const payload = {
      type,
      description: description.trim(),
      amount: Math.round(parsedAmount * 100) / 100,
      date,
      monthKey: date.slice(0, 7),
      category,
      costCenterId: selectedCc ? selectedCc.id : 'geral',
      costCenterName,
      accountId: selectedAcc ? selectedAcc.id : 'sem_conta',
      accountName,
      status,
      paymentMethod,
      documentNumber: documentNumber.trim(),
      notes: notes.trim(),
    };

    setSaving(true);
    try {
      if (editingTx) {
        await updateTransaction(editingTx.id, payload);
      } else {
        await createTransaction(uid, payload);
      }
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível salvar o lançamento.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl shadow-xl my-6">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingTx ? 'Editar Lançamento' : 'Novo Lançamento no Fluxo de Caixa'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {errorMsg}
            </div>
          )}

          {/* Type segmented selector */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleTypeChange('entrada')}
              className={`py-2 px-4 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                type === 'entrada'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Entrada (Receita)
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('saida')}
              className={`py-2 px-4 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                type === 'saida'
                  ? 'bg-red-700 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              Saída (Custo / Pagamento)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Descrição do Lançamento *
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.transaction.description}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex.: Compra de cimento e ferragem ou Medição 03"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Valor (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0,00"
                className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Data do Lançamento *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            {/* Bank Account Selection (Dynamic Origin / Destination Label) */}
            <div className="md:col-span-2">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  {type === 'entrada'
                    ? 'Conta Bancária de Destino (Em qual conta o valor entrou) *'
                    : 'Conta Bancária de Origem (De qual conta saiu o valor para pagar) *'}
                </label>
                <button
                  type="button"
                  onClick={() => setShowQuickAccount((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-2 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showQuickAccount ? 'Cancelar nova conta' : 'Cadastrar nova conta'}
                </button>
              </div>

              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              >
                <option value="sem_conta">Caixa Geral (Sem conta bancária vinculada)</option>
                {accountsWithBalance.map(({ account, currentBalance }) => {
                  const bankDetails = [
                    account.institution,
                    account.agency ? `Ag ${account.agency}` : '',
                    account.accountNumber ? `CC ${account.accountNumber}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  return (
                    <option key={account.id} value={account.id}>
                      {account.name}
                      {bankDetails ? ` (${bankDetails})` : ''} — Saldo: {formatBRL(currentBalance)}
                    </option>
                  );
                })}
              </select>

              {selectedAccountItem && status === 'realizado' && parsedAmountPreview > 0 && !editingTx && (
                <div className="mt-1.5 text-xs font-mono-num text-slate-600">
                  Saldo atual da conta: <strong>{formatBRL(selectedAccountItem.currentBalance)}</strong>
                  {' → '}
                  Saldo após lançamento:{' '}
                  <strong
                    className={
                      type === 'entrada' ? 'text-emerald-700' : 'text-slate-900'
                    }
                  >
                    {formatBRL(
                      selectedAccountItem.currentBalance +
                        (type === 'entrada' ? parsedAmountPreview : -parsedAmountPreview)
                    )}
                  </strong>
                </div>
              )}

              {showQuickAccount && (
                <div className="mt-3 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  <div className="text-xs font-semibold text-slate-800">
                    Cadastro Rápido de Conta Bancária
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.account.name}
                      value={newAccName}
                      onChange={(e) => setNewAccName(e.target.value)}
                      placeholder="Nome (ex.: Banco do Brasil CC) *"
                      className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.account.institution}
                      value={newAccBank}
                      onChange={(e) => setNewAccBank(e.target.value)}
                      placeholder="Banco (ex.: Banco do Brasil)"
                      className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.account.agency}
                      value={newAccAgency}
                      onChange={(e) => setNewAccAgency(e.target.value)}
                      placeholder="Agência (ex.: 1234-5)"
                      className="px-3 py-2 text-xs font-mono-num bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.account.accountNumber}
                      value={newAccNumber}
                      onChange={(e) => setNewAccNumber(e.target.value)}
                      placeholder="Número da Conta (ex.: 99881-0)"
                      className="px-3 py-2 text-xs font-mono-num bg-white border border-slate-300 rounded-lg"
                    />
                    <select
                      value={newAccType}
                      onChange={(e) => setNewAccType(e.target.value as AccountType)}
                      className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      value={newAccBalance}
                      onChange={(e) => setNewAccBalance(e.target.value)}
                      placeholder="Saldo inicial (R$)"
                      className="px-3 py-2 text-xs font-mono-num bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={creatingAccount}
                      onClick={handleQuickCreateAccount}
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
                    >
                      {creatingAccount ? 'Cadastrando...' : 'Salvar e Selecionar Conta'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Centro de Custo / Obra Empregada *
              </label>
              <select
                value={costCenterId}
                onChange={(e) => setCostCenterId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              >
                <option value="geral">Geral / Administrativo (Sem obra específica)</option>
                {costCenters.map((cc) => (
                  <option key={cc.id} value={cc.id}>
                    {cc.code ? `${cc.code} · ${cc.name}` : cc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Categoria *
                </label>
                <button
                  type="button"
                  onClick={() => setShowQuickCategory((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-2 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showQuickCategory ? 'Cancelar' : 'Nova categoria'}
                </button>
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              {showQuickCategory && (
                <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="text-xs font-semibold text-slate-800">
                    Nova categoria de {type === 'entrada' ? 'Entrada' : 'Saída'}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.category.name}
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="Ex.: Aluguel de Andaimes"
                      className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={creatingCategory}
                      onClick={handleQuickCreateCategory}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                      {creatingCategory ? 'Salvando...' : 'Salvar'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Situação (Status)
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TransactionStatus)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              >
                <option value="realizado">Realizado (Pago / Recebido)</option>
                <option value="previsto">Previsto (A Pagar / A Receber)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Forma de Pagamento
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Nº Documento / Nota Fiscal
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.transaction.documentNumber}
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                placeholder="Ex.: NF-1042"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Observações
              </label>
              <textarea
                rows={2}
                maxLength={FIELD_LIMITS.transaction.notes}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Detalhes adicionais, fornecedor ou etapa da obra..."
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {saving ? 'Salvando...' : editingTx ? 'Salvar Alterações' : 'Confirmar Lançamento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
