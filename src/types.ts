export type TripType = 'entrega' | 'corrida' | 'freela';

export type VehicleType = 'moto' | 'carro' | 'bike' | 'van';

export interface VehicleSettings {
  id: number;
  userId: number;
  vehicleType: VehicleType;
  fuelPriceCents: number;
  fuelEfficiencyKmPerL: number;
  maintenancePerKmCents: number;
  dailyGoalCents: number;
  targetHourlyCents: number;
  updatedAt?: string | null;
}

export interface Trip {
  id: number;
  userId: number;
  type: TripType;
  platform: string;
  title: string;
  tripDate: string; // YYYY-MM-DD
  grossAmountCents: number;
  distanceKm: number;
  activeMinutes: number;
  idleMinutes: number;
  fuelCostCents: number;
  maintenanceCostCents: number;
  tollCostCents: number;
  otherCostCents: number;
  netProfitCents: number;
  notes?: string | null;
  createdAt?: string | null;
}

export interface TripInput {
  type: TripType;
  platform: string;
  title: string;
  tripDate: string;
  grossAmountCents: number;
  distanceKm: number;
  activeMinutes: number;
  idleMinutes: number;
  fuelCostCents: number;
  maintenanceCostCents: number;
  tollCostCents: number;
  otherCostCents: number;
  notes?: string;
}

export interface VehicleSettingsInput {
  vehicleType: VehicleType;
  fuelPriceCents: number;
  fuelEfficiencyKmPerL: number;
  maintenancePerKmCents: number;
  dailyGoalCents: number;
  targetHourlyCents: number;
}
