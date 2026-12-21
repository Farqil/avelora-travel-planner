import {
  BedDouble,
  Bike,
  Bus,
  Car,
  CircleDot,
  Gift,
  Plane,
  Route,
  Ship,
  Ticket,
  TrainFront,
  Utensils,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ExpenseCategory, TransportMode } from './types';

// one icon per transport mode
export const MODE_ICON: Record<TransportMode, LucideIcon> = {
  PLANE: Plane,
  TRAIN: TrainFront,
  BUS: Bus,
  FERRY: Ship,
  CAR: Car,
  MOTORBIKE: Bike,
  OTHER: Route,
};

// one icon per expense or plan category
export const CATEGORY_ICON: Record<ExpenseCategory, LucideIcon> = {
  TRANSPORT: Route,
  ACCOMMODATION: BedDouble,
  FOOD: Utensils,
  ACTIVITY: Ticket,
  SOUVENIR: Gift,
  OTHER: CircleDot,
};
