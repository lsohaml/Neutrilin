import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Card from '../components/Card';
import { api } from '../api';
import { localTimeZone } from '../dates';

export default function Insights() {
  const [suggestionsRes, setSuggestionsRes] = useState(null);
  const [flagsRes, setFlagsRes] = useState(null);
  const [suggestionErr, setSuggestionErr] = useState(null);
  const [flagsErr, setFlagsErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function fetchInsights() {
      const [sugResult, flagResult] = await Promise.allSettled([
        api(`/suggestions?timeZone=${encodeURIComponent(localTimeZone())}`),
        api('/nutrient-flags'),
      ]);
      if (cancelled) return;

      if (sugResult.status === 'fulfilled') {
        setSuggestionsRes(sugResult.value);
        setSuggestionErr(null);
      } else {
        setSuggestionErr({
          message: sugResult.reason?.message || 'Your daily suggestions couldn’t be loaded. Please try again.',
          status: sugResult.reason?.status || 0,
        });
      }

      if (flagResult.status === 'fulfilled') {
        setFlagsRes(flagResult.value);
        setFlagsErr('');
      } else {
        setFlagsErr(flagResult.reason?.message || 'Nutrition notes couldn’t be loaded. Please try again.');
      }

      setLoading(false);
    }

    fetchInsights();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-slate-900">Insights</h2>
        <p className="text-slate-500 mt-1">Helpful ideas based on your meals and profile.</p>
      </div>

      <Card
        title="Ideas for your day"
        subtitle={suggestionsRes?.cached ? 'Showing today’s cached suggestions.' : 'Grounded in your profile and daily log.'}
        action={<button type="button" onClick={() => { setLoading(true); setRefreshKey((key) => key + 1); }} disabled={loading} className="text-sm font-semibold text-emerald-700 disabled:opacity-50">{loading ? 'Refreshing…' : 'Refresh'}</button>}
      >
        {loading && <p role="status" className="text-sm text-slate-400">Loading your daily suggestions…</p>}

        {suggestionErr && (
          <div role="alert" className="p-4 rounded-2xl bg-amber-50 border border-amber-100 text-amber-900 text-sm flex flex-wrap items-center justify-between gap-3">
            <span>{suggestionErr.message}</span>
            {suggestionErr.status === 422 && (
              <Link to="/profile" className="font-bold underline text-amber-950">
                Complete profile
              </Link>
            )}
          </div>
        )}

        {suggestionsRes?.suggestions?.length > 0 && (
          <div className="space-y-3">
            {suggestionsRes.suggestions.map((item, idx) => (
              <div key={idx} className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <p className="font-semibold text-slate-900">
                  {typeof item === 'string' ? item : item.suggestion}
                </p>
                {item.why && <p className="text-sm text-slate-600 mt-1">{item.why}</p>}
              </div>
            ))}
          </div>
        )}

        {!loading && !suggestionErr && !suggestionsRes?.suggestions?.length && (
          <p className="text-sm text-slate-500">No suggestions are available yet. Log a meal and try refreshing.</p>
        )}

        <p className="text-xs text-slate-400 mt-5">
          {suggestionsRes?.disclaimer || 'General wellness information, not medical advice.'}
        </p>
      </Card>

      <Card
        title="Nutrition considerations"
        subtitle="Conservative reference notes based on conditions you entered in your profile."
      >
        {flagsErr && (
          <div className="p-4 rounded-2xl bg-red-50 text-red-700 text-sm">{flagsErr}</div>
        )}

        {flagsRes?.flags?.length ? (
          <div className="space-y-4">
            {flagsRes.flags.map((entry, idx) => (
              <div key={idx} className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <p className="text-sm font-bold text-slate-900">{entry.condition}</p>
                <div className="mt-2 space-y-2">
                  {(entry.considerations || []).map((consideration, cIdx) => (
                    <div key={cIdx} className="text-sm">
                      <span className="font-semibold text-emerald-800">{consideration.nutrient}: </span>
                      <span className="text-slate-600">{consideration.reason}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          !loading && !flagsErr && (
            <p className="text-slate-400 text-sm">
              No considerations returned. You can add self-reported conditions in{' '}
              <Link to="/profile" className="text-emerald-700 font-semibold underline">
                Profile
              </Link>
              .
            </p>
          )
        )}

        {flagsRes?.disclaimer && <p className="text-xs text-slate-400 mt-5">{flagsRes.disclaimer}</p>}
      </Card>
    </div>
  );
}
