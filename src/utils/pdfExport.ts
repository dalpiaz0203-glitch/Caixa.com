import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ACCOUNT_TYPE_LABELS,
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
} from './format';

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

function drawCompanyHeader(
  doc: JsPdfWithAutoTable,
  company: CompanyProfile | null,
  reportTitle: string,
  subtitle: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 30, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(
    company?.nomeFantasia || company?.razaoSocial || 'CaixaObra Gestão Financeira',
    14,
    12
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  const cnpjLine = [
    company?.razaoSocial && company?.nomeFantasia ? company.razaoSocial : '',
    company?.cnpj ? `CNPJ: ${company.cnpj}` : '',
    company?.regimeTributario ? `Regime: ${company.regimeTributario}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  doc.text(cnpjLine || 'Cadastro empresarial não preenchido', 14, 18.5);

  const addressLine = [
    company?.logradouro ? `${company.logradouro}${company.numero ? ', ' + company.numero : ''}` : '',
    company?.cidade && company?.uf ? `${company.cidade}/${company.uf}` : '',
    company?.telefone || '',
    company?.emailFinanceiro || '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (addressLine) {
    doc.text(addressLine, 14, 24);
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.text(reportTitle, 14, 40, { maxWidth: pageWidth - 28 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(71, 85, 105);
  const subtitleLines = doc.splitTextToSize(subtitle, pageWidth - 28) as string[];
  doc.text(subtitleLines, 14, 46);

  const lineY = 46 + Math.max(1, subtitleLines.length) * 4;
  doc.setDrawColor(226, 232, 240);
  doc.line(14, lineY, pageWidth - 14, lineY);

  return lineY + 6;
}

function drawFooter(doc: JsPdfWithAutoTable, company: CompanyProfile | null) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const generatedAt = new Date().toLocaleString('pt-BR');

  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 16, pageWidth - 14, pageHeight - 16);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    const leftText = company?.responsavelLegal
      ? `Resp.: ${company.responsavelLegal}${company.contadorResponsavel ? '  |  Contabilidade: ' + company.contadorResponsavel : ''}`
      : `Emitido em ${generatedAt}`;
    doc.text(leftText, 14, pageHeight - 10);
    doc.text(`Emitido em ${generatedAt}  ·  Página ${i} de ${pageCount}`, pageWidth - 14, pageHeight - 10, {
      align: 'right',
    });
  }
}

export interface MonthlyPdfParams {
  company: CompanyProfile | null;
  monthKey: string;
  periodLabel?: string;
  filterSummary?: string;
  costCenterFilterName: string;
  transactions: CashTransaction[];
  costCenters: CostCenter[];
  accounts: { account: BankAccount; currentBalance: number }[];
}

export function exportMonthlyReportPDF({
  company,
  monthKey,
  periodLabel,
  filterSummary,
  costCenterFilterName,
  transactions,
  costCenters,
  accounts,
}: MonthlyPdfParams): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable;
  const effectivePeriodLabel = periodLabel || formatMonthFull(monthKey);
  const effectiveSubtitle =
    filterSummary || `Filtro de Centro de Custo: ${costCenterFilterName}`;

  let y = drawCompanyHeader(
    doc,
    company,
    `Relatório Financeiro de Entradas e Saídas — ${effectivePeriodLabel}`,
    effectiveSubtitle
  );

  const realizedInflows = transactions
    .filter((t) => t.type === 'entrada' && t.status === 'realizado')
    .reduce((sum, t) => sum + t.amount, 0);
  const realizedOutflows = transactions
    .filter((t) => t.type === 'saida' && t.status === 'realizado')
    .reduce((sum, t) => sum + t.amount, 0);
  const plannedInflows = transactions
    .filter((t) => t.type === 'entrada' && t.status === 'previsto')
    .reduce((sum, t) => sum + t.amount, 0);
  const plannedOutflows = transactions
    .filter((t) => t.type === 'saida' && t.status === 'previsto')
    .reduce((sum, t) => sum + t.amount, 0);
  const netRealized = realizedInflows - realizedOutflows;
  const totalAvailable = accounts.reduce((sum, a) => sum + a.currentBalance, 0);
  const totalApplied = accounts.reduce((sum, a) => sum + a.account.appliedAmount, 0);

  autoTable(doc, {
    startY: y,
    head: [['Indicador Financeiro', 'Realizado no Período', 'Previsto / Aberto', 'Total Filtrado']],
    body: [
      ['Total de Entradas (Receitas)', formatBRL(realizedInflows), formatBRL(plannedInflows), formatBRL(realizedInflows + plannedInflows)],
      ['Total de Saídas (Gastos e Custos)', formatBRL(realizedOutflows), formatBRL(plannedOutflows), formatBRL(realizedOutflows + plannedOutflows)],
      ['Resultado Líquido do Período', formatBRL(netRealized), formatBRL(plannedInflows - plannedOutflows), formatBRL(realizedInflows + plannedInflows - (realizedOutflows + plannedOutflows))],
      ['Disponibilidade em Contas (Corrente/Caixa)', formatBRL(totalAvailable), '—', formatBRL(totalAvailable)],
      ['Valores Aplicados / Investimentos', formatBRL(totalApplied), '—', formatBRL(totalApplied)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 8;

  // Category Breakdown summary
  const catMap = new Map<string, { count: number; entradas: number; saidas: number }>();
  transactions.forEach((tx) => {
    const key = tx.category || 'Sem categoria';
    const curr = catMap.get(key) || { count: 0, entradas: 0, saidas: 0 };
    curr.count += 1;
    if (tx.type === 'entrada') curr.entradas += tx.amount;
    else curr.saidas += tx.amount;
    catMap.set(key, curr);
  });

  const totalOutflowsAll = realizedOutflows + plannedOutflows;
  const categoryRows = Array.from(catMap.entries())
    .sort((a, b) => b[1].saidas - a[1].saidas || b[1].entradas - a[1].entradas)
    .map(([catName, stats]) => [
      catName,
      String(stats.count),
      formatBRL(stats.entradas),
      formatBRL(stats.saidas),
      formatBRL(stats.entradas - stats.saidas),
      totalOutflowsAll > 0
        ? formatPercent((stats.saidas / totalOutflowsAll) * 100)
        : '0,0%',
    ]);

  if (categoryRows.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Resumo por Categoria (Gastos e Receitas no Período)', 14, y);

    autoTable(doc, {
      startY: y + 3,
      head: [['Categoria', 'Qtd.', 'Entradas', 'Saídas (Gastos)', 'Saldo', '% dos Gastos']],
      body: categoryRows,
      theme: 'striped',
      headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.2 },
      columnStyles: {
        1: { halign: 'right', cellWidth: 14 },
        2: { halign: 'right' },
        3: { halign: 'right', fontStyle: 'bold' },
        4: { halign: 'right' },
        5: { halign: 'right', cellWidth: 24 },
      },
      margin: { left: 14, right: 14 },
    });

    y = (doc.lastAutoTable?.finalY ?? y) + 8;
  }

  // Cost Center summary in this month
  const ccMap = new Map<string, { name: string; entradas: number; saidas: number; budget: number }>();
  ccMap.set('geral', { name: 'Geral / Administrativo', entradas: 0, saidas: 0, budget: 0 });
  costCenters.forEach((cc) => {
    ccMap.set(cc.id, {
      name: cc.code ? `${cc.code} · ${cc.name}` : cc.name,
      entradas: 0,
      saidas: 0,
      budget: cc.budget,
    });
  });

  transactions.forEach((tx) => {
    const existing = ccMap.get(tx.costCenterId) || {
      name: tx.costCenterName,
      entradas: 0,
      saidas: 0,
      budget: 0,
    };
    if (tx.type === 'entrada') existing.entradas += tx.amount;
    else existing.saidas += tx.amount;
    ccMap.set(tx.costCenterId, existing);
  });

  const ccRows = Array.from(ccMap.values())
    .filter((item) => item.entradas > 0 || item.saidas > 0)
    .map((item) => [
      item.name,
      formatBRL(item.entradas),
      formatBRL(item.saidas),
      formatBRL(item.entradas - item.saidas),
      realizedOutflows + plannedOutflows > 0
        ? formatPercent((item.saidas / (realizedOutflows + plannedOutflows)) * 100)
        : '0,0%',
    ]);

  if (ccRows.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Resumo por Obra / Centro de Custo no Período', 14, y);

    autoTable(doc, {
      startY: y + 3,
      head: [['Obra / Centro de Custo', 'Entradas', 'Saídas (Custos)', 'Saldo Líquido', '% das Saídas']],
      body: ccRows,
      theme: 'striped',
      headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.2 },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right', fontStyle: 'bold' },
        4: { halign: 'right' },
      },
      margin: { left: 14, right: 14 },
    });

    y = (doc.lastAutoTable?.finalY ?? y) + 8;
  }

  // Bank Accounts summary in this month
  if (accounts.length > 0) {
    const accRows = accounts.map(({ account, currentBalance }) => {
      const accTx = transactions.filter((t) => t.accountId === account.id);
      const inAmt = accTx
        .filter((t) => t.type === 'entrada')
        .reduce((s, t) => s + t.amount, 0);
      const outAmt = accTx
        .filter((t) => t.type === 'saida')
        .reduce((s, t) => s + t.amount, 0);
      const details = [
        account.institution,
        account.agency ? `Ag ${account.agency}` : '',
        account.accountNumber ? `CC ${account.accountNumber}` : '',
      ]
        .filter(Boolean)
        .join(' · ');

      return [
        details ? `${account.name} (${details})` : account.name,
        formatBRL(inAmt),
        formatBRL(outAmt),
        formatBRL(currentBalance),
        formatBRL(account.appliedAmount),
      ];
    });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Movimentação e Saldos por Conta Bancária', 14, y);

    autoTable(doc, {
      startY: y + 3,
      head: [['Conta Bancária', 'Entradas no Período', 'Saídas no Período', 'Saldo Atual', 'Valor Aplicado']],
      body: accRows,
      theme: 'striped',
      headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.2 },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right', fontStyle: 'bold' },
        4: { halign: 'right' },
      },
      margin: { left: 14, right: 14 },
    });

    y = (doc.lastAutoTable?.finalY ?? y) + 8;
  }

  // Detailed ledger
  const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Detalhamento de Lançamentos (${sorted.length} registros)`, 14, y);

  autoTable(doc, {
    startY: y + 3,
    head: [['Data', 'Tipo', 'Descrição', 'Obra / Centro de Custo', 'Categoria', 'Conta', 'Status', 'Valor']],
    body:
      sorted.length > 0
        ? sorted.map((tx) => [
            formatDateBR(tx.date),
            tx.type === 'entrada' ? 'Entrada' : 'Saída',
            tx.description,
            tx.costCenterName,
            tx.category,
            tx.accountName,
            tx.status === 'realizado' ? 'Realizado' : 'Previsto',
            `${tx.type === 'entrada' ? '+' : '-'} ${formatBRL(tx.amount)}`,
          ])
        : [['—', '—', 'Nenhum lançamento registrado para o período selecionado.', '—', '—', '—', '—', 'R$ 0,00']],
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 7.8 },
    bodyStyles: { fontSize: 7.5 },
    columnStyles: {
      0: { cellWidth: 18 },
      1: { cellWidth: 15 },
      7: { halign: 'right', fontStyle: 'bold', cellWidth: 26 },
    },
    margin: { left: 14, right: 14 },
  });

  if (company?.observacoesPdf) {
    const finalY = (doc.lastAutoTable?.finalY ?? y) + 8;
    if (finalY < doc.internal.pageSize.getHeight() - 28) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`Observações: ${company.observacoesPdf}`, 14, finalY, { maxWidth: 180 });
    }
  }

  drawFooter(doc, company);
  const safeSlug = periodLabel
    ? periodLabel
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
    : monthKey;
  doc.save(`Relatorio_Financeiro_${safeSlug || monthKey}.pdf`);
}

