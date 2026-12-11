import { useMemo, useState } from 'react';
import { Pencil, Search, Trash2 } from 'lucide-react';
import type { Trip, TripType } from '../types.ts';
import {
  aggregateSummary,
  computeTripMetrics,
  formatCurrency,
  formatDateShort,
  formatKm,
  formatMinutes,
} from '../utils/finance.ts';

interface TripLedgerViewProps {
  trips: Trip[];
  onEdit: (trip: Trip) => void;
  onDelete: (tripId: number) => Promise<void>;
  onCreateNew: () => void;
}

export function TripLedgerView({
  trips,
  onEdit,
  onDelete,
  onCreateNew,
}: TripLedgerViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'todos' | TripType>('todos');
  const [platformFilter, setPlatformFilter] = useState<string>('todas');
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const platforms = useMemo(() => {
    const set = new Set<string>();
    for (const t of trips) set.add(t.platform);
    return ['todas', ...Array.from(set).sort()];
  }, [trips]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trips.filter((t) => {
      if (typeFilter !== 'todos' && t.type !== typeFilter) return false;
      if (platformFilter !== 'todas' && t.platform !== platformFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.platform} ${t.notes ?? ''} ${t.tripDate}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trips, search, typeFilter, platformFilter]);

  const summary = useMemo(() => aggregateSummary(filtered), [filtered]);

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await onDelete(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
              {(['todos', 'entrega', 'corrida', 'freela'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTypeFilter(item)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    typeFilter === item
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>

            <select
              aria-label="Filtrar por plataforma"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-emerald-600"
            >
              {platforms.map((p) => (
                <option key={p} value={p}>
                  {p === 'todas' ? 'Todas as plataformas' : p}
                </option>
              ))}
            </select>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar descrição, app ou data..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-emerald-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-500 block">Registros Filtrados</span>
            <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
              {summary.tripCount}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Faturamento Bruto</span>
            <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
              {formatCurrency(summary.grossCents)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Custos Descontados</span>
            <span className="font-mono tabular-nums font-bold text-red-600 text-sm">
              -{formatCurrency(summary.totalCostCents)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block">Lucro Líquido Real</span>
            <span className="font-mono tabular-nums font-bold text-emerald-700 text-sm">
              {formatCurrency(summary.netProfitCents)}
            </span>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900">Nenhuma corrida encontrada</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Ajuste os filtros aplicados ou registre uma nova corrida para acompanhar seu ganho
            líquido real.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="mt-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            + Registrar Corrida
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Turno / Rota</th>
                  <th className="py-3 px-4 text-right">Distância</th>
                  <th className="py-3 px-4 text-right">Rota + Parado</th>
                  <th className="py-3 px-4 text-right">Bruto</th>
                  <th className="py-3 px-4 text-right">Custos</th>
                  <th className="py-3 px-4 text-right">Líquido Real</th>
                  <th className="py-3 px-4 text-right">R$/h Real</th>
                  <th className="py-3 px-4 text-right">R$/km</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((trip) => {
                  const m = computeTripMetrics(trip);
                  return (
                    <tr key={trip.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 min-w-[220px]">
                        <div className="font-semibold text-slate-900">{trip.title}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <span>{formatDateShort(trip.tripDate)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{trip.platform}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{trip.type}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatKm(trip.distanceKm)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        <span>{formatMinutes(trip.activeMinutes)}</span>
                        {trip.idleMinutes > 0 && (
                          <span className="text-amber-700 block text-[11px]">
                            +{formatMinutes(trip.idleMinutes)} parado
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(trip.grossAmountCents)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-red-600 whitespace-nowrap">
                        -{formatCurrency(m.totalCostCents)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                          m.netProfitCents >= 0 ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {formatCurrency(m.netProfitCents)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatCurrency(m.realHourlyCents)}/h
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatCurrency(m.netPerKmCents)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(trip)}
                            aria-label={`Editar ${trip.title}`}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === trip.id}
                            onClick={() => void handleDelete(trip.id)}
                            aria-label={`Excluir ${trip.title}`}
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 disabled:opacity-50 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
