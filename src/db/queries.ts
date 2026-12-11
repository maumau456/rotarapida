import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { trips, users, vehicleSettings } from './schema.ts';
import type { TripInput, VehicleSettingsInput } from '../types.ts';

export async function getOrCreateUser(uid: string, email: string, displayName?: string | null) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Não foi possível carregar os dados do usuário.', { cause: error });
  }
}

export async function getOrCreateVehicleSettings(userId: number) {
  try {
    const existing = await db
      .select()
      .from(vehicleSettings)
      .where(eq(vehicleSettings.userId, userId))
      .limit(1);

    if (existing.length > 0) {
      return existing[0];
    }

    const inserted = await db
      .insert(vehicleSettings)
      .values({
        userId,
        vehicleType: 'moto',
        fuelPriceCents: 615,
        fuelEfficiencyKmPerL: 35,
        maintenancePerKmCents: 18,
        dailyGoalCents: 18000,
        targetHourlyCents: 3000,
      })
      .onConflictDoNothing({ target: vehicleSettings.userId })
      .returning();

    if (inserted.length > 0) {
      return inserted[0];
    }

    const fallback = await db
      .select()
      .from(vehicleSettings)
      .where(eq(vehicleSettings.userId, userId))
      .limit(1);
    return fallback[0];
  } catch (error) {
    console.error('Database settings query failed:', error);
    throw new Error('Não foi possível carregar as configurações do veículo.', { cause: error });
  }
}

export async function updateVehicleSettings(userId: number, input: VehicleSettingsInput) {
  try {
    const updated = await db
      .insert(vehicleSettings)
      .values({
        userId,
        vehicleType: input.vehicleType,
        fuelPriceCents: input.fuelPriceCents,
        fuelEfficiencyKmPerL: input.fuelEfficiencyKmPerL,
        maintenancePerKmCents: input.maintenancePerKmCents,
        dailyGoalCents: input.dailyGoalCents,
        targetHourlyCents: input.targetHourlyCents,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: vehicleSettings.userId,
        set: {
          vehicleType: input.vehicleType,
          fuelPriceCents: input.fuelPriceCents,
          fuelEfficiencyKmPerL: input.fuelEfficiencyKmPerL,
          maintenancePerKmCents: input.maintenancePerKmCents,
          dailyGoalCents: input.dailyGoalCents,
          targetHourlyCents: input.targetHourlyCents,
          updatedAt: new Date(),
        },
      })
      .returning();

    return updated[0];
  } catch (error) {
    console.error('Database settings update failed:', error);
    throw new Error('Não foi possível atualizar as configurações do veículo.', { cause: error });
  }
}

export async function listTripsForUser(userId: number) {
  try {
    return await db
      .select()
      .from(trips)
      .where(eq(trips.userId, userId))
      .orderBy(desc(trips.tripDate), desc(trips.id));
  } catch (error) {
    console.error('Database trips list failed:', error);
    throw new Error('Não foi possível listar as corridas registradas.', { cause: error });
  }
}

export async function createTrip(userId: number, input: TripInput) {
  try {
    const totalCosts =
      input.fuelCostCents +
      input.maintenanceCostCents +
      input.tollCostCents +
      input.otherCostCents;
    const netProfitCents = input.grossAmountCents - totalCosts;

    const result = await db
      .insert(trips)
      .values({
        userId,
        type: input.type,
        platform: input.platform,
        title: input.title,
        tripDate: input.tripDate,
        grossAmountCents: input.grossAmountCents,
        distanceKm: input.distanceKm,
        activeMinutes: input.activeMinutes,
        idleMinutes: input.idleMinutes,
        fuelCostCents: input.fuelCostCents,
        maintenanceCostCents: input.maintenanceCostCents,
        tollCostCents: input.tollCostCents,
        otherCostCents: input.otherCostCents,
        netProfitCents,
        notes: input.notes ?? null,
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database trip insert failed:', error);
    throw new Error('Não foi possível salvar a corrida.', { cause: error });
  }
}

export async function updateTrip(userId: number, tripId: number, input: TripInput) {
  try {
    const totalCosts =
      input.fuelCostCents +
      input.maintenanceCostCents +
      input.tollCostCents +
      input.otherCostCents;
    const netProfitCents = input.grossAmountCents - totalCosts;

    const result = await db
      .update(trips)
      .set({
        type: input.type,
        platform: input.platform,
        title: input.title,
        tripDate: input.tripDate,
        grossAmountCents: input.grossAmountCents,
        distanceKm: input.distanceKm,
        activeMinutes: input.activeMinutes,
        idleMinutes: input.idleMinutes,
        fuelCostCents: input.fuelCostCents,
        maintenanceCostCents: input.maintenanceCostCents,
        tollCostCents: input.tollCostCents,
        otherCostCents: input.otherCostCents,
        netProfitCents,
        notes: input.notes ?? null,
      })
      .where(and(eq(trips.id, tripId), eq(trips.userId, userId)))
      .returning();

    return result[0] ?? null;
  } catch (error) {
    console.error('Database trip update failed:', error);
    throw new Error('Não foi possível atualizar a corrida.', { cause: error });
  }
}

export async function deleteTrip(userId: number, tripId: number) {
  try {
    const result = await db
      .delete(trips)
      .where(and(eq(trips.id, tripId), eq(trips.userId, userId)))
      .returning();
    return result[0] ?? null;
  } catch (error) {
    console.error('Database trip delete failed:', error);
    throw new Error('Não foi possível excluir a corrida.', { cause: error });
  }
}

export async function seedSampleTripsForUser(userId: number, inputs: TripInput[]) {
  try {
    const existing = await db
      .select({ id: trips.id })
      .from(trips)
      .where(eq(trips.userId, userId))
      .limit(1);

    if (existing.length > 0) {
      return [];
    }

    const rows = inputs.map((input) => {
      const totalCosts =
        input.fuelCostCents +
        input.maintenanceCostCents +
        input.tollCostCents +
        input.otherCostCents;
      return {
        userId,
        type: input.type,
        platform: input.platform,
        title: input.title,
        tripDate: input.tripDate,
        grossAmountCents: input.grossAmountCents,
        distanceKm: input.distanceKm,
        activeMinutes: input.activeMinutes,
        idleMinutes: input.idleMinutes,
        fuelCostCents: input.fuelCostCents,
        maintenanceCostCents: input.maintenanceCostCents,
        tollCostCents: input.tollCostCents,
        otherCostCents: input.otherCostCents,
        netProfitCents: input.grossAmountCents - totalCosts,
        notes: input.notes ?? null,
      };
    });

    return await db.insert(trips).values(rows).returning();
  } catch (error) {
    console.error('Database seed failed:', error);
    throw new Error('Não foi possível carregar os dados de exemplo.', { cause: error });
  }
}
