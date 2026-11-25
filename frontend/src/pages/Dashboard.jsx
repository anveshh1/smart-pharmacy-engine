import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BellRing,
  Boxes,
  CheckCircle2,
  Clock,
  Pill,
  Plus,
  RefreshCw,
} from 'lucide-react';
import api, { getErrorMessage } from '../api';

export default function Dashboard() {
  const [meds, setMeds] = useState([]);
  const [batches, setBatches] = useState([]);
  const [upcoming7, setUpcoming7] = useState([]);
  const [upcoming30, setUpcoming30] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboardPayload = async () => {
    const [medsRes, batchesRes, up7Res, up30Res, alertsRes] = await Promise.all([
      api.get('/medications'),
      api.get('/batches', { params: { status: 'active' } }),
      api.get('/expiry/upcoming', { params: { days: 7 } }),
      api.get('/expiry/upcoming', { params: { days: 30 } }),
      api.get('/expiry/alerts'),
    ]);
    return {
      meds: medsRes.data || [],
      batches: batchesRes.data || [],
      upcoming7: up7Res.data || [],
      upcoming30: up30Res.data || [],
      alerts: alertsRes.data || [],
    };
  };

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchDashboardPayload();
      setMeds(data.meds);
      setBatches(data.batches);
      setUpcoming7(data.upcoming7);
      setUpcoming30(data.upcoming30);
      setAlerts(data.alerts);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard overview.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await fetchDashboardPayload();
        if (!cancelled) {
          setMeds(data.meds);
          setBatches(data.batches);
          setUpcoming7(data.upcoming7);
          setUpcoming30(data.upcoming30);
          setAlerts(data.alerts);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, 'Failed to load dashboard overview.'));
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

  const totalUnits = batches.reduce((acc, b) => acc + (b.quantity || 0), 0);
  const medMap = Object.fromEntries(meds.map((m) => [m.id, m.name]));

  // Group medications by therapeutic class for visual breakdown
  const classCounts = meds.reduce((acc, m) => {
    const cls = m.therapeutic_class?.trim() || 'Uncategorized';
    acc[cls] = (acc[cls] || 0) + 1;
    return acc;
  }, {});
  const classEntries = Object.entries(classCounts).sort((a, b) => b[1] - a[1]);
  const maxClassCount = Math.max(1, ...classEntries.map(([, c]) => c));

  const metricCards = [
    {
      label: 'Total Medications',
      value: meds.length,
      subtext: `${meds.filter((m) => m.type === 'brand').length} brand · ${meds.filter((m) => m.type === 'generic').length} generic`,
      icon: Pill,
      iconBg: 'bg-indigo-100 text-indigo-700',
      valueColor: 'text-indigo-950',
    },
    {
      label: 'Active Stock Batches',
      value: batches.length,
      subtext: `${totalUnits.toLocaleString()} total units on shelves`,
      icon: Boxes,
      iconBg: 'bg-teal-100 text-teal-700',
      valueColor: 'text-teal-950',
    },
    {
      label: 'Expiring Soon (< 7d)',
      value: upcoming7.length,
      subtext: upcoming7.length > 0 ? 'Immediate FEFO or quarantine' : 'No critical expiries',
      icon: AlertTriangle,
      iconBg: upcoming7.length > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700',
      valueColor: upcoming7.length > 0 ? 'text-rose-700' : 'text-emerald-700',
    },
    {
      label: 'Open Heap Alerts',
      value: alerts.length,
      subtext: `${upcoming30.length} batches expiring within 30d`,
      icon: BellRing,
      iconBg: alerts.length > 0 ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700',
      valueColor: alerts.length > 0 ? 'text-amber-800' : 'text-slate-900',
    },
  ];

  return (
    <div className="space-y-6">
      <section className="relative isolate overflow-hidden rounded-[28px] border border-slate-800/70 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 px-6 py-6 text-white shadow-[0_22px_55px_rgba(30,41,59,0.2)] sm:px-8 sm:py-7">
        <div className="pointer-events-none absolute -right-12 -top-24 -z-10 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="pointer-events-none absolute right-44 top-20 -z-10 h-40 w-40 rounded-full bg-teal-400/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.07] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-300 backdrop-blur-xl">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-300 shadow-[0_0_12px_rgba(94,234,212,0.8)]" />
              Pharmacy operations
            </span>
            <h3 className="mt-4 text-2xl font-semibold tracking-tight sm:text-[28px]">Stock that stays one step ahead.</h3>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">Review upcoming expiries, keep your catalog current, and find an alternative when a medicine runs out.</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/batches" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-lg shadow-black/10 transition hover:bg-slate-100">
              <Plus className="h-4 w-4" /> Add stock
            </Link>
            <Link to="/expiry-alerts" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.08] px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-xl transition hover:bg-white/[0.14]">
              <AlertTriangle className="h-4 w-4" /> Review expiries
            </Link>
          </div>
        </div>
      </section>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 shadow-sm">
          <span>{error}</span>
          <button type="button" onClick={loadDashboard} className="btn-secondary py-1.5 text-xs">
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      )}

      {/* Top-Level Colorful KPI Metrics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="card-surface p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {card.label}
                  </p>
                  <p className={`mt-2 text-3xl font-extrabold tracking-tight ${card.valueColor}`}>
                    {loading ? '—' : card.value}
                  </p>
                </div>
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconBg}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-xs font-medium text-slate-500">{card.subtext}</p>
            </div>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Soonest-Expiring Watchlist */}
        <div className="card-surface lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Soonest-Expiring Watchlist</h3>
                <p className="text-xs text-slate-500">Next 30 days ordered by FEFO priority</p>
              </div>
            </div>
            <Link
              to="/expiry-alerts"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              View full tracker <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="p-6">
            {loading ? (
              <div className="py-10 text-center text-sm text-slate-400">Loading expiring batches...</div>
            ) : upcoming30.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-emerald-50/50 py-10 text-center">
                <CheckCircle2 className="h-9 w-9 text-emerald-500" />
                <p className="mt-2 text-sm font-semibold text-emerald-900">All active shelves are healthy</p>
                <p className="text-xs text-emerald-700">No batches expiring within the next 30 days.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="pb-3 pr-4">Medication</th>
                      <th className="pb-3 pr-4">LOT #</th>
                      <th className="pb-3 pr-4">Qty</th>
                      <th className="pb-3 pr-4">Shelf</th>
                      <th className="pb-3 text-right">Time Left</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {upcoming30.slice(0, 7).map((item) => {
                      const isRed = item.days_remaining < 7;
                      return (
                        <tr key={item.batch_id} className="hover:bg-slate-50/80">
                          <td className="py-3 pr-4 font-semibold text-slate-800">
                            {medMap[item.medication_id] || `Medication #${item.medication_id}`}
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-slate-600">{item.lot_number}</td>
                          <td className="py-3 pr-4 text-slate-700">{item.quantity} units</td>
                          <td className="py-3 pr-4 text-slate-500">{item.shelf_location || '—'}</td>
                          <td className="py-3 text-right">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                isRed
                                  ? 'bg-rose-100 text-rose-800 ring-1 ring-rose-300'
                                  : 'bg-amber-100 text-amber-800 ring-1 ring-amber-300'
                              }`}
                            >
                              {item.days_remaining < 0
                                ? `Expired (${Math.abs(item.days_remaining)}d ago)`
                                : `${item.days_remaining} days`}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Therapeutic Class Breakdown + Quick Actions */}
        <div className="space-y-6">
          <div className="card-surface p-6">
            <h3 className="text-base font-bold text-slate-900">Catalog by Therapeutic Class</h3>
            <p className="mb-4 text-xs text-slate-500">Distribution across active catalog profiles</p>

            {classEntries.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                Add medications to see class breakdown.
              </p>
            ) : (
              <div className="space-y-3">
                {classEntries.slice(0, 5).map(([cls, count], idx) => {
                  const barColors = [
                    'bg-indigo-600',
                    'bg-teal-500',
                    'bg-blue-500',
                    'bg-violet-500',
                    'bg-emerald-500',
                  ];
                  const pct = Math.round((count / maxClassCount) * 100);
                  return (
                    <div key={cls}>
                      <div className="mb-1 flex justify-between text-xs font-medium">
                        <span className="text-slate-700">{cls}</span>
                        <span className="font-bold text-slate-900">{count}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card-surface bg-gradient-to-br from-indigo-600 via-blue-600 to-teal-600 p-6 text-white">
            <h3 className="text-base font-bold">Quick Pharmacist Workflows</h3>
            <p className="mt-1 text-xs text-indigo-100">
              Jump directly to high-frequency daily operations.
            </p>
            <div className="mt-4 space-y-2.5">
              <Link
                to="/batches"
                className="flex items-center justify-between rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold backdrop-blur-sm transition hover:bg-white/25"
              >
                <span className="flex items-center gap-2">
                  <Boxes className="h-4 w-4" /> Dispense Stock (FEFO)
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/substitutes"
                className="flex items-center justify-between rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold backdrop-blur-sm transition hover:bg-white/25"
              >
                <span className="flex items-center gap-2">
                  <ArrowLeftRight className="h-4 w-4" /> Find Generic Substitute
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/expiry-alerts"
                className="flex items-center justify-between rounded-xl bg-white/15 px-4 py-2.5 text-sm font-semibold backdrop-blur-sm transition hover:bg-white/25"
              >
                <span className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" /> Inspect Quarantine Queue
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
