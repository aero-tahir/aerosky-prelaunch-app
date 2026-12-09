import React, { useState, useEffect } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { AeroSkyLogo } from './AeroSkyLogo';
import { useSiteSettings } from '../context/CMSContext';


const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/aerocaptains', label: 'AeroCaptains', badge: 'Apply' },
  { to: '/coverage', label: 'Coverage' },
  { to: '/insights', label: 'Academy' },
  { to: '/about', label: 'About' },
];

const Navbar: React.FC = () => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMemberSignedIn, setIsMemberSignedIn] = useState(false);
  const siteSettings = useSiteSettings();

  useEffect(() => {
    let active = true;
    const checkMemberSession = async () => {
      try {
        const res = await fetch('/api/db?action=member-session', {
          credentials: 'include',
        });
        const data = await res.json().catch(() => ({}));
        if (active) {
          setIsMemberSignedIn(Boolean(res.ok && data.authenticated && !data.mustChangePassword));
        }
      } catch {
        if (active) setIsMemberSignedIn(false);
      }
    };
    checkMemberSession();
    window.addEventListener('aerosky-auth-changed', checkMemberSession);
    return () => {
      active = false;
      window.removeEventListener('aerosky-auth-changed', checkMemberSession);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const [istTime, setIstTime] = useState(() =>
    new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })
  );

  useEffect(() => {
    const tick = () =>
      setIstTime(
        new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' })
      );
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, []);

  // Focus trap and Escape key handler for mobile drawer
  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        return;
      }

      if (e.key === 'Tab') {
        const drawer = document.querySelector('[role="dialog"]');
        if (!drawer) return;

        const focusables = drawer.querySelectorAll('button, [href], input, select, textarea, [tabIndex="0"]');
        if (focusables.length === 0) return;
        
        const first = focusables[0] as HTMLElement;
        const last = focusables[focusables.length - 1] as HTMLElement;

        if (!e.shiftKey && document.activeElement === last) {
          first.focus();
          e.preventDefault();
        } else if (e.shiftKey && document.activeElement === first) {
          last.focus();
          e.preventDefault();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    
    const closeBtn = document.querySelector('[aria-label="Close menu"]') as HTMLElement;
    if (closeBtn) {
      setTimeout(() => closeBtn.focus(), 50);
    }

    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const ctaLink = siteSettings.primaryCtaLink || "/aerocaptains";
  const ctaText = siteSettings.primaryCtaText || "Become a Founding AeroCaptain";

  return (
    <>
      {/* ── Tricolor Top Accent ── */}
      <div className="fixed top-0 left-0 right-0 z-[60] h-[3px] flex" aria-hidden="true">
        <div className="flex-1 bg-saffron" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-india-green" />
      </div>

      {/* ── Desktop Header ── */}
      <header
        className={`fixed top-[3px] left-0 right-0 z-50 transition-all duration-500 ${
          scrolled
            ? 'bg-[#060a18]/90 backdrop-blur-xl border-b border-white/[0.04]'
            : 'bg-transparent'
        }`}
      >
        <nav className="flex items-center justify-between px-4 sm:px-5 lg:px-8 py-2.5 max-w-[1400px] mx-auto" aria-label="Main navigation">
          {/* Left: Brand */}
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center group shrink-0" aria-label="AeroSky Home">
              <AeroSkyLogo size={38} showWordmark className="group-hover:scale-[1.03] transition-transform duration-300" />
            </Link>

            {/* Divider */}
            <div className="hidden lg:block w-px h-6 bg-white/[0.06]" />

            {/* Desktop Nav Links */}
            <div className="hidden lg:flex items-center gap-1">
              {NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wide uppercase transition-all duration-300 relative ${
                      isActive
                        ? 'text-amber-400 bg-amber-500/10'
                        : 'text-sky-100/70 hover:text-white hover:bg-white/[0.06]'
                    }`
                  }
                >
                  <span>{link.label}</span>
                  {link.badge && (
                    <span className="ml-0.5 px-1.5 py-0.5 text-[8px] font-extrabold bg-amber-500 text-black rounded uppercase tracking-wider leading-none">
                      {link.badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>

          {/* Right: Status + CTAs */}
          <div className="hidden lg:flex items-center gap-3 shrink-0">
            {/* Live Status */}
            <div className="hidden 2xl:flex items-center gap-2 whitespace-nowrap bg-white/[0.02] border border-white/[0.04] rounded-lg px-3 py-1.5">
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                <span className="text-xs text-amber-400 font-medium tracking-wide uppercase whitespace-nowrap">
                  {siteSettings.launchPhase || "Pre-Launch · Q1 2027"}
                </span>
              </div>
              <div className="w-px h-3 bg-white/[0.06]" />
              <span className="text-xs text-sky-200/80 font-mono whitespace-nowrap">
                {istTime} IST
              </span>
            </div>

            {/* Member Login / Portal */}
            <Link
              to={isMemberSignedIn ? '/portal' : '/login'}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold tracking-wide uppercase whitespace-nowrap text-sky-100/80 hover:text-white hover:bg-white/[0.06] border border-white/[0.08] transition-colors"
            >
              {isMemberSignedIn ? 'Member Portal' : 'Member Login'}
            </Link>

            {/* Join Founding Members CTA */}
            {ctaLink.startsWith('http') ? (
              <a
                href={ctaLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold tracking-wide uppercase whitespace-nowrap text-black transition-all hover:shadow-[0_0_20px_rgba(255,153,51,0.3)] bg-gradient-to-r from-saffron to-gold"
              >
                {ctaText}
              </a>
            ) : (
              <Link
                to={ctaLink}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold tracking-wide uppercase whitespace-nowrap text-black transition-all hover:shadow-[0_0_20px_rgba(255,153,51,0.3)] bg-gradient-to-r from-saffron to-gold"
              >
                {ctaText}
              </Link>
            )}
          </div>

          {/* Mobile: buttons */}
          <div className="flex lg:hidden items-center gap-2">
            {ctaLink.startsWith('http') ? (
              <a
                href={ctaLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-black bg-gradient-to-r from-saffron to-gold"
              >
                <span className="hidden sm:inline">{ctaText}</span>
                <span className="inline sm:hidden">Become an AeroCaptain</span>
              </a>
            ) : (
              <Link
                to={ctaLink}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-black bg-gradient-to-r from-saffron to-gold"
              >
                <span className="hidden sm:inline">{ctaText}</span>
                <span className="inline sm:hidden">Become an AeroCaptain</span>
              </Link>
            )}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="w-10 h-10 flex items-center justify-center rounded-lg text-sky-200 hover:text-white hover:bg-white/[0.06] transition-colors border border-white/[0.06]"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </nav>
      </header>

      {/* ── Mobile Slide-In Drawer ── */}
      <div
        className={`fixed inset-0 z-[100] lg:hidden transition-all duration-300 ${mobileOpen ? 'visible' : 'invisible'}`}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
      >
        {/* Backdrop */}
        <div
          className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${mobileOpen ? 'opacity-100' : 'opacity-0'}`}
          onClick={() => setMobileOpen(false)}
        />

        {/* Panel */}
        <div className={`absolute top-0 right-0 bottom-0 w-[85%] max-w-sm shadow-2xl flex flex-col transition-transform duration-300 transform bg-[#060a18] ${mobileOpen ? 'translate-x-0' : 'translate-x-full'}`}>
          {/* Header */}
          <div className="flex justify-between items-center px-5 py-4 border-b border-white/[0.04]">
            <AeroSkyLogo size={34} showWordmark />
            <button
              onClick={() => setMobileOpen(false)}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/[0.06] text-sky-300 hover:text-white transition-colors"
              aria-label="Close menu"
            >
              <X size={20} />
            </button>
          </div>

          {/* Nav Links */}
          <div className="flex-1 overflow-y-auto px-5 py-6 space-y-2">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-4 px-4 py-3 rounded-2xl transition-all duration-200 border ${
                    isActive
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      : 'text-sky-200 border-transparent hover:bg-white/[0.03] hover:text-white'
                  }`
                }
              >
                <span className="text-sm font-semibold flex items-center gap-2">
                  {link.label}
                  {link.badge && (
                    <span className="px-1.5 py-0.5 text-[9px] font-extrabold bg-amber-500 text-black rounded uppercase tracking-wider">
                      {link.badge}
                    </span>
                  )}
                </span>
              </NavLink>
            ))}

            <div className="pt-4 mt-4 border-t border-white/[0.04] space-y-3">
                <Link
                  to={isMemberSignedIn ? '/portal' : '/login'}
                  onClick={() => setMobileOpen(false)}
                  className="block px-4 py-3 rounded-2xl text-sm font-semibold text-center text-sky-100 border border-white/10 bg-white/[0.03]"
                >
                  {isMemberSignedIn ? 'Member Portal' : 'Member Login'}
                </Link>
              {ctaLink.startsWith('http') ? (
                <a
                  href={ctaLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileOpen(false)}
                  className="block px-4 py-3 rounded-2xl text-sm font-bold text-center text-black bg-gradient-to-r from-saffron to-gold"
                >
                  {ctaText}
                </a>
              ) : (
                <Link
                  to={ctaLink}
                  onClick={() => setMobileOpen(false)}
                  className="block px-4 py-3 rounded-2xl text-sm font-bold text-center text-black bg-gradient-to-r from-saffron to-gold"
                >
                  {ctaText}
                </Link>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="p-5 border-t border-white/[0.04] bg-white/[0.01]">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-sky-200/80 uppercase tracking-widest mb-1">Status</div>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                  <span className="text-xs font-bold text-amber-400">
                    {siteSettings.launchPhase || "Pre-Launch · Q1 2027"}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-bold text-sky-200/80 uppercase tracking-widest mb-1">Time</div>
                <div className="text-xs font-mono font-bold text-sky-200/80">
                  IST {istTime}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Navbar;
