import { useState } from 'react';
import { ArrowRight, Calculator, Gauge, ShieldCheck, TrendingUp } from 'lucide-react';
import { formatCurrency } from '../utils/finance.ts';

interface LoginScreenProps {
  onSignIn: () => Promise<void>;
  authError: string | null;
  isSigningIn: boolean;
}

export function LoginScreen({ onSignIn, authError, isSigningIn }: LoginScreenProps) {
  const [sampleGross, setSampleGross] = useState(220);
  const [sampleKm, setSampleKm] = useState(95);
  const [sampleActiveMin, setSampleActiveMin] = useState(240);
  const [sampleIdleMin, setSampleIdleMin] = useState(60);
  const [sampleToll, setSampleToll] = useState(12);

  // Moto padrão: 35 km/L a R$ 6,15 + R$ 0,18/km manutenção
  const fuelCost = (sampleKm / 35) * 6.15;
  const maintCost = sampleKm * 0.18;
  const totalCosts = fuelCost + maintCost + sampleToll;
  const netProfit = sampleGross - totalCosts;
  const totalHours = (sampleActiveMin + sampleIdleMin) / 60;
  const activeHours = sampleActiveMin / 60;
  const realPerHour = totalHours > 0 ? netProfit / totalHours : 0;
  const apparentPerHour = activeHours > 0 ? sampleGross / activeHours : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            RotaRápida
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#simulador" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Simulador de Lucro
            </a>
            <a href="#recursos" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Funcionalidades
            </a>
          </nav>
          <button
            type="button"
            onClick={() => void onSignIn()}
            disabled={isSigningIn}
            className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSigningIn ? 'Conectando...' : 'Entrar com Google'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <p className="text-sm font-medium text-emerald-700">
                Controle Financeiro para Entregadores, Motoristas e Freelancers
              </p>
              <h1
                className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                Descubra seu lucro líquido real por hora e por km rodado.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Valor bruto engana. O RotaRápida desconta automaticamente combustível, reserva de
                manutenção, pedágio e o impacto do tempo parado entre corridas para mostrar quanto
                realmente sobra no seu bolso.
              </p>
            </div>

            <div className="space-y-4">
              {authError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
                >
                  {authError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  disabled={isSigningIn}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{isSigningIn ? 'Abrindo login Google...' : 'Acessar Painel com Google'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Seus registros ficam salvos na nuvem em banco relacional PostgreSQL com metas
                diárias e fechamento mensal.
              </p>
            </div>

            <div id="recursos" className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4 border-t border-slate-200">
              <div className="space-y-1.5">
                <Calculator className="w-4 h-4 text-emerald-600" />
                <h2 className="text-sm font-semibold text-slate-900">Desconto Automático</h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Calcula combustível e desgaste por km a partir do perfil do seu veículo.
                </p>
              </div>
              <div className="space-y-1.5">
                <Gauge className="w-4 h-4 text-emerald-600" />
                <h2 className="text-sm font-semibold text-slate-900">Tempo Parado Real</h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Mede o quanto a espera em fila ou doca reduz o seu ganho real por hora.
                </p>
              </div>
              <div className="space-y-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <h2 className="text-sm font-semibold text-slate-900">Metas e Relatórios</h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Acompanhe a meta do dia, compare apps e exporte o fechamento do mês em CSV.
                </p>
              </div>
            </div>
          </div>

          <section
            id="simulador"
            className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Simulador Rápido de Turno
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Teste como os custos invisíveis afetam uma diária de R$ {sampleGross}
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600">Faturamento bruto (R$)</span>
                <input
                  type="number"
                  min={0}
                  value={sampleGross}
                  onChange={(e) => setSampleGross(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600">Distância rodada (km)</span>
                <input
                  type="number"
                  min={0}
                  value={sampleKm}
                  onChange={(e) => setSampleKm(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600">Tempo em rota (min)</span>
                <input
                  type="number"
                  min={0}
                  value={sampleActiveMin}
                  onChange={(e) => setSampleActiveMin(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-600">Tempo parado (min)</span>
                <input
                  type="number"
                  min={0}
                  value={sampleIdleMin}
                  onChange={(e) => setSampleIdleMin(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                />
              </label>

              <label className="col-span-2 block space-y-1.5">
                <span className="text-xs font-medium text-slate-600">Pedágios / Taxas extras (R$)</span>
                <input
                  type="number"
                  min={0}
                  value={sampleToll}
                  onChange={(e) => setSampleToll(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                />
              </label>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">Lucro Líquido Real</p>
                  <p
                    className={`font-mono tabular-nums text-3xl font-bold mt-0.5 ${
                      netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {formatCurrency(Math.round(netProfit * 100))}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-medium text-slate-500">Lucro Real / Hora</p>
                  <p className="font-mono tabular-nums text-xl font-bold text-slate-900 mt-0.5">
                    {formatCurrency(Math.round(realPerHour * 100))}/h
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                    Aparente bruto: {formatCurrency(Math.round(apparentPerHour * 100))}/h
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 block">Combustível</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    -{formatCurrency(Math.round(fuelCost * 100))}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Manutenção</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    -{formatCurrency(Math.round(maintCost * 100))}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Lucro / km</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {sampleKm > 0 ? formatCurrency(Math.round((netProfit / sampleKm) * 100)) : 'R$ 0,00'}
                  </span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
