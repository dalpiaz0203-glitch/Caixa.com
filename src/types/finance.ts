import { Timestamp } from 'firebase/firestore';

export type TaxRegime =
  | 'Simples Nacional'
  | 'Lucro Presumido'
  | 'Lucro Real'
  | 'MEI'
  | 'Outro';

export type AccountType = 'corrente' | 'aplicacao' | 'poupanca' | 'caixa';

export type CostCenterStatus = 'planejada' | 'em_andamento' | 'pausada' | 'concluida';

export type TransactionType = 'entrada' | 'saida';

export type TransactionStatus = 'realizado' | 'previsto';

export interface CompanyProfile {
  id: string;
  ownerId: string;
  razaoSocial: string;
  nomeFantasia: string;
  cnpj: string;
  inscricaoEstadual: string;
  inscricaoMunicipal: string;
  regimeTributario: TaxRegime;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  telefone: string;
  emailFinanceiro: string;
  site: string;
  responsavelLegal: string;
  contadorResponsavel: string;
  observacoesPdf: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface BankAccount {
  id: string;
  ownerId: string;
  name: string;
  institution: string;
  agency: string;
  accountNumber: string;
  accountType: AccountType;
  initialBalance: number;
  appliedAmount: number;
  yieldRateText: string;
  referenceDate: string;
  notes: string;
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CostCenter {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  clientName: string;
  budget: number;
  contractValue: number;
  status: CostCenterStatus;
  startDate: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CashTransaction {
  id: string;
  ownerId: string;
  type: TransactionType;
  description: string;
  amount: number;
  date: string;
  monthKey: string;
  category: string;
  costCenterId: string;
  costCenterName: string;
  accountId: string;
  accountName: string;
  status: TransactionStatus;
  paymentMethod: string;
  documentNumber: string;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CustomCategory {
  id: string;
  ownerId: string;
  name: string;
  type: TransactionType;
  description: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export const FIELD_LIMITS = {
  company: {
    razaoSocial: 160,
    nomeFantasia: 160,
    cnpj: 24,
    inscricaoEstadual: 40,
    inscricaoMunicipal: 40,
    cep: 16,
    logradouro: 160,
    numero: 24,
    complemento: 80,
    bairro: 80,
    cidade: 80,
    uf: 4,
    telefone: 32,
    emailFinanceiro: 120,
    site: 120,
    responsavelLegal: 120,
    contadorResponsavel: 120,
    observacoesPdf: 500,
  },
  account: {
    name: 100,
    institution: 80,
    agency: 24,
    accountNumber: 40,
    yieldRateText: 40,
    notes: 300,
  },
  costCenter: {
    code: 32,
    name: 120,
    clientName: 120,
    notes: 400,
  },
  transaction: {
    description: 160,
    category: 64,
    costCenterName: 120,
    accountName: 100,
    paymentMethod: 40,
    documentNumber: 60,
    notes: 400,
  },
  category: {
    name: 64,
    description: 200,
  },
} as const;

export const TAX_REGIMES: TaxRegime[] = [
  'Simples Nacional',
  'Lucro Presumido',
  'Lucro Real',
  'MEI',
  'Outro',
];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  corrente: 'Conta Corrente',
  aplicacao: 'Aplicação / Investimento',
  poupanca: 'Poupança',
  caixa: 'Caixa Físico',
};

export const COST_CENTER_STATUS_LABELS: Record<CostCenterStatus, string> = {
  planejada: 'Planejada',
  em_andamento: 'Em Andamento',
  pausada: 'Pausada',
  concluida: 'Concluída',
};

export const TRANSACTION_CATEGORIES: Record<TransactionType, string[]> = {
  entrada: [
    'Medição / Faturamento de Obra',
    'Recebimento de Cliente',
    'Sinal / Adiantamento',
    'Rendimento de Aplicação',
    'Resgate / Aporte de Sócio',
    'Transferência entre Contas',
    'Outras Receitas',
  ],
  saida: [
    'Material de Construção',
    'Mão de Obra / Empreiteiro',
    'Equipamentos & Locação',
    'Projetos, Engenharia & Taxas',
    'Logística & Frete',
    'Folha de Pagamento & Encargos',
    'Impostos & Tributos',
    'Despesas Administrativas',
    'Aplicação Financeira',
    'Transferência entre Contas',
    'Outras Despesas',
  ],
};

export const PAYMENT_METHODS = [
  'PIX',
  'Boleto',
  'Transferência / TED',
  'Cartão Corporativo',
  'Débito Automático',
  'Dinheiro',
  'Cheque',
];

export const BRAZILIAN_UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];
