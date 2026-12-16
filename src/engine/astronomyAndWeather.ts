import {
  ActiveDisaster,
  AstronomyAndTime,
  DisasterType,
  Season,
  WeatherType,
} from './schemas';
import { SeededRNG } from './rng';

export function getSeasonFromDay(dayOfYear: number): Season {
  if (dayOfYear >= 80 && dayOfYear <= 171) return 'spring';
  if (dayOfYear >= 172 && dayOfYear <= 264) return 'summer';
  if (dayOfYear >= 265 && dayOfYear <= 354) return 'autumn';
  return 'winter';
}

export function calculateAstronomy(
  totalMinutes: number,
  latitudeDeg: number
): AstronomyAndTime {
  const totalDays = Math.floor(totalMinutes / 1440);
  const year = Math.floor(totalDays / 365) + 1;
  const dayOfYear = (totalDays % 365) + 1;
  const minuteOfDay = totalMinutes % 1440;
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  const decimalHour = minuteOfDay / 60;

  const declRad =
    ((23.44 * Math.PI) / 180) *
    Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const latRad = (latitudeDeg * Math.PI) / 180;

  const cosOmega = Math.max(-1, Math.min(1, -Math.tan(latRad) * Math.tan(declRad)));
  const omegaDeg = (Math.acos(cosOmega) * 180) / Math.PI;
  const daylightHours = Number(((2 / 15) * omegaDeg).toFixed(2));

  const sunrise = 12 - daylightHours / 2;
  const sunset = 12 + daylightHours / 2;
  const isDaylight = decimalHour >= sunrise && decimalHour <= sunset;

  const synodicMonth = 29.53059;
  const lunarPhase = Number(((totalDays % synodicMonth) / synodicMonth).toFixed(3));

  let ambientLux = 0.001;
  if (isDaylight) {
    const sunProgress = Math.sin(((decimalHour - sunrise) / daylightHours) * Math.PI);
    ambientLux = Math.round(500 + 49500 * Math.max(0, sunProgress));
  } else {
    const moonIllumination = 1 - Math.abs(lunarPhase - 0.5) * 2;
    ambientLux = Number((0.001 + 0.25 * Math.pow(moonIllumination, 2)).toFixed(4));
  }

  return {
    totalMinutes,
    dayOfYear,
    year,
    hour,
    minute,
    season: getSeasonFromDay(dayOfYear),
    latitudeDeg,
    daylightHours,
    isDaylight,
    lunarPhase,
    ambientLux,
  };
}

const WEATHER_TRANSITIONS: Record<WeatherType, Record<WeatherType, number>> = {
  clear: { clear: 0.72, cloudy: 0.20, fog: 0.05, rain: 0.02, storm: 0.0, blizzard: 0.0, heatwave: 0.01 },
  cloudy: { clear: 0.25, cloudy: 0.45, fog: 0.05, rain: 0.20, storm: 0.03, blizzard: 0.02, heatwave: 0.0 },
  fog: { clear: 0.45, cloudy: 0.40, fog: 0.10, rain: 0.05, storm: 0.0, blizzard: 0.0, heatwave: 0.0 },
  rain: { clear: 0.10, cloudy: 0.35, fog: 0.05, rain: 0.38, storm: 0.10, blizzard: 0.02, heatwave: 0.0 },
  storm: { clear: 0.05, cloudy: 0.30, fog: 0.0, rain: 0.45, storm: 0.18, blizzard: 0.02, heatwave: 0.0 },
  blizzard: { clear: 0.05, cloudy: 0.35, fog: 0.0, rain: 0.0, storm: 0.0, blizzard: 0.60, heatwave: 0.0 },
  heatwave: { clear: 0.25, cloudy: 0.05, fog: 0.0, rain: 0.0, storm: 0.0, blizzard: 0.0, heatwave: 0.70 },
};

export function stepWeather(
  current: WeatherType,
  season: Season,
  hour: number,
  rng: SeededRNG
): WeatherType {
  const weights = { ...WEATHER_TRANSITIONS[current] };

  if (season !== 'winter') {
    weights.blizzard = 0;
  } else {
    weights.heatwave = 0;
    weights.rain *= 0.3;
    weights.blizzard += 0.08;
  }

  if (season === 'summer' && hour >= 11 && hour <= 16) {
    weights.heatwave += 0.04;
  }

  if (hour < 4 || hour > 7) {
    weights.fog = 0;
  }

  const entries = Object.entries(weights) as [WeatherType, number][];
  const totalWeight = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng.next() * totalWeight;

  for (const [weather, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return weather;
  }
  return 'clear';
}

export function calculateAmbientTempC(
  season: Season,
  hour: number,
  weather: WeatherType
): number {
  const seasonalBase: Record<Season, number> = {
    spring: 18,
    summer: 29,
    autumn: 16,
    winter: 2,
  };

  const diurnalSwing = 6 * Math.sin(((hour - 8) * Math.PI) / 12);

  const weatherOffset: Record<WeatherType, number> = {
    clear: 1.5,
    cloudy: -1.5,
    fog: -2.5,
    rain: -4.0,
    storm: -6.0,
    blizzard: -12.0,
    heatwave: 9.0,
  };

  return Number((seasonalBase[season] + diurnalSwing + weatherOffset[weather]).toFixed(1));
}

export function rollDisasters(
  existing: ActiveDisaster[],
  season: Season,
  weather: WeatherType,
  deltaHours: number,
  stepCount: number,
  rng: SeededRNG
): ActiveDisaster[] {
  const updated = existing
    .map((d) => ({ ...d, hoursRemaining: Math.max(0, d.hoursRemaining - deltaHours) }))
    .filter((d) => d.hoursRemaining > 0);

  const candidates: { type: DisasterType; lambdaPerHour: number; blocksTravel: boolean }[] = [
    { type: 'earthquake', lambdaPerHour: 0.0004, blocksTravel: true },
    {
      type: 'flood',
      lambdaPerHour: weather === 'storm' ? 0.03 : weather === 'rain' ? 0.005 : 0.0001,
      blocksTravel: true,
    },
    {
      type: 'landslide',
      lambdaPerHour: weather === 'storm' || weather === 'rain' ? 0.008 : 0.0002,
      blocksTravel: true,
    },
    {
      type: 'wildfire',
      lambdaPerHour: season === 'summer' || weather === 'heatwave' ? 0.006 : 0.0001,
      blocksTravel: true,
    },
    {
      type: 'drought',
      lambdaPerHour: season === 'summer' && weather === 'heatwave' ? 0.004 : 0.00005,
      blocksTravel: false,
    },
    {
      type: 'epidemic',
      lambdaPerHour: season === 'winter' ? 0.001 : 0.0004,
      blocksTravel: false,
    },
  ];

  for (const c of candidates) {
    const alreadyActive = updated.some((d) => d.type === c.type);
    if (alreadyActive) continue;

    if (rng.poisson(c.lambdaPerHour * deltaHours) > 0) {
      const rawSeverity = rng.powerLaw(2, 2.6);
      const severity = Math.min(10, Math.round(rawSeverity));
      updated.push({
        id: `${c.type}-${stepCount}`,
        type: c.type,
        severity,
        hoursRemaining: severity * rng.int(4, 18),
        blocksTravel: c.blocksTravel && severity >= 4,
        foodPriceMultiplier: c.type === 'drought' || c.type === 'flood' ? 1 + severity * 0.25 : 1.1,
      });
    }
  }

  return updated;
}
