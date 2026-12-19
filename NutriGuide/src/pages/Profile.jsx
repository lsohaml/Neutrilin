import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Card from '../components/Card';
import { api } from '../api';

export default function Profile() {
  const [profileForm, setProfileForm] = useState({
    heightCm: '',
    currentWeightKg: '',
    activityLevel: 'sedentary',
    age: '',
    sexForCalculation: 'male',
  });
  const [goalForm, setGoalForm] = useState({
    targetWeightKg: '',
    targetBmi: '',
    targetDate: '',
  });
  const [medicalRecord, setMedicalRecord] = useState('');
  const [conditions, setConditions] = useState([]);
  const [newCondition, setNewCondition] = useState({ name: '', notes: '' });
  const [bmi, setBmi] = useState(null);
  const [calorieTarget, setCalorieTarget] = useState(null);
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function fetchProfile() {
      try {
        const res = await api('/profile');
        if (cancelled) return;

        if (res.profile) {
          setProfileForm({
            heightCm: res.profile.heightCm ?? '',
            currentWeightKg: res.profile.currentWeightKg ?? '',
            activityLevel: res.profile.activityLevel ?? 'sedentary',
            age: res.profile.age ?? '',
            sexForCalculation: res.profile.sexForCalculation ?? 'male',
          });
          setMedicalRecord(res.profile.medicalRecord ?? '');
          setBmi(res.profile.bmi ?? null);
        }
        if (res.goal) {
          setGoalForm({
            targetWeightKg: res.goal.targetWeightKg ?? '',
            targetBmi: res.goal.targetBmi ?? '',
            targetDate: res.goal.targetDate ? String(res.goal.targetDate).slice(0, 10) : '',
          });
        }
        setConditions(res.medicalConditions || []);

        if (res.profile?.age && res.profile?.sexForCalculation) {
          try {
            const targetRes = await api('/calorie-target');
            if (!cancelled) setCalorieTarget(targetRes);
          } catch {
            if (!cancelled) setCalorieTarget(null);
          }
        } else {
          setCalorieTarget(null);
        }
      } catch (err) {
        if (!cancelled) setStatus({ type: 'error', text: err.message });
      }
    }

    fetchProfile();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  async function saveProfile(event) {
    event.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const payload = {
        heightCm: profileForm.heightCm,
        currentWeightKg: profileForm.currentWeightKg,
        activityLevel: profileForm.activityLevel,
        ...(profileForm.age !== '' ? { age: profileForm.age } : {}),
        ...(profileForm.sexForCalculation ? { sexForCalculation: profileForm.sexForCalculation } : {}),
      };
      await api('/profile', { method: 'POST', body: JSON.stringify(payload) });
      setStatus({ type: 'success', text: 'Profile saved.' });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function saveGoal(event) {
    event.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const payload = {
        ...(goalForm.targetWeightKg !== '' ? { targetWeightKg: goalForm.targetWeightKg } : {}),
        ...(goalForm.targetBmi !== '' ? { targetBmi: goalForm.targetBmi } : {}),
        ...(goalForm.targetDate ? { targetDate: goalForm.targetDate } : {}),
      };
      await api('/profile/goal', { method: 'POST', body: JSON.stringify(payload) });
      setStatus({ type: 'success', text: 'Weight goal saved.' });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function saveRecord(event) {
    event.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      await api('/profile/medical-record', {
        method: 'POST',
        body: JSON.stringify({ medicalRecord }),
      });
      setStatus({ type: 'success', text: 'Medical record summary saved.' });
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function addCondition(event) {
    event.preventDefault();
    if (!newCondition.name.trim()) return;
    setSaving(true);
    setStatus(null);
    try {
      await api('/profile/medical-conditions', {
        method: 'POST',
        body: JSON.stringify({
          name: newCondition.name.trim(),
          ...(newCondition.notes.trim() ? { notes: newCondition.notes.trim() } : {}),
        }),
      });
      setNewCondition({ name: '', notes: '' });
      setStatus({ type: 'success', text: 'Condition added.' });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function removeCondition(id) {
    if (!window.confirm('Remove this condition from your profile?')) return;
    setSaving(true);
    setStatus(null);
    try {
      await api(`/profile/medical-conditions/${id}`, { method: 'DELETE' });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-slate-900">Profile &amp; Goals</h2>
        <p className="text-slate-500 mt-1">
          Add your measurements, daily estimate details, and any health notes you’d like to keep.
        </p>
      </div>

      {status && (
        <div
          role={status.type === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-2xl text-sm font-medium ${
            status.type === 'error'
              ? 'bg-red-50 border border-red-100 text-red-700'
              : 'bg-emerald-50 border border-emerald-100 text-emerald-800'
          }`}
        >
          {status.text}
        </div>
      )}

      {(bmi || calorieTarget) && (
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">BMI</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{bmi ?? '—'}</p>
          </div>
          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Daily Estimate</p>
            <p className="text-2xl font-black text-emerald-700 mt-1">
              {calorieTarget ? `${calorieTarget.calorieTarget} kcal` : '—'}
            </p>
          </div>
          <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-sm">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">TDEE</p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {calorieTarget ? `${calorieTarget.tdee} kcal` : '—'}
            </p>
          </div>
        </div>
      )}

      <Card title="Body measurements & activity" subtitle="Used for BMI and Mifflin–St Jeor calorie estimation.">
        <form onSubmit={saveProfile} className="space-y-5">
          <div className="grid md:grid-cols-2 gap-4">
            <label className="text-sm font-semibold text-slate-700">
              Height (cm)
              <input
                value={profileForm.heightCm}
                required
                onChange={(e) => setProfileForm({ ...profileForm, heightCm: e.target.value })}
                type="number"
                step="0.1"
                min={80}
                max={250}
                className="mt-2 w-full p-3 bg-slate-50 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Weight (kg)
              <input
                value={profileForm.currentWeightKg}
                required
                onChange={(e) => setProfileForm({ ...profileForm, currentWeightKg: e.target.value })}
                type="number"
                step="0.1"
                min={25}
                max={400}
                className="mt-2 w-full p-3 bg-slate-50 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
            Age for adult estimates (18+)
              <input
                value={profileForm.age}
                onChange={(e) => setProfileForm({ ...profileForm, age: e.target.value })}
                type="number"
                min={18}
                max={120}
                className="mt-2 w-full p-3 bg-slate-50 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Sex for calculation
              <select
                value={profileForm.sexForCalculation}
                onChange={(e) => setProfileForm({ ...profileForm, sexForCalculation: e.target.value })}
                className="mt-2 w-full p-3 bg-slate-50 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </label>
          </div>

          <label className="block text-sm font-semibold text-slate-700">
            Activity level
            <select
              value={profileForm.activityLevel}
              onChange={(e) => setProfileForm({ ...profileForm, activityLevel: e.target.value })}
              className="mt-2 w-full p-3 bg-slate-50 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="sedentary">Sedentary</option>
              <option value="lightly_active">Lightly active</option>
              <option value="moderately_active">Moderately active</option>
              <option value="very_active">Very active</option>
              <option value="extra_active">Extra active</option>
            </select>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl font-bold transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </form>
      </Card>

      <Card title="Weight goal" subtitle="Provide a target weight or target BMI with an optional target date.">
          <form onSubmit={saveGoal} className="space-y-4">
          <div className="grid md:grid-cols-3 gap-4">
            <label className="text-sm font-semibold text-slate-700">
              Target weight (kg)
              <input
                value={goalForm.targetWeightKg}
                onChange={(e) => setGoalForm({ ...goalForm, targetWeightKg: e.target.value })}
                type="number"
                step="0.1"
                min={25}
                max={400}
                className="mt-2 w-full p-3 bg-slate-50 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Target BMI (optional)
              <input
                value={goalForm.targetBmi}
                onChange={(e) => setGoalForm({ ...goalForm, targetBmi: e.target.value })}
                type="number"
                step="0.1"
                min={12}
                max={60}
                className="mt-2 w-full p-3 bg-slate-50 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Target date (optional)
              <input
                value={goalForm.targetDate}
                onChange={(e) => setGoalForm({ ...goalForm, targetDate: e.target.value })}
                type="date"
                className="mt-2 w-full p-3 bg-slate-50 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </label>
          </div>
          <p className="text-xs text-slate-500">Choose one goal type. Calorie targets are estimates for adults and are not a medical plan.</p>
          <button
            type="submit"
            disabled={saving}
            className="bg-slate-900 hover:bg-slate-800 text-white px-6 py-3 rounded-xl font-bold transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save goal'}
          </button>
        </form>
      </Card>

      <Card
        title="Self-reported conditions & notes"
        subtitle="Optional notes used for general nutrition considerations. This does not diagnose any condition."
      >
        <form onSubmit={addCondition} className="grid md:grid-cols-[1fr_1fr_auto] gap-3 mb-5">
          <input
            value={newCondition.name}
            onChange={(e) => setNewCondition({ ...newCondition, name: e.target.value })}
            placeholder="Condition (e.g. Type 2 diabetes, Anemia)"
            maxLength={100}
            className="p-3 bg-slate-50 rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <input
            value={newCondition.notes}
            onChange={(e) => setNewCondition({ ...newCondition, notes: e.target.value })}
            placeholder="Optional notes"
            maxLength={1000}
            className="p-3 bg-slate-50 rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={saving || !newCondition.name.trim()}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-xl font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Plus size={17} />
            Add
          </button>
        </form>

        {conditions.length > 0 && (
          <div className="divide-y divide-slate-100 mb-6">
            {conditions.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="font-semibold text-slate-800 text-sm">{item.name}</p>
                  {item.notes && <p className="text-xs text-slate-500 mt-0.5">{item.notes}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => removeCondition(item.id)}
                  disabled={saving}
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                  aria-label={`Remove ${item.name}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={saveRecord} className="pt-5 border-t border-slate-100 space-y-3">
          <label className="block text-sm font-semibold text-slate-700">
            Personal medical-record summary (optional)
            <textarea
              value={medicalRecord}
              onChange={(e) => setMedicalRecord(e.target.value)}
              rows={3}
              maxLength={10000}
              placeholder="Enter any clinician-provided summary notes for your own reference..."
              className="mt-2 w-full p-3 bg-slate-50 rounded-xl text-sm outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl font-bold text-sm disabled:opacity-50"
          >
            {saving ? 'Saving…' : medicalRecord.trim() ? 'Save summary' : 'Clear summary'}
          </button>
        </form>
      </Card>
    </div>
  );
}
