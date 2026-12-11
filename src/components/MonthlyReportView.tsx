import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import type { Trip, VehicleSettings } from '../types.ts';
import {
  aggregateSummary,
  buildDailySeries,
  buildPlatformBreakdown,
  exportTripsCsv,
  formatCurrency,
  formatKm,
  formatMinutes,
  getCurrentMonthIso,
} from '../utils/finance.ts';
import { CostBreakdownCard, DailyProfitChart } from './DashboardCharts.tsx';

interface MonthlyReportViewProps {
  trips: Trip[];
  settings: VehicleSettings;
}

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function formatMonthLabel(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-');
  const idx = Number(m) - 1;
  if (!y || idx < 0 || idx > 11) return yyyyMm;
  return `${MONTH_NAMES_PT[idx]} de ${y}`;
}

export function MonthlyReportView({ trips, settings }: MonthlyReportViewProps) {
  const availableMonths = useMemo(() => {
    const set = new Set<string>([getCurrentMonthIso()]);
    for (const t of trips) {
      if (t.tripDate.length >= 7) set.add(t.tripDate.slice(0, 7));
    }
    return Array.from(set).sort().reverse();
  }, [trips]);

  const [selectedMonth, setSelectedMonth] = useState<string>(availableMonths[0]);

  const monthlyTrips = useMemo(
    () => trips.filter((t) => t.tripDate.startsWith(selectedMonth)),
    [trips, selectedMonth],
  );

  const summary = useMemo(() => aggregateSummary(monthlyTrips), [monthlyTrips]);
  const dailySeries = useMemo(() => buildDailySeries(monthlyTrips, 31), [monthlyTrips]);
  const platformRows = useMemo(() => buildPlatformBreakdown(monthlyTrips), [monthlyTrips]);

  const daysWorked = dailySeries.length;
  const daysHitGoal = dailySeries.filter(
    (d) => d.netProfitCents >= settings.dailyGoalCents,
  ).length;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Fechamento Mensal · {formatMonthLabel(selectedMonth)}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {daysWorked} {daysWorked === 1 ? 'dia trabalhado' : 'dias trabalhados'} · {daysHitGoal}{' '}
            {daysHitGoal === 1 ? 'dia bateu' : 'dias bateram'} a meta diária de{' '}
            <span className="font-mono tabular-nums font-medium text-slate-700">
              {formatCurrency(settings.dailyGoalCents)}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            aria-label="Selecionar mês do relatório"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-emerald-600"
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={monthlyTrips.length === 0}
            onClick={() => exportTripsCsv(monthlyTrips, `rotarapida-${selectedMonth}.csv`)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">Lucro Líquido do Mês</span>
          <p
            className={`font-mono tabular-nums text-2xl font-bold ${
              summary.netProfitCents >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {formatCurrency(summary.netProfitCents)}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Margem real de {summary.marginPercent.toFixed(1)}%
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">Faturamento Bruto</span>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900">
            {formatCurrency(summary.grossCents)}
          </p>
          <p className="text-xs text-red-600 font-mono tabular-nums">
            Custos: -{formatCurrency(summary.totalCostCents)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">Média Real / Hora</span>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900">
            {formatCurrency(summary.realHourlyCents)}/h
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {formatMinutes(summary.activeMinutes)} rota · {formatMinutes(summary.idleMinutes)} parado
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <span className="text-xs text-slate-500">Distância & Retorno / Km</span>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900">
            {formatCurrency(summary.netPerKmCents)}/km
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Total rodado: {formatKm(summary.distanceKm)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Evolução Diária no Mês
          </h3>
          <DailyProfitChart series={dailySeries} />
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Para Onde Foi o Bruto
          </h3>
          <CostBreakdownCard summary={summary} />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Rentabilidade por Plataforma / Cliente
          </h3>
        </div>
        {platformRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Sem lançamentos registrados neste mês.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Plataforma</th>
                  <th className="py-3 px-4 text-right">Turnos</th>
                  <th className="py-3 px-4 text-right">Bruto</th>
                  <th className="py-3 px-4 text-right">Custos</th>
                  <th className="py-3 px-4 text-right">Líquido Real</th>
                  <th className="py-3 px-4 text-right">Tempo Parado</th>
                  <th className="py-3 px-4 text-right">R$/h Real</th>
                  <th className="py-3 px-4 text-right">R$/km</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {platformRows.map((row) => (
                  <tr key={row.platform} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-900">{row.platform}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {row.tripCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatCurrency(row.grossCents)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-red-600">
                      -{formatCurrency(row.costCents)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-emerald-700">
                      {formatCurrency(row.netProfitCents)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                      {formatMinutes(row.idleMinutes)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatCurrency(row.realHourlyCents)}/h
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatCurrency(row.netPerKmCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
