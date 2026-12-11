import { useEffect, useState, type FormEvent } from 'react';
import { Calculator, Check, Lock, Unlock } from 'lucide-react';
import type { Trip, TripInput, TripType, VehicleSettings } from '../types.ts';
import {
  computeTripMetrics,
  estimateFuelCostCents,
  estimateMaintenanceCostCents,
  formatCurrency,
  getTodayIsoLocal,
} from '../utils/finance.ts';

interface QuickTripFormProps {
  settings: VehicleSettings;
  editingTrip?: Trip | null;
  onSubmit: (input: TripInput) => Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
}

const PLATFORM_PRESETS: Record<TripType, string[]> = {
  entrega: ['iFood', 'Lalamove', 'Loggi', 'Rappi', 'Mercado Livre', 'Particular'],
  corrida: ['Uber', '99', 'inDrive', 'Particular'],
  freela: ['Particular', 'Contrato Fixo', 'Frete Avulso', 'iFood'],
};

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

function inputToCents(raw: string): number {
  const normalized = raw.replace(',', '.');
  const val = Number(normalized);
  if (!Number.isFinite(val) || val < 0) return 0;
  return Math.round(val * 100);
}

export function QuickTripForm({
  settings,
  editingTrip,
  onSubmit,
  onCancel,
  submitLabel,
}: QuickTripFormProps) {
  const [type, setType] = useState<TripType>(editingTrip?.type ?? 'entrega');
  const [platform, setPlatform] = useState<string>(editingTrip?.platform ?? 'iFood');
  const [title, setTitle] = useState<string>(editingTrip?.title ?? '');
  const [tripDate, setTripDate] = useState<string>(editingTrip?.tripDate ?? getTodayIsoLocal());
  const [grossInput, setGrossInput] = useState<string>(
    editingTrip ? centsToInput(editingTrip.grossAmountCents) : '',
  );
  const [distanceInput, setDistanceInput] = useState<string>(
    editingTrip ? String(editingTrip.distanceKm) : '',
  );
  const [activeMinInput, setActiveMinInput] = useState<string>(
    editingTrip ? String(editingTrip.activeMinutes) : '120',
  );
  const [idleMinInput, setIdleMinInput] = useState<string>(
    editingTrip ? String(editingTrip.idleMinutes) : '20',
  );
  const [tollInput, setTollInput] = useState<string>(
    editingTrip ? centsToInput(editingTrip.tollCostCents) : '0.00',
  );
  const [otherInput, setOtherInput] = useState<string>(
    editingTrip ? centsToInput(editingTrip.otherCostCents) : '0.00',
  );
  const [notes, setNotes] = useState<string>(editingTrip?.notes ?? '');

  const [autoCosts, setAutoCosts] = useState<boolean>(!editingTrip);
  const [manualFuelInput, setManualFuelInput] = useState<string>(
    editingTrip ? centsToInput(editingTrip.fuelCostCents) : '0.00',
  );
  const [manualMaintInput, setManualMaintInput] = useState<string>(
    editingTrip ? centsToInput(editingTrip.maintenanceCostCents) : '0.00',
  );
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const distanceKm = Math.max(0, Number(distanceInput.replace(',', '.')) || 0);
  const estimatedFuelCents = estimateFuelCostCents(distanceKm, settings);
  const estimatedMaintCents = estimateMaintenanceCostCents(distanceKm, settings);

  useEffect(() => {
    if (autoCosts) {
      setManualFuelInput(centsToInput(estimatedFuelCents));
      setManualMaintInput(centsToInput(estimatedMaintCents));
    }
  }, [autoCosts, estimatedFuelCents, estimatedMaintCents]);

  const grossAmountCents = inputToCents(grossInput);
  const activeMinutes = Math.max(0, Math.round(Number(activeMinInput) || 0));
  const idleMinutes = Math.max(0, Math.round(Number(idleMinInput) || 0));
  const fuelCostCents = autoCosts ? estimatedFuelCents : inputToCents(manualFuelInput);
  const maintenanceCostCents = autoCosts ? estimatedMaintCents : inputToCents(manualMaintInput);
  const tollCostCents = inputToCents(tollInput);
  const otherCostCents = inputToCents(otherInput);

  const preview = computeTripMetrics({
    grossAmountCents,
    distanceKm,
    activeMinutes,
    idleMinutes,
    fuelCostCents,
    maintenanceCostCents,
    tollCostCents,
    otherCostCents,
  });

  const handleTypeChange = (nextType: TripType) => {
    setType(nextType);
    const defaults = PLATFORM_PRESETS[nextType];
    if (!defaults.includes(platform)) {
      setPlatform(defaults[0]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (grossAmountCents <= 0) {
      setErrorMsg('Informe o valor bruto recebido.');
      return;
    }

    const finalTitle =
      title.trim() ||
      `${type === 'entrega' ? 'Entregas' : type === 'corrida' ? 'Corridas' : 'Freela'} · ${platform}`;

    setIsSaving(true);
    try {
      await onSubmit({
        type,
        platform: platform.trim() || 'Particular',
        title: finalTitle,
        tripDate,
        grossAmountCents,
        distanceKm,
        activeMinutes,
        idleMinutes,
        fuelCostCents,
        maintenanceCostCents,
        tollCostCents,
        otherCostCents,
        notes: notes.trim() || undefined,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar registro.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200">
              {(['entrega', 'corrida', 'freela'] as TripType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTypeChange(t)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                    type === t
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600">
              <span>Data</span>
              <input
                type="date"
                value={tripDate}
                onChange={(e) => setTripDate(e.target.value)}
                required
                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-slate-600 block">Plataforma / Origem</span>
            <div className="flex flex-wrap gap-1.5">
              {PLATFORM_PRESETS[type].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPlatform(preset)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    platform === preset
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-medium text-slate-600">
                Descrição rápida (opcional)
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={`Ex: Turno Almoço · ${platform}`}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Valor Bruto Recebido (R$) *</span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={grossInput}
                onChange={(e) => setGrossInput(e.target.value)}
                placeholder="145.00"
                className="w-full px-3.5 py-2.5 text-base font-mono tabular-nums font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Distância Rodada (km)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                value={distanceInput}
                onChange={(e) => setDistanceInput(e.target.value)}
                placeholder="48.5"
                className="w-full px-3.5 py-2.5 text-base font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Tempo em Rota (minutos)</span>
              <input
                type="number"
                min="0"
                value={activeMinInput}
                onChange={(e) => setActiveMinInput(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-600">
                Tempo Parado / Espera (minutos)
              </span>
              <input
                type="number"
                min="0"
                value={idleMinInput}
                onChange={(e) => setIdleMinInput(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </label>
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                Custos Operacionais da Corrida
              </span>
              <button
                type="button"
                onClick={() => setAutoCosts(!autoCosts)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
              >
                {autoCosts ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span>
                  {autoCosts
                    ? 'Cálculo automático pelo veículo (editar manual)'
                    : 'Modo manual (voltar ao automático)'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">Combustível (R$)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={autoCosts}
                  value={manualFuelInput}
                  onChange={(e) => setManualFuelInput(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums bg-slate-50 disabled:text-slate-600 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">Manutenção (R$)</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={autoCosts}
                  value={manualMaintInput}
                  onChange={(e) => setManualMaintInput(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums bg-slate-50 disabled:text-slate-600 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">Pedágio / Estac.</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={tollInput}
                  onChange={(e) => setTollInput(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-500">Outros Custos</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={otherInput}
                  onChange={(e) => setOtherInput(e.target.value)}
                  className="w-full px-2.5 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </label>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Observações (opcional)</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Chuva forte, espera longa no restaurante..."
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </label>
        </div>

        <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-semibold text-slate-900">Resultado Líquido em Tempo Real</h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {preview.marginPercent.toFixed(0)}% margem
            </span>
          </div>

          <div>
            <p className="text-xs text-slate-500">Lucro Líquido Real</p>
            <p
              className={`font-mono tabular-nums text-3xl font-bold mt-1 ${
                preview.netProfitCents >= 0 ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {formatCurrency(preview.netProfitCents)}
            </p>
            <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              Bruto {formatCurrency(grossAmountCents)} − Custos {formatCurrency(preview.totalCostCents)}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200">
            <div className="bg-white border border-slate-200 rounded-lg p-3">
              <span className="text-[11px] text-slate-500 block">Lucro Real / Hora</span>
              <span className="font-mono tabular-nums text-lg font-bold text-slate-900">
                {formatCurrency(preview.realHourlyCents)}/h
              </span>
              <span className="text-[11px] text-slate-500 block font-mono tabular-nums mt-0.5">
                {preview.totalMinutes} min totais
              </span>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-3">
              <span className="text-[11px] text-slate-500 block">Lucro Real / Km</span>
              <span className="font-mono tabular-nums text-lg font-bold text-slate-900">
                {formatCurrency(preview.netPerKmCents)}/km
              </span>
              <span className="text-[11px] text-slate-500 block font-mono tabular-nums mt-0.5">
                {distanceKm.toFixed(1)} km rodados
              </span>
            </div>
          </div>

          {idleMinutes > 0 && preview.activeOnlyHourlyCents > preview.realHourlyCents && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-1">
              <p className="font-semibold">Impacto do Tempo Parado ({idleMinutes} min)</p>
              <p className="font-mono tabular-nums">
                Sem espera você faria {formatCurrency(preview.activeOnlyHourlyCents)}/h. Com a
                espera, seu ganho real cai para {formatCurrency(preview.realHourlyCents)}/h.
              </p>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>
                {isSaving
                  ? 'Salvando...'
                  : submitLabel ?? (editingTrip ? 'Salvar Alterações' : 'Registrar Corrida')}
              </span>
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
