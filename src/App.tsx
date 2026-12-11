import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Clock,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Plus,
  PlusCircle,
  Settings,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import type { Trip, TripInput, VehicleSettings, VehicleSettingsInput } from './types.ts';
import {
  aggregateSummary,
  buildDailySeries,
  buildPlatformBreakdown,
  computeTripMetrics,
  formatCurrency,
  formatDateShort,
  formatKm,
  formatMinutes,
  getCurrentMonthIso,
  getTodayIsoLocal,
} from './utils/finance.ts';
import { LoginScreen } from './components/LoginScreen.tsx';
import { QuickTripForm } from './components/QuickTripForm.tsx';
import { CostBreakdownCard, DailyProfitChart } from './components/DashboardCharts.tsx';
import { TripLedgerView } from './components/TripLedgerView.tsx';
import { MonthlyReportView } from './components/MonthlyReportView.tsx';
import { VehicleSettingsView } from './components/VehicleSettingsView.tsx';

type NavTab = 'dashboard' | 'quick' | 'ledger' | 'reports' | 'settings';
type PeriodFilter = 'hoje' | '7d' | 'mes' | 'tudo';

const DEFAULT_SETTINGS: VehicleSettings = {
  id: 0,
  userId: 0,
  vehicleType: 'moto',
  fuelPriceCents: 615,
  fuelEfficiencyKmPerL: 35,
  maintenancePerKmCents: 18,
  dailyGoalCents: 18000,
  targetHourlyCents: 3000,
};

