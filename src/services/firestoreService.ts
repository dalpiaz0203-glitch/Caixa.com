import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  BankAccount,
  CashTransaction,
  CompanyProfile,
  CostCenter,
  CustomCategory,
  FIELD_LIMITS,
} from '../types/finance';
import { clampStr, getTodayIso } from '../utils/format';

export type CompanyInput = Omit<CompanyProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;
export type AccountInput = Omit<BankAccount, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;
export type CostCenterInput = Omit<CostCenter, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;
export type TransactionInput = Omit<CashTransaction, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;
export type CategoryInput = Omit<CustomCategory, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.slice(0, 128) || `id_${Date.now()}`;
}

export async function saveCompanyProfile(
  uid: string,
  input: CompanyInput,
  exists: boolean
): Promise<void> {
  const path = `companies/${uid}`;
  const payload = {
    razaoSocial: clampStr(input.razaoSocial, FIELD_LIMITS.company.razaoSocial) || 'Empresa Sem Razão Social',
    nomeFantasia: clampStr(input.nomeFantasia, FIELD_LIMITS.company.nomeFantasia),
    cnpj: clampStr(input.cnpj, FIELD_LIMITS.company.cnpj),
    inscricaoEstadual: clampStr(input.inscricaoEstadual, FIELD_LIMITS.company.inscricaoEstadual),
    inscricaoMunicipal: clampStr(input.inscricaoMunicipal, FIELD_LIMITS.company.inscricaoMunicipal),
    regimeTributario: input.regimeTributario,
    cep: clampStr(input.cep, FIELD_LIMITS.company.cep),
    logradouro: clampStr(input.logradouro, FIELD_LIMITS.company.logradouro),
    numero: clampStr(input.numero, FIELD_LIMITS.company.numero),
    complemento: clampStr(input.complemento, FIELD_LIMITS.company.complemento),
    bairro: clampStr(input.bairro, FIELD_LIMITS.company.bairro),
    cidade: clampStr(input.cidade, FIELD_LIMITS.company.cidade),
    uf: clampStr(input.uf.toUpperCase(), FIELD_LIMITS.company.uf),
    telefone: clampStr(input.telefone, FIELD_LIMITS.company.telefone),
    emailFinanceiro: clampStr(input.emailFinanceiro, FIELD_LIMITS.company.emailFinanceiro),
    site: clampStr(input.site, FIELD_LIMITS.company.site),
    responsavelLegal: clampStr(input.responsavelLegal, FIELD_LIMITS.company.responsavelLegal),
    contadorResponsavel: clampStr(input.contadorResponsavel, FIELD_LIMITS.company.contadorResponsavel),
    observacoesPdf: clampStr(input.observacoesPdf, FIELD_LIMITS.company.observacoesPdf),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'companies', uid);
    if (exists) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function createAccount(uid: string, input: AccountInput): Promise<string> {
  const newRef = doc(collection(db, 'accounts'));
  const path = `accounts/${newRef.id}`;
  try {
    await setDoc(newRef, {
      ownerId: uid,
      name: clampStr(input.name, FIELD_LIMITS.account.name) || 'Conta Financeira',
      institution: clampStr(input.institution, FIELD_LIMITS.account.institution),
      agency: clampStr(input.agency, FIELD_LIMITS.account.agency),
      accountNumber: clampStr(input.accountNumber, FIELD_LIMITS.account.accountNumber),
      accountType: input.accountType,
      initialBalance: Number.isFinite(input.initialBalance) ? Number(input.initialBalance) : 0,
      appliedAmount: Math.max(0, Number.isFinite(input.appliedAmount) ? Number(input.appliedAmount) : 0),
      yieldRateText: clampStr(input.yieldRateText, FIELD_LIMITS.account.yieldRateText),
      referenceDate: /^\d{4}-\d{2}-\d{2}$/.test(input.referenceDate) ? input.referenceDate : getTodayIso(),
      notes: clampStr(input.notes, FIELD_LIMITS.account.notes),
      active: Boolean(input.active),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAccount(accountId: string, input: AccountInput): Promise<void> {
  const path = `accounts/${accountId}`;
  try {
    await updateDoc(doc(db, 'accounts', accountId), {
      name: clampStr(input.name, FIELD_LIMITS.account.name) || 'Conta Financeira',
      institution: clampStr(input.institution, FIELD_LIMITS.account.institution),
      agency: clampStr(input.agency, FIELD_LIMITS.account.agency),
      accountNumber: clampStr(input.accountNumber, FIELD_LIMITS.account.accountNumber),
      accountType: input.accountType,
      initialBalance: Number.isFinite(input.initialBalance) ? Number(input.initialBalance) : 0,
      appliedAmount: Math.max(0, Number.isFinite(input.appliedAmount) ? Number(input.appliedAmount) : 0),
      yieldRateText: clampStr(input.yieldRateText, FIELD_LIMITS.account.yieldRateText),
      referenceDate: /^\d{4}-\d{2}-\d{2}$/.test(input.referenceDate) ? input.referenceDate : getTodayIso(),
      notes: clampStr(input.notes, FIELD_LIMITS.account.notes),
      active: Boolean(input.active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAccountBalanceOnly(
  accountId: string,
  initialBalance: number,
  appliedAmount: number,
  referenceDate: string
): Promise<void> {
  const path = `accounts/${accountId}`;
  try {
    await updateDoc(doc(db, 'accounts', accountId), {
      initialBalance: Number.isFinite(initialBalance) ? Number(initialBalance) : 0,
      appliedAmount: Math.max(0, Number.isFinite(appliedAmount) ? Number(appliedAmount) : 0),
      referenceDate: /^\d{4}-\d{2}-\d{2}$/.test(referenceDate) ? referenceDate : getTodayIso(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAccount(accountId: string): Promise<void> {
  const path = `accounts/${accountId}`;
  try {
    await deleteDoc(doc(db, 'accounts', accountId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCostCenter(uid: string, input: CostCenterInput): Promise<string> {
  const newRef = doc(collection(db, 'costCenters'));
  const path = `costCenters/${newRef.id}`;
  try {
    await setDoc(newRef, {
      ownerId: uid,
      code: clampStr(input.code, FIELD_LIMITS.costCenter.code),
      name: clampStr(input.name, FIELD_LIMITS.costCenter.name) || 'Obra Sem Nome',
      clientName: clampStr(input.clientName, FIELD_LIMITS.costCenter.clientName),
      budget: Math.max(0, Number.isFinite(input.budget) ? Number(input.budget) : 0),
      contractValue: Math.max(0, Number.isFinite(input.contractValue) ? Number(input.contractValue) : 0),
      status: input.status,
      startDate: /^\d{4}-\d{2}-\d{2}$/.test(input.startDate) ? input.startDate : getTodayIso(),
      notes: clampStr(input.notes, FIELD_LIMITS.costCenter.notes),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCostCenter(costCenterId: string, input: CostCenterInput): Promise<void> {
  const path = `costCenters/${costCenterId}`;
  try {
    await updateDoc(doc(db, 'costCenters', costCenterId), {
      code: clampStr(input.code, FIELD_LIMITS.costCenter.code),
      name: clampStr(input.name, FIELD_LIMITS.costCenter.name) || 'Obra Sem Nome',
      clientName: clampStr(input.clientName, FIELD_LIMITS.costCenter.clientName),
      budget: Math.max(0, Number.isFinite(input.budget) ? Number(input.budget) : 0),
      contractValue: Math.max(0, Number.isFinite(input.contractValue) ? Number(input.contractValue) : 0),
      status: input.status,
      startDate: /^\d{4}-\d{2}-\d{2}$/.test(input.startDate) ? input.startDate : getTodayIso(),
      notes: clampStr(input.notes, FIELD_LIMITS.costCenter.notes),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCostCenter(costCenterId: string): Promise<void> {
  const path = `costCenters/${costCenterId}`;
  try {
    await deleteDoc(doc(db, 'costCenters', costCenterId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createTransaction(uid: string, input: TransactionInput): Promise<string> {
  const newRef = doc(collection(db, 'transactions'));
  const path = `transactions/${newRef.id}`;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : getTodayIso();
  const monthKey = validDate.slice(0, 7);
  try {
    await setDoc(newRef, {
      ownerId: uid,
      type: input.type,
      description: clampStr(input.description, FIELD_LIMITS.transaction.description) || 'Lançamento',
      amount: Math.max(0.01, Number.isFinite(input.amount) ? Number(input.amount) : 0.01),
      date: validDate,
      monthKey,
      category: clampStr(input.category, FIELD_LIMITS.transaction.category) || 'Outros',
      costCenterId: sanitizeId(input.costCenterId || 'geral'),
      costCenterName: clampStr(input.costCenterName, FIELD_LIMITS.transaction.costCenterName) || 'Geral / Administrativo',
      accountId: sanitizeId(input.accountId || 'sem_conta'),
      accountName: clampStr(input.accountName, FIELD_LIMITS.transaction.accountName) || 'Caixa Geral',
      status: input.status,
      paymentMethod: clampStr(input.paymentMethod, FIELD_LIMITS.transaction.paymentMethod),
      documentNumber: clampStr(input.documentNumber, FIELD_LIMITS.transaction.documentNumber),
      notes: clampStr(input.notes, FIELD_LIMITS.transaction.notes),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(txId: string, input: TransactionInput): Promise<void> {
  const path = `transactions/${txId}`;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : getTodayIso();
  const monthKey = validDate.slice(0, 7);
  try {
    await updateDoc(doc(db, 'transactions', txId), {
      type: input.type,
      description: clampStr(input.description, FIELD_LIMITS.transaction.description) || 'Lançamento',
      amount: Math.max(0.01, Number.isFinite(input.amount) ? Number(input.amount) : 0.01),
      date: validDate,
      monthKey,
      category: clampStr(input.category, FIELD_LIMITS.transaction.category) || 'Outros',
      costCenterId: sanitizeId(input.costCenterId || 'geral'),
      costCenterName: clampStr(input.costCenterName, FIELD_LIMITS.transaction.costCenterName) || 'Geral / Administrativo',
      accountId: sanitizeId(input.accountId || 'sem_conta'),
      accountName: clampStr(input.accountName, FIELD_LIMITS.transaction.accountName) || 'Caixa Geral',
      status: input.status,
      paymentMethod: clampStr(input.paymentMethod, FIELD_LIMITS.transaction.paymentMethod),
      documentNumber: clampStr(input.documentNumber, FIELD_LIMITS.transaction.documentNumber),
      notes: clampStr(input.notes, FIELD_LIMITS.transaction.notes),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleTransactionStatus(
  txId: string,
  newStatus: 'realizado' | 'previsto'
): Promise<void> {
  const path = `transactions/${txId}`;
  try {
    await updateDoc(doc(db, 'transactions', txId), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(txId: string): Promise<void> {
  const path = `transactions/${txId}`;
  try {
    await deleteDoc(doc(db, 'transactions', txId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createAccountTransfer(
  uid: string,
  params: {
    fromAccount: BankAccount;
    toAccount: BankAccount;
    amount: number;
    date: string;
    description: string;
    notes: string;
  }
): Promise<void> {
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : getTodayIso();
  const monthKey = validDate.slice(0, 7);
  const safeAmount = Math.max(0.01, Math.round(params.amount * 100) / 100);
  const baseDesc = clampStr(params.description, 100) || 'Transferência entre contas';
  const batch = writeBatch(db);

  const outRef = doc(collection(db, 'transactions'));
  const inRef = doc(collection(db, 'transactions'));

  batch.set(outRef, {
    ownerId: uid,
    type: 'saida',
    description: clampStr(`${baseDesc} → ${params.toAccount.name}`, FIELD_LIMITS.transaction.description),
    amount: safeAmount,
    date: validDate,
    monthKey,
    category: 'Transferência entre Contas',
    costCenterId: 'geral',
    costCenterName: 'Geral / Administrativo',
    accountId: params.fromAccount.id,
    accountName: clampStr(params.fromAccount.name, FIELD_LIMITS.transaction.accountName),
    status: 'realizado',
    paymentMethod: 'Transferência / TED',
    documentNumber: '',
    notes: clampStr(params.notes, FIELD_LIMITS.transaction.notes),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(inRef, {
    ownerId: uid,
    type: 'entrada',
    description: clampStr(`${baseDesc} ← ${params.fromAccount.name}`, FIELD_LIMITS.transaction.description),
    amount: safeAmount,
    date: validDate,
    monthKey,
    category: 'Transferência entre Contas',
    costCenterId: 'geral',
    costCenterName: 'Geral / Administrativo',
    accountId: params.toAccount.id,
    accountName: clampStr(params.toAccount.name, FIELD_LIMITS.transaction.accountName),
    status: 'realizado',
    paymentMethod: 'Transferência / TED',
    documentNumber: '',
    notes: clampStr(params.notes, FIELD_LIMITS.transaction.notes),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'transactions_transfer_batch');
  }
}

export async function createCategory(uid: string, input: CategoryInput): Promise<string> {
  const newRef = doc(collection(db, 'categories'));
  const path = `categories/${newRef.id}`;
  try {
    await setDoc(newRef, {
      ownerId: uid,
      name: clampStr(input.name, FIELD_LIMITS.category.name) || 'Nova Categoria',
      type: input.type,
      description: clampStr(input.description, FIELD_LIMITS.category.description),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCategory(categoryId: string, input: CategoryInput): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await updateDoc(doc(db, 'categories', categoryId), {
      name: clampStr(input.name, FIELD_LIMITS.category.name) || 'Categoria',
      type: input.type,
      description: clampStr(input.description, FIELD_LIMITS.category.description),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Seeds exactly 10 documents atomically on explicit user action (<= 10 docs quota limit):
 * 1 company + 2 accounts + 3 costCenters + 4 transactions
 */
export async function seedDemoWorkspace(uid: string): Promise<void> {
  const today = getTodayIso();
  const [yr, mo] = today.split('-').map(Number);
  const currentMonth = `${yr}-${String(mo).padStart(2, '0')}`;
  const prevDate = new Date(yr, mo - 2, 15);
  const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  const batch = writeBatch(db);

  // 1. Company
  const companyRef = doc(db, 'companies', uid);
  batch.set(companyRef, {
    ownerId: uid,
    razaoSocial: 'Horizonte Engenharia e Construções Ltda.',
    nomeFantasia: 'Horizonte Engenharia',
    cnpj: '18.492.310/0001-44',
    inscricaoEstadual: '110.042.490.114',
    inscricaoMunicipal: '4.829.102-1',
    regimeTributario: 'Lucro Presumido',
    cep: '04543-011',
    logradouro: 'Av. Presidente Juscelino Kubitschek',
    numero: '1450',
    complemento: 'Conj. 82',
    bairro: 'Vila Nova Conceição',
    cidade: 'São Paulo',
    uf: 'SP',
    telefone: '(11) 3044-8920',
    emailFinanceiro: 'financeiro@horizonteeng.com.br',
    site: 'www.horizonteeng.com.br',
    responsavelLegal: 'Eng. Roberto Almeida',
    contadorResponsavel: 'Contabilidade Vértice Ltda.',
    observacoesPdf: 'Relatório gerado para acompanhamento gerencial de fluxo de caixa e centros de custo por obra.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 2. Accounts (2 docs)
  const acc1Ref = doc(collection(db, 'accounts'));
  const acc2Ref = doc(collection(db, 'accounts'));

  batch.set(acc1Ref, {
    ownerId: uid,
    name: 'Itaú Empresas — Movimento',
    institution: 'Itaú Unibanco',
    agency: '0842',
    accountNumber: '44910-2',
    accountType: 'corrente',
    initialBalance: 145000,
    appliedAmount: 0,
    yieldRateText: '',
    referenceDate: today,
    notes: 'Conta principal para pagamentos de fornecedores e medições',
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(acc2Ref, {
    ownerId: uid,
    name: 'XP Reserva CDB Liquidez',
    institution: 'XP Investimentos',
    agency: '0001',
    accountNumber: '908112-7',
    accountType: 'aplicacao',
    initialBalance: 25000,
    appliedAmount: 320000,
    yieldRateText: '102% CDI',
    referenceDate: today,
    notes: 'Reserva de caixa para capital de giro de obras',
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 3. Cost Centers / Obras (3 docs)
  const cc1Ref = doc(collection(db, 'costCenters'));
  const cc2Ref = doc(collection(db, 'costCenters'));
  const cc3Ref = doc(collection(db, 'costCenters'));

  batch.set(cc1Ref, {
    ownerId: uid,
    code: 'OBR-01',
    name: 'Residencial Jardins',
    clientName: 'Incorporadora Jardins S.A.',
    budget: 280000,
    contractValue: 410000,
    status: 'em_andamento',
    startDate: `${prevMonth}-01`,
    notes: 'Obra residencial multifamiliar — estrutura e acabamento',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(cc2Ref, {
    ownerId: uid,
    code: 'OBR-02',
    name: 'Galpão Logístico Norte',
    clientName: 'TransNorte Logística',
    budget: 195000,
    contractValue: 290000,
    status: 'em_andamento',
    startDate: `${prevMonth}-10`,
    notes: 'Piso industrial de alta resistência e cobertura metálica',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(cc3Ref, {
    ownerId: uid,
    code: 'OBR-03',
    name: 'Clínica Paulista',
    clientName: 'Grupo Saúde Paulista',
    budget: 120000,
    contractValue: 165000,
    status: 'em_andamento',
    startDate: `${currentMonth}-01`,
    notes: 'Adequação elétrica, climatização e divisórias',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // 4. Transactions (4 docs)
  const tx1Ref = doc(collection(db, 'transactions'));
  const tx2Ref = doc(collection(db, 'transactions'));
  const tx3Ref = doc(collection(db, 'transactions'));
  const tx4Ref = doc(collection(db, 'transactions'));

  batch.set(tx1Ref, {
    ownerId: uid,
    type: 'entrada',
    description: 'Medição 02 — Residencial Jardins',
    amount: 168000,
    date: `${currentMonth}-05`,
    monthKey: currentMonth,
    category: 'Medição / Faturamento de Obra',
    costCenterId: cc1Ref.id,
    costCenterName: 'OBR-01 · Residencial Jardins',
    accountId: acc1Ref.id,
    accountName: 'Itaú Empresas — Movimento',
    status: 'realizado',
    paymentMethod: 'Transferência / TED',
    documentNumber: 'NF-2026/084',
    notes: 'Parcela referente à conclusão da laje do 3º pavimento',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(tx2Ref, {
    ownerId: uid,
    type: 'saida',
    description: 'Compra de Aço CA-50 e Concreto Usinado',
    amount: 64200,
    date: `${currentMonth}-08`,
    monthKey: currentMonth,
    category: 'Material de Construção',
    costCenterId: cc1Ref.id,
    costCenterName: 'OBR-01 · Residencial Jardins',
    accountId: acc1Ref.id,
    accountName: 'Itaú Empresas — Movimento',
    status: 'realizado',
    paymentMethod: 'Boleto',
    documentNumber: 'NF-99412',
    notes: 'Fornecedor Gerdau / Polimix',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(tx3Ref, {
    ownerId: uid,
    type: 'saida',
    description: 'Empreiteira Estrutura Metálica',
    amount: 48500,
    date: `${currentMonth}-12`,
    monthKey: currentMonth,
    category: 'Mão de Obra / Empreiteiro',
    costCenterId: cc2Ref.id,
    costCenterName: 'OBR-02 · Galpão Logístico Norte',
    accountId: acc1Ref.id,
    accountName: 'Itaú Empresas — Movimento',
    status: 'realizado',
    paymentMethod: 'PIX',
    documentNumber: 'REC-310',
    notes: 'Montagem das tesouras e terças de cobertura',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(tx4Ref, {
    ownerId: uid,
    type: 'entrada',
    description: 'Sinal de Contrato — Clínica Paulista',
    amount: 55000,
    date: `${prevMonth}-20`,
    monthKey: prevMonth,
    category: 'Sinal / Adiantamento',
    costCenterId: cc3Ref.id,
    costCenterName: 'OBR-03 · Clínica Paulista',
    accountId: acc1Ref.id,
    accountName: 'Itaú Empresas — Movimento',
    status: 'realizado',
    paymentMethod: 'Transferência / TED',
    documentNumber: 'NF-2026/071',
    notes: 'Mobilização inicial de obra',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'demo_seed_batch');
  }
}
