import React, { useState } from 'react';
import { formatBRL, formatCompactBRL, formatPercent } from '../utils/format';

export interface MonthlyChartDatum {
  monthKey: string;
  label: string;
  entradas: number;
  saidas: number;
  resultado: number;
  acumulado: number;
}

export function MonthlyCashFlowChart({
  data,
  selectedMonthKey,
  onSelectMonth,
}: {
  data: MonthlyChartDatum[];
  selectedMonthKey?: string;
  onSelectMonth?: (monthKey: string) => void;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 840;
  const height = 270;
  const padLeft = 72;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    1000,
    ...data.map((d) => Math.max(d.entradas, d.saidas))
  );
  const stepCount = 4;
  const niceMax = Math.ceil(maxVal / 1000) * 1000;

  const colW = plotW / Math.max(1, data.length);
  const barW = Math.min(18, Math.max(8, colW * 0.28));

  const activeItem =
    hoveredIdx !== null
      ? data[hoveredIdx]
      : data.find((d) => d.monthKey === selectedMonthKey) || data[data.length - 1];

  return (
    <div className="w-full">
      {activeItem && (
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3 mb-3 border-b border-slate-100 text-xs">
          <div className="font-semibold text-slate-800">
            Mês em destaque: <span className="text-slate-900">{activeItem.label}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-mono-num">
            <span className="text-emerald-700">
              Entradas: <strong>{formatBRL(activeItem.entradas)}</strong>
            </span>
            <span className="text-red-700">
              Saídas: <strong>{formatBRL(activeItem.saidas)}</strong>
            </span>
            <span className={activeItem.resultado >= 0 ? 'text-slate-900' : 'text-red-700'}>
              Resultado: <strong>{formatBRL(activeItem.resultado)}</strong>
            </span>
            <span className="text-slate-500">
              Acumulado: <strong>{formatBRL(activeItem.acumulado)}</strong>
            </span>
          </div>
        </div>
      )}

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[600px] h-auto select-none"
          role="img"
          aria-label="Gráfico mensal de entradas e saídas"
        >
          {/* Horizontal gridlines */}
          {Array.from({ length: stepCount + 1 }, (_, i) => {
            const val = (niceMax / stepCount) * i;
            const y = padTop + plotH - (val / niceMax) * plotH;
            return (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={i === 0 ? undefined : '3 3'}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {formatCompactBRL(val)}
                </text>
              </g>
            );
          })}

          {/* Bars per month */}
          {data.map((d, idx) => {
            const centerX = padLeft + idx * colW + colW / 2;
            const inH = (d.entradas / niceMax) * plotH;
            const outH = (d.saidas / niceMax) * plotH;
            const isSelected = d.monthKey === selectedMonthKey;
            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={d.monthKey}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => onSelectMonth?.(d.monthKey)}
              >
                <rect
                  x={padLeft + idx * colW + 2}
                  y={padTop}
                  width={Math.max(0, colW - 4)}
                  height={plotH}
                  rx={4}
                  fill={isHovered ? '#F1F5F9' : isSelected ? '#F8FAFC' : 'transparent'}
                />

                {/* Entradas bar */}
                <rect
                  x={centerX - barW - 2}
                  y={padTop + plotH - inH}
                  width={barW}
                  height={Math.max(0, inH)}
                  rx={2}
                  fill="#15803D"
                  opacity={hoveredIdx !== null && !isHovered ? 0.55 : 0.92}
                />

                {/* Saídas bar */}
                <rect
                  x={centerX + 2}
                  y={padTop + plotH - outH}
                  width={barW}
                  height={Math.max(0, outH)}
                  rx={2}
                  fill="#DC2626"
                  opacity={hoveredIdx !== null && !isHovered ? 0.55 : 0.88}
                />

                {/* Month label */}
                <text
                  x={centerX}
                  y={height - 12}
                  textAnchor="middle"
                  className={`text-[11px] ${
                    isSelected || isHovered
                      ? 'fill-slate-900 font-semibold'
                      : 'fill-slate-500'
                  }`}
                >
                  {d.label.split('/')[0]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex items-center gap-6 mt-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded-xs bg-emerald-700 inline-block" />
          Entradas
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded-xs bg-red-600 inline-block" />
          Saídas
        </span>
      </div>
    </div>
  );
}

export interface ObraChartDatum {
  id: string;
  name: string;
  code: string;
  budget: number;
  realizedCost: number;
  realizedRevenue: number;
}

export function ObraCostsChart({
  data,
  mode = 'custos_orcamento',
  selectedId,
  onSelectObra,
}: {
  data: ObraChartDatum[];
  mode?: 'custos_orcamento' | 'receita_custo';
  selectedId?: string | null;
  onSelectObra?: (id: string) => void;
}) {
  if (data.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Cadastre obras / centros de custo e lance despesas para visualizar o gráfico comparativo.
      </div>
    );
  }

  const maxVal = Math.max(
    1000,
    ...data.map((d) =>
      mode === 'custos_orcamento'
        ? Math.max(d.budget, d.realizedCost)
        : Math.max(d.realizedRevenue, d.realizedCost)
    )
  );

  return (
    <div className="space-y-4">
      {data.map((item) => {
        const primaryVal = item.realizedCost;
        const secondaryVal = mode === 'custos_orcamento' ? item.budget : item.realizedRevenue;
        const primaryPct = Math.min(100, (primaryVal / maxVal) * 100);
        const secondaryPct = Math.min(100, (secondaryVal / maxVal) * 100);
        const budgetRatio = item.budget > 0 ? (item.realizedCost / item.budget) * 100 : 0;
        const overBudget = item.budget > 0 && item.realizedCost > item.budget;
        const isSelected = selectedId === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectObra?.(item.id)}
            className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
              isSelected
                ? 'border-slate-900 bg-slate-50'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {item.code ? `${item.code} · ${item.name}` : item.name}
              </div>
              <div className="flex items-center gap-3 text-xs font-mono-num">
                {mode === 'custos_orcamento' ? (
                  <>
                    <span className={overBudget ? 'text-red-700 font-semibold' : 'text-slate-900 font-semibold'}>
                      Custo: {formatBRL(primaryVal)}
                    </span>
                    <span className="text-slate-400">/</span>
                    <span className="text-slate-600">Orç.: {formatBRL(item.budget)}</span>
                    {item.budget > 0 && (
                      <span className={overBudget ? 'text-red-700 font-semibold' : 'text-slate-500'}>
                        ({formatPercent(budgetRatio)})
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="text-emerald-700 font-semibold">
                      Receita: {formatBRL(item.realizedRevenue)}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-red-700 font-semibold">
                      Custo: {formatBRL(item.realizedCost)}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              {mode === 'custos_orcamento' ? (
                <>
                  <div className="h-2.5 w-full bg-slate-100 rounded-xs overflow-hidden">
                    <div
                      className={`h-full rounded-xs transition-all duration-300 ${
                        overBudget ? 'bg-red-600' : 'bg-slate-900'
                      }`}
                      style={{ width: `${primaryPct}%` }}
                    />
                  </div>
                  {item.budget > 0 && (
                    <div className="h-1.5 w-full bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-slate-300 rounded-xs transition-all duration-300"
                        style={{ width: `${secondaryPct}%` }}
                      />
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="h-2 w-full bg-slate-100 rounded-xs overflow-hidden">
                    <div
                      className="h-full bg-emerald-700 rounded-xs transition-all duration-300"
                      style={{ width: `${secondaryPct}%` }}
                    />
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-xs overflow-hidden">
                    <div
                      className="h-full bg-red-600 rounded-xs transition-all duration-300"
                      style={{ width: `${primaryPct}%` }}
                    />
                  </div>
                </>
              )}
            </div>
          </button>
        );
      })}

      <div className="flex flex-wrap items-center gap-6 pt-1 text-xs text-slate-600">
        {mode === 'custos_orcamento' ? (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-2.5 rounded-xs bg-slate-900 inline-block" />
              Custo Realizado (Dentro do Orçamento)
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-2.5 rounded-xs bg-red-600 inline-block" />
              Acima do Orçamento
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-1.5 rounded-xs bg-slate-300 inline-block" />
              Orçamento Previsto
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-2 rounded-xs bg-emerald-700 inline-block" />
              Receitas da Obra
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-2 rounded-xs bg-red-600 inline-block" />
              Custos da Obra
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export interface ComparativeDatum {
  label: string;
  currentResult: number;
  previousResult: number;
}

export function ComparativeTrendChart({
  data,
  currentYear,
  previousYear,
}: {
  data: ComparativeDatum[];
  currentYear: number;
  previousYear: number;
}) {
  const width = 820;
  const height = 240;
  const padLeft = 72;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allVals = data.flatMap((d) => [d.currentResult, d.previousResult, 0]);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals, 1000);
  const span = Math.max(1000, rawMax - rawMin);

  const toY = (val: number) => padTop + plotH - ((val - rawMin) / span) * plotH;
  const toX = (idx: number) =>
    padLeft + (idx / Math.max(1, data.length - 1)) * plotW;

  const currPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(d.currentResult).toFixed(1)}`)
    .join(' ');
  const prevPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(d.previousResult).toFixed(1)}`)
    .join(' ');

  const zeroY = toY(0);

  return (
    <div className="w-full">
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[580px] h-auto select-none"
          role="img"
          aria-label="Comparativo anual de resultado líquido"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const val = rawMin + span * ratio;
            const y = toY(val);
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {formatCompactBRL(val)}
                </text>
              </g>
            );
          })}

          {/* Zero baseline */}
          <line
            x1={padLeft}
            y1={zeroY}
            x2={width - padRight}
            y2={zeroY}
            stroke="#94A3B8"
            strokeWidth={1}
          />

          {/* Previous year line */}
          <path
            d={prevPath}
            fill="none"
            stroke="#94A3B8"
            strokeWidth={2}
            strokeDasharray="5 4"
          />

          {/* Current year line */}
          <path
            d={currPath}
            fill="none"
            stroke="#0F172A"
            strokeWidth={2.5}
          />

          {data.map((d, i) => (
            <g key={d.label}>
              <circle cx={toX(i)} cy={toY(d.previousResult)} r={3} fill="#94A3B8" />
              <circle cx={toX(i)} cy={toY(d.currentResult)} r={4} fill="#0F172A" />
              <text
                x={toX(i)}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-600 text-[11px]"
              >
                {d.label}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="flex items-center gap-6 mt-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-2">
          <span className="w-4 h-0.5 bg-slate-900 inline-block" />
          Resultado Líquido {currentYear}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-4 h-0.5 border-t-2 border-dashed border-slate-400 inline-block" />
          Resultado Líquido {previousYear}
        </span>
      </div>
    </div>
  );
}

export function CategoryBreakdownChart({
  items,
  total,
}: {
  items: { category: string; amount: number }[];
  total: number;
}) {
  if (items.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-slate-500">
        Nenhuma saída registrada para detalhar por categoria.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const pct = total > 0 ? (item.amount / total) * 100 : 0;
        return (
          <div key={item.category} className="space-y-1">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-slate-800 truncate">{item.category}</span>
              <span className="font-mono-num text-slate-700 shrink-0">
                {formatBRL(item.amount)} · {formatPercent(pct)}
              </span>
            </div>
            <div className="h-2 w-full bg-slate-100 rounded-xs overflow-hidden">
              <div
                className="h-full bg-slate-800 rounded-xs transition-all duration-300"
                style={{ width: `${Math.min(100, pct)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
