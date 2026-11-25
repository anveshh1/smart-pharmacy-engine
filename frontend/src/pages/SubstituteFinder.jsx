import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  Boxes,
  CheckCircle2,
  GitMerge,
  Search,
  Sparkles,
  Tag,
  XCircle,
} from 'lucide-react';
import api, { getErrorMessage } from '../api';

export default function SubstituteFinder() {
  const [searchParams] = useSearchParams();
  const [meds, setMeds] = useState([]);
  const [batches, setBatches] = useState([]);
  const [selectedMedId, setSelectedMedId] = useState('');
  const [queryFilter, setQueryFilter] = useState('');
  const [substitutes, setSubstitutes] = useState(null);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const runSubstituteSearch = async (medId) => {
    if (!medId) return;
    setSearching(true);
    setError('');
    try {
      const res = await api.get(`/substitutes/${medId}`);
      setSubstitutes(res.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Substitute graph lookup failed.'));
      setSubstitutes([]);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        const [medsRes, batchesRes] = await Promise.all([
          api.get('/medications'),
          api.get('/batches', { params: { status: 'active' } }),
        ]);
        const medList = medsRes.data || [];
        setMeds(medList);
        setBatches(batchesRes.data || []);

        const paramId = searchParams.get('medId');
        const initialId =
          paramId && medList.some((m) => String(m.id) === paramId)
            ? paramId
            : medList[0]
              ? String(medList[0].id)
              : '';
        setSelectedMedId(initialId);
        if (initialId) {
          await runSubstituteSearch(initialId);
        }
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load medications for substitute finder.'));
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [searchParams]);

  const stockByMed = batches.reduce((acc, b) => {
    acc[b.medication_id] = (acc[b.medication_id] || 0) + (b.quantity || 0);
    return acc;
  }, {});

  const visibleMeds = meds.filter(
    (m) => !queryFilter.trim() || m.name.toLowerCase().includes(queryFilter.trim().toLowerCase()),
  );

  const selectedMed = meds.find((m) => String(m.id) === String(selectedMedId));
  const selectedStock = selectedMed ? stockByMed[selectedMed.id] || 0 : 0;

  const handleSelectAndSearch = (medId) => {
    setSelectedMedId(String(medId));
    runSubstituteSearch(medId);
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 shadow-sm">
          {error}
        </div>
      )}

      {/* Search & Brand Selector Hero Card */}
      <div className="card-surface p-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Filter Catalog
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={queryFilter}
                onChange={(e) => setQueryFilter(e.target.value)}
                placeholder="Type brand name (e.g., Crocin)..."
                className="input-field pl-10"
              />
            </div>
          </div>

          <div className="lg:col-span-5">
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Target Out-of-Stock Medication
            </label>
            <select
              value={selectedMedId}
              onChange={(e) => handleSelectAndSearch(e.target.value)}
              className="input-field"
              disabled={loading || visibleMeds.length === 0}
            >
              {visibleMeds.length === 0 ? (
                <option value="">No matching medications</option>
              ) : (
                visibleMeds.map((m) => {
                  const qty = stockByMed[m.id] || 0;
                  return (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.type}) — {qty === 0 ? 'OUT OF STOCK' : `${qty} units`}
                    </option>
                  );
                })
              )}
            </select>
          </div>

          <div className="lg:col-span-3">
            <button
              type="button"
              onClick={() => runSubstituteSearch(selectedMedId)}
              disabled={!selectedMedId || searching}
              className="btn-primary w-full"
            >
              <ArrowLeftRight className="h-4 w-4" />
              {searching ? 'Traversing Graph...' : 'Find Substitutes'}
            </button>
          </div>
        </div>

        {/* Selected Drug Status Strip */}
        {selectedMed && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-bold text-slate-900">{selectedMed.name}</span>
              <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-indigo-700">
                {selectedMed.type}
              </span>
              {selectedMed.dosage_unit && (
                <span className="text-xs font-medium text-slate-500">{selectedMed.dosage_unit}</span>
              )}
              {selectedMed.unit_cost != null && (
                <span className="text-xs font-semibold text-slate-700">
                  ₹{Number(selectedMed.unit_cost).toFixed(2)} / unit
                </span>
              )}
            </div>

            {selectedStock === 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800 ring-1 ring-rose-300">
                <XCircle className="h-3.5 w-3.5" /> Out of Stock (0 units)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> {selectedStock} units in stock
              </span>
            )}
          </div>
        )}
      </div>

      {/* Results Area */}
      {substitutes !== null && selectedMed && (
        <div className="space-y-5">
          {substitutes.length === 0 ? (
            <div className="card-surface border-l-4 border-l-amber-500 p-6">
              <h3 className="text-base font-bold text-slate-900">
                No in-stock bio-equivalent substitutes found
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Verify that <strong>{selectedMed.name}</strong> and candidate generics are linked to a
                shared active ingredient on the Medications page, and that candidate substitutes have
                active stock batches.
              </p>
            </div>
          ) : (
            <>
              {/* 2-Hop Graph Traversal Callout Banner */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50 to-white p-5 shadow-md">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-500/25">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-emerald-950">
                      {substitutes.length} In-Stock Generic Substitute
                      {substitutes.length > 1 ? 's' : ''} Ranked
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-800">
                      <span className="rounded-md bg-white px-2 py-0.5 font-semibold shadow-sm">
                        {selectedMed.name}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-teal-600" />
                      <span className="inline-flex items-center gap-1 rounded-md bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-800">
                        <GitMerge className="h-3 w-3" /> {substitutes[0].shared_ingredient}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-teal-600" />
                      <span className="rounded-md bg-emerald-600 px-2 py-0.5 font-semibold text-white">
                        {substitutes[0].name} (Top Match)
                      </span>
                    </div>
                  </div>
                </div>

                <Link to="/batches" className="btn-teal">
                  <Boxes className="h-4 w-4" /> Dispense Substitute
                </Link>
              </div>

              {/* Ranked Substitute Cards Grid */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {substitutes.map((sub, idx) => {
                  const scorePct = Math.round((sub.equivalence_score || 0) * 100);
                  const savings =
                    selectedMed.unit_cost && sub.unit_cost
                      ? Number(selectedMed.unit_cost) - Number(sub.unit_cost)
                      : 0;

                  const scoreBadge =
                    scorePct >= 90
                      ? 'bg-emerald-100 text-emerald-800 ring-emerald-300'
                      : scorePct >= 75
                        ? 'bg-indigo-100 text-indigo-800 ring-indigo-300'
                        : 'bg-amber-100 text-amber-800 ring-amber-300';

                  const barColor =
                    scorePct >= 90
                      ? 'bg-emerald-500'
                      : scorePct >= 75
                        ? 'bg-indigo-600'
                        : 'bg-amber-500';

                  return (
                    <div
                      key={sub.medication_id}
                      className={`card-surface relative overflow-hidden p-6 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lg ${
                        idx === 0 ? 'ring-2 ring-emerald-500/40' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                              #{idx + 1}
                            </span>
                            <h4 className="text-lg font-bold text-slate-900">{sub.name}</h4>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200">
                              <GitMerge className="h-3 w-3" />
                              Shared: {sub.shared_ingredient}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                              <CheckCircle2 className="h-3 w-3" />
                              {sub.total_quantity} units ({sub.available_batches} batch
                              {sub.available_batches !== 1 ? 'es' : ''})
                            </span>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${scoreBadge}`}
                        >
                          {scorePct}% Match
                        </span>
                      </div>

                      {/* Match Score Progress Bar */}
                      <div className="mt-4">
                        <div className="mb-1 flex justify-between text-xs text-slate-500">
                          <span>Bio-Equivalence Score</span>
                          <span className="font-semibold text-slate-700">
                            {Number(sub.equivalence_score).toFixed(3)}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all ${barColor}`}
                            style={{ width: `${scorePct}%` }}
                          />
                        </div>
                      </div>

                      {/* Cost & Savings Footer */}
                      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                        <div className="flex items-center gap-2">
                          <Tag className="h-4 w-4 text-slate-400" />
                          <span className="text-sm font-bold text-slate-900">
                            {sub.unit_cost > 0 ? `₹${Number(sub.unit_cost).toFixed(2)} / unit` : 'Cost N/A'}
                          </span>
                        </div>

                        {savings > 0 && (
                          <span className="rounded-full bg-teal-100 px-3 py-1 text-xs font-bold text-teal-800">
                            Saves ₹{savings.toFixed(2)} / unit
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