export interface ComparativePdfParams {
  company: CompanyProfile | null;
  referenceYear: number;
  referenceMonthKey: string;
  allTransactions: CashTransaction[];
  costCenters: CostCenter[];
  accounts: { account: BankAccount; currentBalance: number }[];
}

export function exportComparativeReportPDF({
  company,
  referenceYear,
  referenceMonthKey,
  allTransactions,
  costCenters,
  accounts,
}: ComparativePdfParams): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable;

  let y = drawCompanyHeader(
    doc,
    company,
    `Relatório Comparativo de Desempenho Financeiro Consolidado — ${referenceYear}`,
    `Mês de Referência: ${formatMonthFull(referenceMonthKey)}  ·  Comparativo MoM, YoY, Exercício Anual e Desempenho por Obra`
  );

  // Compute 12-month comparison Current Year vs Previous Year
  const prevYear = referenceYear - 1;
  const monthlyRows: string[][] = [];
  let accCurr = 0;
  let totalInCurr = 0;
  let totalOutCurr = 0;
  let totalInPrev = 0;
  let totalOutPrev = 0;

  for (let m = 1; m <= 12; m += 1) {
    const mm = String(m).padStart(2, '0');
    const currKey = `${referenceYear}-${mm}`;
    const prevKey = `${prevYear}-${mm}`;

    const currIn = allTransactions
      .filter((t) => t.monthKey === currKey && t.type === 'entrada')
      .reduce((s, t) => s + t.amount, 0);
    const currOut = allTransactions
      .filter((t) => t.monthKey === currKey && t.type === 'saida')
      .reduce((s, t) => s + t.amount, 0);
    const currNet = currIn - currOut;
    accCurr += currNet;

    const prevIn = allTransactions
      .filter((t) => t.monthKey === prevKey && t.type === 'entrada')
      .reduce((s, t) => s + t.amount, 0);
    const prevOut = allTransactions
      .filter((t) => t.monthKey === prevKey && t.type === 'saida')
      .reduce((s, t) => s + t.amount, 0);
    const prevNet = prevIn - prevOut;

    totalInCurr += currIn;
    totalOutCurr += currOut;
    totalInPrev += prevIn;
    totalOutPrev += prevOut;

    const yoyVar = prevNet !== 0 ? ((currNet - prevNet) / Math.abs(prevNet)) * 100 : 0;

    monthlyRows.push([
      formatMonthShort(currKey),
      formatBRL(currIn),
      formatBRL(currOut),
      formatBRL(currNet),
      formatBRL(accCurr),
      formatBRL(prevNet),
      prevNet === 0 && currNet === 0 ? '—' : `${yoyVar >= 0 ? '+' : ''}${formatPercent(yoyVar)}`,
    ]);
  }

  monthlyRows.push([
    `TOTAL ${referenceYear}`,
    formatBRL(totalInCurr),
    formatBRL(totalOutCurr),
    formatBRL(totalInCurr - totalOutCurr),
    formatBRL(accCurr),
    formatBRL(totalInPrev - totalOutPrev),
    totalInPrev - totalOutPrev !== 0
      ? formatPercent((((totalInCurr - totalOutCurr) - (totalInPrev - totalOutPrev)) / Math.abs(totalInPrev - totalOutPrev)) * 100)
      : '—',
  ]);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Comparativo Mensal Consolidado (${referenceYear} vs ${prevYear})`, 14, y);

  autoTable(doc, {
    startY: y + 3,
    head: [[
      'Mês',
      `Entradas ${referenceYear}`,
      `Saídas ${referenceYear}`,
      `Resultado ${referenceYear}`,
      `Saldo Acum. ${referenceYear}`,
      `Resultado ${prevYear}`,
      'Variação YoY',
    ]],
    body: monthlyRows,
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.2 },
    bodyStyles: { fontSize: 8 },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right', fontStyle: 'bold' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  doc.addPage();
  y = drawCompanyHeader(
    doc,
    company,
    `Desempenho Consolidado por Obra e Posição Patrimonial — ${referenceYear}`,
    'Orçado vs Realizado por Centro de Custo e Saldos em Contas / Aplicações'
  );

  // Cost centers performance table
  const ccRows = costCenters.map((cc) => {
    const ccTx = allTransactions.filter((t) => t.costCenterId === cc.id);
    const receitas = ccTx.filter((t) => t.type === 'entrada').reduce((s, t) => s + t.amount, 0);
    const custos = ccTx.filter((t) => t.type === 'saida').reduce((s, t) => s + t.amount, 0);
    const execPct = cc.budget > 0 ? (custos / cc.budget) * 100 : 0;
    const margem = receitas > 0 ? ((receitas - custos) / receitas) * 100 : 0;
    return [
      cc.code ? `${cc.code} · ${cc.name}` : cc.name,
      cc.clientName || '—',
      formatBRL(cc.contractValue),
      formatBRL(cc.budget),
      formatBRL(custos),
      formatPercent(execPct),
      formatBRL(receitas),
      formatBRL(receitas - custos),
      receitas > 0 ? formatPercent(margem) : '—',
    ];
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Desempenho Consolidado por Centro de Custo (Obras)', 14, y);

  autoTable(doc, {
    startY: y + 3,
    head: [[
      'Obra / Centro de Custo',
      'Cliente',
      'Contrato',
      'Orçamento',
      'Custo Realizado',
      '% Orç.',
      'Receita Realizada',
      'Resultado Obra',
      'Margem',
    ]],
    body:
      ccRows.length > 0
        ? ccRows
        : [['Nenhuma obra cadastrada', '—', '—', '—', '—', '—', '—', '—', '—']],
    theme: 'striped',
    headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 7.8 },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right', fontStyle: 'bold' },
      8: { halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  y = (doc.lastAutoTable?.finalY ?? y) + 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Posição Consolidada de Contas Bancárias e Valores Aplicados', 14, y);

  autoTable(doc, {
    startY: y + 3,
    head: [['Conta / Instituição', 'Tipo', 'Data Ref.', 'Saldo em Conta', 'Valor Aplicado', 'Total Consolidado']],
    body:
      accounts.length > 0
        ? accounts.map(({ account, currentBalance }) => [
            `${account.name}${account.institution ? ' (' + account.institution + ')' : ''}`,
            ACCOUNT_TYPE_LABELS[account.accountType],
            formatDateBR(account.referenceDate),
            formatBRL(currentBalance),
            formatBRL(account.appliedAmount),
            formatBRL(currentBalance + account.appliedAmount),
          ])
        : [['Nenhuma conta cadastrada', '—', '—', 'R$ 0,00', 'R$ 0,00', 'R$ 0,00']],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.2 },
    bodyStyles: { fontSize: 8 },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  drawFooter(doc, company);
  doc.save(`Relatorio_Comparativo_Consolidado_${referenceYear}.pdf`);
}
