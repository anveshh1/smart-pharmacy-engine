import { useEffect, useState } from 'react';
import { BrowserRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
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
    title: 'Operations Dashboard',
    subtitle: 'Live pharmacy inventory health, FEFO watchlist, and alert status',
  },
  '/medications': {
    title: 'Medication Catalog',
    subtitle: 'Manage brand and generic formulations and map active ingredients',
  },
  '/batches': {
    title: 'Batch Inventory & FEFO Dispensing',
    subtitle: 'Ingest incoming stock lots and dispatch earliest-expiring units first',
  },
  '/substitutes': {
    title: 'Generic Substitute Mapper',
    subtitle: 'NetworkX 2-hop bio-equivalent alternative finder for stockouts',
  },
  '/expiry-alerts': {
    title: 'Min-Heap Expiry & Quarantine Monitor',
    subtitle: 'Prioritized shelf-life tracking with instant quarantine risk signals',
  },
};

function AppShell() {
  const location = useLocation();
  const [criticalCount, setCriticalCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const upcomingRes = await api.get('/expiry/upcoming', { params: { days: 7 } });
        if (!cancelled) {
          setCriticalCount(Array.isArray(upcomingRes.data) ? upcomingRes.data.length : 0);
        }
      } catch {
        // Ignore transient network failures in sidebar badge polling
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  const meta = PAGE_META[location.pathname] || PAGE_META['/'];

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Persistent Dark Slate/Navy Sidebar */}
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-slate-100 shadow-xl lg:w-72">
        <div>
          {/* Brand Header */}
          <div className="flex items-center gap-3 border-b border-slate-800/80 px-6 py-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 via-cyan-500 to-indigo-600 shadow-lg shadow-teal-500/25">
              <ShieldCheck className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">PharmaPulse</h1>
              <p className="text-xs font-medium text-teal-300/90">Expiry &amp; Substitute Engine</p>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="px-4 py-6">
            <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Pharmacy Workspace
            </p>
            <nav className="space-y-1.5">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end, description }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `group flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-medium transition-all duration-150 ${
                      isActive
                        ? 'bg-gradient-to-r from-indigo-600 to-teal-500 text-white shadow-lg shadow-indigo-900/40'
                        : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <div className="flex items-center gap-3">
                        <Icon
                          className={`h-5 w-5 shrink-0 transition-colors ${
                            isActive ? 'text-white' : 'text-slate-400 group-hover:text-teal-300'
                          }`}
                        />
                        <div>
                          <div className="leading-tight">{label}</div>
                          <div
                            className={`text-[11px] leading-tight ${
                              isActive ? 'text-indigo-100' : 'text-slate-500 group-hover:text-slate-400'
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
                              ? 'bg-white/25 text-white'
                              : 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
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
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-slate-200/80 bg-white/85 px-6 py-4 backdrop-blur-md lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">{meta.title}</h2>
              <p className="text-sm text-slate-500">{meta.subtitle}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200/70">
                FEFO + Graph Engine Active
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8">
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
