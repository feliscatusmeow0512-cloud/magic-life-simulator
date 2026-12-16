import { Physiology, Psychology } from './schemas';

export function calculateBMR(
  weightKg: number,
  heightCm: number,
  ageYears: number,
  sex: 'male' | 'female'
): number {
  const s = sex === 'male' ? 5 : -161;
  return Math.round(10 * weightKg + 6.25 * heightCm - 5 * ageYears + s);
}

export function calculateTravelSpeedKmh(
  slope: number,
  carryWeightKg: number,
  bodyWeightKg: number,
  legInjurySeverity: number,
  isDaylight: boolean
): number {
  const baseTobler = 6 * Math.exp(-3.5 * Math.abs(slope + 0.05));
  const loadRatio = carryWeightKg / Math.max(40, bodyWeightKg);
  const loadPenalty = Math.max(0.35, 1 - loadRatio * 0.8);
  const injuryPenalty = Math.max(0.1, 1 - legInjurySeverity * 0.85);
  const visibilityPenalty = isDaylight ? 1.0 : 0.45;

  return Number((baseTobler * loadPenalty * injuryPenalty * visibilityPenalty).toFixed(2));
}

export function stepPhysiology(
  phys: Physiology,
  deltaMinutes: number,
  met: number,
  ambientTempC: number,
  isSleeping: boolean,
  isSheltered: boolean,
  hourOfDay: number
): Physiology {
  const deltaHours = deltaMinutes / 60;

  const kcalBurned = (phys.bmrKcalPerDay / 24) * met * deltaHours;
  const caloriesKcal = Math.max(0, Number((phys.caloriesKcal - kcalBurned).toFixed(1)));

  const heatSweatMl = ambientTempC > 26 ? (ambientTempC - 26) * 25 * deltaHours : 0;
  const activitySweatMl = Math.max(0, met - 1.2) * 65 * deltaHours;
  const baseWaterLossMl = 70 * deltaHours;
  const hydrationMl = Math.max(
    0,
    Math.round(phys.hydrationMl - (baseWaterLossMl + heatSweatMl + activitySweatMl))
  );

  const effectiveTempC = isSheltered ? Math.max(16, Math.min(27, ambientTempC)) : ambientTempC;
  let coreTempC = phys.coreTempC;
  if (effectiveTempC < 10) {
    const heatGeneration = (met - 1) * 0.12;
    const coldDrift = (10 - effectiveTempC) * 0.035 - heatGeneration;
    coreTempC -= coldDrift * deltaHours;
  } else if (effectiveTempC > 34 && hydrationMl < 1200) {
    coreTempC += (effectiveTempC - 34) * 0.08 * deltaHours;
  } else {
    coreTempC += (37.0 - coreTempC) * Math.min(1, 0.35 * deltaHours);
  }
  coreTempC = Number(Math.max(30, Math.min(43, coreTempC)).toFixed(2));

  let sleepPressureS = phys.sleepPressureS;
  if (isSleeping) {
    sleepPressureS = phys.sleepPressureS * Math.exp(-deltaHours / 4.2);
  } else {
    sleepPressureS = 1 - (1 - phys.sleepPressureS) * Math.exp(-deltaHours / 18.2);
  }
  sleepPressureS = Number(Math.max(0.05, Math.min(1, sleepPressureS)).toFixed(3));

  const circadianC = Number(
    Math.sin(((2 * Math.PI) / 24) * (hourOfDay - 10)).toFixed(3)
  );

  const legInjurySeverity = isSleeping
    ? Math.max(0, Number((phys.legInjurySeverity - 0.015 * deltaHours).toFixed(3)))
    : phys.legInjurySeverity;

  return {
    ...phys,
    caloriesKcal,
    hydrationMl,
    coreTempC,
    sleepPressureS,
    circadianC,
    legInjurySeverity,
  };
}

export function stepPsychology(
  psych: Psychology,
  phys: Physiology,
  deltaMinutes: number,
  stressDelta: number,
  willpowerDelta: number,
  isSleeping: boolean
): Psychology {
  const deltaHours = deltaMinutes / 60;

  let physiologicalStress = 0;
  if (phys.caloriesKcal < 400) physiologicalStress += 12 * deltaHours;
  if (phys.hydrationMl < 1000) physiologicalStress += 18 * deltaHours;
  if (phys.coreTempC < 35.5 || phys.coreTempC > 38.8) physiologicalStress += 20 * deltaHours;
  if (phys.sleepPressureS > 0.8) physiologicalStress += 10 * deltaHours;

  const naturalRecovery = isSleeping ? -15 * deltaHours : -2 * deltaHours;
  const stress = Math.max(
    0,
    Math.min(100, Number((psych.stress + stressDelta + physiologicalStress + naturalRecovery).toFixed(1)))
  );

  const willpowerRecovery = isSleeping ? 25 * deltaHours : 0;
  const willpower = Math.max(
    0,
    Math.min(100, Number((psych.willpower + willpowerDelta + willpowerRecovery).toFixed(1)))
  );

  const cognitiveLoad = Math.max(
    0,
    Math.min(100, Math.round(stress * 0.6 + phys.sleepPressureS * 40))
  );

  let mode: Psychology['mode'] = 'rational';
  if (
    phys.sleepPressureS >= 0.94 ||
    phys.coreTempC <= 34.5 ||
    phys.coreTempC >= 40.2 ||
    phys.hydrationMl <= 200
  ) {
    mode = 'unconscious';
  } else if (stress >= 82) {
    mode = 'panic_freeze';
  } else if (willpower <= 15 || phys.sleepPressureS >= 0.78 || phys.caloriesKcal <= 250) {
    mode = 'fatigued';
  }

  return {
    stress,
    willpower,
    cognitiveLoad,
    mode,
  };
}
