import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck, LogOut, RefreshCw, Search, Download, CheckCircle2,
  XCircle, Clock, Radio, Users, Mail, Calendar, Lock, AlertTriangle
} from 'lucide-react';
import SEO from '../components/SEO';
import { LaunchMetrics } from '../utils/db';

const NEON_AUTH_URL = (import.meta.env.VITE_NEON_AUTH_URL || '').replace(/\/+$/, '');
const TOKEN_STORAGE_KEY = 'aerosky_neon_auth_token';

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface CaptainRow {
  id: number;
  founding_number: string;
  name: string;
  email: string;
  phone?: string | null;
  city: string;
  state: string;
  country: string;
  pin_code?: string | null;
  approx_area?: string | null;
  antenna_placement?: string | null;
  internet_type: string;
  rooftop_available: boolean;
  existing_hardware: string[] | null;
  existing_feeder?: string | null;
  receiver_software?: string | null;
  installation_status?: string | null;
  motivation?: string | null;
  referral_code: string;
  invited_by: string;
  referral_count: number;
  application_date: string;
  status: string;
  slug: string;
}

interface SubscriberRow {
  id: number;
  name: string | null;
  email: string;
  cadet_number: string | null;
  source_page: string;
  referral_code: string;
  invited_by: string | null;
  referral_count: number | null;
  timestamp: string;
  slug: string | null;
}

interface EventRow {
  id?: number;
  created_at?: string;
  registered_at?: string;
  timestamp?: string;
}

type ActiveTab = 'applications' | 'subscribers' | 'events';

