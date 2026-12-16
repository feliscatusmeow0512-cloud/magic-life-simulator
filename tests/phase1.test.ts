import { describe, expect, it } from 'vitest';
import { createInitialWorldState, stepGame } from '../src/engine/gameLoop';
import { evaluateActions } from '../src/engine/constraintGate';
import { calculateAstronomy } from '../src/engine/astronomyAndWeather';
import { calculateTravelSpeedKmh } from '../src/engine/physiologyAndPsych';

describe('Phase 1: Real-World Simulation & Bounded Agency', () => {
  it('คำนวณความยาวกลางวันตามละติจูดและฤดูกาลได้ถูกต้องตามดาราศาสตร์', () => {
    const summerSolstice = calculateAstronomy(171 * 1440 + 720, 45);
    const winterSolstice = calculateAstronomy(354 * 1440 + 720, 45);

    expect(summerSolstice.daylightHours).toBeGreaterThan(15);
    expect(winterSolstice.daylightHours).toBeLessThan(9);
  });

  it('คำนวณความเร็วเดินเท้าตามความชันและสัมภาระตาม Tobler Hiking Function', () => {
    const flatUnloaded = calculateTravelSpeedKmh(0, 0, 70, 0, true);
    const steepLoadedNight = calculateTravelSpeedKmh(0.25, 25, 70, 0.3, false);

    expect(flatUnloaded).toBeGreaterThan(4.5);
    expect(steepLoadedNight).toBeLessThan(1.5);
  });

  it('ห้ามผู้เล่นตัดสินใจอย่างอิสระเมื่อเกิด Panic Freeze (Amygdala Hijack)', () => {
    const initial = createInitialWorldState(42);
    const panickedState = {
      ...initial,
      psychology: {
        ...initial.psychology,
        stress: 90,
        mode: 'panic_freeze' as const,
      },
    };

    const actions = evaluateActions(panickedState);
    const allowedActions = actions.filter((a) => a.allowed);

    expect(allowedActions).toHaveLength(1);
    expect(allowedActions[0].id).toBe('panic_freeze_turn');
    expect(allowedActions[0].forced).toBe(true);

    expect(() => stepGame(panickedState, 'study_magic_theory')).toThrow(/ConstraintGate/);
    expect(() => stepGame(panickedState, 'travel_next_town')).toThrow(/ConstraintGate/);
  });

  it('ห้ามผู้เล่นเดินทางข้ามเมืองเมื่อติดเคอร์ฟิวหรือมีภัยพิบัติปิดเส้นทาง', () => {
    const initial = createInitialWorldState(42);
    const floodBlockedState = {
      ...initial,
      disasters: [
        {
          id: 'flood-1',
          type: 'flood' as const,
          severity: 7,
          hoursRemaining: 24,
          blocksTravel: true,
          foodPriceMultiplier: 2.5,
        },
      ],
    };

    expect(() => stepGame(floodBlockedState, 'travel_next_town')).toThrow(/ภัยพิบัติ/);
  });

  it('ไม่มีสถานะใดที่ผู้เล่นติดค้างโดยไม่มีการกระทำที่อนุญาตเลย (no soft-lock)', () => {
    for (let seed = 1; seed <= 60; seed++) {
      let state = createInitialWorldState(seed);
      for (let i = 0; i < 80; i++) {
        const allowed = evaluateActions(state).filter((a) => a.allowed);
        expect(allowed.length).toBeGreaterThan(0);
        state = stepGame(state, allowed[(seed * 7 + i * 13) % allowed.length].id);
      }
    }
  });

  it('การรอเวลาถูกล็อกระหว่าง Panic Freeze เช่นเดียวกับการกระทำอื่น', () => {
    const initial = createInitialWorldState(42);
    const panickedState = {
      ...initial,
      psychology: { ...initial.psychology, stress: 90, mode: 'panic_freeze' as const },
    };
    expect(() => stepGame(panickedState, 'wait_pass_time')).toThrow(/ConstraintGate/);
  });
});
