import { useEffect, useState } from 'react';
import {
  Boxes,
  CheckCircle2,
  PackagePlus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import api, { getErrorMessage } from '../api';

function getDaysUntil(dateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${dateStr}T00:00:00`);
  return Math.round((exp - today) / 86400000);
}

function getDefaultExpiry() {
  const d = new Date();
  d.setDate(d.getDate() + 90);
  return d.toISOString().split('T')[0];
}

export default function Batches() {
  const [meds, setMeds] = useState([]);
  const [batches, setBatches] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');

  // Add batch form state
  const [batchForm, setBatchForm] = useState({
    medication_id: '',
    lot_number: '',
    quantity: '100',
    expiry_date: getDefaultExpiry(),
    shelf_location: '',
    storage_condition: 'Room temp',
  });
  const [addingBatch, setAddingBatch] = useState(false);

  // Dispense FEFO form state
  const [dispenseForm, setDispenseForm] = useState({
    medication_id: '',
    quantity: '10',
  });
  const [dispensing, setDispensing] = useState(false);
  const [fefoReceipt, setFefoReceipt] = useState(null);

  const applyLoaded = (medList, batchList) => {
    setMeds(medList);
    setBatches(batchList);
    if (medList.length > 0) {
      setBatchForm((prev) => ({
        ...prev,
        medication_id: prev.medication_id || String(medList[0].id),
      }));
      setDispenseForm((prev) => ({
        ...prev,
        medication_id: prev.medication_id || String(medList[0].id),
      }));
    }
  };

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [medsRes, batchesRes] = await Promise.all([
        api.get('/medications'),
        api.get('/batches'),
      ]);
      applyLoaded(medsRes.data || [], batchesRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load stock batches.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [medsRes, batchesRes] = await Promise.all([
          api.get('/medications'),
          api.get('/batches'),
        ]);
        if (!cancelled) {
          applyLoaded(medsRes.data || [], batchesRes.data || []);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Failed to load stock batches.'));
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

  const medLookup = Object.fromEntries(meds.map((m) => [m.id, m.name]));

  const handleAddBatch = async (e) => {
    e.preventDefault();
    if (!batchForm.medication_id || !batchForm.lot_number.trim()) return;
    setAddingBatch(true);
    setError('');
    try {
      const res = await api.post('/batches', {
        medication_id: Number(batchForm.medication_id),
        lot_number: batchForm.lot_number.trim(),
        quantity: Number(batchForm.quantity),
        expiry_date: batchForm.expiry_date,
        shelf_location: batchForm.shelf_location.trim() || null,
        storage_condition: batchForm.storage_condition,
      });
      setBanner(`Added batch ${res.data.lot_number} (${res.data.quantity} units) to inventory.`);
      setBatchForm((prev) => ({
        ...prev,
        lot_number: '',
        quantity: '100',
        shelf_location: '',
      }));
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create batch.'));
    } finally {
      setAddingBatch(false);
    }
  };

  const handleDispense = async (e) => {
    e.preventDefault();
    if (!dispenseForm.medication_id) return;
    setDispensing(true);
    setError('');
    setFefoReceipt(null);
    try {
      const res = await api.post(`/batches/${dispenseForm.medication_id}/dispense`, {
        quantity: Number(dispenseForm.quantity),
      });
      setFefoReceipt({
        medName: medLookup[res.data.medication_id] || `Medication #${res.data.medication_id}`,
        lotNumber: res.data.lot_number,
        dispensedQty: Number(dispenseForm.quantity),
        remainingQty: res.data.quantity,
        expiryDate: res.data.expiry_date,
        shelfLocation: res.data.shelf_location,
      });
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'FEFO dispense failed.'));
    } finally {
      setDispensing(false);
    }
  };

  const handleDeleteBatch = async (batch) => {
    setError('');
    try {
      await api.delete(`/batches/${batch.id}`);
      setBanner(`Purged batch ${batch.lot_number}.`);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete batch.'));
    }
  };

  const filteredBatches = batches.filter(
    (b) => statusFilter === 'all' || b.status === statusFilter,
  );

  const statusStyles = {
    active: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    consumed: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
    quarantined: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
    disposed: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  };

  return (
    <div className="space-y-6">
      {banner && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 shadow-sm">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {banner}
          </span>
          <button type="button" onClick={() => setBanner('')} className="text-emerald-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 shadow-sm">
          {error}
        </div>
      )}

      {/* Side-by-Side Action Cards: Add New Batch | Dispense (FEFO) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left Card: Add New Batch */}
        <div className="card-surface overflow-hidden">
          <div className="flex items-center gap-3 border-b border-indigo-100 bg-gradient-to-r from-indigo-50 via-blue-50 to-white px-6 py-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-500/25">
              <PackagePlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Add New Stock Batch</h3>
              <p className="text-xs text-slate-500">Ingests a lot and pushes it onto the Min-Heap tracker</p>
            </div>
          </div>

          <form onSubmit={handleAddBatch} className="space-y-4 p-6">
            {meds.length === 0 ? (
              <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
                Register at least one medication on the Medications page before adding batches.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Medication *
                    </label>
                    <select
                      required
                      value={batchForm.medication_id}
                      onChange={(e) => setBatchForm({ ...batchForm, medication_id: e.target.value })}
                      className="input-field"
                    >
                      {meds.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.type})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      LOT Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={batchForm.lot_number}
                      onChange={(e) => setBatchForm({ ...batchForm, lot_number: e.target.value })}
                      placeholder="e.g., LOT-2026-041"
                      className="input-field"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Quantity
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={batchForm.quantity}
                      onChange={(e) => setBatchForm({ ...batchForm, quantity: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Expiry Date
                    </label>
                    <input
                      type="date"
                      required
                      value={batchForm.expiry_date}
                      onChange={(e) => setBatchForm({ ...batchForm, expiry_date: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Storage
                    </label>
                    <select
                      value={batchForm.storage_condition}
                      onChange={(e) => setBatchForm({ ...batchForm, storage_condition: e.target.value })}
                      className="input-field"
                    >
                      <option value="Room temp">Room temp</option>
                      <option value="Refrigerated">Refrigerated</option>
                      <option value="Frozen">Frozen</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Shelf Location
                    </label>
                    <input
                      type="text"
                      value={batchForm.shelf_location}
                      onChange={(e) => setBatchForm({ ...batchForm, shelf_location: e.target.value })}
                      placeholder="e.g., Aisle B-3"
                      className="input-field"
                    />
                  </div>
                  <button type="submit" disabled={addingBatch} className="btn-primary sm:w-auto">
                    <PackagePlus className="h-4 w-4" />
                    {addingBatch ? 'Adding...' : 'Add Batch'}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>

        {/* Right Card: Dispense (FEFO) */}
        <div className="card-surface flex flex-col justify-between overflow-hidden">
          <div>
            <div className="flex items-center gap-3 border-b border-teal-100 bg-gradient-to-r from-teal-50 via-emerald-50 to-white px-6 py-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white shadow-md shadow-teal-500/25">
                <Send className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Dispense Stock (FEFO)</h3>
                <p className="text-xs text-slate-500">
                  First-Expired-First-Out: automatically pulls from the soonest-expiring active lot
                </p>
              </div>
            </div>

            <form onSubmit={handleDispense} className="space-y-4 p-6">
              {meds.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  No medications available to dispense.
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Medication to Dispense
                      </label>
                      <select
                        required
                        value={dispenseForm.medication_id}
                        onChange={(e) => setDispenseForm({ ...dispenseForm, medication_id: e.target.value })}
                        className="input-field"
                      >
                        {meds.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.type})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Units
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={dispenseForm.quantity}
                        onChange={(e) => setDispenseForm({ ...dispenseForm, quantity: e.target.value })}
                        className="input-field"
                      />
                    </div>
                  </div>

                  <button type="submit" disabled={dispensing} className="btn-teal w-full">
                    <Send className="h-4 w-4" />
                    {dispensing ? 'Dispensing...' : 'Dispense Earliest-Expiring Lot (FEFO)'}
                  </button>
                </>
              )}

              {fefoReceipt && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <div className="flex items-center gap-2 font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    FEFO Dispatch Confirmed
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                    Pulled <strong>{fefoReceipt.dispensedQty} units</strong> of{' '}
                    <strong>{fefoReceipt.medName}</strong> from lot{' '}
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono font-bold">
                      {fefoReceipt.lotNumber}
                    </span>{' '}
                    {fefoReceipt.shelfLocation ? `(Shelf ${fefoReceipt.shelfLocation}) ` : ''}
                    expiring <strong>{fefoReceipt.expiryDate}</strong>. Remaining lot balance:{' '}
                    <strong>{fefoReceipt.remainingQty}</strong>.
                  </p>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>

      {/* Batches Inventory Table */}
      <div className="card-surface overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Boxes className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">Inventory Stock Batches</h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
              {filteredBatches.length} lots
            </span>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {['all', 'active', 'consumed', 'quarantined', 'disposed'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  statusFilter === s
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Medication</th>
                <th className="px-6 py-3.5">LOT Number</th>
                <th className="px-6 py-3.5">Quantity</th>
                <th className="px-6 py-3.5">Expiry Date</th>
                <th className="px-6 py-3.5">Shelf Location</th>
                <th className="px-6 py-3.5">Storage Condition</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    Loading stock batches...
                  </td>
                </tr>
              ) : filteredBatches.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-sm text-slate-500">
                    No batches found for this status filter.
                  </td>
                </tr>
              ) : (
                filteredBatches.map((batch) => {
                  const daysLeft = getDaysUntil(batch.expiry_date);
                  const isActive = batch.status === 'active';
                  const expiryBadge =
                    isActive && daysLeft < 7
                      ? 'bg-rose-100 text-rose-800 ring-1 ring-rose-300'
                      : isActive && daysLeft < 30
                        ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-300'
                        : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200';

                  return (
                    <tr key={batch.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-6 py-4 font-semibold text-slate-900">
                        {medLookup[batch.medication_id] || `Medication #${batch.medication_id}`}
                      </td>
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-700">
                        {batch.lot_number}
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-800">{batch.quantity} units</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-700">{batch.expiry_date}</span>
                          {isActive && (
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${expiryBadge}`}>
                              {daysLeft < 0 ? 'Expired' : `${daysLeft}d`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-600">{batch.shelf_location || '—'}</td>
                      <td className="px-6 py-4 text-slate-600">{batch.storage_condition || '—'}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            statusStyles[batch.status] || statusStyles.active
                          }`}
                        >
                          {batch.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteBatch(batch)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          title="Purge batch"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
