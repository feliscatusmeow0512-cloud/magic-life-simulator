import { ActionId, WorldState, WorldStateSchema } from './schemas';
import { createRng } from './rng';
import {
  calculateAmbientTempC,
  calculateAstronomy,
  rollDisasters,
  stepWeather,
} from './astronomyAndWeather';
import {
  calculateBMR,
  calculateTravelSpeedKmh,
  stepPhysiology,
  stepPsychology,
} from './physiologyAndPsych';
import { assertActionPermitted } from './constraintGate';

export function createInitialWorldState(seed = 20261216): WorldState {
  const weightKg = 70;
  const heightCm = 175;
  const ageYears = 20;
  const sex = 'male';
  const startMinutes = 8 * 60;
  const latitudeDeg = 42;
  const time = calculateAstronomy(startMinutes, latitudeDeg);
  const weather = 'clear';
  const ambientTempC = calculateAmbientTempC(time.season, time.hour, weather);

  return WorldStateSchema.parse({
    version: 1,
    seed,
    stepCount: 0,
    time,
    weather,
    ambientTempC,
    disasters: [],
    physiology: {
      weightKg,
      heightCm,
      ageYears,
      sex,
      bmrKcalPerDay: calculateBMR(weightKg, heightCm, ageYears, sex),
      caloriesKcal: 1800,
      hydrationMl: 2800,
      coreTempC: 37.0,
      sleepPressureS: 0.15,
      circadianC: 0.2,
      legInjurySeverity: 0,
      carryWeightKg: 8,
    },
    psychology: {
      stress: 18,
      willpower: 85,
      cognitiveLoad: 15,
      mode: 'rational',
    },
    social: {
      locationId: 'oakhaven_inn',
      isShelter: true,
      terrainSlope: 0.02,
      curfewActive: false,
      hasTravelPermit: true,
      reputation: 10,
      coins: 45,
    },
    inventory: {
      rations: 3,
      waterFlasksMl: 1500,
    },
    logs: [
      {
        id: 'init-0',
        timestamp: 'ปีที่ 1 วันที่ 1 เวลา 08:00',
        summary: 'เริ่มต้นจำลองชีวิตในโลกจริง: ทุกการกระทำขึ้นอยู่กับเวลา สรีรวิทยา จิตวิทยา และกฎสังคม',
        physiologicalNotes: ['BMR 1,706 kcal/วัน', 'อุณหภูมิแกนกลาง 37.0°C'],
      },
    ],
  });
}

