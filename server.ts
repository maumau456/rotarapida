import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createTrip,
  deleteTrip,
  getOrCreateUser,
  getOrCreateVehicleSettings,
  listTripsForUser,
  seedSampleTripsForUser,
  updateTrip,
  updateVehicleSettings,
} from './src/db/queries.ts';
import type { TripInput, TripType, VehicleSettingsInput, VehicleType } from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_TRIP_TYPES: TripType[] = ['entrega', 'corrida', 'freela'];
const ALLOWED_VEHICLE_TYPES: VehicleType[] = ['moto', 'carro', 'bike', 'van'];

function toSafeInt(value: unknown, min = 0, max = 10_000_000): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function toSafeFloat(value: unknown, min = 0, max = 100_000): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, Number(num.toFixed(2))));
}

function parseTripInput(body: Record<string, unknown>): TripInput | string {
  const rawType = String(body.type ?? 'entrega');
  if (!ALLOWED_TRIP_TYPES.includes(rawType as TripType)) {
    return 'Tipo de registro inválido.';
  }

  const platform = String(body.platform ?? '').trim().slice(0, 60);
  if (!platform) {
    return 'Informe a plataforma ou cliente.';
  }

  const title = String(body.title ?? '').trim().slice(0, 120);
  if (!title) {
    return 'Informe uma descrição curta para o turno ou corrida.';
  }

  const tripDate = String(body.tripDate ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tripDate)) {
    return 'Data inválida. Use o formato AAAA-MM-DD.';
  }

  const grossAmountCents = toSafeInt(body.grossAmountCents, 0, 50_000_000);
  const distanceKm = toSafeFloat(body.distanceKm, 0, 5000);
  const activeMinutes = toSafeInt(body.activeMinutes, 0, 1440);
  const idleMinutes = toSafeInt(body.idleMinutes, 0, 1440);
  const fuelCostCents = toSafeInt(body.fuelCostCents, 0, 10_000_000);
  const maintenanceCostCents = toSafeInt(body.maintenanceCostCents, 0, 10_000_000);
  const tollCostCents = toSafeInt(body.tollCostCents, 0, 10_000_000);
  const otherCostCents = toSafeInt(body.otherCostCents, 0, 10_000_000);
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';

  return {
    type: rawType as TripType,
    platform,
    title,
    tripDate,
    grossAmountCents,
    distanceKm,
    activeMinutes,
    idleMinutes,
    fuelCostCents,
    maintenanceCostCents,
    tollCostCents,
    otherCostCents,
    notes: notes || undefined,
  };
}

function parseSettingsInput(body: Record<string, unknown>): VehicleSettingsInput | string {
  const rawVehicle = String(body.vehicleType ?? 'moto');
  if (!ALLOWED_VEHICLE_TYPES.includes(rawVehicle as VehicleType)) {
    return 'Tipo de veículo inválido.';
  }

  return {
    vehicleType: rawVehicle as VehicleType,
    fuelPriceCents: toSafeInt(body.fuelPriceCents, 0, 100_000),
    fuelEfficiencyKmPerL: Math.max(1, toSafeFloat(body.fuelEfficiencyKmPerL, 1, 200)),
    maintenancePerKmCents: toSafeInt(body.maintenancePerKmCents, 0, 50_000),
    dailyGoalCents: toSafeInt(body.dailyGoalCents, 100, 10_000_000),
    targetHourlyCents: toSafeInt(body.targetHourlyCents, 100, 1_000_000),
  };
}

