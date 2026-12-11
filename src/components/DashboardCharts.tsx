import { useState } from 'react';
import type { DailySeriesPoint, SummaryMetrics } from '../utils/finance.ts';
import { formatCurrency, formatDateShort, formatMinutes } from '../utils/finance.ts';

interface DailyProfitChartProps {
  series: DailySeriesPoint[];
}

export function DailyProfitChart({ series }: DailyProfitChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (series.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-sm text-slate-500">
        Registre corridas para visualizar o comparativo diário de faturamento e lucro líquido.
      </div>
    );
  }

  const maxGross = Math.max(
    ...series.map((d) => Math.max(d.grossCents, d.netProfitCents, 1000)),
  );
  const chartHeight = 200;
  const chartWidth = Math.max(560, series.length * 56);
  const padLeft = 14;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 30;
  const plotHeight = chartHeight - padTop - padBottom;
  const stepWidth = (chartWidth - padLeft - padRight) / series.length;
  const barWidth = Math.min(20, Math.max(10, stepWidth * 0.34));

  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : series[series.length - 1];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-4 text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 inline-block" />
            Faturamento Bruto
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
            Lucro Líquido Real
          </span>
        </div>

        {activePoint && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-mono tabular-nums">
            <span className="font-semibold text-slate-900">{formatDateShort(activePoint.date)}</span>
            <span aria-hidden="true">·</span>
            <span>Bruto {formatCurrency(activePoint.grossCents)}</span>
            <span aria-hidden="true">·</span>
            <span className="text-red-600">Custos -{formatCurrency(activePoint.costCents)}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-semibold ${
                activePoint.netProfitCents >= 0 ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              Líquido {formatCurrency(activePoint.netProfitCents)}
            </span>
            <span aria-hidden="true">·</span>
            <span>Parado {formatMinutes(activePoint.idleMinutes)}</span>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full min-w-[500px] h-56 select-none"
          role="img"
          aria-label="Gráfico comparativo de faturamento bruto e lucro líquido diário"
        >
          {[0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padTop + plotHeight * (1 - ratio);
            return (
              <line
                key={ratio}
                x1={padLeft}
                y1={y}
                x2={chartWidth - padRight}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
            );
          })}

          <line
            x1={padLeft}
            y1={padTop + plotHeight}
            x2={chartWidth - padRight}
            y2={padTop + plotHeight}
            stroke="#cbd5e1"
            strokeWidth="1"
          />

          {series.map((pt, idx) => {
            const centerX = padLeft + idx * stepWidth + stepWidth / 2;
            const grossH = Math.max(2, (pt.grossCents / maxGross) * plotHeight);
            const netH = Math.max(2, (Math.max(0, pt.netProfitCents) / maxGross) * plotHeight);
            const grossY = padTop + plotHeight - grossH;
            const netY = padTop + plotHeight - netH;
            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={pt.date}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={centerX - stepWidth / 2}
                  y={padTop}
                  width={stepWidth}
                  height={plotHeight + padBottom}
                  fill={isHovered ? '#f1f5f9' : 'transparent'}
                  rx="4"
                />
                <rect
                  x={centerX - barWidth - 1.5}
                  y={grossY}
                  width={barWidth}
                  height={grossH}
                  fill="#cbd5e1"
                  rx="3"
                />
                <rect
                  x={centerX + 1.5}
                  y={netY}
                  width={barWidth}
                  height={netH}
                  fill={pt.netProfitCents >= 0 ? '#059669' : '#dc2626'}
                  rx="3"
                />
                <text
                  x={centerX}
                  y={chartHeight - 10}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {pt.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function CostBreakdownCard({ summary }: { summary: SummaryMetrics }) {
  const gross = Math.max(1, summary.grossCents);
  const netPct = Math.max(0, (summary.netProfitCents / gross) * 100);
  const fuelPct = (summary.fuelCents / gross) * 100;
  const maintPct = (summary.maintenanceCents / gross) * 100;
  const extraPct = ((summary.tollCents + summary.otherCents) / gross) * 100;

  const items = [
    {
      label: 'Lucro Líquido Real',
      cents: summary.netProfitCents,
      pct: netPct,
      color: 'bg-emerald-600',
    },
    {
      label: 'Combustível',
      cents: summary.fuelCents,
      pct: fuelPct,
      color: 'bg-amber-500',
    },
    {
      label: 'Manutenção / Desgaste',
      cents: summary.maintenanceCents,
      pct: maintPct,
      color: 'bg-slate-600',
    },
    {
      label: 'Pedágio e Outros',
      cents: summary.tollCents + summary.otherCents,
      pct: extraPct,
      color: 'bg-red-500',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="h-3.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
        {summary.grossCents > 0 &&
          items.map((item) =>
            item.pct > 0 ? (
              <div
                key={item.label}
                style={{ width: `${Math.min(100, item.pct)}%` }}
                className={`${item.color} h-full transition-all duration-300`}
                title={`${item.label}: ${formatCurrency(item.cents)}`}
              />
            ) : null,
          )}
      </div>

      <div className="space-y-2.5">
        {items.map((item) => (
          <div key={item.label} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <span className={`w-2.5 h-2.5 rounded-xs ${item.color} shrink-0`} />
              <span>{item.label}</span>
            </div>
            <div className="font-mono tabular-nums text-right">
              <span className="font-semibold text-slate-900">{formatCurrency(item.cents)}</span>
              <span className="text-slate-500 ml-2 w-12 inline-block">
                {summary.grossCents > 0 ? `${item.pct.toFixed(1)}%` : '0.0%'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
