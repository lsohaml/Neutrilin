import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Card from '../components/Card';
import { api } from '../api';

export default function Progress() {
  const [data, setData] = useState(null);
  const [weight, setWeight] = useState('');
  const [msg, setMsg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function fetchProgress() {
      try {
        const res = await api('/progress');
        if (!cancelled) { setData(res); setMsg(null); }
      } catch (err) {
        if (!cancelled) setMsg({ type: 'error', text: err.message });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchProgress();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  async function addWeight(event) {
    event.preventDefault();
    const numericWeight = Number(weight);
    if (!Number.isFinite(numericWeight) || numericWeight < 25 || numericWeight > 400) {
      setMsg({ type: 'error', text: 'Enter a weight between 25 and 400 kg.' });
      return;
    }

    try {
      setSaving(true);
      await api('/progress/weight', {
        method: 'POST',
        body: JSON.stringify({ weightKg: numericWeight }),
      });
      setWeight('');
      setMsg({ type: 'success', text: 'Weight saved.' });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function removeWeight(id) {
    if (!window.confirm('Remove this weight entry?')) return;
    try {
      await api(`/progress/weight/${id}`, { method: 'DELETE' });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  }

  const chartData = (data?.entries || []).map((entry) => ({
    date: new Date(entry.recordedAt).toLocaleDateString(),
    weightKg: entry.weightKg,
  }));

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-slate-900">Progress</h2>
        <p className="text-slate-500 mt-1">Track your weight history and illustrative goal progress.</p>
      </div>

      <Card>
        <form onSubmit={addWeight} className="flex flex-col sm:flex-row gap-3">
          <input
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            type="number"
            step="0.1"
            min={25}
            max={400}
            required
            placeholder="Weight in kg (e.g. 71.5)"
            className="flex-1 p-3.5 bg-slate-50 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={saving || !weight}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3.5 rounded-xl font-bold transition-colors disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Log weight'}
          </button>
        </form>

        {msg && (
          <p role={msg.type === 'error' ? 'alert' : 'status'}
            className={`mt-4 text-sm font-medium ${
              msg.type === 'error' ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {msg.text}
          </p>
        )}

        {data?.progress && (
          <div className="mt-7">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {[
                ['Start', `${data.progress.startWeightKg} kg`],
                ['Current', `${data.progress.currentWeightKg} kg`],
                ['Target', `${data.progress.targetWeightKg} kg`],
                ['Progress', `${data.progress.percent}%`],
                ['Est. timeline', `${data.progress.estimatedWeeksRemaining} wks`],
              ].map(([label, val]) => (
                <div key={label} className="p-4 bg-slate-50 rounded-2xl">
                  <p className="text-xs text-slate-400 font-semibold">{label}</p>
                  <b className="text-xl text-slate-900 mt-1 block">{val}</b>
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400 mt-3">{data.progress.note}</p>
          </div>
        )}
      </Card>

        {chartData.length > 1 && (
        <Card title="Weight trend">
          <div className="h-64 w-full" role="img" aria-label={`Weight history chart with ${chartData.length} recorded measurements`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis domain={['auto', 'auto']} tick={{ fontSize: 12, fill: '#64748b' }} unit=" kg" />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="weightKg"
                  stroke="#059669"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#059669' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <Card title="Recorded entries">
        {loading ? <p role="status" className="text-sm text-slate-400">Loading weight history…</p> : msg?.type === 'error' && !data ? (
          <div className="flex items-center justify-between gap-3 text-sm text-red-700"><span>{msg.text}</span><button type="button" onClick={() => { setLoading(true); setRefreshKey((key) => key + 1); }} className="font-semibold underline">Retry</button></div>
        ) : data?.entries?.length ? (
          <div className="divide-y divide-slate-100">
            {data.entries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between py-3">
                <span className="text-sm text-slate-600">{new Date(entry.recordedAt).toLocaleString()}</span>
                <div className="flex items-center gap-3">
                  <b className="text-slate-900">{entry.weightKg} kg</b>
                  <button
                    type="button"
                    onClick={() => removeWeight(entry.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                    aria-label="Delete weight entry"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">No weight entries logged yet.</p>
        )}
        {data?.disclaimer && <p className="text-xs text-slate-400 mt-4">{data.disclaimer}</p>}
      </Card>
    </div>
  );
}