function buildSampleTrips(todayIso: string): TripInput[] {
  const baseDate = new Date(`${todayIso}T12:00:00Z`);
  const dayOffset = (offset: number) => {
    const d = new Date(baseDate);
    d.setUTCDate(d.getUTCDate() - offset);
    return d.toISOString().slice(0, 10);
  };

  return [
    {
      type: 'entrega',
      platform: 'iFood',
      title: 'Turno Almoço · Centro & Vila Mariana',
      tripDate: dayOffset(0),
      grossAmountCents: 11850,
      distanceKm: 48.4,
      activeMinutes: 165,
      idleMinutes: 35,
      fuelCostCents: 850,
      maintenanceCostCents: 871,
      tollCostCents: 0,
      otherCostCents: 0,
      notes: '11 entregas concluídas com chuva leve no final do turno.',
    },
    {
      type: 'entrega',
      platform: 'Lalamove',
      title: 'Frete Expresso · Pinheiros -> Mooca',
      tripDate: dayOffset(0),
      grossAmountCents: 8400,
      distanceKm: 26.0,
      activeMinutes: 58,
      idleMinutes: 22,
      fuelCostCents: 457,
      maintenanceCostCents: 468,
      tollCostCents: 0,
      otherCostCents: 350,
      notes: 'Espera de 22 min na doca para retirada do pacote.',
    },
    {
      type: 'corrida',
      platform: 'Uber',
      title: 'Manhã Executiva · Zona Sul',
      tripDate: dayOffset(1),
      grossAmountCents: 21500,
      distanceKm: 112.0,
      activeMinutes: 240,
      idleMinutes: 55,
      fuelCostCents: 1968,
      maintenanceCostCents: 2016,
      tollCostCents: 1240,
      otherCostCents: 0,
      notes: 'Duas corridas para Guarulhos com pedágio na volta.',
    },
    {
      type: 'entrega',
      platform: 'iFood',
      title: 'Turno Jantar · Moema & Brooklin',
      tripDate: dayOffset(1),
      grossAmountCents: 14200,
      distanceKm: 51.2,
      activeMinutes: 185,
      idleMinutes: 25,
      fuelCostCents: 900,
      maintenanceCostCents: 922,
      tollCostCents: 0,
      otherCostCents: 0,
      notes: 'Boa sequência de rotas duplas sem tempo morto.',
    },
    {
      type: 'freela',
      platform: 'Particular',
      title: 'Rota Farmácia · Entregas Fixas',
      tripDate: dayOffset(2),
      grossAmountCents: 16500,
      distanceKm: 42.0,
      activeMinutes: 210,
      idleMinutes: 15,
      fuelCostCents: 738,
      maintenanceCostCents: 756,
      tollCostCents: 0,
      otherCostCents: 0,
      notes: 'Contrato direto por diária + adicional por km.',
    },
    {
      type: 'corrida',
      platform: '99',
      title: 'Pico Fim de Tarde · Paulista',
      tripDate: dayOffset(3),
      grossAmountCents: 17400,
      distanceKm: 79.5,
      activeMinutes: 190,
      idleMinutes: 65,
      fuelCostCents: 1397,
      maintenanceCostCents: 1431,
      tollCostCents: 620,
      otherCostCents: 400,
      notes: 'Trânsito intenso aumentou o tempo parado entre chamadas.',
    },
    {
      type: 'entrega',
      platform: 'Loggi',
      title: 'Pacotes E-commerce · Zona Leste',
      tripDate: dayOffset(4),
      grossAmountCents: 22900,
      distanceKm: 88.0,
      activeMinutes: 270,
      idleMinutes: 30,
      fuelCostCents: 1546,
      maintenanceCostCents: 1584,
      tollCostCents: 0,
      otherCostCents: 0,
      notes: '38 pacotes agrupados em 3 bairros próximos.',
    },
    {
      type: 'entrega',
      platform: 'iFood',
      title: 'Domingo Chuva · Turno Duplo',
      tripDate: dayOffset(5),
      grossAmountCents: 26800,
      distanceKm: 84.0,
      activeMinutes: 310,
      idleMinutes: 40,
      fuelCostCents: 1476,
      maintenanceCostCents: 1512,
      tollCostCents: 0,
      otherCostCents: 900,
      notes: 'Taxa dinâmica alta compensou capa e pausa para café.',
    },
    {
      type: 'freela',
      platform: 'Particular',
      title: 'Entrega Documentos · Cartório & Escritório',
      tripDate: dayOffset(6),
      grossAmountCents: 13000,
      distanceKm: 31.0,
      activeMinutes: 110,
      idleMinutes: 45,
      fuelCostCents: 545,
      maintenanceCostCents: 558,
      tollCostCents: 800,
      otherCostCents: 0,
      notes: 'Estacionamento pago próximo ao fórum.',
    },
    {
      type: 'corrida',
      platform: 'Uber',
      title: 'Madrugada Aeroporto · Congonhas',
      tripDate: dayOffset(8),
      grossAmountCents: 19600,
      distanceKm: 92.4,
      activeMinutes: 175,
      idleMinutes: 50,
      fuelCostCents: 1624,
      maintenanceCostCents: 1663,
      tollCostCents: 1120,
      otherCostCents: 0,
      notes: 'Fluxo rápido sem trânsito, retorno com fila no bolsão.',
    },
  ];
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const displayName = typeof req.user!.name === 'string' ? req.user!.name : null;

      const user = await getOrCreateUser(uid, email, displayName);
      const [settings, userTrips] = await Promise.all([
        getOrCreateVehicleSettings(user.id),
        listTripsForUser(user.id),
      ]);

      res.json({ user, settings, trips: userTrips });
    } catch (error: unknown) {
      console.error('Bootstrap failed:', error);
      const message = error instanceof Error ? error.message : 'Erro interno ao iniciar sessão.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = parseSettingsInput(req.body ?? {});
      if (typeof parsed === 'string') {
        res.status(400).json({ error: parsed });
        return;
      }

      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const settings = await updateVehicleSettings(user.id, parsed);
      res.json({ settings });
    } catch (error: unknown) {
      console.error('Settings update failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao atualizar configurações.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/trips', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = parseTripInput(req.body ?? {});
      if (typeof parsed === 'string') {
        res.status(400).json({ error: parsed });
        return;
      }

      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const trip = await createTrip(user.id, parsed);
      res.status(201).json({ trip });
    } catch (error: unknown) {
      console.error('Trip create failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao registrar corrida.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/trips/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const tripId = Number(req.params.id);
      if (!Number.isInteger(tripId) || tripId <= 0) {
        res.status(400).json({ error: 'ID de corrida inválido.' });
        return;
      }

      const parsed = parseTripInput(req.body ?? {});
      if (typeof parsed === 'string') {
        res.status(400).json({ error: parsed });
        return;
      }

      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const trip = await updateTrip(user.id, tripId, parsed);
      if (!trip) {
        res.status(404).json({ error: 'Corrida não encontrada.' });
        return;
      }

      res.json({ trip });
    } catch (error: unknown) {
      console.error('Trip update failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao atualizar corrida.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/trips/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const tripId = Number(req.params.id);
      if (!Number.isInteger(tripId) || tripId <= 0) {
        res.status(400).json({ error: 'ID de corrida inválido.' });
        return;
      }

      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const deleted = await deleteTrip(user.id, tripId);
      if (!deleted) {
        res.status(404).json({ error: 'Corrida não encontrada.' });
        return;
      }

      res.json({ deletedId: deleted.id });
    } catch (error: unknown) {
      console.error('Trip delete failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao excluir corrida.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/trips/seed', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
      const todayIso =
        typeof req.body?.todayIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.todayIso)
          ? req.body.todayIso
          : new Date().toISOString().slice(0, 10);

      const seeded = await seedSampleTripsForUser(user.id, buildSampleTrips(todayIso));
      res.status(201).json({ trips: seeded });
    } catch (error: unknown) {
      console.error('Seed failed:', error);
      const message = error instanceof Error ? error.message : 'Erro ao carregar dados de exemplo.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`RotaRápida server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
