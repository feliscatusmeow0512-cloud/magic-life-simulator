import { useEffect, useMemo, useState } from 'react';
import { ActionId, WorldState, WorldStateSchema } from './engine/schemas';
import { createInitialWorldState, stepGame } from './engine/gameLoop';
import { evaluateActions } from './engine/constraintGate';

const STORAGE_KEY = 'magic_life_sim_phase1_v1';

function loadSavedState(): WorldState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialWorldState();
    return WorldStateSchema.parse(JSON.parse(raw));
  } catch {
    return createInitialWorldState();
  }
}

export default function App() {
  const [state, setState] = useState<WorldState>(loadSavedState);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const actions = useMemo(() => evaluateActions(state), [state]);

  const handleAction = (id: ActionId) => {
    try {
      setErrorMsg(null);
      setState((prev) => stepGame(prev, id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'การกระทำถูกปฏิเสธ');
    }
  };

  const handleReset = () => {
    const fresh = createInitialWorldState(Date.now() % 1000000);
    setState(fresh);
    setErrorMsg(null);
  };

  const { time, physiology: phys, psychology: psych, social, inventory, disasters } = state;

  return (
    <div className="min-h-screen bg-stone-950 text-stone-200 p-4 md:p-6 font-sans">
      <header className="max-w-7xl mx-auto mb-4 pb-3 border-b border-stone-800 flex flex-wrap justify-between items-center gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-amber-300">
            BOUNDED REALITY — Magic Life Simulation (Phase I)
          </h1>
          <p className="text-xs text-stone-400">
            ปีที่ {time.year} วันที่ {time.dayOfYear} ({time.season}) |{' '}
            {String(time.hour).padStart(2, '0')}:{String(time.minute).padStart(2, '0')} | กลางวัน{' '}
            {time.daylightHours} ชม. | แสง {time.ambientLux} lux
          </p>
        </div>
        <button
          onClick={handleReset}
          className="px-3 py-1.5 text-xs bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded"
        >
          เริ่มจำลองใหม่ (Reset)
        </button>
      </header>

      <main className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-4 space-y-3 bg-stone-900/70 border border-stone-800 rounded-lg p-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
            สภาพแวดล้อม & สรีรวิทยา
          </h2>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2 bg-stone-950 rounded border border-stone-800">
              <div className="text-stone-400">สภาพอากาศ / อุณหภูมิ</div>
              <div className="font-semibold text-sky-300">
                {state.weather} ({state.ambientTempC}°C)
              </div>
            </div>
            <div className="p-2 bg-stone-950 rounded border border-stone-800">
              <div className="text-stone-400">สถานที่ / เคอร์ฟิว</div>
              <div className="font-semibold">
                {social.locationId}{' '}
                {social.curfewActive ? (
                  <span className="text-rose-400">[CURFEW]</span>
                ) : (
                  <span className="text-emerald-400">[OPEN]</span>
                )}
              </div>
            </div>
            <div className="p-2 bg-stone-950 rounded border border-stone-800">
              <div className="text-stone-400">พลังงาน (BMR {phys.bmrKcalPerDay})</div>
              <div className="font-semibold text-amber-300">{phys.caloriesKcal} kcal</div>
            </div>
            <div className="p-2 bg-stone-950 rounded border border-stone-800">
              <div className="text-stone-400">น้ำในร่างกาย</div>
              <div className="font-semibold text-cyan-300">{phys.hydrationMl} ml</div>
            </div>
            <div className="p-2 bg-stone-950 rounded border border-stone-800">
              <div className="text-stone-400">อุณหภูมิแกนกลาง</div>
              <div className="font-semibold">{phys.coreTempC}°C</div>
            </div>
            <div className="p-2 bg-stone-950 rounded border border-stone-800">
              <div className="text-stone-400">แรงง่วงนอน (Process S)</div>
              <div className="font-semibold">{(phys.sleepPressureS * 100).toFixed(0)}%</div>
            </div>
          </div>

          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400 pt-2">
            จิตวิทยา & ข้อจำกัดการตัดสินใจ
          </h2>
          <div className="p-3 bg-stone-950 rounded border border-stone-800 text-xs space-y-1">
            <div>
              โหมดการรับรู้:{' '}
              <span
                className={
                  psych.mode === 'rational'
                    ? 'text-emerald-400 font-bold'
                    : 'text-rose-400 font-bold'
                }
              >
                {psych.mode.toUpperCase()}
              </span>
            </div>
            <div>
              ความเครียด (Stress): {psych.stress}/100 | พลังใจ (Willpower): {psych.willpower}/100
            </div>
            <div>ภาระทางปัญญา (Cognitive Load): {psych.cognitiveLoad}/100</div>
          </div>

          {disasters.length > 0 && (
            <div className="p-3 bg-rose-950/50 border border-rose-800 rounded text-xs space-y-1">
              <div className="font-bold text-rose-300">ภัยพิบัติที่กำลังเกิดขึ้น:</div>
              {disasters.map((d) => (
                <div key={d.id}>
                  • {d.type} (ระดับ {d.severity}/10, เหลือ {d.hoursRemaining.toFixed(1)} ชม.)
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 flex flex-col gap-3">
          <div className="bg-stone-900/70 border border-stone-800 rounded-lg p-4 h-72 overflow-y-auto space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
              บันทึกเหตุการณ์ (Simulation Log)
            </h2>
            {[...state.logs].reverse().map((log) => (
              <div key={log.id} className="p-2.5 bg-stone-950 border border-stone-800 rounded text-xs">
                <div className="text-amber-400/90 font-mono text-[11px]">{log.timestamp}</div>
                <div className="text-stone-100 mt-0.5">{log.summary}</div>
                <div className="text-stone-400 mt-1 flex flex-wrap gap-1.5">
                  {log.physiologicalNotes.map((n, i) => (
                    <span key={i} className="px-1.5 py-0.5 bg-stone-900 rounded text-[10px]">
                      {n}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-stone-900/70 border border-stone-800 rounded-lg p-4 space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
              การกระทำที่ทำได้จริง (Constraint Gate)
            </h2>
            {errorMsg && (
              <div className="p-2 bg-rose-950 border border-rose-700 text-rose-200 text-xs rounded">
                {errorMsg}
              </div>
            )}
            <div className="space-y-1.5">
              {actions.map((act) => (
                <button
                  key={act.id}
                  disabled={!act.allowed}
                  onClick={() => handleAction(act.id)}
                  className={`w-full text-left p-2.5 rounded border text-xs transition ${
                    act.forced
                      ? 'bg-rose-900/60 border-rose-500 text-rose-100 font-semibold animate-pulse'
                      : act.allowed
                      ? 'bg-stone-950 hover:bg-stone-800 border-stone-700 text-stone-100'
                      : 'bg-stone-950/40 border-stone-900 text-stone-500 cursor-not-allowed'
                  }`}
                >
                  <div className="flex justify-between">
                    <span>{act.label}</span>
                    <span className="text-stone-400">{act.durationMinutes} นาที</span>
                  </div>
                  {!act.allowed && act.blockedReasons.length > 0 && (
                    <div className="text-[11px] text-rose-400/80 mt-0.5">
                      ล็อก: {act.blockedReasons[0]}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="lg:col-span-3 space-y-3 bg-stone-900/70 border border-stone-800 rounded-lg p-4 text-xs">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
            สัมภาระ & สถานะทางสังคม
          </h2>
          <div className="p-2.5 bg-stone-950 rounded border border-stone-800 space-y-1">
            <div>เงินติดตัว: <span className="text-amber-300 font-semibold">{social.coins} เหรียญ</span></div>
            <div>เสบียงอาหาร: <span className="font-semibold">{inventory.rations} ชุด</span></div>
            <div>น้ำในกระติก: <span className="font-semibold">{inventory.waterFlasksMl} ml</span></div>
            <div>น้ำหนักสัมภาระ: <span className="font-semibold">{phys.carryWeightKg} kg</span></div>
          </div>
          <div className="p-2.5 bg-stone-950 rounded border border-stone-800 space-y-1">
            <div>ใบอนุญาตเดินทาง: {social.hasTravelPermit ? 'มี (ผ่านด่านได้)' : 'ไม่มี'}</div>
            <div>ชื่อเสียงในพื้นที่: {social.reputation}</div>
            <div>อาการบาดเจ็บที่ขา: {(phys.legInjurySeverity * 100).toFixed(0)}%</div>
            <div>ข้างขึ้นข้างแรม: {(time.lunarPhase * 100).toFixed(0)}%</div>
          </div>
        </section>
      </main>
    </div>
  );
}
