import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  User, Radio, KeyRound, LogOut, CheckCircle2, AlertTriangle,
  Award, Save, Gift, ArrowRight, Compass
} from 'lucide-react';
import SEO from '../components/SEO';
import { BadgeCard } from '../components/BadgeCard';
import { ShareOverlay } from '../components/ShareOverlay';
import { AeroSkyLogo } from '../components/AeroSkyLogo';

type PortalTab = 'overview' | 'profile' | 'security';

const HARDWARE_OPTIONS = [
  'Complete ADS-B Setup',
  'Raspberry Pi',
  'RTL-SDR Receiver',
  '1090 MHz Antenna',
  'No Hardware Yet',
];

const MemberPortal: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<PortalTab>('overview');

  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [captain, setCaptain] = useState<any>(null);
  const [cadet, setCadet] = useState<any>(null);

  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveErr, setSaveErr] = useState('');

  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    city: '',
    state: '',
    pin_code: '',
    approx_area: '',
    antenna_placement: 'Rooftop',
    internet_type: 'Fiber',
    existing_hardware: [] as string[],
    existing_feeder: 'None',
    receiver_software: 'Not Yet Configured',
    installation_status: 'Planning Installation',
    motivation: '',
  });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      setLoading(true);
      try {
        const res = await fetch('/api/db?action=member-profile', {
          credentials: 'include',
        });
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.status === 401 || res.status === 403) {
          window.dispatchEvent(new Event('aerosky-auth-changed'));
          navigate('/login');
          return;
        }
        if (!res.ok) throw new Error(data.error || 'Failed to load profile');
        if (data.mustChangePassword) {
          navigate('/login');
          return;
        }
        window.dispatchEvent(new Event('aerosky-auth-changed'));

        setUser(data.user);
        setCaptain(data.captain);
        setCadet(data.cadet);

        const cap = data.captain;
        setProfileForm({
          name: cap?.name || data.cadet?.name || data.user?.name || '',
          phone: cap?.phone || '',
          city: cap?.city || '',
          state: cap?.state || '',
          pin_code: cap?.pin_code || '',
          approx_area: cap?.approx_area || '',
          antenna_placement: cap?.antenna_placement || (cap?.rooftop_available ? 'Rooftop' : 'Balcony'),
          internet_type: cap?.internet_type || 'Fiber',
          existing_hardware: Array.isArray(cap?.existing_hardware) ? cap.existing_hardware : [],
          existing_feeder: cap?.existing_feeder || 'None',
          receiver_software: cap?.receiver_software || 'Not Yet Configured',
          installation_status: cap?.installation_status || 'Planning Installation',
          motivation: cap?.motivation || '',
        });
      } catch (err: unknown) {
        if (active) setSaveErr(err instanceof Error ? err.message : 'Unable to load your profile.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleSignOut = async () => {
    try {
      await fetch('/api/db', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'member-signout' }),
      });
    } catch {
      // Ignore
    }
    window.dispatchEvent(new Event('aerosky-auth-changed'));
    navigate('/login');
  };

  const handleHardwareToggle = (hw: string, checked: boolean) => {
    setProfileForm((prev) => ({
      ...prev,
      existing_hardware: checked
        ? [...prev.existing_hardware, hw]
        : prev.existing_hardware.filter((item) => item !== hw),
    }));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMsg('');
    setSaveErr('');
    setSaving(true);
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'member-update-profile', ...profileForm }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save changes.');
      setSaveMsg('Your membership and station details have been updated.');
      setUser((u) => (u ? { ...u, name: profileForm.name } : u));
      if (captain) {
        setCaptain((c: any) => ({ ...c, ...profileForm }));
      }
      if (cadet) {
        setCadet((c: any) => ({ ...c, name: profileForm.name }));
      }
    } catch (err: any) {
      setSaveErr(err.message || 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMsg('');
    setSaveErr('');
    if (newPassword.length < 8) {
      setSaveErr('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSaveErr('New passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'member-change-password',
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to update password.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSaveMsg('Password updated successfully.');
    } catch (err: any) {
      setSaveErr(err.message || 'Failed to change password.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#020617]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-saffron/30 border-t-saffron rounded-full animate-spin" />
          <span className="text-xs font-mono text-sky-200/70 uppercase tracking-widest">Loading Portal</span>
        </div>
      </div>
    );
  }

  const isCaptain = Boolean(captain);
  const primaryRole = isCaptain ? 'captain' : 'cadet';
  const primaryNumber = captain?.founding_number || cadet?.cadet_number || 'MEMBER';
  const primarySlug = captain?.slug || cadet?.slug || '';
  const totalReferrals = (captain?.referral_count || 0) + (cadet?.referral_count || 0);
  const joinedRaw = captain?.application_date || cadet?.timestamp;
  const joinedDate = joinedRaw
    ? new Date(joinedRaw).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
    : '2026';
  const memberStatus = isCaptain
    ? captain?.status === 'Approved'
      ? 'Approved Founding AeroCaptain'
      : captain?.status === 'Rejected'
      ? 'Not Selected for Current Phase'
      : 'Application Under Review'
    : 'Verified Founding AeroCadet';

  const inputCls =
    'w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.10] text-sm text-white placeholder-sky-300/30 focus:outline-none focus:border-saffron/60 transition-colors';
  const labelCls = 'block text-[10px] font-mono font-bold text-sky-200/70 uppercase tracking-wider mb-1';

  return (
    <div className="min-h-screen pt-24 pb-20 px-4 sm:px-6 lg:px-10 bg-[#020617]">
      <SEO title="Member Portal | AeroSky" description="Manage your AeroSky founding membership." noindex={true} />

      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Header */}
        <header className="glass rounded-2xl p-5 border border-white/[0.07] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <AeroSkyLogo size={36} showWordmark />
            <div className="h-7 w-px bg-white/10 hidden sm:block" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold text-white">Welcome, {user?.name || 'Member'}</h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-saffron/15 text-saffron border border-saffron/25">
                  #{primaryNumber}
                </span>
              </div>
              <p className="text-xs font-mono text-sky-200/65">{user?.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-center">
            <Link
              to="/coverage"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-semibold text-sky-100 transition-colors"
            >
              <Compass size={14} className="text-cyan-400" /> Coverage Map
            </Link>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-semibold text-rose-300 cursor-pointer transition-colors"
            >
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </header>

        {/* Navigation Tabs */}
        <nav aria-label="Portal sections" className="flex flex-wrap gap-2">
          {[
            { id: 'overview' as const, label: 'Founding Overview & Badge', icon: <Award size={14} /> },
            { id: 'profile' as const, label: isCaptain ? 'Profile & Ground Station' : 'Profile', icon: <User size={14} /> },
            { id: 'security' as const, label: 'Password & Security', icon: <KeyRound size={14} /> },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => { setTab(t.id); setSaveMsg(''); setSaveErr(''); }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-saffron text-black'
                  : 'bg-white/[0.04] text-sky-200/80 hover:bg-white/[0.08]'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </nav>

        {saveMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 size={15} /> {saveMsg}
          </div>
        )}
        {saveErr && (
          <div role="alert" className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-300 flex items-center gap-2">
            <AlertTriangle size={15} /> {saveErr}
          </div>
        )}

        {/* TAB 1: OVERVIEW & BADGE */}
        {tab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: BadgeCard & ShareOverlay */}
            <div className="lg:col-span-5 space-y-4">
              {(captain || cadet) ? (
                <>
                  <div className="flex justify-center">
                    <BadgeCard
                      role={primaryRole}
                      memberNumber={primaryNumber}
                      name={user?.name || 'Member'}
                      memberSlug={primarySlug}
                    />
                  </div>
                  <ShareOverlay
                    role={primaryRole}
                    memberNumber={primaryNumber}
                    memberSlug={primarySlug}
                  />
                </>
              ) : (
                <div className="glass rounded-2xl p-6 border border-white/[0.06] text-center">
                  <p className="text-sm text-white font-semibold mb-2">No Active Cohort Badge Yet</p>
                  <Link to="/aerocaptains#apply" className="text-xs font-mono text-saffron underline">
                    Apply as a Founding AeroCaptain
                  </Link>
                </div>
              )}
            </div>

            {/* Right: Impact, Milestones, Onboarding & Station Details */}
            <div className="lg:col-span-7 space-y-4">
              {/* Community Impact */}
              <div className="glass rounded-2xl p-5 border border-white/[0.07]">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-xs font-mono font-bold text-sky-200/70 uppercase tracking-widest">
                    Founding Membership Status
                  </h2>
                  <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 size={12} /> {memberStatus}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-4 pt-2 border-t border-white/[0.06]">
                  <div>
                    <div className="text-[10px] font-mono text-sky-200/60 uppercase">Founding ID</div>
                    <div className="text-lg sm:text-xl font-mono font-bold text-saffron mt-0.5">#{primaryNumber}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono text-sky-200/60 uppercase">Members Invited</div>
                    <div className="text-lg sm:text-xl font-mono font-bold text-white mt-0.5">{totalReferrals}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono text-sky-200/60 uppercase">Member Since</div>
                    <div className="text-lg sm:text-xl font-mono font-bold text-white mt-0.5">{joinedDate}</div>
                  </div>
                </div>
              </div>

              {/* Referral Milestone Progress */}
              <div className="glass rounded-2xl p-5 border border-white/[0.07] space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-mono font-bold text-sky-200/70 uppercase tracking-widest flex items-center gap-1.5">
                    <Gift size={13} className="text-saffron" /> Referral Milestone
                  </h2>
                  <span className="text-xs font-mono font-bold text-saffron">{totalReferrals} / 3 Joined</span>
                </div>
                <div className="w-full h-1.5 bg-white/[0.05] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-saffron to-gold transition-all duration-500"
                    style={{ width: `${Math.min((totalReferrals / 3) * 100, 100)}%` }}
                  />
                </div>
                <p className="text-xs text-sky-200/75 leading-relaxed">
                  {totalReferrals >= 3
                    ? 'Milestone reached! Thank you for helping expand India’s airspace intelligence community.'
                    : `Invite ${Math.max(3 - totalReferrals, 0)} more contributor${Math.max(3 - totalReferrals, 0) === 1 ? '' : 's'} using your referral link to unlock founding milestone recognition.`}
                </p>
              </div>

              {/* Station Summary (if AeroCaptain) */}
              {captain && (
                <div className="glass rounded-2xl p-5 border border-white/[0.07] space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-mono font-bold text-sky-200/70 uppercase tracking-widest flex items-center gap-1.5">
                      <Radio size={13} className="text-saffron" /> Ground Station Summary
                    </h2>
                    <button
                      onClick={() => setTab('profile')}
                      className="text-[11px] font-mono font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
                    >
                      Edit Station →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-sky-200/55 block">Location</span>
                      <span className="text-white font-medium">{captain.city}, {captain.state}</span>
                    </div>
                    <div>
                      <span className="text-sky-200/55 block">Placement & Net</span>
                      <span className="text-white font-medium">{captain.antenna_placement || 'Rooftop'} · {captain.internet_type}</span>
                    </div>
                    <div>
                      <span className="text-sky-200/55 block">Feeder / Software</span>
                      <span className="text-white font-medium">{captain.existing_feeder || 'None'} · {captain.receiver_software || 'Not Set'}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Onboarding Checklist */}
              <div className="glass rounded-2xl p-5 border border-white/[0.07] space-y-3">
                <h2 className="text-xs font-mono font-bold text-sky-200/70 uppercase tracking-widest">
                  Onboarding Checklist
                </h2>
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                    <span className="text-white">Founding Badge Assigned (<span className="font-mono text-saffron">#{primaryNumber}</span>)</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                    <span className="text-white">Member Portal Account Verified</span>
                  </div>
                  <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.06]">
                    <span className="text-sky-200/80">Next Step: Explore Priority Airport Targets</span>
                    <Link
                      to="/coverage"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-[11px] font-mono font-bold text-cyan-300 hover:bg-cyan-500/25"
                    >
                      Explore <ArrowRight size={11} />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PROFILE & STATION */}
        {tab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="glass rounded-2xl p-6 border border-white/[0.07] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="p-name" className={labelCls}>Full Name *</label>
                <input
                  id="p-name"
                  required
                  type="text"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                  className={inputCls}
                />
              </div>
              {captain && (
                <div>
                  <label htmlFor="p-phone" className={labelCls}>Phone Number</label>
                  <input
                    id="p-phone"
                    type="tel"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              )}
            </div>

            {captain && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="p-city" className={labelCls}>City</label>
                    <input
                      id="p-city"
                      type="text"
                      value={profileForm.city}
                      onChange={(e) => setProfileForm((p) => ({ ...p, city: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="p-state" className={labelCls}>State</label>
                    <input
                      id="p-state"
                      type="text"
                      value={profileForm.state}
                      onChange={(e) => setProfileForm((p) => ({ ...p, state: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="p-pin" className={labelCls}>PIN Code</label>
                    <input
                      id="p-pin"
                      type="text"
                      value={profileForm.pin_code}
                      onChange={(e) => setProfileForm((p) => ({ ...p, pin_code: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="p-area" className={labelCls}>Approximate Installation Area</label>
                  <input
                    id="p-area"
                    type="text"
                    value={profileForm.approx_area}
                    onChange={(e) => setProfileForm((p) => ({ ...p, approx_area: e.target.value }))}
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="p-place" className={labelCls}>Antenna Placement</label>
                    <select
                      id="p-place"
                      value={profileForm.antenna_placement}
                      onChange={(e) => setProfileForm((p) => ({ ...p, antenna_placement: e.target.value }))}
                      className={inputCls}
                    >
                      {['Rooftop', 'Balcony', 'Window', 'Indoor', 'Other'].map((o) => (
                        <option key={o} value={o} className="bg-[#0c1222]">{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p-net" className={labelCls}>Internet Type</label>
                    <select
                      id="p-net"
                      value={profileForm.internet_type}
                      onChange={(e) => setProfileForm((p) => ({ ...p, internet_type: e.target.value }))}
                      className={inputCls}
                    >
                      {['Fiber', 'Broadband', '4G', '5G', 'Other'].map((o) => (
                        <option key={o} value={o} className="bg-[#0c1222]">{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p-status" className={labelCls}>Install Status</label>
                    <select
                      id="p-status"
                      value={profileForm.installation_status}
                      onChange={(e) => setProfileForm((p) => ({ ...p, installation_status: e.target.value }))}
                      className={inputCls}
                    >
                      {['Planning Installation', 'Ready to Install', 'Already Operational'].map((o) => (
                        <option key={o} value={o} className="bg-[#0c1222]">{o}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span className={labelCls}>Hardware Ownership</span>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {HARDWARE_OPTIONS.map((hw) => (
                      <label
                        key={hw}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.08] cursor-pointer text-xs text-sky-100/85"
                      >
                        <input
                          type="checkbox"
                          checked={profileForm.existing_hardware.includes(hw)}
                          onChange={(e) => handleHardwareToggle(hw, e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-white/20 bg-white/[0.04] text-saffron"
                        />
                        {hw}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="p-feeder" className={labelCls}>Existing Feeder</label>
                    <select
                      id="p-feeder"
                      value={profileForm.existing_feeder}
                      onChange={(e) => setProfileForm((p) => ({ ...p, existing_feeder: e.target.value }))}
                      className={inputCls}
                    >
                      {['None', 'Flightradar24', 'FlightAware', 'ADS-B Exchange', 'Multiple Platforms'].map((o) => (
                        <option key={o} value={o} className="bg-[#0c1222]">{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p-sw" className={labelCls}>Receiver Software</label>
                    <select
                      id="p-sw"
                      value={profileForm.receiver_software}
                      onChange={(e) => setProfileForm((p) => ({ ...p, receiver_software: e.target.value }))}
                      className={inputCls}
                    >
                      {['Not Yet Configured', 'readsb', 'dump1090-fa', 'Other'].map((o) => (
                        <option key={o} value={o} className="bg-[#0c1222]">{o}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="p-motivation" className={labelCls}>Motivation / Notes</label>
                  <textarea
                    id="p-motivation"
                    rows={2}
                    value={profileForm.motivation}
                    onChange={(e) => setProfileForm((p) => ({ ...p, motivation: e.target.value }))}
                    className={inputCls + ' resize-none'}
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-saffron to-gold text-black font-bold text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              <Save size={14} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        )}

        {/* TAB 3: SECURITY */}
        {tab === 'security' && (
          <form onSubmit={handleChangePassword} className="glass rounded-2xl p-6 border border-white/[0.07] max-w-lg space-y-4">
            <h2 className="text-base font-bold text-white">Change Password</h2>
            <div>
              <label htmlFor="sec-cur" className={labelCls}>Current Password</label>
              <input
                id="sec-cur"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="sec-new" className={labelCls}>New Password (min 8 characters)</label>
              <input
                id="sec-new"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="sec-conf" className={labelCls}>Confirm New Password</label>
              <input
                id="sec-conf"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-saffron to-gold text-black font-bold text-xs uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              <KeyRound size={14} /> {saving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default MemberPortal;
