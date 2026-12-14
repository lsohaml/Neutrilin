import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import AddFoodForm from '../components/AddFoodForm';
import Card from '../components/Card';
import { api } from '../api';

export default function Log() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function fetchLogs() {
      try {
        const result = await api(`/logs?date=${encodeURIComponent(date)}`);
        if (!cancelled) {
          setData(result);
          setError('');
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }

    fetchLogs();
    return () => {
      cancelled = true;
    };
  }, [date, refreshKey]);

  async function removeEntry(id) {
    try {
      await api(`/logs/${id}`, { method: 'DELETE' });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Food Log</h2>
          <p className="text-slate-500 mt-1">Review and manage meals logged for the selected date.</p>
        </div>
        <label className="text-xs font-bold text-slate-500">
          DATE
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1.5 block p-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
          />
        </label>
      </div>

      <AddFoodForm onAdded={() => setRefreshKey((k) => k + 1)} />

      {error && (
        <div role="alert" className="mt-4 p-4 rounded-2xl bg-red-50 text-red-700 text-sm">
          {error}
        </div>
      )}

      <Card
        className="mt-6"
        title="Logged foods"
        subtitle={`Entries recorded for ${date}`}
        action={
          <span className="text-sm font-bold text-emerald-700 bg-emerald-50 px-3.5 py-1.5 rounded-full">
            {data?.caloriesConsumed ?? 0} kcal total
          </span>
        }
      >
        {data?.entries?.length ? (
          <div className="divide-y divide-slate-100">
            {data.entries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="text-slate-800 font-medium truncate">{entry.name}</p>
                  <p className="text-xs text-slate-400">
                    {new Date(entry.loggedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-semibold text-slate-900">{entry.calories} kcal</span>
                  <button
                    type="button"
                    onClick={() => removeEntry(entry.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                    aria-label={`Delete ${entry.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-400 text-sm">Nothing logged yet for this date.</p>
        )}
      </Card>
    </div>
  );
}
