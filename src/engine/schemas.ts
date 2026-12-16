import { z } from 'zod';

export const SeasonSchema = z.enum(['spring', 'summer', 'autumn', 'winter']);
export const WeatherTypeSchema = z.enum([
  'clear',
  'cloudy',
  'fog',
  'rain',
  'storm',
  'blizzard',
  'heatwave',
]);

export const DisasterTypeSchema = z.enum([
  'earthquake',
  'flood',
  'drought',
  'wildfire',
  'landslide',
  'epidemic',
]);

export const ActiveDisasterSchema = z.object({
  id: z.string(),
  type: DisasterTypeSchema,
  severity: z.number().min(1).max(10),
  hoursRemaining: z.number().min(0),
  blocksTravel: z.boolean(),
  foodPriceMultiplier: z.number().min(1),
});

export const AstronomyAndTimeSchema = z.object({
  totalMinutes: z.number().int().min(0),
  dayOfYear: z.number().int().min(1).max(365),
  year: z.number().int().min(1),
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59),
  season: SeasonSchema,
  latitudeDeg: z.number().min(-66).max(66),
  daylightHours: z.number().min(0).max(24),
  isDaylight: z.boolean(),
  lunarPhase: z.number().min(0).max(1),
  ambientLux: z.number().min(0),
});

export const PhysiologySchema = z.object({
  weightKg: z.number().min(30).max(200),
  heightCm: z.number().min(100).max(230),
  ageYears: z.number().int().min(12).max(100),
  sex: z.enum(['male', 'female']),
  bmrKcalPerDay: z.number().min(800),
  caloriesKcal: z.number().min(0).max(5000),
  hydrationMl: z.number().min(0).max(4000),
  coreTempC: z.number().min(30).max(43),
  sleepPressureS: z.number().min(0).max(1),
  circadianC: z.number().min(-1).max(1),
  legInjurySeverity: z.number().min(0).max(1),
  carryWeightKg: z.number().min(0).max(100),
});

export const PsychologySchema = z.object({
  stress: z.number().min(0).max(100),
  willpower: z.number().min(0).max(100),
  cognitiveLoad: z.number().min(0).max(100),
  mode: z.enum(['rational', 'fatigued', 'panic_freeze', 'unconscious']),
});

export const SocialContextSchema = z.object({
  locationId: z.string(),
  isShelter: z.boolean(),
  terrainSlope: z.number().min(-0.5).max(0.5),
  curfewActive: z.boolean(),
  hasTravelPermit: z.boolean(),
  reputation: z.number().min(-100).max(100),
  coins: z.number().int().min(0),
});

export const ActionIdSchema = z.enum([
  'rest_sleep',
  'drink_water',
  'eat_ration',
  'forage_work',
  'study_magic_theory',
  'travel_next_town',
  'wait_pass_time',
  'panic_freeze_turn',
  'collapse_unconscious',
]);

export const EvaluatedActionSchema = z.object({
  id: ActionIdSchema,
  label: z.string(),
  durationMinutes: z.number().int().min(1),
  allowed: z.boolean(),
  forced: z.boolean(),
  blockedReasons: z.array(z.string()),
});

export const SimulationLogSchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  summary: z.string(),
  physiologicalNotes: z.array(z.string()),
  blockedWarning: z.string().optional(),
});

export const WorldStateSchema = z.object({
  version: z.literal(1),
  seed: z.number().int(),
  stepCount: z.number().int().min(0),
  time: AstronomyAndTimeSchema,
  weather: WeatherTypeSchema,
  ambientTempC: z.number(),
  disasters: z.array(ActiveDisasterSchema),
  physiology: PhysiologySchema,
  psychology: PsychologySchema,
  social: SocialContextSchema,
  inventory: z.object({
    rations: z.number().int().min(0),
    waterFlasksMl: z.number().min(0),
  }),
  logs: z.array(SimulationLogSchema).max(200),
});

export type Season = z.infer<typeof SeasonSchema>;
export type WeatherType = z.infer<typeof WeatherTypeSchema>;
export type DisasterType = z.infer<typeof DisasterTypeSchema>;
export type ActiveDisaster = z.infer<typeof ActiveDisasterSchema>;
export type AstronomyAndTime = z.infer<typeof AstronomyAndTimeSchema>;
export type Physiology = z.infer<typeof PhysiologySchema>;
export type Psychology = z.infer<typeof PsychologySchema>;
export type SocialContext = z.infer<typeof SocialContextSchema>;
export type ActionId = z.infer<typeof ActionIdSchema>;
export type EvaluatedAction = z.infer<typeof EvaluatedActionSchema>;
export type SimulationLog = z.infer<typeof SimulationLogSchema>;
export type WorldState = z.infer<typeof WorldStateSchema>;
