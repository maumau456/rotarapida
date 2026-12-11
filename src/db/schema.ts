import { relations } from 'drizzle-orm';
import { integer, pgTable, real, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const vehicleSettings = pgTable('vehicle_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  vehicleType: text('vehicle_type').notNull().default('moto'),
  fuelPriceCents: integer('fuel_price_cents').notNull().default(615),
  fuelEfficiencyKmPerL: real('fuel_efficiency_km_per_l').notNull().default(35),
  maintenancePerKmCents: integer('maintenance_per_km_cents').notNull().default(18),
  dailyGoalCents: integer('daily_goal_cents').notNull().default(18000),
  targetHourlyCents: integer('target_hourly_cents').notNull().default(3000),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const trips = pgTable('trips', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(), // 'entrega' | 'corrida' | 'freela'
  platform: text('platform').notNull(), // 'iFood' | 'Uber' | '99' | 'Lalamove' | 'Loggi' | 'Particular'
  title: text('title').notNull(),
  tripDate: text('trip_date').notNull(), // YYYY-MM-DD
  grossAmountCents: integer('gross_amount_cents').notNull(),
  distanceKm: real('distance_km').notNull().default(0),
  activeMinutes: integer('active_minutes').notNull().default(0),
  idleMinutes: integer('idle_minutes').notNull().default(0),
  fuelCostCents: integer('fuel_cost_cents').notNull().default(0),
  maintenanceCostCents: integer('maintenance_cost_cents').notNull().default(0),
  tollCostCents: integer('toll_cost_cents').notNull().default(0),
  otherCostCents: integer('other_cost_cents').notNull().default(0),
  netProfitCents: integer('net_profit_cents').notNull().default(0),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  settings: one(vehicleSettings, {
    fields: [users.id],
    references: [vehicleSettings.userId],
  }),
  trips: many(trips),
}));

export const vehicleSettingsRelations = relations(vehicleSettings, ({ one }) => ({
  user: one(users, {
    fields: [vehicleSettings.userId],
    references: [users.id],
  }),
}));

export const tripsRelations = relations(trips, ({ one }) => ({
  user: one(users, {
    fields: [trips.userId],
    references: [users.id],
  }),
}));
