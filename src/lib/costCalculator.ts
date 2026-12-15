import type { FuelType, TollCharge } from "./types";

export interface CostInput {
  distanceKm: number;
  /** km/L สำหรับน้ำมัน หรือ km/kWh สำหรับ EV */
  efficiency: number;
  fuelType: FuelType;
  /** บาท/ลิตร หรือ บาท/kWh */
  unitPrice: number;
  tolls: TollCharge[];
  passengers: number;
  roundTrip: boolean;
}

export interface CostResult {
  distanceKm: number;
  energyUsed: number; // ลิตร หรือ kWh
  energyUnit: "L" | "kWh";
  fuelCost: number;
  tollCost: number;
  total: number;
  perPerson: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Fuel Cost  = (Distance / Efficiency) × Unit Price
 * Total      = Fuel Cost + Tolls   (×2 ถ้าไป–กลับ)
 * Per Person = Total / Passengers
 */
export function calculateCost(input: CostInput): CostResult {
  const { distanceKm, efficiency, unitPrice, tolls, passengers, roundTrip, fuelType } = input;
  if (efficiency <= 0) throw new Error("อัตราสิ้นเปลืองต้องมากกว่า 0");
  if (passengers < 1) throw new Error("จำนวนผู้โดยสารต้องมีอย่างน้อย 1 คน");

  const factor = roundTrip ? 2 : 1;
  const km = distanceKm * factor;
  const energyUsed = km / efficiency;
  const fuelCost = energyUsed * unitPrice;
  const tollCost = tolls.reduce((s, t) => s + t.amount, 0) * factor;
  const total = fuelCost + tollCost;

  return {
    distanceKm: round2(km),
    energyUsed: round2(energyUsed),
    energyUnit: fuelType === "EV" ? "kWh" : "L",
    fuelCost: round2(fuelCost),
    tollCost: round2(tollCost),
    total: round2(total),
    perPerson: round2(total / passengers),
  };
}
