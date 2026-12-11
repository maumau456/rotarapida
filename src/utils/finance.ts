import type { Trip, VehicleSettings } from '../types.ts';

export function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthIso(): string {
  return getTodayIsoLocal().slice(0, 7);
}

export function formatCurrency(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatKm(km: number): string {
  return `${km.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} km`;
}

export function formatMinutes(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatDateShort(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function formatDayMonth(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  if (!m || !d) return isoDate;
  return `${d}/${m}`;
}

export function estimateFuelCostCents(distanceKm: number, settings: VehicleSettings): number {
  if (distanceKm <= 0 || settings.fuelEfficiencyKmPerL <= 0) return 0;
  const liters = distanceKm / settings.fuelEfficiencyKmPerL;
  return Math.round(liters * settings.fuelPriceCents);
}

export function estimateMaintenanceCostCents(distanceKm: number, settings: VehicleSettings): number {
  if (distanceKm <= 0) return 0;
  return Math.round(distanceKm * settings.maintenancePerKmCents);
}

export interface ComputedTripMetrics {
  totalCostCents: number;
  netProfitCents: number;
  totalMinutes: number;
  realHourlyCents: number;
  activeOnlyHourlyCents: number;
  netPerKmCents: number;
  marginPercent: number;
  idleSharePercent: number;
}

export function computeTripMetrics(trip: {
  grossAmountCents: number;
  distanceKm: number;
  activeMinutes: number;
  idleMinutes: number;
  fuelCostCents: number;
  maintenanceCostCents: number;
  tollCostCents: number;
  otherCostCents: number;
}): ComputedTripMetrics {
  const totalCostCents =
    trip.fuelCostCents +
    trip.maintenanceCostCents +
    trip.tollCostCents +
    trip.otherCostCents;
  const netProfitCents = trip.grossAmountCents - totalCostCents;
  const totalMinutes = trip.activeMinutes + trip.idleMinutes;

  const realHourlyCents =
    totalMinutes > 0 ? Math.round((netProfitCents * 60) / totalMinutes) : 0;
  const activeOnlyHourlyCents =
    trip.activeMinutes > 0 ? Math.round((netProfitCents * 60) / trip.activeMinutes) : 0;
  const netPerKmCents =
    trip.distanceKm > 0 ? Math.round(netProfitCents / trip.distanceKm) : 0;
  const marginPercent =
    trip.grossAmountCents > 0 ? (netProfitCents / trip.grossAmountCents) * 100 : 0;
  const idleSharePercent =
    totalMinutes > 0 ? (trip.idleMinutes / totalMinutes) * 100 : 0;

  return {
    totalCostCents,
    netProfitCents,
    totalMinutes,
    realHourlyCents,
    activeOnlyHourlyCents,
    netPerKmCents,
    marginPercent,
    idleSharePercent,
  };
}

export interface SummaryMetrics {
  tripCount: number;
  grossCents: number;
  fuelCents: number;
  maintenanceCents: number;
  tollCents: number;
  otherCents: number;
  totalCostCents: number;
  netProfitCents: number;
  distanceKm: number;
  activeMinutes: number;
  idleMinutes: number;
  totalMinutes: number;
  realHourlyCents: number;
  activeOnlyHourlyCents: number;
  netPerKmCents: number;
  marginPercent: number;
}

export function aggregateSummary(trips: Trip[]): SummaryMetrics {
  let grossCents = 0;
  let fuelCents = 0;
  let maintenanceCents = 0;
  let tollCents = 0;
  let otherCents = 0;
  let distanceKm = 0;
  let activeMinutes = 0;
  let idleMinutes = 0;

  for (const t of trips) {
    grossCents += t.grossAmountCents;
    fuelCents += t.fuelCostCents;
    maintenanceCents += t.maintenanceCostCents;
    tollCents += t.tollCostCents;
    otherCents += t.otherCostCents;
    distanceKm += t.distanceKm;
    activeMinutes += t.activeMinutes;
    idleMinutes += t.idleMinutes;
  }

  const totalCostCents = fuelCents + maintenanceCents + tollCents + otherCents;
  const netProfitCents = grossCents - totalCostCents;
  const totalMinutes = activeMinutes + idleMinutes;
  const realHourlyCents =
    totalMinutes > 0 ? Math.round((netProfitCents * 60) / totalMinutes) : 0;
  const activeOnlyHourlyCents =
    activeMinutes > 0 ? Math.round((netProfitCents * 60) / activeMinutes) : 0;
  const netPerKmCents = distanceKm > 0 ? Math.round(netProfitCents / distanceKm) : 0;
  const marginPercent = grossCents > 0 ? (netProfitCents / grossCents) * 100 : 0;

  return {
    tripCount: trips.length,
    grossCents,
    fuelCents,
    maintenanceCents,
    tollCents,
    otherCents,
    totalCostCents,
    netProfitCents,
    distanceKm,
    activeMinutes,
    idleMinutes,
    totalMinutes,
    realHourlyCents,
    activeOnlyHourlyCents,
    netPerKmCents,
    marginPercent,
  };
}

export interface DailySeriesPoint {
  date: string;
  label: string;
  grossCents: number;
  costCents: number;
  netProfitCents: number;
  idleMinutes: number;
  tripCount: number;
}

export function buildDailySeries(trips: Trip[], maxDays = 14): DailySeriesPoint[] {
  const byDate = new Map<string, DailySeriesPoint>();

  for (const t of trips) {
    const existing = byDate.get(t.tripDate) ?? {
      date: t.tripDate,
      label: formatDayMonth(t.tripDate),
      grossCents: 0,
      costCents: 0,
      netProfitCents: 0,
      idleMinutes: 0,
      tripCount: 0,
    };
    const cost =
      t.fuelCostCents + t.maintenanceCostCents + t.tollCostCents + t.otherCostCents;
    existing.grossCents += t.grossAmountCents;
    existing.costCents += cost;
    existing.netProfitCents += t.grossAmountCents - cost;
    existing.idleMinutes += t.idleMinutes;
    existing.tripCount += 1;
    byDate.set(t.tripDate, existing);
  }

  return Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-maxDays);
}

export interface PlatformBreakdownRow {
  platform: string;
  tripCount: number;
  grossCents: number;
  costCents: number;
  netProfitCents: number;
  distanceKm: number;
  totalMinutes: number;
  idleMinutes: number;
  realHourlyCents: number;
  netPerKmCents: number;
}

export function buildPlatformBreakdown(trips: Trip[]): PlatformBreakdownRow[] {
  const map = new Map<string, Trip[]>();
  for (const t of trips) {
    const arr = map.get(t.platform) ?? [];
    arr.push(t);
    map.set(t.platform, arr);
  }

  const rows: PlatformBreakdownRow[] = [];
  for (const [platform, list] of map.entries()) {
    const sum = aggregateSummary(list);
    rows.push({
      platform,
      tripCount: sum.tripCount,
      grossCents: sum.grossCents,
      costCents: sum.totalCostCents,
      netProfitCents: sum.netProfitCents,
      distanceKm: sum.distanceKm,
      totalMinutes: sum.totalMinutes,
      idleMinutes: sum.idleMinutes,
      realHourlyCents: sum.realHourlyCents,
      netPerKmCents: sum.netPerKmCents,
    });
  }

  return rows.sort((a, b) => b.netProfitCents - a.netProfitCents);
}

export function exportTripsCsv(trips: Trip[], filename: string) {
  const header = [
    'Data',
    'Tipo',
    'Plataforma',
    'Descrição',
    'Bruto (R$)',
    'Distância (km)',
    'Tempo em Rota (min)',
    'Tempo Parado (min)',
    'Combustível (R$)',
    'Manutenção (R$)',
    'Pedágio (R$)',
    'Outros Custos (R$)',
    'Lucro Líquido Real (R$)',
    'Observações',
  ];

  const escape = (val: string) => `"${val.replaceAll('"', '""')}"`;
  const toDecimal = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');

  const lines = trips.map((t) => [
    t.tripDate,
    t.type,
    escape(t.platform),
    escape(t.title),
    toDecimal(t.grossAmountCents),
    t.distanceKm.toFixed(1).replace('.', ','),
    String(t.activeMinutes),
    String(t.idleMinutes),
    toDecimal(t.fuelCostCents),
    toDecimal(t.maintenanceCostCents),
    toDecimal(t.tollCostCents),
    toDecimal(t.otherCostCents),
    toDecimal(t.netProfitCents),
    escape(t.notes ?? ''),
  ]);

  const csv = [header.join(';'), ...lines.map((l) => l.join(';'))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
