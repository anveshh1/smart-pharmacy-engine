import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  LayoutDashboard,
  Pill,
  ShieldCheck,
} from 'lucide-react';
import api from './api';
import Dashboard from './pages/Dashboard';
import Medications from './pages/Medications';
import Batches from './pages/Batches';
import SubstituteFinder from './pages/SubstituteFinder';
import ExpiryAlerts from './pages/ExpiryAlerts';

const NAV_ITEMS = [
  {
    to: '/',
    label: 'Dashboard',
    icon: LayoutDashboard,
    end: true,
    description: 'Overview & KPIs',
  },
  {
    to: '/medications',
    label: 'Medications',
    icon: Pill,
    description: 'Drug catalog & links',
  },
  {
    to: '/batches',
    label: 'Batches & FEFO',
    icon: Boxes,
    description: 'Stock lots & dispense',
  },
  {
    to: '/substitutes',
    label: 'Substitute Finder',
    icon: ArrowLeftRight,
    description: '2-hop graph mapper',
  },
  {
    to: '/expiry-alerts',
    label: 'Expiry Alerts',
    icon: AlertTriangle,
    description: 'Min-Heap tracker',
  },
];

const PAGE_META = {
  '/': {
    eyebrow: 'YOUR PHARMACY, AT A GLANCE',
    title: 'Good day, team',
    subtitle: 'Here’s the latest from your inventory and expiry watchlist.',
  },
  '/medications': {
    eyebrow: 'CATALOG',
    title: 'Medication Catalog',
    subtitle: 'Keep your formulations, pricing, and active ingredients in one place.',
  },
  '/batches': {
    eyebrow: 'INVENTORY',
    title: 'Batches & dispensing',
    subtitle: 'Track every lot and dispense stock in expiry order.',
  },
  '/substitutes': {
    eyebrow: 'CARE CONTINUITY',
    title: 'Find a substitute',
    subtitle: 'Quickly find an in-stock alternative with a matching active ingredient.',
  },
  '/expiry-alerts': {
    eyebrow: 'STOCK HEALTH',
    title: 'Expiry watchlist',
    subtitle: 'See what needs attention and keep every shelf ready for patients.',
  },
};

