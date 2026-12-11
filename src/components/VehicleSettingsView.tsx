import { useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import type { VehicleSettings, VehicleSettingsInput, VehicleType } from '../types.ts';
import { formatCurrency } from '../utils/finance.ts';

interface VehicleSettingsViewProps {
  settings: VehicleSettings;
  onSave: (input: VehicleSettingsInput) => Promise<void>;
}

const VEHICLE_DEFAULTS: Record<
  VehicleType,
  { label: string; fuelPrice: string; kmPerL: string; maintPerKm: string }
> = {
  moto: { label: 'Moto', fuelPrice: '6.15', kmPerL: '35', maintPerKm: '0.18' },
  carro: { label: 'Carro', fuelPrice: '6.15', kmPerL: '10.5', maintPerKm: '0.38' },
  bike: { label: 'Bike / Elétrica', fuelPrice: '0.00', kmPerL: '100', maintPerKm: '0.06' },
  van: { label: 'Utilitário / Van', fuelPrice: '6.10', kmPerL: '8.5', maintPerKm: '0.52' },
};

export function VehicleSettingsView({ settings, onSave }: VehicleSettingsViewProps) {
  const [vehicleType, setVehicleType] = useState<VehicleType>(settings.vehicleType);
  const [fuelPrice, setFuelPrice] = useState((settings.fuelPriceCents / 100).toFixed(2));
  const [kmPerL, setKmPerL] = useState(String(settings.fuelEfficiencyKmPerL));
  const [maintPerKm, setMaintPerKm] = useState((settings.maintenancePerKmCents / 100).toFixed(2));
  const [dailyGoal, setDailyGoal] = useState((settings.dailyGoalCents / 100).toFixed(2));
  const [targetHourly, setTargetHourly] = useState((settings.targetHourlyCents / 100).toFixed(2));
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const applyPreset = (type: VehicleType) => {
    setVehicleType(type);
    const preset = VEHICLE_DEFAULTS[type];
    setFuelPrice(preset.fuelPrice);
    setKmPerL(preset.kmPerL);
    setMaintPerKm(preset.maintPerKm);
  };

  const toCents = (val: string) => {
    const n = Number(val.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
  };

  const fuelPerKmCents =
    Number(kmPerL) > 0 ? Math.round(toCents(fuelPrice) / Number(kmPerL)) : 0;
  const maintCents = toCents(maintPerKm);
  const totalCostPerKmCents = fuelPerKmCents + maintCents;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedNotice(false);
    setSaving(true);

    try {
      await onSave({
        vehicleType,
        fuelPriceCents: toCents(fuelPrice),
        fuelEfficiencyKmPerL: Math.max(1, Number(kmPerL.replace(',', '.')) || 1),
        maintenancePerKmCents: maintCents,
        dailyGoalCents: Math.max(100, toCents(dailyGoal)),
        targetHourlyCents: Math.max(100, toCents(targetHourly)),
      });
      setSavedNotice(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar parâmetros.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="max-w-3xl space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Perfil do Veículo e Metas Financeiras
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Estes parâmetros calculam automaticamente o combustível e a reserva de manutenção de
            cada corrida registrada.
          </p>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-700 block">
            Tipo de Veículo (carregar referência padrão)
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(Object.keys(VEHICLE_DEFAULTS) as VehicleType[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className={`px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  vehicleType === key
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                {VEHICLE_DEFAULTS[key].label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Preço Combustível (R$/L)</span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={fuelPrice}
              onChange={(e) => setFuelPrice(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Consumo Médio (km/L)</span>
            <input
              type="number"
              step="0.1"
              min="1"
              value={kmPerL}
              onChange={(e) => setKmPerL(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Manutenção / Km (R$)</span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={maintPerKm}
              onChange={(e) => setMaintPerKm(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">Meta Diária Líquida (R$)</span>
            <input
              type="number"
              step="1"
              min="1"
              value={dailyGoal}
              onChange={(e) => setDailyGoal(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700">
              Meta de Ganho Real por Hora (R$/h)
            </span>
            <input
              type="number"
              step="1"
              min="1"
              value={targetHourly}
              onChange={(e) => setTargetHourly(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </label>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-600">
            Custo operacional base estimado por quilômetro rodado:
            <div className="font-mono tabular-nums text-slate-500 mt-0.5">
              Combustível {formatCurrency(fuelPerKmCents)}/km + Manutenção{' '}
              {formatCurrency(maintCents)}/km
            </div>
          </div>
          <div className="font-mono tabular-nums text-xl font-bold text-slate-900">
            {formatCurrency(totalCostPerKmCents)}/km
          </div>
        </div>

        {errorMsg && (
          <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        {savedNotice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
            Parâmetros atualizados e aplicados ao cálculo automático.
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Salvando...' : 'Salvar Parâmetros'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
