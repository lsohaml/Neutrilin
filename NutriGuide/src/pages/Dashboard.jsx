import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Brain, Flame, Ruler, Scale, Trash2 } from 'lucide-react';
import AddFoodForm from '../components/AddFoodForm';
import { api } from '../api';
import { dateQuery, localTimeZone } from '../dates';
import { useLocalToday } from '../useLocalToday';

function Stat({ title, value, unit }) {
  return (
    <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{title}</p>
      <div className="mt-2 text-3xl font-black text-slate-900">
        {value ?? '—'}{' '}
        <span className="text-sm font-medium text-slate-400">{unit}</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [profile, setProfile] = useState(null);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const today = useLocalToday();

  useEffect(() => {
    let cancelled = false;

    async function fetchDashboard() {
      try {
        const [profileRes, logsRes] = await Promise.all([
          api('/profile'),
          api(`/logs?${dateQuery(today)}`),
        ]);
        if (cancelled) return;

        setProfile(profileRes);

        try {
          const summaryRes = await api(`/logs/summary?${dateQuery(today)}`);
          if (cancelled) return;
          setSummary(summaryRes);
          setNeedsProfile(false);
          setErr('');
        } catch (summaryErr) {
          if (cancelled) return;
          setSummary({
            ...logsRes,
            calorieTarget: null,
            remainingCalories: null,
            overTargetCalories: null,
          });
          if (summaryErr.status === 422 || summaryErr.status === 409) {
            setNeedsProfile(true);
            setErr('');
          } else {
            setErr(summaryErr.message);
          }
        }
      } catch (loadErr) {
        if (!cancelled) setErr(loadErr.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchDashboard();
    return () => {
      cancelled = true;
    };
  }, [today, refreshKey]);

  async function removeMeal(id) {
    if (!window.confirm('Remove this meal from today’s log?')) return;
    try {
      await api(`/logs/${id}?timeZone=${encodeURIComponent(localTimeZone())}`, { method: 'DELETE' });
      setLoading(true);
      setRefreshKey((k) => k + 1);
    } catch (deleteErr) {
      setErr(deleteErr.message);
    }
  }

  const intake = summary?.caloriesConsumed ?? 0;
  const target = summary?.calorieTarget ?? 0;
  const percent = target ? Math.min(100, Math.round((intake / target) * 100)) : 0;
  const macroTotals = (summary?.entries || []).reduce((totals, entry) => {
    totals.protein += entry.proteinG || 0;
    totals.carbs += entry.carbsG || 0;
    totals.fat += entry.fatG || 0;
    totals.fiber += entry.fiberG || 0;
    totals.sugar += entry.sugarG || 0;
    return totals;
  }, { protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 });

  return (
    <div className="max-w-6xl mx-auto">
      <header className="page-heading mb-8">
        <p className="page-eyebrow">YOUR DAILY SNAPSHOT</p>
        <h2>Your day, <span className="page-heading-emphasis">in focus</span></h2>
        <p>A quick look at your meals, daily energy, and progress.</p>
      </header>

      <AddFoodForm logDate={today} onAdded={() => { setLoading(true); setRefreshKey((k) => k + 1); }} />

      {needsProfile && (
        <div className="mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-100 text-amber-900 text-sm flex flex-wrap items-center justify-between gap-3">
          <span>Complete your profile (height, weight, age, sex, and activity) to calculate your daily calorie target.</span>
          <Link to="/profile" className="font-bold underline text-amber-950">
            Complete profile
          </Link>
        </div>
      )}

      {err && (
        <div role="alert" className="mt-4 p-4 rounded-2xl bg-red-50 border border-red-100 text-red-700 text-sm flex items-center justify-between gap-3">
          {err}
          <button type="button" onClick={() => { setLoading(true); setErr(''); setRefreshKey((key) => key + 1); }} className="font-bold underline">Retry</button>
        </div>
      )}

      <section className="mt-7 grid lg:grid-cols-[1.2fr_1fr] gap-5">
        <div className="bg-slate-900 text-white rounded-3xl p-6 md:p-8 overflow-hidden relative">
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 text-emerald-300">
                <Activity size={18} />
                <span className="text-xs font-bold uppercase tracking-widest">Daily tracker</span>
              </div>
              <h3 className="text-2xl font-bold mt-3">Your calorie balance</h3>
              <p className="text-slate-300 text-sm mt-2">Based on the profile details you saved.</p>
            </div>
            <div
              className="w-32 h-32 shrink-0 rounded-full grid place-items-center"
              style={{
                background: `conic-gradient(#34d399 ${percent}%, #334155 ${percent}% 100%)`,
              }}
            >
              <div className="w-24 h-24 rounded-full bg-slate-900 grid place-content-center text-center">
                <b className="text-2xl">{percent}%</b>
                <span className="text-[10px] text-slate-400 uppercase tracking-widest">of target</span>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-7 grid grid-cols-3 gap-3 text-sm">
            <div>
              <p className="text-slate-400">Logged</p>
              <b className="text-lg">{summary?.caloriesConsumed ?? '—'} kcal</b>
            </div>
            <div>
              <p className="text-slate-400">Daily estimate</p>
              <b className="text-lg">{summary?.calorieTarget ?? '—'} kcal</b>
            </div>
            <div>
              <p className="text-slate-400">Remaining</p>
              <b className="text-lg">{summary?.remainingCalories ?? '—'} kcal</b>
            </div>
          </div>

          {summary?.overTargetCalories > 0 && (
            <p className="relative z-10 mt-3 text-sm text-emerald-100">
              {summary.overTargetCalories} kcal above the estimate. One day does not define your health; continue with your usual routine.
            </p>
          )}

          <p className="relative z-10 mt-5 text-xs text-slate-400">
            Calorie and portion values are estimates for general tracking. They are not medical advice.
          </p>
          <Flame className="absolute -right-4 -bottom-5 text-white/5" size={150} />
        </div>

        <div className="bg-white rounded-3xl p-6 md:p-7 border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale className="text-emerald-700" size={19} />
              <h3 className="font-bold text-lg">Profile snapshot</h3>
            </div>
            <Link to="/profile" className="text-xs font-bold text-emerald-700 hover:underline">
              Edit
            </Link>
          </div>
          <p className="text-sm text-slate-500 mt-1">Used to personalize your daily estimate.</p>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-slate-50">
              <div className="flex gap-2 items-center text-slate-400 text-xs">
                <Ruler size={15} /> HEIGHT
              </div>
              <b className="block text-xl mt-2">
                {profile?.profile?.heightCm ?? '—'}{' '}
                <span className="text-sm font-medium text-slate-400">cm</span>
              </b>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50">
              <div className="flex gap-2 items-center text-slate-400 text-xs">
                <Scale size={15} /> WEIGHT
              </div>
              <b className="block text-xl mt-2">
                {profile?.profile?.currentWeightKg ?? '—'}{' '}
                <span className="text-sm font-medium text-slate-400">kg</span>
              </b>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50">
              <p className="text-xs text-slate-400">BMI estimate</p>
              <b className="block text-xl mt-2">{profile?.profile?.bmi ?? '—'}</b>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50">
              <p className="text-xs text-slate-400">Activity</p>
              <b className="block text-sm mt-2 capitalize">
                {profile?.profile?.activityLevel?.replaceAll('_', ' ') ?? '—'}
              </b>
            </div>
          </div>

          <p className="text-xs text-slate-400 mt-4">Keep these details current in your Profile settings.</p>
        </div>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-6">
        <Stat title="Today's intake" value={summary?.caloriesConsumed} unit="kcal" />
        <Stat title="Today's target" value={summary?.calorieTarget} unit="kcal" />
      </div>

      <section className="mt-5 bg-white rounded-3xl p-6 border border-slate-100 shadow-sm" aria-label="Today's estimated macros">
        <div className="flex items-center justify-between gap-3">
          <div><h3 className="font-bold text-lg">Nutrition so far</h3><p className="text-sm text-slate-500 mt-1">Estimated totals from meals you’ve added.</p></div>
          <span className="text-xs text-slate-400">{localTimeZone()}</span>
        </div>
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Object.entries({ Protein: macroTotals.protein, Carbohydrates: macroTotals.carbs, Fat: macroTotals.fat, Fiber: macroTotals.fiber, Sugar: macroTotals.sugar }).map(([label, value]) => (
            <div key={label} className="p-3 rounded-2xl bg-slate-50"><span className="block text-xs text-slate-500">{label}</span><strong className="mt-1 block text-lg text-slate-900">{value.toFixed(1)}<small className="ml-1 text-xs font-medium text-slate-400">g</small></strong></div>
          ))}
        </div>
      </section>

      <section className="mt-6 bg-white rounded-3xl p-6 md:p-7 border border-slate-100 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-xl">Today&apos;s meals</h3>
            <p className="text-sm text-slate-500 mt-1">Meals added to your daily calorie log.</p>
          </div>
          <span className="text-sm font-bold text-slate-500">{summary?.entries?.length ?? 0} items</span>
        </div>

        <div className="mt-4 divide-y divide-slate-100">
          {loading ? (
            <p className="text-slate-400 py-5" role="status">Loading today&apos;s meals…</p>
          ) : summary?.entries?.length ? (
            summary.entries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="text-slate-700 truncate">{entry.name}</p>
                  {entry.proteinG != null && (
                    <p className="text-xs text-slate-400 mt-1">
                      P {entry.proteinG}g · C {entry.carbsG}g · F {entry.fatG}g · Fiber {entry.fiberG}g
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <b>{entry.calories} kcal</b>
                  <button
                    type="button"
                    onClick={() => removeMeal(entry.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                    aria-label={`Delete ${entry.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          ) : (
            <p className="text-slate-400 py-5">No meals logged today. Add your first meal above whenever you&apos;re ready.</p>
          )}
        </div>
      </section>

      <Link
        to="/insights"
        className="mt-6 block bg-emerald-700 hover:bg-emerald-800 rounded-3xl p-6 text-white transition-colors"
      >
        <div className="flex gap-3 items-center">
          <Brain />
          <h3 className="text-xl font-bold">Smart insight</h3>
        </div>
        <p className="mt-2 text-emerald-50">
          View data-grounded general wellness suggestions and nutrition considerations on the Insights page.
        </p>
      </Link>
    </div>
  );
}