function downloadCsv(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]) {
  const escape = (val: unknown) => {
    const s = String(val ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const AdminDashboard: React.FC = () => {
  const [token, setToken] = useState<string>(() => sessionStorage.getItem(TOKEN_STORAGE_KEY) || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [user, setUser] = useState<AdminUser | null>(null);
  const [applications, setApplications] = useState<CaptainRow[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [eventRegistrations, setEventRegistrations] = useState<EventRow[]>([]);
  const [metrics, setMetrics] = useState<LaunchMetrics | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState('');
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('applications');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const fetchOverview = async (authToken: string) => {
    if (!authToken) return;
    setDataLoading(true);
    setDataError('');
    try {
      const res = await fetch('/api/db?action=admin-overview', {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          sessionStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken('');
          setUser(null);
        }
        throw new Error(data.error || `Failed to load admin data (${res.status})`);
      }
      setUser(data.user);
      setApplications(data.applications || []);
      setSubscribers(data.subscribers || []);
      setEventRegistrations(data.eventRegistrations || []);
      setMetrics(data.metrics || null);
    } catch (err: any) {
      setDataError(err.message || 'Unable to load admin dashboard data.');
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchOverview(token);
    }
  }, [token]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (!NEON_AUTH_URL) {
      setAuthError('VITE_NEON_AUTH_URL is not configured.');
      return;
    }

    setAuthLoading(true);
    try {
      const res = await fetch(`${NEON_AUTH_URL}/sign-in/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        throw new Error(data.message || data.error || 'Invalid email or password.');
      }
      sessionStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      setToken(data.token);
      setPassword('');
    } catch (err: any) {
      setAuthError(err.message || 'Sign in failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    const currentToken = token;
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken('');
    setUser(null);
    setApplications([]);
    setSubscribers([]);
    setEventRegistrations([]);
    setMetrics(null);
    if (NEON_AUTH_URL && currentToken) {
      try {
        await fetch(`${NEON_AUTH_URL}/sign-out`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${currentToken}` },
        });
      } catch {
        // Ignore network errors on sign-out cleanup
      }
    }
  };

  const handleStatusChange = async (id: number, newStatus: 'Pending' | 'Approved' | 'Rejected') => {
    setUpdatingId(id);
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'admin-update-captain-status',
          id,
          status: newStatus,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to update status');
      }
      setApplications((prev) =>
        prev.map((app) => (app.id === id ? { ...app, status: newStatus } : app))
      );
    } catch (err: any) {
      setDataError(err.message || 'Failed to update application status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((a) => {
      const matchesStatus = statusFilter === 'All' || (a.status || 'Pending') === statusFilter;
      const matchesQuery =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.state.toLowerCase().includes(q) ||
        a.founding_number.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [applications, searchQuery, statusFilter]);

  const filteredSubscribers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subscribers.filter((s) => {
      return (
        !q ||
        (s.name || '').toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.cadet_number || '').toLowerCase().includes(q) ||
        (s.source_page || '').toLowerCase().includes(q)
      );
    });
  }, [subscribers, searchQuery]);

  const pendingCount = useMemo(
    () => applications.filter((a) => (a.status || 'Pending') === 'Pending').length,
    [applications]
  );
  const approvedCount = useMemo(
    () => applications.filter((a) => a.status === 'Approved').length,
    [applications]
  );

  // ── Unauthenticated / Login View ──
  if (!token || (!user && !dataLoading && dataError)) {
    return (
      <div className="min-h-screen pt-24 pb-16 px-4 flex items-center justify-center bg-[#020617]">
        <SEO
          title="Admin Sign In | AeroSky"
          description="Protected AeroSky admin console."
          noindex={true}
        />
        <div className="w-full max-w-md glass rounded-2xl p-6 sm:p-8 border border-white/[0.08] shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-saffron/15 border border-saffron/30 flex items-center justify-center text-saffron">
              <Lock size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">AeroSky Admin Console</h1>
              <p className="text-xs font-mono text-sky-200/70">Authorized Administrator Access</p>
            </div>
          </div>

          {(authError || dataError) && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-2 text-xs text-rose-300">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{authError || dataError}</span>
            </div>
          )}

          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-mono font-bold text-sky-200/75 uppercase tracking-wider mb-1.5">
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@aerolytics.in"
                autoComplete="email"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.10] text-sm text-white placeholder-sky-300/30 focus:outline-none focus:border-saffron/60"
              />
            </div>
            <div>
              <label htmlFor="admin-password" className="block text-xs font-mono font-bold text-sky-200/75 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.10] text-sm text-white placeholder-sky-300/30 focus:outline-none focus:border-saffron/60"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-xl text-black font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-saffron to-gold hover:shadow-[0_0_20px_rgba(255,153,51,0.3)] transition-all disabled:opacity-50 cursor-pointer"
            >
              {authLoading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          {token && dataError && (
            <button
              onClick={handleSignOut}
              className="mt-4 w-full py-2 rounded-xl border border-white/10 text-xs text-sky-200/75 hover:text-white cursor-pointer"
            >
              Clear Session & Try Another Account
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-20 px-4 sm:px-6 lg:px-10 bg-[#020617]">
      <SEO
        title="Admin Dashboard | AeroSky"
        description="Manage AeroCaptain applications, newsletter subscribers, and pre-launch network metrics."
        noindex={true}
      />

      <div className="max-w-[1400px] mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 glass rounded-2xl p-5 border border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">AeroSky Admin Dashboard</h1>
              <p className="text-xs font-mono text-sky-200/75">
                Signed in as <span className="text-amber-400">{user?.email || '...'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => fetchOverview(token)}
              disabled={dataLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={dataLoading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-semibold text-rose-300 transition-colors cursor-pointer"
            >
              <LogOut size={14} />
              Sign Out
            </button>
          </div>
        </div>

        {dataError && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300 flex items-center gap-2">
            <AlertTriangle size={16} />
            <span>{dataError}</span>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass rounded-2xl p-4 border border-white/[0.06]">
            <div className="flex items-center justify-between text-sky-200/70 text-xs mb-2">
              <span>AeroCaptain Applications</span>
              <Radio size={15} className="text-saffron" />
            </div>
            <div className="text-2xl font-mono font-bold text-white">{applications.length}</div>
            <div className="text-[11px] font-mono text-sky-200/65 mt-1">
              {pendingCount} Pending · {approvedCount} Approved
            </div>
          </div>

          <div className="glass rounded-2xl p-4 border border-white/[0.06]">
            <div className="flex items-center justify-between text-sky-200/70 text-xs mb-2">
              <span>Newsletter & AeroCadets</span>
              <Mail size={15} className="text-cyan-400" />
            </div>
            <div className="text-2xl font-mono font-bold text-white">{subscribers.length}</div>
            <div className="text-[11px] font-mono text-sky-200/65 mt-1">
              {subscribers.filter((s) => s.cadet_number).length} Founding AeroCadets
            </div>
          </div>

          <div className="glass rounded-2xl p-4 border border-white/[0.06]">
            <div className="flex items-center justify-between text-sky-200/70 text-xs mb-2">
              <span>Geographic Reach</span>
              <Users size={15} className="text-emerald-400" />
            </div>
            <div className="text-2xl font-mono font-bold text-white">
              {metrics?.citiesRegistered ?? 0} <span className="text-sm font-normal text-sky-200/70">Cities</span>
            </div>
            <div className="text-[11px] font-mono text-sky-200/65 mt-1">
              {metrics?.statesRepresented ?? 0} States represented
            </div>
          </div>

          <div className="glass rounded-2xl p-4 border border-white/[0.06]">
            <div className="flex items-center justify-between text-sky-200/70 text-xs mb-2">
              <span>Event Registrations</span>
              <Calendar size={15} className="text-amber-400" />
            </div>
            <div className="text-2xl font-mono font-bold text-white">{eventRegistrations.length}</div>
            <div className="text-[11px] font-mono text-sky-200/65 mt-1">Community kickoff signups</div>
          </div>
        </div>

        {/* Tabs & Controls */}
        <div className="glass rounded-2xl border border-white/[0.06] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-white/[0.06] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setActiveTab('applications')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  activeTab === 'applications'
                    ? 'bg-saffron text-black'
                    : 'bg-white/[0.04] text-sky-200/80 hover:bg-white/[0.08]'
                }`}
              >
                AeroCaptain Applications ({applications.length})
              </button>
              <button
                onClick={() => setActiveTab('subscribers')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  activeTab === 'subscribers'
                    ? 'bg-cyan-400 text-black'
                    : 'bg-white/[0.04] text-sky-200/80 hover:bg-white/[0.08]'
                }`}
              >
                Newsletter & AeroCadets ({subscribers.length})
              </button>
              <button
                onClick={() => setActiveTab('events')}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  activeTab === 'events'
                    ? 'bg-emerald-400 text-black'
                    : 'bg-white/[0.04] text-sky-200/80 hover:bg-white/[0.08]'
                }`}
              >
                Event Signups ({eventRegistrations.length})
              </button>
            </div>

            {/* Search, Filter & Export */}
            <div className="flex flex-wrap items-center gap-2.5">
              {activeTab !== 'events' && (
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sky-200/50" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, email, city, ID..."
                    className="pl-8 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs text-white placeholder-sky-200/40 focus:outline-none focus:border-saffron/50 w-56"
                  />
                </div>
              )}

              {activeTab === 'applications' && (
                <>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    aria-label="Filter by status"
                    className="px-3 py-2 rounded-xl bg-[#0c1222] border border-white/[0.08] text-xs text-white focus:outline-none focus:border-saffron/50"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="Approved">Approved</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                  <button
                    onClick={() =>
                      downloadCsv(
                        'aerocaptain-applications.csv',
                        ['Founding #', 'Name', 'Email', 'Phone', 'City', 'State', 'PIN Code', 'Area', 'Placement', 'Internet', 'Hardware', 'Existing Feeder', 'Software', 'Install Status', 'Motivation', 'Invited By', 'Referrals', 'Status', 'Date'],
                        filteredApplications.map((a) => [
                          a.founding_number,
                          a.name,
                          a.email,
                          a.phone || '',
                          a.city,
                          a.state,
                          a.pin_code || '',
                          a.approx_area || '',
                          a.antenna_placement || (a.rooftop_available ? 'Rooftop' : 'Other'),
                          a.internet_type,
                          (a.existing_hardware || []).join('; '),
                          a.existing_feeder || '',
                          a.receiver_software || '',
                          a.installation_status || '',
                          a.motivation || '',
                          a.invited_by,
                          a.referral_count,
                          a.status,
                          a.application_date,
                        ])
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-white cursor-pointer"
                  >
                    <Download size={13} /> Export CSV
                  </button>
                </>
              )}

              {activeTab === 'subscribers' && (
                <button
                  onClick={() =>
                    downloadCsv(
                      'aerosky-subscribers.csv',
                      ['Cadet #', 'Name', 'Email', 'Source Page', 'Invited By', 'Referrals', 'Timestamp'],
                      filteredSubscribers.map((s) => [
                        s.cadet_number || 'Newsletter',
                        s.name || '',
                        s.email,
                        s.source_page,
                        s.invited_by || '',
                        s.referral_count || 0,
                        s.timestamp,
                      ])
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-white cursor-pointer"
                >
                  <Download size={13} /> Export CSV
                </button>
              )}
            </div>
          </div>

          {/* Table Content */}
          <div className="overflow-x-auto">
            {activeTab === 'applications' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[10px] font-mono uppercase tracking-wider text-sky-200/60 bg-white/[0.01]">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Applicant</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4">Station Setup</th>
                    <th className="py-3 px-4">Referrals</th>
                    <th className="py-3 px-4">Submitted</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04] text-xs">
                  {filteredApplications.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-sky-200/60 font-mono">
                        {dataLoading ? 'Loading applications...' : 'No AeroCaptain applications found.'}
                      </td>
                    </tr>
                  ) : (
                    filteredApplications.map((app) => (
                      <tr key={app.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-amber-400">#{app.founding_number}</td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white">{app.name}</div>
                          <div className="text-[11px] text-sky-200/70">{app.email}</div>
                          {app.phone && <div className="text-[10px] font-mono text-sky-200/55">{app.phone}</div>}
                        </td>
                        <td className="py-3.5 px-4 text-sky-100/85">
                          <div>{app.city}, {app.state}</div>
                          {app.pin_code && <div className="text-[10px] font-mono text-sky-200/55">PIN {app.pin_code}</div>}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="text-sky-100/85">
                            {app.internet_type} · {app.antenna_placement || (app.rooftop_available ? 'Rooftop' : 'Balcony/Indoor')}
                          </div>
                          <div className="text-[10px] font-mono text-sky-200/60">
                            {app.existing_hardware && app.existing_hardware.length > 0
                              ? app.existing_hardware.join(', ')
                              : 'Needs hardware'}
                          </div>
                          {(app.existing_feeder || app.receiver_software) && (
                            <div className="text-[10px] font-mono text-cyan-300/70">
                              {[app.existing_feeder, app.receiver_software, app.installation_status].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-sky-200/80">
                          <div>{app.referral_count || 0} referred</div>
                          {app.invited_by && (
                            <div className="text-[10px] text-sky-200/55">by {app.invited_by}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[11px] text-sky-200/70">
                          {app.application_date ? new Date(app.application_date).toLocaleDateString('en-IN') : '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                            app.status === 'Approved'
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                              : app.status === 'Rejected'
                              ? 'bg-rose-500/15 text-rose-400 border border-rose-500/25'
                              : 'bg-amber-500/15 text-amber-400 border border-amber-500/25'
                          }`}>
                            {app.status === 'Approved' ? <CheckCircle2 size={10} /> : app.status === 'Rejected' ? <XCircle size={10} /> : <Clock size={10} />}
                            {app.status || 'Pending'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              disabled={updatingId === app.id || app.status === 'Approved'}
                              onClick={() => handleStatusChange(app.id, 'Approved')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[10px] font-mono font-bold uppercase disabled:opacity-35 cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              disabled={updatingId === app.id || app.status === 'Rejected'}
                              onClick={() => handleStatusChange(app.id, 'Rejected')}
                              className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[10px] font-mono font-bold uppercase disabled:opacity-35 cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeTab === 'subscribers' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[10px] font-mono uppercase tracking-wider text-sky-200/60 bg-white/[0.01]">
                    <th className="py-3 px-4">Member ID</th>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Source</th>
                    <th className="py-3 px-4">Referrals</th>
                    <th className="py-3 px-4">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04] text-xs">
                  {filteredSubscribers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sky-200/60 font-mono">
                        {dataLoading ? 'Loading subscribers...' : 'No newsletter or AeroCadet signups found.'}
                      </td>
                    </tr>
                  ) : (
                    filteredSubscribers.map((sub) => (
                      <tr key={sub.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-cyan-400">
                          {sub.cadet_number ? `#${sub.cadet_number}` : 'Newsletter'}
                        </td>
                        <td className="py-3.5 px-4 text-white font-medium">{sub.name || '—'}</td>
                        <td className="py-3.5 px-4 text-sky-200/80">{sub.email}</td>
                        <td className="py-3.5 px-4 font-mono text-[11px] text-sky-200/70">{sub.source_page || '/'}</td>
                        <td className="py-3.5 px-4 font-mono text-sky-200/80">
                          {sub.referral_count || 0} {sub.invited_by ? `(by ${sub.invited_by})` : ''}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[11px] text-sky-200/70">
                          {sub.timestamp ? new Date(sub.timestamp).toLocaleDateString('en-IN') : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeTab === 'events' && (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[10px] font-mono uppercase tracking-wider text-sky-200/60 bg-white/[0.01]">
                    <th className="py-3 px-4">Registration ID</th>
                    <th className="py-3 px-4">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04] text-xs">
                  {eventRegistrations.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="py-10 text-center text-sky-200/60 font-mono">
                        {dataLoading ? 'Loading event registrations...' : 'No event registrations yet.'}
                      </td>
                    </tr>
                  ) : (
                    eventRegistrations.map((ev, idx) => {
                      const ts = ev.created_at || ev.registered_at || ev.timestamp;
                      return (
                        <tr key={ev.id ?? idx} className="hover:bg-white/[0.02] transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-emerald-400">#{ev.id ?? idx + 1}</td>
                          <td className="py-3.5 px-4 font-mono text-sky-200/80">
                            {ts ? new Date(ts).toLocaleString('en-IN') : 'Recorded'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
