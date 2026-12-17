import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Search, Trash2 } from 'lucide-react';
import AddFoodForm from '../components/AddFoodForm';
import Card from '../components/Card';
import { api } from '../api';
import { dateQuery, localDateKey, localTimeZone, shiftDateKey } from '../dates';
import { useLocalToday } from '../useLocalToday';

function downloadCsv(entries, date) {
  const columns = ['Logged at', 'Meal', 'Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Fiber (g)', 'Sugar (g)'];
  const quote = (value) => {
    let safeValue = String(value ?? '');
    if (['=', '+', '-', '@'].includes(safeValue.trimStart()[0])) safeValue = `'${safeValue}`;
    return `"${safeValue.replaceAll('"', '""')}"`;
  };
  const rows = entries.map((entry) => [
    new Date(entry.loggedAt).toLocaleString(), entry.name, entry.calories,
    entry.proteinG, entry.carbsG, entry.fatG, entry.fiberG, entry.sugarG,
  ]);
  const csv = `\uFEFF${[columns, ...rows].map((row) => row.map(quote).join(',')).join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `neutrilin-food-log-${date}.csv`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Log() {
  const today = useLocalToday();
  const [date, setDate] = useState(() => localDateKey());
  const previousToday = useRef(today);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (date === previousToday.current) setDate(today);
    previousToday.current = today;
  }, [date, today]);

  useEffect(() => {
    let cancelled = false;

    async function fetchLogs() {
      try {
        setLoading(true);
        const result = await api(`/logs?${dateQuery(date)}`);
        if (!cancelled) {
          setData(result);
          setError('');
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchLogs();
    return () => {
      cancelled = true;
    };
  }, [date, refreshKey]);

  async function removeEntry(id) {
    if (!window.confirm('Remove this entry from your food log?')) return;
    try {
      await api(`/logs/${id}?timeZone=${encodeURIComponent(localTimeZone())}`, { method: 'DELETE' });
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  const entries = useMemo(() => (data?.entries || []).filter((entry) => entry.name.toLowerCase().includes(search.trim().toLowerCase())), [data, search]);
  const macros = (data?.entries || []).reduce((total, entry) => ({
    protein: total.protein + (entry.proteinG || 0),
    carbs: total.carbs + (entry.carbsG || 0),
    fat: total.fat + (entry.fatG || 0),
    fiber: total.fiber + (entry.fiberG || 0),
    sugar: total.sugar + (entry.sugarG || 0),
  }), { protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 });

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Food Log</h2>
          <p className="text-slate-500 mt-1">Review and manage meals logged for the selected date.</p>
        </div>
        <div className="flex items-end gap-2">
          <button type="button" aria-label="Previous day" onClick={() => setDate((current) => shiftDateKey(current, -1))} className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-600"><ChevronLeft size={18} /></button>
          <label className="text-xs font-bold text-slate-500">DATE
            <input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="mt-1.5 block p-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900" />
          </label>
          <button type="button" aria-label="Next day" disabled={date >= today} onClick={() => setDate((current) => shiftDateKey(current, 1))} className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 disabled:opacity-40"><ChevronRight size={18} /></button>
          {date !== today && <button type="button" onClick={() => setDate(today)} className="p-2.5 rounded-xl text-emerald-700 font-semibold text-sm">Today</button>}
        </div>
      </div>

      <AddFoodForm logDate={date} onAdded={() => setRefreshKey((k) => k + 1)} />

      <Card
        className="mt-6"
        title="Logged foods"
        subtitle={`Entries recorded for ${date}`}
        action={
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-emerald-700 bg-emerald-50 px-3.5 py-1.5 rounded-full">{data?.caloriesConsumed ?? 0} kcal total</span>
            <button type="button" disabled={!data?.entries?.length} onClick={() => downloadCsv(data.entries, date)} className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 disabled:opacity-40" aria-label="Export this day as CSV" title="Export CSV"><Download size={17} /></button>
          </div>
        }
      >
        <div className="mb-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {Object.entries({ Protein: macros.protein, Carbs: macros.carbs, Fat: macros.fat, Fiber: macros.fiber, Sugar: macros.sugar }).map(([label, value]) => <div key={label} className="p-3 rounded-xl bg-slate-50"><span className="block text-xs text-slate-500">{label}</span><b className="text-slate-800">{value.toFixed(1)} g</b></div>)}
        </div>
        <label className="relative mb-4 block"><Search size={16} className="absolute left-3 top-3.5 text-slate-400" /><span className="sr-only">Search logged foods</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search this day’s foods" className="w-full py-3 pl-10 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-sm outline-none focus:ring-2 focus:ring-emerald-500" /></label>
        {error && <div role="alert" className="mb-4 p-3 rounded-xl bg-red-50 text-red-700 text-sm flex justify-between gap-3"><span>{error}</span><button type="button" onClick={() => setRefreshKey((key) => key + 1)} className="font-semibold underline">Retry</button></div>}
        {loading ? <p role="status" className="py-6 text-sm text-slate-400">Loading your entries…</p> : entries.length ? (
          <div className="divide-y divide-slate-100">
            {entries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="text-slate-800 font-medium truncate">{entry.name}</p>
                  <p className="text-xs text-slate-400">
                    {new Date(entry.loggedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  {entry.proteinG != null && (
                    <p className="text-xs text-slate-400 mt-1">
                      P {entry.proteinG}g · C {entry.carbsG}g · F {entry.fatG}g · Fiber {entry.fiberG}g
                    </p>
                  )}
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
            <p className="text-slate-400 text-sm">{search ? 'No entries match your search.' : 'Nothing logged yet for this date.'}</p>
        )}
      </Card>
    </div>
  );
}
