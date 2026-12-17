import { useEffect, useRef, useState } from 'react';
import { Activity, Check, ImagePlus, LoaderCircle, Plus, Search, Sparkles, Trash2, Utensils } from 'lucide-react';
import { api } from '../api';
import { localDateKey, localDateTimeIso, localTimeZone } from '../dates';

const EMPTY_TOTALS = { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0, sugar_g: 0 };

function NutritionTotals({ totals }) {
  const metrics = [
    ['Protein', totals.protein_g, 'g'],
    ['Carbs', totals.carbs_g, 'g'],
    ['Fat', totals.fat_g, 'g'],
    ['Fiber', totals.fiber_g, 'g'],
    ['Sugar', totals.sugar_g, 'g'],
  ];
  return (
    <div className="meal-macro-grid" aria-label="Estimated nutrition totals">
      {metrics.map(([name, value, unit]) => (
        <div className="meal-macro" key={name}><span>{name}</span><strong>{Number(value).toFixed(1)}<small> {unit}</small></strong></div>
      ))}
    </div>
  );
}

export default function AddFoodForm({ onAdded, logDate }) {
  const [entryMode, setEntryMode] = useState('ai');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('');
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [meal, setMeal] = useState(null);
  const [clarifications, setClarifications] = useState([]);
  const [clarificationAnswer, setClarificationAnswer] = useState('');
  const [food, setFood] = useState('');
  const [estimate, setEstimate] = useState(null);
  const [selected, setSelected] = useState(0);
  const [manualName, setManualName] = useState('');
  const [manualCalories, setManualCalories] = useState('');
  const [busy, setBusy] = useState(false);
  const [services, setServices] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const photoInputRef = useRef(null);
  const activeLogDate = logDate || localDateKey();

  function logTimestamp() {
    return localDateTimeIso(activeLogDate);
  }

  useEffect(() => {
    if (!photoPreview) return undefined;
    return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  useEffect(() => {
    let cancelled = false;
    api('/health').then((result) => {
      if (!cancelled) setServices(result.features || {});
    }).catch(() => {
      if (!cancelled) setServices({});
    });
    return () => { cancelled = true; };
  }, []);

  function switchMode(mode) {
    setEntryMode(mode);
    setError('');
    setSuccess('');
  }

  async function requestMealEstimate(history = []) {
    if (!description.trim() && !photo) {
      setError('Describe your meal or choose a photo.');
      return;
    }
    setBusy(true);
    setError('');
    setSuccess('');
    setMeal(null);
    try {
      const result = await api('/foods/analyze', {
        method: 'POST',
        body: JSON.stringify({ description: description.trim(), quantity: quantity.trim(), image: photo, clarifications: history }),
      });
      setMeal(result);
      setClarificationAnswer('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function analyzeMeal(event) {
    event.preventDefault();
    setClarifications([]);
    setClarificationAnswer('');
    await requestMealEstimate([]);
  }

  async function answerClarification(event) {
    event.preventDefault();
    const answer = clarificationAnswer.trim();
    if (!answer || !meal?.clarifying_questions?.length) return;
    const history = [...clarifications, { questions: meal.clarifying_questions, answer }];
    setClarifications(history);
    await requestMealEstimate(history);
  }

  async function choosePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPEG, PNG, or WebP photo.');
      event.target.value = '';
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Choose a photo smaller than 4 MB.');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1];
      if (!base64) {
        setError('This photo could not be read. Please choose another.');
        return;
      }
      setPhoto({ mimeType: file.type, data: base64 });
      setPhotoPreview(URL.createObjectURL(file));
      setMeal(null);
    };
    reader.onerror = () => setError('This photo could not be read. Please choose another.');
    reader.readAsDataURL(file);
  }

  function removePhoto() {
    setPhoto(null);
    setPhotoPreview('');
    setMeal(null);
    if (photoInputRef.current) photoInputRef.current.value = '';
  }

  async function addAnalyzedMeal() {
    if (!meal?.is_food || !meal.items.length) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await api('/logs', { method: 'POST', body: JSON.stringify({ nutritionAnalysis: meal, timeZone: localTimeZone(), loggedAt: logTimestamp() }) });
      setDescription('');
      setQuantity('');
      removePhoto();
      setMeal(null);
      setSuccess('Meal saved with its estimated nutrition details.');
      onAdded?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function lookupUSDA(event) {
    event.preventDefault();
    if (!food.trim() || !quantity.trim()) return;
    setBusy(true);
    setError('');
    setSuccess('');
    setEstimate(null);
    try {
      const result = await api('/foods/estimate', {
        method: 'POST',
        body: JSON.stringify({ food: food.trim(), quantity: quantity.trim() }),
      });
      setEstimate(result);
      setSelected(0);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function addUSDAEstimate() {
    const option = estimate?.options[selected];
    if (!option) return;
    setBusy(true);
    setError('');
    try {
      await api('/logs', {
        method: 'POST',
        body: JSON.stringify({ name: `${quantity.trim()} ${option.name}`, calories: option.calories, timeZone: localTimeZone(), loggedAt: logTimestamp() }),
      });
      setFood('');
      setQuantity('');
      setEstimate(null);
      setSuccess('Food added to your log.');
      onAdded?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function addManual(event) {
    event.preventDefault();
    const trimmedName = manualName.trim();
    const calories = Number(manualCalories);
    if (!trimmedName) return setError('Enter a meal or food name.');
    if (!Number.isInteger(calories) || calories < 0 || calories > 10000) {
      return setError('Enter whole calories between 0 and 10,000.');
    }
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await api('/logs', { method: 'POST', body: JSON.stringify({ name: trimmedName, calories, timeZone: localTimeZone(), loggedAt: logTimestamp() }) });
      setManualName('');
      setManualCalories('');
      setSuccess('Food added to your log.');
      onAdded?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="food-agent-card bg-white p-6 md:p-7 rounded-3xl border border-slate-100 shadow-sm">
      <div className="food-agent-heading">
        <div className="food-agent-title">
          <div className="food-agent-icon"><Sparkles size={19} /></div>
          <div>
            <h3>What did you have?</h3>
            <p>Describe your meal or add a photo. Neutrilin will estimate the nutrition.</p>
          </div>
        </div>
        <span className={`agent-status${services?.mealAnalysis === false ? ' agent-status-unavailable' : ''}`}>
          <span className="online-dot" /> {services?.mealAnalysis === false ? 'OFFLINE FOOD MODE' : services?.mealAnalysis ? 'GEMINI FOOD AGENT' : 'CHECKING AI…'}
        </span>
      </div>

      <div className="agent-mode-tabs" role="tablist" aria-label="Meal entry options">
        {[
          ['ai', 'AI meal'], ['usda', 'USDA lookup'], ['manual', 'Manual'],
        ].map(([mode, label]) => (
          <button key={mode} type="button" role="tab" aria-selected={entryMode === mode} onClick={() => switchMode(mode)}>
            {mode === 'ai' ? <Sparkles size={14} /> : mode === 'usda' ? <Search size={14} /> : <Plus size={14} />}
            {label}
          </button>
        ))}
      </div>

      {entryMode === 'ai' && (
        <>
        {services?.mealAnalysis === false && <div role="status" className="ai-offline-note">
          <strong>Neutrilin is in offline food mode.</strong> It can estimate foods like lentil soup, rice, dal, roti, dosa, idli, samosa, and pani puri. Use USDA lookup or manual entry for other foods; Gemini adds open-ended meal analysis and photos.
        </div>}
        <form onSubmit={analyzeMeal} className="meal-agent-form">
          <label className="meal-input-label" htmlFor="meal-description">MEAL DESCRIPTION</label>
          <textarea
            id="meal-description" value={description} onChange={(event) => setDescription(event.target.value)}
            placeholder="For example: a bowl of lentil soup, two slices of sourdough, and a small apple"
            maxLength={1000} rows={3}
          />
          <div className="meal-agent-controls">
            <label className="meal-quantity-input">
              <span>AMOUNT <small>optional</small></span>
              <input value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="e.g. one bowl" maxLength={100} />
            </label>
            <label className="photo-picker">
              <ImagePlus size={17} />
              <span>Add a food photo</span>
              <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={choosePhoto} />
            </label>
            <button className="agent-submit" type="submit" disabled={busy || (!description.trim() && !photo)}>
              {busy ? <><LoaderCircle size={17} className="spin" /> Analyzing…</> : <><Sparkles size={16} /> Estimate meal</>}
            </button>
          </div>
          {photoPreview && (
            <div className="photo-preview-card">
              <img src={photoPreview} alt="Selected meal" />
              <span>Photo ready for analysis</span>
              <button type="button" onClick={removePhoto} aria-label="Remove selected photo"><Trash2 size={15} /></button>
            </div>
          )}
        </form>
        </>
      )}

      {entryMode === 'usda' && (
        <>
        {services?.foodDatabase === false && <div role="status" className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">USDA lookup needs a personal <code>USDA_API_KEY</code>. The shared demo key may be rate-limited; AI estimates and manual entry are still available.</div>}
        <form onSubmit={lookupUSDA} className="grid md:grid-cols-[1fr_180px_auto] gap-3">
          <label className="text-xs font-bold text-slate-500">FOOD
            <input value={food} onChange={(event) => setFood(event.target.value)} placeholder="e.g. cooked white rice" className="mt-2 w-full p-4 bg-slate-50 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm text-slate-900" maxLength={140} />
          </label>
          <label className="text-xs font-bold text-slate-500">QUANTITY
            <input value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="e.g. 1 cup" className="mt-2 w-full p-4 bg-slate-50 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm text-slate-900" maxLength={80} />
          </label>
          <button type="submit" disabled={busy || !food.trim() || !quantity.trim()} className="self-end bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-50">
            <Search size={18} /> {busy ? 'Searching…' : 'Search USDA'}
          </button>
        </form>
        </>
      )}

      {entryMode === 'manual' && (
        <form onSubmit={addManual} className="grid md:grid-cols-[1fr_180px_auto] gap-3">
          <label className="text-xs font-bold text-slate-500">MEAL OR FOOD
            <input value={manualName} onChange={(event) => setManualName(event.target.value)} placeholder="e.g. yogurt with berries" className="mt-2 w-full p-4 bg-slate-50 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm text-slate-900" maxLength={140} />
          </label>
          <label className="text-xs font-bold text-slate-500">CALORIES (KCAL)
            <input value={manualCalories} onChange={(event) => setManualCalories(event.target.value)} type="number" min={0} max={10000} step={1} placeholder="e.g. 240" className="mt-2 w-full p-4 bg-slate-50 rounded-2xl outline-none focus:ring-2 focus:ring-emerald-500 text-sm text-slate-900" />
          </label>
          <button type="submit" disabled={busy || !manualName.trim() || manualCalories === ''} className="self-end bg-slate-900 hover:bg-slate-800 text-white px-5 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-50">
            <Plus size={18} /> {busy ? 'Saving…' : 'Add to log'}
          </button>
        </form>
      )}

      {meal && entryMode === 'ai' && (
        <div className="meal-result-card" aria-live="polite">
          <div className="meal-result-topline">
            <div>
              <span className="meal-result-eyebrow"><Check size={13} /> NEUTRILIN FOOD ASSISTANT</span>
              <h4>{meal.is_food ? `${meal.meal_type[0].toUpperCase()}${meal.meal_type.slice(1)} estimate` : services?.mealAnalysis === false ? 'Offline estimate unavailable' : 'Let’s try that again'}</h4>
            </div>
            {meal.is_food && <span className="balance-score"><Activity size={14} /> Balance {meal.health_score}/10</span>}
          </div>
          {meal.is_food ? (meal.needs_clarification ? (
            <div className="meal-clarification-panel">
              <div className="meal-clarification-mark"><Sparkles size={16} /></div>
              <div className="meal-clarification-copy">
                <strong>A quick detail for a better estimate</strong>
                {meal.clarifying_questions.map((question) => <p key={question}>{question}</p>)}
              </div>
              <form onSubmit={answerClarification} className="meal-clarification-form">
                <label htmlFor="meal-clarification-answer">YOUR ANSWER</label>
                <input id="meal-clarification-answer" value={clarificationAnswer} onChange={(event) => setClarificationAnswer(event.target.value)} placeholder="For example: 6 puris with potato filling" maxLength={500} />
                <button type="submit" className="agent-submit" disabled={busy || !clarificationAnswer.trim()}>
                  {busy ? <><LoaderCircle size={16} className="spin" /> Calculating…</> : 'Answer & estimate'}
                </button>
              </form>
            </div>
          ) : <>
              <div className="meal-items-list">
                {meal.items.map((item, index) => (
                  <div className="meal-item-row" key={`${item.name}-${index}`}>
                    <span className="meal-item-icon"><Utensils size={15} /></span>
                    <span className="meal-item-copy"><strong>{item.name}</strong><small>{item.quantity} · P {item.protein_g}g · C {item.carbs_g}g · F {item.fat_g}g</small></span>
                    <b>{item.calories} <small>kcal</small></b>
                  </div>
                ))}
              </div>
              <div className="meal-totals-card">
                <div className="meal-calorie-total"><span>TOTAL ESTIMATE</span><strong>{meal.totals.calories}<small> kcal</small></strong></div>
                <NutritionTotals totals={meal.totals || EMPTY_TOTALS} />
              </div>
              <p className="meal-coach-feedback">{meal.coach_feedback}</p>
              <button type="button" className="agent-submit meal-save-button" onClick={addAnalyzedMeal} disabled={busy}>
                {busy ? 'Saving…' : <><Plus size={16} /> Save meal with nutrition</>}
              </button>
            </>
          ) : <p className="meal-coach-feedback">{meal.coach_feedback}</p>}
          {meal.is_food && <p className="meal-estimate-disclaimer">Nutrition values are estimates, especially for photos and meals without measured portions.</p>}
          {meal.sources?.length > 0 && <div className="meal-source-list" aria-label="Nutrition reference links">
            <span>REFERENCE LINKS</span>
            {meal.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.title}</a>)}
          </div>}
        </div>
      )}

      {estimate && entryMode === 'usda' && (
        <div className="mt-5 p-4 md:p-5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2">
            <div><p className="font-bold text-emerald-950">Matches for “{estimate.searchTerm}” · {estimate.quantityText}</p><p className="text-xs text-emerald-800 mt-1">Choose the closest match from {estimate.source}.</p></div>
            <span className="text-xs font-semibold text-emerald-800">Review before logging</span>
          </div>
          <div className="mt-3 grid gap-2">
            {estimate.options.map((option, index) => (
              <label key={option.fdcId} className={`flex items-center justify-between gap-4 p-3 rounded-xl border cursor-pointer ${selected === index ? 'bg-white border-emerald-400' : 'bg-white/60 border-emerald-100'}`}>
                <span className="flex items-center gap-3 min-w-0"><input type="radio" name="food-match" checked={selected === index} onChange={() => setSelected(index)} className="accent-emerald-600" /><span className="text-sm text-slate-700 truncate">{option.name}<span className="block text-xs text-slate-400">{option.portionGrams} g · {option.caloriesPer100g} kcal / 100 g · {option.dataType}</span></span></span>
                <b className="shrink-0 text-slate-900">{option.calories} kcal</b>
              </label>
            ))}
          </div>
          <button type="button" onClick={addUSDAEstimate} disabled={busy} className="mt-4 bg-slate-900 hover:bg-slate-800 text-white px-5 py-3 rounded-xl font-bold flex items-center gap-2 disabled:opacity-50"><Plus size={18} />{busy ? 'Saving…' : 'Add selected estimate to log'}</button>
        </div>
      )}

      {success && <div role="status" className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-sm text-emerald-800">{success}</div>}
      {error && <div role="alert" className="mt-4 p-3.5 rounded-2xl bg-red-50 border border-red-100 text-sm text-red-700">{error}</div>}
      <p className="agent-footnote">Photo data is used to create this estimate and is not stored with your meal log.</p>
    </section>
  );
}