export function stepGame(state: WorldState, actionId: ActionId): WorldState {
  const permittedAction = assertActionPermitted(state, actionId);
  const nextStep = state.stepCount + 1;
  const rng = createRng(state.seed + nextStep * 9973);

  let durationMinutes = permittedAction.durationMinutes;
  let met = 1.3;
  let isSleeping = false;
  let stressDelta = 0;
  let willpowerDelta = 0;
  let caloriesBonus = 0;
  let hydrationBonus = 0;
  let coinsDelta = 0;
  let rationsDelta = 0;
  let waterFlaskDelta = 0;
  let nextLocation = state.social.locationId;
  let nextShelter = state.social.isShelter;
  let summary = '';

  switch (actionId) {
    case 'collapse_unconscious':
      met = 0.9;
      isSleeping = true;
      stressDelta = 5;
      summary = 'ร่างกายตัดการรับรู้และหมดสติลงชั่วคราวเพื่อรักษาสมดุลชีวภาพ';
      break;

    case 'panic_freeze_turn':
      met = 1.6;
      stressDelta = -12;
      willpowerDelta = -5;
      summary = 'ภาวะ Amygdala Hijack ทำให้คุณยืนแข็งทื่อ ไม่สามารถตัดสินใจทำอย่างอื่นได้';
      break;

    case 'rest_sleep':
      met = 0.95;
      isSleeping = true;
      summary = 'นอนหลับพักผ่อน 4 ชั่วโมง เพื่อสลายแรงกดดันการนอน (Process S)';
      break;

    case 'drink_water':
      met = 1.2;
      hydrationBonus = 500;
      waterFlaskDelta = -500;
      stressDelta = -2;
      summary = 'ดื่มน้ำ 500 ml ชดเชยการสูญเสียน้ำของร่างกาย';
      break;

    case 'eat_ration':
      met = 1.3;
      caloriesBonus = 650;
      rationsDelta = -1;
      stressDelta = -3;
      summary = 'รับประทานเสบียงอาหาร 1 ชุด (+650 kcal)';
      break;

    case 'forage_work':
      met = 5.5;
      nextShelter = false;
      stressDelta = 8;
      willpowerDelta = -15;
      coinsDelta = rng.int(12, 22);
      summary = `ทำงานรับจ้างกลางแจ้ง 3 ชั่วโมง ได้รับค่าจ้าง ${coinsDelta} เหรียญ`;
      break;

    case 'study_magic_theory':
      met = 1.5;
      stressDelta = 6;
      willpowerDelta = -20;
      summary = 'ศึกษาโครงสร้างพลังงานและกฎอนุรักษ์มวลในทฤษฎีเวทมนตร์ 2 ชั่วโมง';
      break;

    case 'travel_next_town': {
      const speedKmh = calculateTravelSpeedKmh(
        state.social.terrainSlope,
        state.physiology.carryWeightKg,
        state.physiology.weightKg,
        state.physiology.legInjurySeverity,
        state.time.isDaylight
      );
      durationMinutes = Math.max(60, Math.round((12 / speedKmh) * 60));
      met = 4.5;
      nextShelter = false;
      nextLocation =
        state.social.locationId === 'oakhaven_inn' ? 'ironford_market' : 'oakhaven_inn';
      stressDelta = 7;
      willpowerDelta = -10;
      summary = `เดินทาง 12 km ด้วยความเร็วเฉลี่ย ${speedKmh} km/h (ใช้เวลา ${durationMinutes} นาที) ถึง ${nextLocation}`;
      break;
    }

    case 'wait_pass_time':
      met = 1.1;
      summary = 'รอให้เวลาผ่านไป 1 ชั่วโมง โดยไม่ได้ทำอะไรเพิ่มเติม';
      break;
  }

  const nextTotalMinutes = state.time.totalMinutes + durationMinutes;
  const nextTime = calculateAstronomy(nextTotalMinutes, state.time.latitudeDeg);

  const deltaHours = durationMinutes / 60;
  const nextWeather =
    deltaHours >= 1
      ? stepWeather(state.weather, nextTime.season, nextTime.hour, rng)
      : state.weather;
  const nextAmbientTempC = calculateAmbientTempC(nextTime.season, nextTime.hour, nextWeather);
  const nextDisasters = rollDisasters(
    state.disasters,
    nextTime.season,
    nextWeather,
    deltaHours,
    nextStep,
    rng
  );

  const prePhys = {
    ...state.physiology,
    caloriesKcal: Math.min(5000, state.physiology.caloriesKcal + caloriesBonus),
    hydrationMl: Math.min(4000, state.physiology.hydrationMl + hydrationBonus),
  };

  const nextPhys = stepPhysiology(
    prePhys,
    durationMinutes,
    met,
    nextAmbientTempC,
    isSleeping,
    nextShelter,
    nextTime.hour
  );

  const nextPsych = stepPsychology(
    state.psychology,
    nextPhys,
    durationMinutes,
    stressDelta,
    willpowerDelta,
    isSleeping
  );

  const curfewActive = nextTime.hour >= 22 || nextTime.hour < 5;

  const formattedTime = `ปีที่ ${nextTime.year} วันที่ ${nextTime.dayOfYear} เวลา ${String(
    nextTime.hour
  ).padStart(2, '0')}:${String(nextTime.minute).padStart(2, '0')}`;

  const nextState: WorldState = {
    ...state,
    stepCount: nextStep,
    time: nextTime,
    weather: nextWeather,
    ambientTempC: nextAmbientTempC,
    disasters: nextDisasters,
    physiology: nextPhys,
    psychology: nextPsych,
    social: {
      ...state.social,
      locationId: nextLocation,
      isShelter: nextShelter,
      curfewActive,
      coins: state.social.coins + coinsDelta,
    },
    inventory: {
      rations: state.inventory.rations + rationsDelta,
      waterFlasksMl: state.inventory.waterFlasksMl + waterFlaskDelta,
    },
    logs: [
      ...state.logs.slice(-199),
      {
        id: `step-${nextStep}`,
        timestamp: formattedTime,
        summary,
        physiologicalNotes: [
          `พลังงาน ${nextPhys.caloriesKcal} kcal`,
          `น้ำ ${nextPhys.hydrationMl} ml`,
          `อุณหภูมิแกนกลาง ${nextPhys.coreTempC}°C`,
          `แรงง่วง(S) ${nextPhys.sleepPressureS}`,
          `โหมดจิตใจ: ${nextPsych.mode}`,
        ],
      },
    ],
  };

  return WorldStateSchema.parse(nextState);
}
