import { ActionId, EvaluatedAction, WorldState } from './schemas';

export function evaluateActions(state: WorldState): EvaluatedAction[] {
  const { physiology: phys, psychology: psych, social, disasters, inventory, time, weather } = state;

  const isUnconscious = psych.mode === 'unconscious';
  const isPanicFreeze = psych.mode === 'panic_freeze';

  const travelBlockingDisaster = disasters.find((d) => d.blocksTravel);
  const severeWeatherBlock = weather === 'blizzard' || weather === 'storm';

  const rawActions: Omit<EvaluatedAction, 'forced'>[] = [
    {
      id: 'collapse_unconscious',
      label: 'หมดสติจากขีดจำกัดทางชีวภาพ (ร่างกายบังคับพัก)',
      durationMinutes: 240,
      allowed: isUnconscious,
      blockedReasons: isUnconscious ? [] : ['ร่างกายยังไม่เข้าสู่ภาวะหมดสติ'],
    },
    {
      id: 'panic_freeze_turn',
      label: 'ตื่นตระหนกจนสมองหยุดสั่งการ (Amygdala Hijack - เสียเวลาตั้งสติ)',
      durationMinutes: 30,
      allowed: isPanicFreeze && !isUnconscious,
      blockedReasons: isPanicFreeze ? [] : ['ระดับความเครียดยังไม่ถึงจุดวิกฤต'],
    },
    {
      id: 'rest_sleep',
      label: 'นอนหลับพักผ่อน (4 ชั่วโมง)',
      durationMinutes: 240,
      allowed: !isUnconscious && !isPanicFreeze && phys.sleepPressureS >= 0.25,
      blockedReasons: [
        ...(isUnconscious ? ['หมดสติอยู่'] : []),
        ...(isPanicFreeze ? ['ตื่นตระหนกเกินกว่าจะข่มตานอนได้'] : []),
        ...(phys.sleepPressureS < 0.25 ? ['ร่างกายยังไม่ล้าพอที่จะหลับได้ตามนาฬิกาชีวภาพ'] : []),
      ],
    },
    {
      id: 'drink_water',
      label: 'ดื่มน้ำจากกระติก (500 ml)',
      durationMinutes: 5,
      allowed: !isUnconscious && inventory.waterFlasksMl >= 500 && phys.hydrationMl < 3600,
      blockedReasons: [
        ...(isUnconscious ? ['หมดสติอยู่'] : []),
        ...(inventory.waterFlasksMl < 500 ? ['น้ำในกระติกไม่เพียงพอ'] : []),
        ...(phys.hydrationMl >= 3600 ? ['ร่างกายมีน้ำเต็มความจุแล้ว'] : []),
      ],
    },
    {
      id: 'eat_ration',
      label: 'กินเสบียงอาหาร (1 ชุด / +650 kcal)',
      durationMinutes: 20,
      allowed: !isUnconscious && !isPanicFreeze && inventory.rations >= 1 && phys.caloriesKcal < 4200,
      blockedReasons: [
        ...(isUnconscious ? ['หมดสติอยู่'] : []),
        ...(isPanicFreeze ? ['คลื่นไส้และตื่นตระหนกจนกลืนอาหารไม่ลง'] : []),
        ...(inventory.rations < 1 ? ['ไม่มีเสบียงอาหารเหลืออยู่'] : []),
        ...(phys.caloriesKcal >= 4200 ? ['อิ่มเกินกว่าจะกินเพิ่มได้'] : []),
      ],
    },
    {
      id: 'forage_work',
      label: 'ทำงานรับจ้าง / หาของป่า (3 ชั่วโมง)',
      durationMinutes: 180,
      allowed:
        !isUnconscious &&
        !isPanicFreeze &&
        psych.mode !== 'fatigued' &&
        phys.caloriesKcal >= 500 &&
        phys.hydrationMl >= 900 &&
        phys.legInjurySeverity < 0.6 &&
        !social.curfewActive &&
        weather !== 'blizzard',
      blockedReasons: [
        ...(isUnconscious || isPanicFreeze ? ['สภาพจิตใจและร่างกายไม่อยู่ในภาวะทำงานได้'] : []),
        ...(psych.mode === 'fatigued' ? ['เกิดภาวะ Decision Fatigue / อ่อนล้าเกินขีดจำกัด'] : []),
        ...(phys.caloriesKcal < 500 ? ['พลังงานสำรองต่ำเกินไป เสี่ยงเป็นลมระหว่างทำงาน'] : []),
        ...(phys.hydrationMl < 900 ? ['ร่างกายขาดน้ำรุนแรง ห้ามใช้แรงงานหนัก'] : []),
        ...(phys.legInjurySeverity >= 0.6 ? ['อาการบาดเจ็บที่ขารุนแรงเกินกว่าจะทำงานภาคสนาม'] : []),
        ...(social.curfewActive ? ['ติดเวลาเคอร์ฟิว ห้ามออกนอกที่พัก'] : []),
        ...(weather === 'blizzard' ? ['พายุหิมะรุนแรง ออกไปทำงานไม่ได้'] : []),
      ],
    },
    {
      id: 'study_magic_theory',
      label: 'ศึกษาทฤษฎีเวทมนตร์และคำนวณวงจร (2 ชั่วโมง)',
      durationMinutes: 120,
      allowed:
        !isUnconscious &&
        !isPanicFreeze &&
        psych.mode === 'rational' &&
        psych.willpower >= 25 &&
        phys.sleepPressureS < 0.7 &&
        (time.isDaylight || time.ambientLux >= 0.2 || social.isShelter),
      blockedReasons: [
        ...(psych.mode !== 'rational' ? ['สมองไม่อยู่ในภาวะใช้เหตุผลเชิงตรรกะได้'] : []),
        ...(psych.willpower < 25 ? ['พลังใจ (Willpower) ไม่พอสำหรับงานที่ต้องใช้สมาธิสูง'] : []),
        ...(phys.sleepPressureS >= 0.7 ? ['ง่วงเกินกว่าจะอ่านและคำนวณทฤษฎีได้'] : []),
        ...(!time.isDaylight && time.ambientLux < 0.2 && !social.isShelter
          ? ['มืดเกินกว่าจะอ่านตำราได้ (แสงสว่างไม่เพียงพอ)']
          : []),
      ],
    },
    {
      id: 'travel_next_town',
      label: 'เดินทางไปเมืองถัดไป (ระยะทาง 12 km)',
      durationMinutes: 180,
      allowed:
        !isUnconscious &&
        !isPanicFreeze &&
        phys.caloriesKcal >= 600 &&
        phys.hydrationMl >= 1000 &&
        phys.legInjurySeverity < 0.5 &&
        !social.curfewActive &&
        social.hasTravelPermit &&
        !travelBlockingDisaster &&
        !severeWeatherBlock,
      blockedReasons: [
        ...(isUnconscious || isPanicFreeze ? ['สภาพร่างกาย/จิตใจไม่พร้อมเดินทาง'] : []),
        ...(phys.caloriesKcal < 600 ? ['พลังงานไม่พอสำหรับการเดินทางไกล'] : []),
        ...(phys.hydrationMl < 1000 ? ['น้ำในร่างกายไม่พอสำหรับการเดินทางไกล'] : []),
        ...(phys.legInjurySeverity >= 0.5 ? ['บาดเจ็บที่ขา เดินทางไกลไม่ได้'] : []),
        ...(social.curfewActive ? ['ติดเวลาเคอร์ฟิว ประตูเมืองปิด'] : []),
        ...(!social.hasTravelPermit ? ['ไม่มีใบอนุญาตเดินทางข้ามเขต (ถูกยามกักตัว)'] : []),
        ...(travelBlockingDisaster
          ? [`เส้นทางถูกตัดขาดจากภัยพิบัติ (${travelBlockingDisaster.type})`]
          : []),
        ...(severeWeatherBlock ? [`สภาพอากาศเลวร้าย (${weather}) ปิดเส้นทางสัญจร`] : []),
      ],
    },
    {
      // Fallback: time can always pass while conscious and in control, so the
      // player can never end up with zero permitted actions (soft-lock).
      id: 'wait_pass_time',
      label: 'รอให้เวลาผ่านไป (1 ชั่วโมง)',
      durationMinutes: 60,
      allowed: !isUnconscious && !isPanicFreeze,
      blockedReasons: [
        ...(isUnconscious ? ['หมดสติอยู่'] : []),
        ...(isPanicFreeze ? ['ตื่นตระหนกจนควบคุมตัวเองไม่ได้'] : []),
      ],
    },
  ];

  return rawActions.map((action) => {
    const forced =
      (isUnconscious && action.id === 'collapse_unconscious') ||
      (isPanicFreeze && !isUnconscious && action.id === 'panic_freeze_turn');

    if ((isUnconscious || isPanicFreeze) && !forced) {
      return {
        ...action,
        allowed: false,
        forced: false,
        blockedReasons: [
          isUnconscious
            ? 'ถูกระงับ: ร่างกายหมดสติ'
            : 'ถูกระงับ: สมองเข้าสู่ภาวะ Panic Freeze ไม่สามารถตัดสินใจอย่างอิสระได้',
        ],
      };
    }

    return {
      ...action,
      forced,
    };
  });
}

export function assertActionPermitted(state: WorldState, actionId: ActionId): EvaluatedAction {
  const evaluated = evaluateActions(state);
  const forcedAction = evaluated.find((a) => a.forced);

  if (forcedAction && forcedAction.id !== actionId) {
    throw new Error(
      `[ConstraintGate] ปฏิเสธการตัดสินใจ "${actionId}": คุณไม่สามารถตัดสินใจได้อย่างอิสระในขณะนี้ ระบบบังคับให้ทำ "${forcedAction.id}"`
    );
  }

  const target = evaluated.find((a) => a.id === actionId);
  if (!target || !target.allowed) {
    const reasons = target?.blockedReasons.join(', ') ?? 'ไม่พบคำสั่ง';
    throw new Error(`[ConstraintGate] ไม่อนุญาตให้ทำ "${actionId}": ${reasons}`);
  }

  return target;
}