function AppShell() {
  const location = useLocation();
  const [criticalCount, setCriticalCount] = useState(0);
  const [apiOnline, setApiOnline] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const upcomingRes = await api.get('/expiry/upcoming', { params: { days: 7 } });
        if (!cancelled) {
          setApiOnline(true);
          setCriticalCount(Array.isArray(upcomingRes.data) ? upcomingRes.data.length : 0);
        }
      } catch {
        if (!cancelled) {
          setApiOnline(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  const meta = PAGE_META[location.pathname] || PAGE_META['/'];

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="z-20 flex w-full shrink-0 flex-col border-b border-white/10 bg-slate-950/95 text-slate-100 backdrop-blur-2xl lg:sticky lg:top-5 lg:m-5 lg:h-[calc(100vh-2.5rem)] lg:w-72 lg:rounded-[28px] lg:border lg:shadow-[0_24px_60px_rgba(15,23,42,0.25)]">
        <div>
          <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4 lg:px-6 lg:py-6">
            <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-gradient-to-br from-white/20 to-white/5 shadow-inner shadow-white/10">
              <ShieldCheck className="h-5 w-5 text-teal-200" />
            </div>
            <div>
              <h1 className="text-[15px] font-semibold tracking-tight text-white">PharmaPulse</h1>
              <p className="mt-0.5 text-[11px] font-medium text-slate-400">Pharmacy workspace</p>
            </div>
          </div>
          <span className="rounded-full border border-emerald-300/15 bg-emerald-300/[0.08] px-2.5 py-1 text-[10px] font-semibold text-emerald-200 lg:hidden">Live</span>
          </div>

          <div className="px-3 py-3 lg:px-4 lg:py-6">
            <p className="mb-3 hidden px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 lg:block">
              Workspace
            </p>
            <nav className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:gap-1.5 lg:overflow-visible lg:pb-0">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end, description }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `group flex min-w-max items-center justify-between rounded-2xl px-3 py-2.5 text-sm font-medium transition-all duration-200 lg:w-full lg:px-3.5 lg:py-3 ${
                      isActive
                        ? 'bg-white/[0.12] text-white ring-1 ring-inset ring-white/[0.12] shadow-lg shadow-black/10'
                        : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <div className="flex items-center gap-3">
                        <Icon
                          className={`h-5 w-5 shrink-0 transition-colors ${
                            isActive ? 'text-teal-200' : 'text-slate-500 group-hover:text-slate-200'
                          }`}
                        />
                        <div>
                          <div className="leading-tight">{label === 'Batches & FEFO' ? 'Batches' : label}</div>
                          <div
                            className={`hidden text-[10px] leading-tight lg:block ${
                              isActive ? 'text-slate-300' : 'text-slate-600 group-hover:text-slate-400'
                            }`}
                          >
                            {description}
                          </div>
                        </div>
                      </div>
                      {to === '/expiry-alerts' && criticalCount > 0 && (
                        <span
                          className={`ml-2 rounded-full px-2 py-0.5 text-xs font-bold ${
                            isActive
                              ? 'bg-rose-300/20 text-rose-100'
                              : 'bg-rose-400/10 text-rose-200 ring-1 ring-rose-300/15'
                          }`}
                        >
                          {criticalCount}
                        </span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
        <div className="mt-auto hidden px-5 pb-5 lg:block">
          <div className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.04] p-3">
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                apiOnline === false
                  ? 'bg-rose-400/15 text-rose-200'
                  : apiOnline === true
                    ? 'bg-emerald-300/10 text-emerald-200'
                    : 'bg-amber-300/10 text-amber-200'
              }`}
            >
              <Activity className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-semibold text-slate-200">
                {apiOnline === false
                  ? 'Backend unreachable'
                  : apiOnline === true
                    ? 'All systems ready'
                    : 'Checking server...'}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">
                {apiOnline === false ? 'Start FastAPI on port 8000' : 'Inventory engine connected'}
              </p>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="z-10 px-5 pb-3 pt-5 sm:px-7 lg:sticky lg:top-0 lg:px-10 lg:pb-4 lg:pt-7">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-white/75 bg-white/65 px-5 py-4 shadow-[0_12px_36px_rgba(48,62,91,0.06)] backdrop-blur-2xl sm:px-6">
            <div>
              <p className="mb-1 text-[9px] font-bold uppercase tracking-[0.2em] text-indigo-500">{meta.eyebrow}</p>
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-[22px]">{meta.title}</h2>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">{meta.subtitle}</p>
            </div>
            <div
              className={`hidden items-center gap-2.5 rounded-full border px-3.5 py-2 sm:flex ${
                apiOnline === false
                  ? 'border-rose-200 bg-rose-50/90'
                  : apiOnline === true
                    ? 'border-emerald-100 bg-emerald-50/80'
                    : 'border-amber-200 bg-amber-50/80'
              }`}
            >
              <span className="relative flex h-2 w-2">
                {apiOnline === true && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${
                    apiOnline === false
                      ? 'bg-rose-500'
                      : apiOnline === true
                        ? 'bg-emerald-500'
                        : 'bg-amber-400'
                  }`}
                />
              </span>
              <span
                className={`text-xs font-semibold ${
                  apiOnline === false
                    ? 'text-rose-800'
                    : apiOnline === true
                      ? 'text-emerald-800'
                      : 'text-amber-800'
                }`}
              >
                {apiOnline === false
                  ? 'Backend offline'
                  : apiOnline === true
                    ? 'Inventory is up'
                    : 'Connecting...'}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-5 pb-8 pt-3 sm:px-7 lg:px-10 lg:pb-10 lg:pt-4">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/medications" element={<Medications />} />
            <Route path="/batches" element={<Batches />} />
            <Route path="/substitutes" element={<SubstituteFinder />} />
            <Route path="/expiry-alerts" element={<ExpiryAlerts />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
