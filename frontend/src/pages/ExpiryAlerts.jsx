import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeftRight,
  BellRing,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import api, { getErrorMessage } from '../api';

export default function ExpiryAlerts() {
  const [horizon, setHorizon] = useState(30);
  const [meds, setMeds] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkingHeap, setCheckingHeap] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const loadData = async (days = horizon) => {
    setLoading(true);
    setError('');
    try {
      const [medsRes, upRes, alertsRes] = await Promise.all([
        api.get('/medications'),
        api.get('/expiry/upcoming', { params: { days } }),
        api.get('/expiry/alerts'),
      ]);
      setMeds(medsRes.data || []);
      setUpcoming(upRes.data || []);
      setAlerts(alertsRes.data || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load expiry alert data.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [medsRes, upRes, alertsRes] = await Promise.all([
          api.get('/medications'),
          api.get('/expiry/upcoming', { params: { days: horizon } }),
          api.get('/expiry/alerts'),
        ]);
        if (!cancelled) {
          setMeds(medsRes.data || []);
          setUpcoming(upRes.data || []);
          setAlerts(alertsRes.data || []);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Failed to load expiry alert data.'));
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
  }, [horizon]);

  const handleRunHeapCheck = async () => {
    setCheckingHeap(true);
    setError('');
    try {
      const res = await api.post('/expiry/check', {});
      setToast(`Min-Heap scan finished: ${res.data.alerts_created} new alert(s) logged.`);
      await loadData(horizon);
    } catch (err) {
      setError(getErrorMessage(err, 'Heap expiry check failed.'));
    } finally {
      setCheckingHeap(false);
    }
  };

  const handleDisposeBatch = async (batchId, lotNumber) => {
    setError('');
    try {
      await api.delete(`/batches/${batchId}`);
      setToast(`Quarantined and disposed batch ${lotNumber}.`);
      await loadData(horizon);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to dispose batch.'));
    }
  };

  const medLookup = Object.fromEntries(meds.map((m) => [m.id, m.name]));

  const redItems = upcoming.filter((u) => u.days_remaining < 7);
  const yellowItems = upcoming.filter((u) => u.days_remaining >= 7 && u.days_remaining < 30);
  const greenItems = upcoming.filter((u) => u.days_remaining >= 30);

  const redUnits = redItems.reduce((acc, i) => acc + (i.quantity || 0), 0);
  const yellowUnits = yellowItems.reduce((acc, i) => acc + (i.quantity || 0), 0);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-900 shadow-sm">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-indigo-600" />
            {toast}
          </span>
          <button type="button" onClick={() => setToast('')} className="text-xs font-bold underline">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 shadow-sm">
          {error}
        </div>
      )}

      {/* Control Bar: Lookahead Horizon & Manual Heap Scan */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Lookahead Horizon:
          </span>
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {[7, 30, 60, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setHorizon(d)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  horizon === d
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {d} Days
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleRunHeapCheck}
          disabled={checkingHeap}
          className="btn-primary"
        >
          <RefreshCw className={`h-4 w-4 ${checkingHeap ? 'animate-spin' : ''}`} />
          {checkingHeap ? 'Scanning Heap...' : 'Run Heap Expiry Check'}
        </button>
      </div>

      {/* High-Visibility Status Color Cards (Red / Yellow / Green) */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {/* RED: < 7 Days */}
        <div className="rounded-xl border border-rose-200 bg-gradient-to-br from-rose-50 via-white to-white p-5 shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
                <AlertOctagon className="h-3.5 w-3.5" /> CRITICAL (&lt; 7 Days)
              </span>
              <p className="mt-3 text-3xl font-extrabold text-rose-900">{redItems.length} Batches</p>
              <p className="mt-1 text-xs font-semibold text-rose-700">
                {redUnits.toLocaleString()} units require immediate quarantine or urgent FEFO
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
              <ShieldAlert className="h-6 w-6" />
            </div>
          </div>
        </div>

        {/* YELLOW: 7 - 29 Days */}
        <div className="rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-white p-5 shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-white shadow-sm">
                <AlertTriangle className="h-3.5 w-3.5" /> WARNING (&lt; 30 Days)
              </span>
              <p className="mt-3 text-3xl font-extrabold text-amber-900">{yellowItems.length} Batches</p>
              <p className="mt-1 text-xs font-semibold text-amber-700">
                {yellowUnits.toLocaleString()} units — prioritize markdown or FEFO rotation
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <AlertTriangle className="h-6 w-6" />
            </div>
          </div>
        </div>

        {/* GREEN / HEALTHY + ALERT QUEUE */}
        <div className="rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white p-5 shadow-md">
          <div className="flex items-start justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
                <CheckCircle2 className="h-3.5 w-3.5" /> HEALTHY (&ge; 30 Days)
              </span>
              <p className="mt-3 text-3xl font-extrabold text-emerald-900">
                {greenItems.length} Safe Lots
              </p>
              <p className="mt-1 text-xs font-semibold text-emerald-700">
                {alerts.length} persisted Min-Heap alert{alerts.length !== 1 ? 's' : ''} in queue
              </p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <BellRing className="h-6 w-6" />
            </div>
          </div>
        </div>
      </div>

      {/* Color-Coded Expiry Watchlist Table */}
      <div className="card-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Expiring Stock Priority Queue (Next {horizon} Days)
            </h3>
            <p className="text-xs text-slate-500">
              Ordered soonest-first directly from Min-Heap expiration timestamps
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Urgency Status</th>
                <th className="px-6 py-3.5">Medication</th>
                <th className="px-6 py-3.5">LOT Number</th>
                <th className="px-6 py-3.5">Quantity</th>
                <th className="px-6 py-3.5">Expiry Date</th>
                <th className="px-6 py-3.5">Shelf Location</th>
                <th className="px-6 py-3.5 text-right">Quarantine / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    Loading expiry queue...
                  </td>
                </tr>
              ) : upcoming.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center">
                      <CheckCircle2 className="h-10 w-10 text-emerald-500" />
                      <p className="mt-2 text-sm font-semibold text-slate-800">
                        No batches expiring within {horizon} days
                      </p>
                      <p className="text-xs text-slate-500">
                        Expand the lookahead horizon above or ingest new batches.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                upcoming.map((item) => {
                  const days = item.days_remaining;
                  const isRed = days < 7;
                  const isYellow = days >= 7 && days < 30;

                  const rowClass = isRed
                    ? 'bg-rose-50/70 hover:bg-rose-100/60 border-l-4 border-l-rose-600'
                    : isYellow
                      ? 'bg-amber-50/70 hover:bg-amber-100/60 border-l-4 border-l-amber-500'
                      : 'bg-emerald-50/40 hover:bg-emerald-50 border-l-4 border-l-emerald-500';

                  const pillClass = isRed
                    ? 'bg-rose-600 text-white'
                    : isYellow
                      ? 'bg-amber-500 text-white'
                      : 'bg-emerald-600 text-white';

                  const label =
                    days < 0
                      ? `EXPIRED (${Math.abs(days)}d ago)`
                      : isRed
                        ? `CRITICAL · ${days}d left`
                        : isYellow
                          ? `WARNING · ${days}d left`
                          : `SAFE · ${days}d left`;

                  return (
                    <tr key={item.batch_id} className={`transition-colors ${rowClass}`}>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold shadow-sm ${pillClass}`}
                        >
                          {label}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-900">
                        {medLookup[item.medication_id] || `Medication #${item.medication_id}`}
                      </td>
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-700">
                        {item.lot_number}
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-800">{item.quantity} units</td>
                      <td className="px-6 py-4 text-slate-700">{item.expiry_date}</td>
                      <td className="px-6 py-4 text-slate-600">{item.shelf_location || '—'}</td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/substitutes?medId=${item.medication_id}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-indigo-50"
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                            Substitute
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDisposeBatch(item.batch_id, item.lot_number)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700"
                            title="Quarantine & dispose lot"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Quarantine
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Persisted Alerts Log */}
      <div className="card-surface p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Persisted Min-Heap Alert Records</h3>
            <p className="text-xs text-slate-500">
              Alerts created by background scans or &ldquo;Run Heap Expiry Check&rdquo;
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            {alerts.length} active
          </span>
        </div>

        {alerts.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
            No unacknowledged heap alerts in the database yet. Click &ldquo;Run Heap Expiry Check&rdquo;
            above to generate alerts for batches within the threshold.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {alerts.map((al) => {
              const colorMap = {
                red: 'border-rose-200 bg-rose-50 text-rose-900',
                yellow: 'border-amber-200 bg-amber-50 text-amber-900',
                green: 'border-emerald-200 bg-emerald-50 text-emerald-900',
              };
              return (
                <div
                  key={al.id}
                  className={`flex items-center justify-between rounded-xl border p-4 ${
                    colorMap[al.urgency] || colorMap.yellow
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider">
                      {al.urgency} Alert · Batch #{al.batch_id}
                    </p>
                    <p className="mt-1 text-xs opacity-80">
                      Logged: {al.triggered_at ? new Date(al.triggered_at).toLocaleString() : 'Just now'}
                    </p>
                  </div>
                  <BellRing className="h-5 w-5 shrink-0 opacity-75" />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
