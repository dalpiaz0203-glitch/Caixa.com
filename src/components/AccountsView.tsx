import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Landmark,
  Pencil,
  PiggyBank,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  AccountType,
  BankAccount,
  CashTransaction,
  FIELD_LIMITS,
} from '../types/finance';
import {
  createAccount,
  createAccountTransfer,
  deleteAccount,
  updateAccount,
  updateAccountBalanceOnly,
} from '../services/firestoreService';
import { formatBRL, formatDateBR, getTodayIso } from '../utils/format';

interface AccountsViewProps {
  uid: string;
  accountsWithBalance: {
    account: BankAccount;
    movementsNet: number;
    currentBalance: number;
  }[];
  transactions: CashTransaction[];
}

export function AccountsView({
  uid,
  accountsWithBalance,
  transactions,
}: AccountsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [agency, setAgency] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('corrente');
  const [initialBalanceStr, setInitialBalanceStr] = useState('0');
  const [appliedAmountStr, setAppliedAmountStr] = useState('0');
  const [yieldRateText, setYieldRateText] = useState('');
  const [referenceDate, setReferenceDate] = useState(getTodayIso());
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Quick Balance Reconciliation Modal
  const [balanceModalTarget, setBalanceModalTarget] = useState<{
    account: BankAccount;
    movementsNet: number;
    currentBalance: number;
  } | null>(null);
  const [targetCurrentBalanceStr, setTargetCurrentBalanceStr] = useState('');
  const [targetAppliedStr, setTargetAppliedStr] = useState('');
  const [targetRefDate, setTargetRefDate] = useState(getTodayIso());
  const [savingBalance, setSavingBalance] = useState(false);

  // Account Transfer Modal
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [fromAccId, setFromAccId] = useState('');
  const [toAccId, setToAccId] = useState('');
  const [transferAmountStr, setTransferAmountStr] = useState('');
  const [transferDate, setTransferDate] = useState(getTodayIso());
  const [transferDesc, setTransferDesc] = useState('Transferência entre contas');
  const [transferNotes, setTransferNotes] = useState('');
  const [transferError, setTransferError] = useState('');
  const [savingTransfer, setSavingTransfer] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const totals = useMemo(() => {
    let available = 0;
    let applied = 0;
    accountsWithBalance.forEach(({ account, currentBalance }) => {
      if (!account.active) return;
      available += currentBalance;
      applied += account.appliedAmount;
    });
    return {
      available,
      applied,
      consolidated: available + applied,
    };
  }, [accountsWithBalance]);

  const selectedAccountDetails = useMemo(() => {
    if (!selectedAccountId) return null;
    const item = accountsWithBalance.find((a) => a.account.id === selectedAccountId);
    if (!item) return null;
    const list = transactions
      .filter((t) => t.accountId === selectedAccountId)
      .sort((a, b) => b.date.localeCompare(a.date));
    const totalEntradas = list
      .filter((t) => t.type === 'entrada' && t.status === 'realizado')
      .reduce((s, t) => s + t.amount, 0);
    const totalSaidas = list
      .filter((t) => t.type === 'saida' && t.status === 'realizado')
      .reduce((s, t) => s + t.amount, 0);
    return {
      ...item,
      list,
      totalEntradas,
      totalSaidas,
    };
  }, [selectedAccountId, accountsWithBalance, transactions]);

  const openNewModal = () => {
    setEditingAccount(null);
    setName('');
    setInstitution('');
    setAgency('');
    setAccountNumber('');
    setAccountType('corrente');
    setInitialBalanceStr('0');
    setAppliedAmountStr('0');
    setYieldRateText('');
    setReferenceDate(getTodayIso());
    setNotes('');
    setActive(true);
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEditModal = (acc: BankAccount) => {
    setEditingAccount(acc);
    setName(acc.name);
    setInstitution(acc.institution);
    setAgency(acc.agency || '');
    setAccountNumber(acc.accountNumber || '');
    setAccountType(acc.accountType);
    setInitialBalanceStr(String(acc.initialBalance));
    setAppliedAmountStr(String(acc.appliedAmount));
    setYieldRateText(acc.yieldRateText);
    setReferenceDate(acc.referenceDate);
    setNotes(acc.notes);
    setActive(acc.active);
    setErrorMsg('');
    setModalOpen(true);
  };

  const openBalanceModal = (item: {
    account: BankAccount;
    movementsNet: number;
    currentBalance: number;
  }) => {
    setBalanceModalTarget(item);
    setTargetCurrentBalanceStr(item.currentBalance.toFixed(2));
    setTargetAppliedStr(item.account.appliedAmount.toFixed(2));
    setTargetRefDate(getTodayIso());
  };

  const openTransferModal = () => {
    setTransferError('');
    setFromAccId(accountsWithBalance[0]?.account.id || '');
    setToAccId(accountsWithBalance[1]?.account.id || accountsWithBalance[0]?.account.id || '');
    setTransferAmountStr('');
    setTransferDate(getTodayIso());
    setTransferDesc('Transferência entre contas');
    setTransferNotes('');
    setTransferModalOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!name.trim()) {
      setErrorMsg('Informe o nome da conta ou aplicação.');
      return;
    }

    const payload = {
      name: name.trim(),
      institution: institution.trim(),
      agency: agency.trim(),
      accountNumber: accountNumber.trim(),
      accountType,
      initialBalance: Number(initialBalanceStr.replace(',', '.')) || 0,
      appliedAmount: Math.max(0, Number(appliedAmountStr.replace(',', '.')) || 0),
      yieldRateText: yieldRateText.trim(),
      referenceDate,
      notes: notes.trim(),
      active,
    };

    setSaving(true);
    try {
      if (editingAccount) {
        await updateAccount(editingAccount.id, payload);
      } else {
        await createAccount(uid, payload);
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar conta.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!balanceModalTarget) return;
    const desiredCurrent = Number(targetCurrentBalanceStr.replace(',', '.')) || 0;
    const desiredApplied = Math.max(
      0,
      Number(targetAppliedStr.replace(',', '.')) || 0
    );
    const newInitialBalance =
      Math.round((desiredCurrent - balanceModalTarget.movementsNet) * 100) / 100;

    setSavingBalance(true);
    try {
      await updateAccountBalanceOnly(
        balanceModalTarget.account.id,
        newInitialBalance,
        desiredApplied,
        targetRefDate
      );
      setBalanceModalTarget(null);
    } finally {
      setSavingBalance(false);
    }
  };

  const handleConfirmTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setTransferError('');
    const fromAcc = accountsWithBalance.find((a) => a.account.id === fromAccId)?.account;
    const toAcc = accountsWithBalance.find((a) => a.account.id === toAccId)?.account;
    const amt = Number(transferAmountStr.replace(',', '.'));

    if (!fromAcc || !toAcc) {
      setTransferError('Selecione as contas de origem e destino.');
      return;
    }
    if (fromAcc.id === toAcc.id) {
      setTransferError('A conta de destino deve ser diferente da conta de origem.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setTransferError('Informe um valor válido maior que zero.');
      return;
    }

    setSavingTransfer(true);
    try {
      await createAccountTransfer(uid, {
        fromAccount: fromAcc,
        toAccount: toAcc,
        amount: amt,
        date: transferDate,
        description: transferDesc.trim(),
        notes: transferNotes.trim(),
      });
      setTransferModalOpen(false);
    } catch (err) {
      setTransferError(
        err instanceof Error ? err.message : 'Erro ao registrar transferência.'
      );
    } finally {
      setSavingTransfer(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Contas Bancárias & Valores Aplicados
          </h2>
          <p className="text-xs text-slate-500">
            Cadastre todas as contas bancárias da empresa, selecione-as nos lançamentos e acompanhe o extrato individual
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {accountsWithBalance.length >= 2 && (
            <button
              type="button"
              onClick={openTransferModal}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <ArrowLeftRight className="w-4 h-4" />
              Transferência entre Contas
            </button>
          )}
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Nova Conta Bancária
          </button>
        </div>
      </div>

      {/* 3-Column Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Saldo Disponível em Contas / Caixa</span>
            <Wallet className="w-4 h-4 text-slate-700" />
          </div>
          <div className="text-2xl font-bold font-mono-num text-slate-900">
            {formatBRL(totals.available)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Saldo base + entradas e saídas de cada conta
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Total em Valores Aplicados</span>
            <PiggyBank className="w-4 h-4 text-blue-700" />
          </div>
          <div className="text-2xl font-bold font-mono-num text-blue-700">
            {formatBRL(totals.applied)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            CDB, Renda Fixa, Fundos e Reservas
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>Disponibilidade Total Consolidada</span>
            <Landmark className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold font-mono-num text-emerald-700">
            {formatBRL(totals.consolidated)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Soma de todas as contas bancárias e aplicações ativas
          </div>
        </div>
      </div>

      {/* Accounts Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Conta Bancária / Agência e Número</th>
                <th className="py-3 px-4">Tipo</th>
                <th className="py-3 px-4">Ref. Saldo</th>
                <th className="py-3 px-4 text-right">Saldo em Conta</th>
                <th className="py-3 px-4 text-right">Valor Aplicado</th>
                <th className="py-3 px-4 text-right">Total na Conta</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {accountsWithBalance.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-slate-500">
                    Nenhuma conta bancária cadastrada. Clique em “Nova Conta Bancária” para cadastrar suas contas.
                  </td>
                </tr>
              ) : (
                accountsWithBalance.map((item) => {
                  const { account, movementsNet, currentBalance } = item;
                  const bankSub = [
                    account.institution || 'Instituição não informada',
                    account.agency ? `Ag ${account.agency}` : '',
                    account.accountNumber ? `Conta ${account.accountNumber}` : '',
                    account.yieldRateText || '',
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  const isSelected = selectedAccountId === account.id;

                  return (
                    <tr
                      key={account.id}
                      onClick={() =>
                        setSelectedAccountId(isSelected ? null : account.id)
                      }
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {account.name}
                          {!account.active && ' (Inativa)'}
                        </div>
                        <div className="text-xs text-slate-500">{bankSub}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {ACCOUNT_TYPE_LABELS[account.accountType]}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-xs text-slate-600">
                        {formatDateBR(account.referenceDate)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num">
                        <div className="font-semibold text-slate-900">
                          {formatBRL(currentBalance)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Mov. {movementsNet >= 0 ? '+' : ''}
                          {formatBRL(movementsNet)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold text-blue-700">
                        {formatBRL(account.appliedAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold text-slate-900">
                        {formatBRL(currentBalance + account.appliedAmount)}
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openBalanceModal(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                            title="Lançar / Atualizar Saldo Atual e Valor Aplicado"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Lançar Saldo
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(account)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                            title="Editar cadastro da conta"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteId === account.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteAccount(account.id);
                                setConfirmDeleteId(null);
                                if (selectedAccountId === account.id) {
                                  setSelectedAccountId(null);
                                }
                              }}
                              className="px-2 py-1 text-xs font-medium bg-red-600 text-white rounded"
                            >
                              Confirmar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(account.id)}
                              className="p-1.5 text-slate-500 hover:text-red-700 rounded hover:bg-red-50"
                              title="Excluir conta"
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

      {/* Account Statement / Drill-down */}
      {selectedAccountDetails && (
        <div className="bg-white border border-slate-900 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Extrato da Conta: {selectedAccountDetails.account.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Entradas (valores que entraram) e Saídas (pagamentos efetuados) vinculados a esta conta
              </p>
            </div>
            <div className="flex items-center gap-5 text-xs font-mono-num">
              <span className="text-emerald-700">
                Entradas: <strong>{formatBRL(selectedAccountDetails.totalEntradas)}</strong>
              </span>
              <span className="text-red-700">
                Saídas: <strong>{formatBRL(selectedAccountDetails.totalSaidas)}</strong>
              </span>
              <span className="text-slate-900">
                Saldo Atual: <strong>{formatBRL(selectedAccountDetails.currentBalance)}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSelectedAccountId(null)}
                className="p-1 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Data</th>
                  <th className="py-2 pr-3">Descrição</th>
                  <th className="py-2 pr-3">Obra / Centro de Custo</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Valor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedAccountDetails.list.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      Nenhuma entrada ou saída lançada nesta conta ainda.
                    </td>
                  </tr>
                ) : (
                  selectedAccountDetails.list.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2 pr-3 font-mono-num text-slate-600 whitespace-nowrap">
                        {formatDateBR(tx.date)}
                      </td>
                      <td className="py-2 pr-3 font-medium text-slate-900">
                        {tx.description}
                      </td>
                      <td className="py-2 pr-3 text-slate-600">{tx.costCenterName}</td>
                      <td className="py-2 pr-3 text-slate-600">
                        {tx.status === 'realizado' ? 'Realizado' : 'Previsto'}
                      </td>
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
      )}

      {/* Modal: Create/Edit Account */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-lg font-semibold text-slate-900">
                {editingAccount ? 'Editar Conta Bancária' : 'Nova Conta Bancária / Aplicação'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nome / Apelido da Conta *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.account.name}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Itaú Empresas CC ou BB Obra"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Banco / Instituição
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.account.institution}
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="Ex.: Banco do Brasil, Itaú, Bradesco, Sicoob"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Agência
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.account.agency}
                    value={agency}
                    onChange={(e) => setAgency(e.target.value)}
                    placeholder="Ex.: 0842-1"
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Número da Conta
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.account.accountNumber}
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="Ex.: 44910-2"
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Tipo de Conta
                  </label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as AccountType)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Data de Referência do Saldo
                  </label>
                  <input
                    type="date"
                    required
                    value={referenceDate}
                    onChange={(e) => setReferenceDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Saldo em Conta / Base Inicial (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={initialBalanceStr}
                    onChange={(e) => setInitialBalanceStr(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Valor Aplicado / Investido (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={appliedAmountStr}
                    onChange={(e) => setAppliedAmountStr(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Rentabilidade / Taxa (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.account.yieldRateText}
                    value={yieldRateText}
                    onChange={(e) => setYieldRateText(e.target.value)}
                    placeholder="Ex.: 102% CDI"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={(e) => setActive(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Conta ativa nos consolidados
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Observações
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.account.notes}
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
                  {saving ? 'Salvando...' : editingAccount ? 'Salvar Alterações' : 'Cadastrar Conta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Quick Balance Update / Reconciliation */}
      {balanceModalTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                Lançar Saldo Atual — {balanceModalTarget.account.name}
              </h3>
              <button
                type="button"
                onClick={() => setBalanceModalTarget(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBalance} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Informe o saldo líquido atual disponível nesta conta e o montante aplicado em investimentos. O sistema ajusta automaticamente a conciliação considerando as movimentações já lançadas ({formatBRL(balanceModalTarget.movementsNet)}).
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Saldo Atual Disponível em Conta (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={targetCurrentBalanceStr}
                  onChange={(e) => setTargetCurrentBalanceStr(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Valor Aplicado / Investido (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={targetAppliedStr}
                  onChange={(e) => setTargetAppliedStr(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Data de Conferência do Saldo
                </label>
                <input
                  type="date"
                  required
                  value={targetRefDate}
                  onChange={(e) => setTargetRefDate(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setBalanceModalTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingBalance}
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg"
                >
                  {savingBalance ? 'Atualizando...' : 'Atualizar Saldos'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Transfer between Bank Accounts */}
      {transferModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                Transferência entre Contas Bancárias
              </h3>
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmTransfer} className="p-6 space-y-4">
              {transferError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {transferError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Conta de Origem (De onde sai)
                </label>
                <select
                  value={fromAccId}
                  onChange={(e) => setFromAccId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {accountsWithBalance.map(({ account, currentBalance }) => (
                    <option key={account.id} value={account.id}>
                      {account.name} — Saldo: {formatBRL(currentBalance)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Conta de Destino (Para onde entra)
                </label>
                <select
                  value={toAccId}
                  onChange={(e) => setToAccId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {accountsWithBalance.map(({ account, currentBalance }) => (
                    <option key={account.id} value={account.id}>
                      {account.name} — Saldo: {formatBRL(currentBalance)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Valor (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={transferAmountStr}
                    onChange={(e) => setTransferAmountStr(e.target.value)}
                    placeholder="0,00"
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Data
                  </label>
                  <input
                    type="date"
                    required
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Descrição
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={transferDesc}
                  onChange={(e) => setTransferDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Observações
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.transaction.notes}
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setTransferModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingTransfer}
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg"
                >
                  {savingTransfer ? 'Transferindo...' : 'Confirmar Transferência'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