const TAB_LABELS: Record<NavTab, string> = {
  dashboard: 'Painel Geral',
  quick: 'Registro Rápido',
  ledger: 'Histórico de Corridas',
  reports: 'Relatórios Mensais',
  settings: 'Veículo e Custos',
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('mes');
  const [settings, setSettings] = useState<VehicleSettings>(DEFAULT_SETTINGS);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const res = await authFetch('/api/bootstrap');
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? 'Erro ao carregar dados do servidor.');
      }
      const data = (await res.json()) as {
        settings: VehicleSettings;
        trips: Trip[];
      };
      setSettings(data.settings);
      setTrips(data.trips);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Não foi possível carregar suas corridas.',
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadWorkspace();
      } else {
        setTrips([]);
        setSettings(DEFAULT_SETTINGS);
      }
    });
    return () => unsub();
  }, [loadWorkspace]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Falha ao autenticar com o Google. Tente novamente.',
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSaveTrip = async (input: TripInput) => {
    if (editingTrip) {
      const res = await authFetch(`/api/trips/${editingTrip.id}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      });
      const body = (await res.json()) as { trip?: Trip; error?: string };
      if (!res.ok || !body.trip) {
        throw new Error(body.error ?? 'Erro ao atualizar corrida.');
      }
      setTrips((prev) => prev.map((t) => (t.id === body.trip!.id ? body.trip! : t)));
      setEditingTrip(null);
      setModalOpen(false);
    } else {
      const res = await authFetch('/api/trips', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      const body = (await res.json()) as { trip?: Trip; error?: string };
      if (!res.ok || !body.trip) {
        throw new Error(body.error ?? 'Erro ao registrar corrida.');
      }
      setTrips((prev) => [body.trip!, ...prev]);
      setModalOpen(false);
      if (activeTab === 'quick') {
        setActiveTab('dashboard');
      }
    }
  };

  const handleDeleteTrip = async (tripId: number) => {
    const res = await authFetch(`/api/trips/${tripId}`, { method: 'DELETE' });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setDataError(body.error ?? 'Erro ao excluir registro.');
      return;
    }
    setTrips((prev) => prev.filter((t) => t.id !== tripId));
  };

  const handleSaveSettings = async (input: VehicleSettingsInput) => {
    const res = await authFetch('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    const body = (await res.json()) as { settings?: VehicleSettings; error?: string };
    if (!res.ok || !body.settings) {
      throw new Error(body.error ?? 'Erro ao salvar parâmetros.');
    }
    setSettings(body.settings);
  };

  const handleSeedSamples = async () => {
    setSeeding(true);
    setDataError(null);
    try {
      const res = await authFetch('/api/trips/seed', {
        method: 'POST',
        body: JSON.stringify({ todayIso: getTodayIsoLocal() }),
      });
      const body = (await res.json()) as { trips?: Trip[]; error?: string };
      if (!res.ok) {
        throw new Error(body.error ?? 'Erro ao carregar dados de exemplo.');
      }
      if (body.trips && body.trips.length > 0) {
        setTrips(body.trips);
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Erro ao gerar exemplos.');
    } finally {
      setSeeding(false);
    }
  };

  const todayIso = getTodayIsoLocal();
  const currentMonthIso = getCurrentMonthIso();

  const todayTrips = useMemo(
    () => trips.filter((t) => t.tripDate === todayIso),
    [trips, todayIso],
  );
  const todaySummary = useMemo(() => aggregateSummary(todayTrips), [todayTrips]);

  const periodTrips = useMemo(() => {
    if (periodFilter === 'tudo') return trips;
    if (periodFilter === 'hoje') return todayTrips;
    if (periodFilter === 'mes') return trips.filter((t) => t.tripDate.startsWith(currentMonthIso));

    const cutoff = new Date(`${todayIso}T00:00:00`);
    cutoff.setDate(cutoff.getDate() - 6);
    const cutoffIso = cutoff.toISOString().slice(0, 10);
    return trips.filter((t) => t.tripDate >= cutoffIso);
  }, [trips, todayTrips, periodFilter, todayIso, currentMonthIso]);

  const periodSummary = useMemo(() => aggregateSummary(periodTrips), [periodTrips]);
  const dailySeries = useMemo(() => buildDailySeries(periodTrips, 14), [periodTrips]);
  const platformRows = useMemo(() => buildPlatformBreakdown(periodTrips), [periodTrips]);

  const goalProgressPct = Math.min(
    100,
    Math.max(0, (todaySummary.netProfitCents / Math.max(1, settings.dailyGoalCents)) * 100),
  );
  const goalRemainingCents = Math.max(0, settings.dailyGoalCents - todaySummary.netProfitCents);
  const goalReached = todaySummary.netProfitCents >= settings.dailyGoalCents;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">Carregando RotaRápida...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginScreen
        onSignIn={handleSignIn}
        authError={authError}
        isSigningIn={isSigningIn}
      />
    );
  }

  const navItems: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Painel Geral', icon: LayoutDashboard },
    { id: 'quick', label: 'Registro Rápido', icon: PlusCircle },
    { id: 'ledger', label: 'Histórico', icon: ListOrdered },
    { id: 'reports', label: 'Relatórios Mensais', icon: BarChart3 },
    { id: 'settings', label: 'Veículo e Custos', icon: Settings },
  ];

  const openNewModal = () => {
    setEditingTrip(null);
    setModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200 shrink-0">
        <div className="px-6 py-5 border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            RotaRápida
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-emerald-50 text-emerald-800 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-700' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-slate-900 truncate">
              {user.displayName ?? 'Motorista'}
            </p>
            <p className="text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void logOut()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair da conta</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="lg:hidden font-display font-bold text-slate-900 whitespace-nowrap">
              RotaRápida
            </span>
            <span className="lg:hidden text-slate-300">/</span>
            <span className="hidden lg:inline text-slate-500">RotaRápida</span>
            <span className="hidden lg:inline text-slate-300">/</span>
            <h1 className="font-display font-semibold text-slate-900 truncate">
              {TAB_LABELS[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nova Corrida</span>
            </button>
          </div>
        </header>

        <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-emerald-50 text-emerald-800 font-semibold' : 'text-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {dataError && (
            <div
              role="alert"
              className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex items-center justify-between gap-4"
            >
              <span>{dataError}</span>
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                className="text-xs font-semibold underline shrink-0 cursor-pointer"
              >
                Tentar novamente
              </button>
            </div>
          )}

          {loadingData ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <div className="space-y-6">
                  {trips.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12 text-center space-y-4">
                      <h2 className="font-display text-xl font-bold text-slate-900">
                        Comece registrando sua primeira corrida ou entrega
                      </h2>
                      <p className="text-sm text-slate-600 max-w-lg mx-auto">
                        Informe o valor bruto, a distância e o tempo parado. O RotaRápida calcula o
                        combustível, o desgaste por km e mostra quanto você realmente ganhou por hora.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={openNewModal}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Registrar Primeira Corrida</span>
                        </button>
                        <button
                          type="button"
                          disabled={seeding}
                          onClick={() => void handleSeedSamples()}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Sparkles className="w-4 h-4 text-emerald-700" />
                          <span>
                            {seeding ? 'Carregando exemplos...' : 'Carregar Dados de Exemplo (10)'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-lg self-start">
                          {(
                            [
                              { id: 'hoje', label: 'Hoje' },
                              { id: '7d', label: 'Últimos 7 dias' },
                              { id: 'mes', label: 'Este mês' },
                              { id: 'tudo', label: 'Todo período' },
                            ] as { id: PeriodFilter; label: string }[]
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setPeriodFilter(tab.id)}
                              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                periodFilter === tab.id
                                  ? 'bg-slate-900 text-white'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>

                        <span className="text-xs text-slate-500 font-mono tabular-nums">
                          {periodSummary.tripCount}{' '}
                          {periodSummary.tripCount === 1 ? 'registro' : 'registros'} ·{' '}
                          {formatKm(periodSummary.distanceKm)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
                          <span className="text-xs font-medium text-slate-500">
                            Lucro Líquido Real
                          </span>
                          <p
                            className={`font-mono tabular-nums text-2xl font-bold ${
                              periodSummary.netProfitCents >= 0
                                ? 'text-emerald-700'
                                : 'text-red-600'
                            }`}
                          >
                            {formatCurrency(periodSummary.netProfitCents)}
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            Bruto {formatCurrency(periodSummary.grossCents)} − Custos{' '}
                            {formatCurrency(periodSummary.totalCostCents)}
                          </p>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
                          <span className="text-xs font-medium text-slate-500">
                            Lucro Real por Hora
                          </span>
                          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                            {formatCurrency(periodSummary.realHourlyCents)}/h
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            {periodSummary.realHourlyCents >= settings.targetHourlyCents
                              ? `Acima da meta (${formatCurrency(settings.targetHourlyCents)}/h)`
                              : `Meta: ${formatCurrency(settings.targetHourlyCents)}/h`}
                          </p>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
                          <span className="text-xs font-medium text-slate-500">
                            Lucro Real por Km
                          </span>
                          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                            {formatCurrency(periodSummary.netPerKmCents)}/km
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            Margem líquida de {periodSummary.marginPercent.toFixed(1)}%
                          </p>
                        </div>

                        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                            <span>Tempo Parado / Espera</span>
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                          </div>
                          <p className="font-mono tabular-nums text-2xl font-bold text-amber-700">
                            {formatMinutes(periodSummary.idleMinutes)}
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            Sem espera seria {formatCurrency(periodSummary.activeOnlyHourlyCents)}/h
                          </p>
                        </div>
                      </div>

                      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <Target className="w-4 h-4 text-emerald-700" />
                            <h2 className="text-sm font-semibold text-slate-900">
                              Meta Líquida de Hoje ({formatDateShort(todayIso)})
                            </h2>
                          </div>
                          <div className="text-xs font-mono tabular-nums">
                            <span className="font-bold text-slate-900">
                              {formatCurrency(todaySummary.netProfitCents)}
                            </span>
                            <span className="text-slate-500">
                              {' '}
                              / {formatCurrency(settings.dailyGoalCents)} (
                              {goalProgressPct.toFixed(0)}%)
                            </span>
                          </div>
                        </div>

                        <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${goalProgressPct}%` }}
                            className={`h-full transition-all duration-300 ${
                              goalReached ? 'bg-emerald-600' : 'bg-amber-500'
                            }`}
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                          <span>
                            {goalReached
                              ? 'Meta diária líquida atingida.'
                              : `Faltam ${formatCurrency(goalRemainingCents)} líquidos para bater a meta do dia.`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveTab('settings')}
                            className="text-emerald-700 hover:text-emerald-800 font-medium cursor-pointer"
                          >
                            Ajustar meta e veículo
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                          <h2 className="font-display text-sm font-bold text-slate-900">
                            Bruto vs. Lucro Líquido Real por Dia
                          </h2>
                          <DailyProfitChart series={dailySeries} />
                        </div>

                        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                          <h2 className="font-display text-sm font-bold text-slate-900">
                            Composição de Custos
                          </h2>
                          <CostBreakdownCard summary={periodSummary} />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
                          <div className="px-5 py-4 border-b border-slate-200">
                            <h2 className="font-display text-sm font-bold text-slate-900">
                              Desempenho por Plataforma
                            </h2>
                          </div>
                          <div className="divide-y divide-slate-100">
                            {platformRows.map((row) => (
                              <div
                                key={row.platform}
                                className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs"
                              >
                                <div>
                                  <p className="font-semibold text-slate-900">{row.platform}</p>
                                  <p className="text-slate-500 mt-0.5 font-mono tabular-nums">
                                    {row.tripCount} {row.tripCount === 1 ? 'turno' : 'turnos'} ·{' '}
                                    {formatKm(row.distanceKm)}
                                  </p>
                                </div>
                                <div className="text-right font-mono tabular-nums">
                                  <p className="font-bold text-emerald-700">
                                    {formatCurrency(row.netProfitCents)}
                                  </p>
                                  <p className="text-slate-500">
                                    {formatCurrency(row.realHourlyCents)}/h real
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                            <h2 className="font-display text-sm font-bold text-slate-900">
                              Últimos Registros
                            </h2>
                            <button
                              type="button"
                              onClick={() => setActiveTab('ledger')}
                              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                            >
                              Ver histórico completo
                            </button>
                          </div>
                          <div className="divide-y divide-slate-100">
                            {trips.slice(0, 5).map((trip) => {
                              const m = computeTripMetrics(trip);
                              return (
                                <div
                                  key={trip.id}
                                  className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs hover:bg-slate-50/70"
                                >
                                  <div className="min-w-0">
                                    <p className="font-semibold text-slate-900 truncate">
                                      {trip.title}
                                    </p>
                                    <p className="text-slate-500 mt-0.5">
                                      {formatDateShort(trip.tripDate)} · {trip.platform} ·{' '}
                                      {formatKm(trip.distanceKm)} · {formatMinutes(trip.idleMinutes)}{' '}
                                      parado
                                    </p>
                                  </div>
                                  <div className="text-right font-mono tabular-nums shrink-0">
                                    <p
                                      className={`font-bold ${
                                        m.netProfitCents >= 0 ? 'text-emerald-700' : 'text-red-600'
                                      }`}
                                    >
                                      {formatCurrency(m.netProfitCents)}
                                    </p>
                                    <p className="text-slate-500">
                                      {formatCurrency(m.realHourlyCents)}/h
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'quick' && (
                <div className="bg-white border border-slate-200 rounded-xl p-6">
                  <div className="mb-6">
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      Registro Rápido de Corrida, Entrega ou Freela
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Combustível e manutenção são calculados automaticamente pelo seu perfil de
                      veículo ({settings.vehicleType}).
                    </p>
                  </div>
                  <QuickTripForm settings={settings} onSubmit={handleSaveTrip} />
                </div>
              )}

              {activeTab === 'ledger' && (
                <TripLedgerView
                  trips={trips}
                  onEdit={(trip) => {
                    setEditingTrip(trip);
                    setModalOpen(true);
                  }}
                  onDelete={handleDeleteTrip}
                  onCreateNew={openNewModal}
                />
              )}

              {activeTab === 'reports' && (
                <MonthlyReportView trips={trips} settings={settings} />
              )}

              {activeTab === 'settings' && (
                <VehicleSettingsView settings={settings} onSave={handleSaveSettings} />
              )}
            </>
          )}
        </main>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-trip-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 id="modal-trip-title" className="font-display text-lg font-bold text-slate-900">
                  {editingTrip ? 'Editar Registro' : 'Nova Corrida / Entrega / Freela'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Calcule o lucro líquido real descontando custos e tempo parado.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingTrip(null);
                }}
                aria-label="Fechar janela"
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <QuickTripForm
              settings={settings}
              editingTrip={editingTrip}
              onSubmit={handleSaveTrip}
              onCancel={() => {
                setModalOpen(false);
                setEditingTrip(null);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
