import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  GitFork,
  Pill,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import api, { getErrorMessage } from '../api';

const INITIAL_MED_FORM = {
  name: '',
  type: 'brand',
  dosage_unit: '',
  unit_cost: '',
  therapeutic_class: '',
  ingredient_name: '',
  strength: '',
  equivalence_score: '1.0',
};

export default function Medications() {
  const [meds, setMeds] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  // Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [medToArchive, setMedToArchive] = useState(null);
  const [medForm, setMedForm] = useState(INITIAL_MED_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [archiving, setArchiving] = useState(false);

  // Link ingredient modal state
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkForm, setLinkForm] = useState({
    medication_id: '',
    ingredient_name: '',
    strength: '',
    equivalence_score: '1.0',
  });

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [medsRes, ingRes] = await Promise.all([
        api.get('/medications'),
        api.get('/ingredients'),
      ]);
      setMeds(medsRes.data || []);
      setIngredients(ingRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to fetch medication catalog.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [medsRes, ingRes] = await Promise.all([
          api.get('/medications'),
          api.get('/ingredients'),
        ]);
        if (!cancelled) {
          setMeds(medsRes.data || []);
          setIngredients(ingRes.data || []);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Failed to fetch medication catalog.'));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const ensureIngredientAndLink = async (medId, ingredientName, strength, eqScore) => {
    const cleanName = ingredientName.trim();
    if (!cleanName) return;

    let ing = ingredients.find((i) => i.name.toLowerCase() === cleanName.toLowerCase());
    if (!ing) {
      const ingRes = await api.post('/ingredients', { name: cleanName });
      ing = ingRes.data;
    }
    await api.post(`/medications/${medId}/ingredients`, {
      ingredient_id: ing.id,
      strength: strength?.trim() || null,
      equivalence_score: Number(eqScore) || 1.0,
    });
  };

  const handleAddMedication = async (e) => {
    e.preventDefault();
    if (!medForm.name.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        name: medForm.name.trim(),
        type: medForm.type,
        dosage_unit: medForm.dosage_unit.trim() || null,
        unit_cost: medForm.unit_cost ? Number(medForm.unit_cost) : null,
        therapeutic_class: medForm.therapeutic_class.trim() || null,
      };
      const res = await api.post('/medications', payload);
      if (medForm.ingredient_name.trim()) {
        await ensureIngredientAndLink(
          res.data.id,
          medForm.ingredient_name,
          medForm.strength,
          medForm.equivalence_score,
        );
      }
      setBanner(`Added "${res.data.name}" to the medication catalog.`);
      setMedForm(INITIAL_MED_FORM);
      setShowAddModal(false);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create medication.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLinkIngredient = async (e) => {
    e.preventDefault();
    if (!linkForm.medication_id || !linkForm.ingredient_name.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      await ensureIngredientAndLink(
        Number(linkForm.medication_id),
        linkForm.ingredient_name,
        linkForm.strength,
        linkForm.equivalence_score,
      );
      setBanner(`Linked active ingredient "${linkForm.ingredient_name.trim()}" into substitute graph.`);
      setLinkForm({ medication_id: '', ingredient_name: '', strength: '', equivalence_score: '1.0' });
      setShowLinkModal(false);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not link ingredient (it may already be linked).'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSoftDelete = async (med) => {
    setError('');
    setArchiving(true);
    try {
      await api.delete(`/medications/${med.id}`);
      setBanner(`Archived "${med.name}" from active catalog.`);
      setMedToArchive(null);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to archive medication.'));
    } finally {
      setArchiving(false);
    }
  };

  const filteredMeds = meds.filter((m) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      m.name.toLowerCase().includes(q) ||
      (m.therapeutic_class || '').toLowerCase().includes(q) ||
      (m.dosage_unit || '').toLowerCase().includes(q);
    const matchesType = typeFilter === 'all' || m.type?.toLowerCase() === typeFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6">
      {banner && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 shadow-sm">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {banner}
          </span>
          <button type="button" onClick={() => setBanner('')} className="text-emerald-700 hover:text-emerald-900">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 shadow-sm">
          {error}
        </div>
      )}

      {/* Filter & Action Toolbar */}
      <div className="card-surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search medication, dosage, or therapeutic class..."
              className="input-field pl-10"
            />
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {['all', 'brand', 'generic'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                  typeFilter === t
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {meds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setLinkForm((prev) => ({ ...prev, medication_id: String(meds[0].id) }));
                setShowLinkModal(true);
              }}
              className="btn-secondary"
            >
              <GitFork className="h-4 w-4 text-teal-600" />
              Link Ingredient
            </button>
          )}
          <button type="button" onClick={() => setShowAddModal(true)} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Medication
          </button>
        </div>
      </div>

      {/* Sleek Catalog Table (raw DB id hidden) */}
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Medication Name</th>
                <th className="px-6 py-3.5">Category</th>
                <th className="px-6 py-3.5">Dosage Unit</th>
                <th className="px-6 py-3.5">Unit Cost</th>
                <th className="px-6 py-3.5">Therapeutic Class</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                    Loading medication catalog...
                  </td>
                </tr>
              ) : filteredMeds.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <Pill className="h-6 w-6" />
                      </div>
                      <p className="mt-3 text-sm font-semibold text-slate-800">No medications found</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Add a drug formulation using the &ldquo;Add Medication&rdquo; button above.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredMeds.map((med) => (
                  <tr key={med.id} className="transition-colors hover:bg-indigo-50/30">
                    <td className="px-6 py-4 font-semibold text-slate-900">{med.name}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          med.type === 'brand'
                            ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                            : 'bg-teal-50 text-teal-700 ring-1 ring-teal-200'
                        }`}
                      >
                        {med.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-600">{med.dosage_unit || '—'}</td>
                    <td className="px-6 py-4 font-semibold text-slate-800">
                      {med.unit_cost != null ? `₹${Number(med.unit_cost).toFixed(2)}` : '—'}
                    </td>
                    <td className="px-6 py-4">
                      {med.therapeutic_class ? (
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          {med.therapeutic_class}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/substitutes?medId=${med.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-100"
                          title="Find generic substitutes"
                        >
                          <ArrowLeftRight className="h-3.5 w-3.5" />
                          Substitutes
                        </Link>
                        <button
                          type="button"
                          onClick={() => setMedToArchive(med)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          title="Archive medication"
                          aria-label={`Archive ${med.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Medication Modal (compact multi-column layout) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <Pill className="h-5 w-5" />
                <h3 className="text-base font-bold">Add New Medication</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddMedication} className="space-y-5 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Medication Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={medForm.name}
                    onChange={(e) => setMedForm({ ...medForm, name: e.target.value })}
                    placeholder="e.g., Crocin Advance"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Category
                  </label>
                  <select
                    value={medForm.type}
                    onChange={(e) => setMedForm({ ...medForm, type: e.target.value })}
                    className="input-field"
                  >
                    <option value="brand">Brand</option>
                    <option value="generic">Generic</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Dosage Unit
                  </label>
                  <input
                    type="text"
                    value={medForm.dosage_unit}
                    onChange={(e) => setMedForm({ ...medForm, dosage_unit: e.target.value })}
                    placeholder="e.g., 500mg tablet"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Unit Cost (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={medForm.unit_cost}
                    onChange={(e) => setMedForm({ ...medForm, unit_cost: e.target.value })}
                    placeholder="25.00"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Therapeutic Class
                  </label>
                  <input
                    type="text"
                    value={medForm.therapeutic_class}
                    onChange={(e) => setMedForm({ ...medForm, therapeutic_class: e.target.value })}
                    placeholder="e.g., Analgesic"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-4">
                <p className="mb-3 text-xs font-bold uppercase tracking-wider text-teal-800">
                  Optional: Wire into Substitute Graph
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Active Ingredient
                    </label>
                    <input
                      type="text"
                      value={medForm.ingredient_name}
                      onChange={(e) => setMedForm({ ...medForm, ingredient_name: e.target.value })}
                      placeholder="e.g., Paracetamol"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">Strength</label>
                    <input
                      type="text"
                      value={medForm.strength}
                      onChange={(e) => setMedForm({ ...medForm, strength: e.target.value })}
                      placeholder="500mg"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Equivalence Score
                    </label>
                    <input
                      type="number"
                      min="0.1"
                      max="1.0"
                      step="0.05"
                      value={medForm.equivalence_score}
                      onChange={(e) => setMedForm({ ...medForm, equivalence_score: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setShowAddModal(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  <Plus className="h-4 w-4" />
                  {submitting ? 'Saving...' : 'Save Medication'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Link Ingredient Modal */}
      {showLinkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-teal-600 to-emerald-600 px-6 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <GitFork className="h-5 w-5" />
                <h3 className="text-base font-bold">Link Active Ingredient</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowLinkModal(false)}
                className="rounded-lg p-1 text-white/80 hover:bg-white/15 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleLinkIngredient} className="space-y-4 p-6">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Target Medication
                </label>
                <select
                  required
                  value={linkForm.medication_id}
                  onChange={(e) => setLinkForm({ ...linkForm, medication_id: e.target.value })}
                  className="input-field"
                >
                  {meds.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Active Ingredient *
                  </label>
                  <input
                    type="text"
                    required
                    list="known-ingredients"
                    value={linkForm.ingredient_name}
                    onChange={(e) => setLinkForm({ ...linkForm, ingredient_name: e.target.value })}
                    placeholder="e.g., Paracetamol"
                    className="input-field"
                  />
                  <datalist id="known-ingredients">
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.name} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Equivalence
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={linkForm.equivalence_score}
                    onChange={(e) => setLinkForm({ ...linkForm, equivalence_score: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Strength
                </label>
                <input
                  type="text"
                  value={linkForm.strength}
                  onChange={(e) => setLinkForm({ ...linkForm, strength: e.target.value })}
                  placeholder="e.g., 500mg"
                  className="input-field"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setShowLinkModal(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-teal">
                  Link Ingredient
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {medToArchive && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm"
          onClick={() => !archiving && setMedToArchive(null)}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="archive-medication-title"
            aria-describedby="archive-medication-description"
            className="w-full max-w-md rounded-3xl border border-white/80 bg-white/90 p-6 shadow-[0_24px_80px_rgba(15,23,42,0.25)] backdrop-blur-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-100">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 id="archive-medication-title" className="mt-4 text-lg font-semibold tracking-tight text-slate-900">
              Archive this medication?
            </h3>
            <p id="archive-medication-description" className="mt-2 text-sm leading-6 text-slate-600">
              <span className="font-semibold text-slate-800">{medToArchive.name}</span> will be removed from the active catalog. You can cancel and keep it in place.
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setMedToArchive(null)}
                disabled={archiving}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSoftDelete(medToArchive)}
                disabled={archiving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Trash2 className="h-4 w-4" />
                {archiving ? 'Archiving…' : 'Yes, archive'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
