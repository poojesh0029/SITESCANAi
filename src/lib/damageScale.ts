import { AlertCircle, AlertTriangle, CheckCircle2, XCircle, type LucideIcon } from 'lucide-react';
import type { DamageClass, DisasterType } from '../types/sitescan';

export interface DamageMeta {
  key: DamageClass;
  label: string;
  shortLabel: string;
  hex: string;
  strokeHex: string;
  textClass: string;
  softBgClass: string;
  weight: number;
  icon: LucideIcon;
  description: string;
}

export const DAMAGE_ORDER: DamageClass[] = [
  'no-damage',
  'minor-damage',
  'major-damage',
  'destroyed',
];

export const DAMAGE_SCALE: Record<DamageClass, DamageMeta> = {
  'no-damage': {
    key: 'no-damage',
    label: 'No Damage',
    shortLabel: 'None',
    hex: '#22C55E',
    strokeHex: '#16A34A',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    softBgClass: 'bg-emerald-500/12',
    weight: 0,
    icon: CheckCircle2,
    description: 'Roofline intact with no visible debris, displacement, or inundation.',
  },
  'minor-damage': {
    key: 'minor-damage',
    label: 'Minor Damage',
    shortLabel: 'Minor',
    hex: '#EAB308',
    strokeHex: '#CA8A04',
    textClass: 'text-amber-700 dark:text-yellow-400',
    softBgClass: 'bg-yellow-500/14',
    weight: 1,
    icon: AlertCircle,
    description: 'Localized surface debris, light soot, or shallow water adjacent to footprint.',
  },
  'major-damage': {
    key: 'major-damage',
    label: 'Major Damage',
    shortLabel: 'Major',
    hex: '#FF9F43',
    strokeHex: '#EA7A1E',
    textClass: 'text-orange-700 dark:text-[#FF9F43]',
    softBgClass: 'bg-[#FF9F43]/15',
    weight: 3,
    icon: AlertTriangle,
    description: 'Partial roof loss, heavy debris accumulation, or deep flood inundation.',
  },
  destroyed: {
    key: 'destroyed',
    label: 'Destroyed',
    shortLabel: 'Destroyed',
    hex: '#EF4444',
    strokeHex: '#DC2626',
    textClass: 'text-red-700 dark:text-red-400',
    softBgClass: 'bg-red-500/14',
    weight: 6,
    icon: XCircle,
    description: 'Total structural collapse, burned foundation, or swept-away footprint.',
  },
};

export const DISASTER_LABELS: Record<DisasterType, string> = {
  flood: 'Flooding',
  earthquake: 'Earthquake',
  wildfire: 'Wildfire',
  hurricane: 'Hurricane / Wind',
  other: 'Multi-Hazard',
};
