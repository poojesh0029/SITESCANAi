export const PRIORITY_FORMULA_TEXT =
  'Zone Score = (0 × No Damage + 1 × Minor + 3 × Major + 6 × Destroyed) × (0.70 + 0.30 × AvgConfidence)';

export const PRIORITY_NORMALIZATION_TEXT =
  'Normalized Score = round( (Zone Score / Max Zone Score) × 100 )';

export const PRIORITY_TIERS = [
  {
    tier: 'Critical',
    range: '70 – 100',
    guidance: 'Immediate field verification and search-and-rescue staging candidate.',
    color: '#EF4444',
  },
  {
    tier: 'Elevated',
    range: '40 – 69',
    guidance: 'Secondary engineering inspection and shelter-needs assessment.',
    color: '#FF9F43',
  },
  {
    tier: 'Monitor',
    range: '1 – 39',
    guidance: 'Targeted spot checks for low-confidence or minor-damage structures.',
    color: '#EAB308',
  },
  {
    tier: 'Baseline',
    range: '0',
    guidance: 'No severe damage flagged in automated or demo scan.',
    color: '#22C55E',
  },
] as const;
