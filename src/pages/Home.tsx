import React, { useState, useEffect, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Radio, Users, Zap, ArrowRight, CheckCircle2,
  ChevronRight, BookOpen, Award, Target, Clock, HelpCircle,
  ChevronDown, BarChart3, Antenna, Cpu, Signal, ShieldCheck,
  Linkedin, Instagram, Twitter
} from 'lucide-react';
import SEO from '../components/SEO';
import Schema from '../components/Schema';
import { trackEvent } from '../utils/analytics';
import { getLaunchMetrics, addAeroCadet, LaunchMetrics } from '../utils/db';
import { sanitizeInput, validateEmail, isBotSubmission, isRateLimited } from '../utils/security';
import { useSiteSettings } from '../context/CMSContext';
import { STATIC_ARTICLES, STATIC_EVENTS, STATIC_FAQS } from '../data/cmsContent';
import { formatImageUrl } from '../services/strapi';
import { StrapiArticle, StrapiEvent, StrapiFAQ } from '../types/strapi';
import { BadgeCard } from '../components/BadgeCard';
import { ShareOverlay } from '../components/ShareOverlay';

const MapBackground = React.lazy(() => import('../components/MapBackground'));


/* ═══════════════════════════════════════════════════════════════
   HOME PAGE — 7-section conversion-first architecture
   1. HeroSection
   2. CommunityPathwaysSection  ← signup cards immediately after hero
   3. AeroCaptainProgramSection ← merged with WhyAeroCaptain + tier strip
   4. CommunitySection
   5. CoverageRoadmapSection    ← merged Coverage + Roadmap
   6. LatestArticlesSection     (conditional — only if CMS has articles)
   7. FAQSection                (conditional — only if CMS has FAQs)
   ═══════════════════════════════════════════════════════════════ */
const Home: React.FC = () => {
  const [metrics, setMetrics] = useState<LaunchMetrics>({
    foundingCaptains: 0,
    citiesRegistered: 0,
    statesRepresented: 0,
    newsletterSubscribers: 0,
    communityMembers: 0
  });
  const [metricsUpdatedAt, setMetricsUpdatedAt] = useState<string>('');

  const [articles] = useState<StrapiArticle[]>(STATIC_ARTICLES);
  const [upcomingEvent] = useState<StrapiEvent | null>(() => {
    const upcoming = STATIC_EVENTS.filter((e) => e.status === 'Upcoming');
    return upcoming[0] || null;
  });
  const [faqs] = useState<StrapiFAQ[]>(STATIC_FAQS);
  const loading = false;

  useEffect(() => {
    async function loadData() {
      try {
        const m = await getLaunchMetrics();
        setMetrics(m);
        setMetricsUpdatedAt(
          new Date().toLocaleString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
            timeZone: 'Asia/Kolkata'
          }) + ' IST'
        );
      } catch (err) {
        console.error('Failed to load launch metrics:', err);
      }
    }
    loadData();
  }, []);

  return (
    <div className="relative bg-[#020617] overflow-hidden">
      <SEO
        title="AeroSky | India's Community-Powered Airspace Intelligence Network"
        description="India's Skies. Our Network. Pre-launch feeder onboarding portal for India's community-powered airspace intelligence platform, targeted for Q1 2027."
      />
      <Schema
        type="Organization"
        data={{
          name: 'AeroSky',
          url: 'https://aerosky.ai',
          logo: 'https://aerosky.ai/assets/logo.png',
          description: "India's community-powered airspace intelligence network.",
          parentOrganization: {
            '@type': 'Organization',
            name: 'AeroLytics Intelligence Pvt Ltd',
            url: 'https://aerolytics.in'
          },
          sameAs: [
            'https://linkedin.com/company/aerolyticsai',
            'https://instagram.com/AeroLyticsAI',
            'https://x.com/AeroLyticsAI',
            'https://github.com/AeroLytics'
          ]
        }}
      />
      <Schema
        type="WebSite"
        data={{
          name: 'AeroSky',
          url: 'https://aerosky.ai',
          description: "India's community-powered airspace intelligence network."
        }}
      />
      <Schema
        type="FAQPage"
        data={{
          mainEntity: faqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.answer
            }
          }))
        }}
      />
      <HeroSection />
      <CommunityPathwaysSection metrics={metrics} />
      <AeroCaptainProgramSection />
      <CommunitySection upcomingEvent={upcomingEvent} />
      <CoverageRoadmapSection metrics={metrics} metricsUpdatedAt={metricsUpdatedAt} />
      <LatestArticlesSection articles={articles} loading={loading} />
      <FAQSection faqs={faqs} loading={loading} />
      <FollowMissionSection />
      <FinalConversionSection />
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════
   SECTION 1: HERO SECTION
 ═══════════════════════════════════════════════════════════════ */
function HeroSection() {
  const siteSettings = useSiteSettings();

  const titleText = siteSettings.heroTitle || "Help Build India's|Eyes in the Sky.";
  const bannerText = siteSettings.announcementBanner || "FOUNDING AEROCAPTAIN PROGRAM · APPLICATIONS OPEN";

  const cta1Link = siteSettings.primaryCtaLink || "/aerocaptains#apply";
  const cta1Text = siteSettings.primaryCtaText || "Become a Founding AeroCaptain";
  const cta2Link = "#pathways";
  const cta2Text = "Join as an AeroCadet";

  return (
    <section className="relative min-h-[92vh] md:min-h-screen w-full overflow-hidden flex items-center" aria-label="AeroSky Hero">
      {/* Background: Static Map */}
      <div className="absolute inset-0 z-0">
        <Suspense fallback={<div className="hidden md:block w-full h-full bg-[#020617]" />}>
          <MapBackground className="hidden md:block w-full h-full" longitude={65} latitude={22} zoom={4.1} />
        </Suspense>
        <div className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-r from-[#020617] via-[#020617]/88 via-40% to-transparent" />
        <div className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-b from-[#020617]/40 via-transparent to-[#020617]/90" />
      </div>

      {/* Pre-Launch badge (top-right, on the map) - hidden on mobile */}
      <div className="hidden md:flex absolute top-24 right-6 z-20 items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-cyan-500/30">
        <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
        <span className="text-[10px] font-mono font-bold text-cyan-300/90 uppercase tracking-widest">
          Target Launch: Q1 2027
        </span>
      </div>

      {/* Hero Content */}
      <div className="relative z-20 w-full px-4 sm:px-6 md:px-10 lg:px-20 pt-24 pb-12 md:pt-24 md:pb-12">
        <div className="w-full max-w-2xl">
          <div
            className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full border border-saffron/30 bg-saffron/[0.08] text-saffron text-[10px] sm:text-[11px] font-mono font-bold tracking-[0.08em] sm:tracking-[0.15em] mb-4 animate-slide-up"
            style={{ animationDelay: '50ms' }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-saffron animate-pulse shrink-0" />
            {bannerText}
          </div>

          <h1 className="text-[clamp(1.75rem,7vw,3.75rem)] font-bold text-white tracking-tight leading-[1.1] mb-4 sm:mb-5 animate-slide-up delay-150">
            {titleText.split('|').map((part, index) => (
              <span
                key={index}
                className={
                  index === 0
                    ? 'block text-white'
                    : 'block text-saffron bg-gradient-to-r from-saffron to-gold bg-clip-text text-transparent'
                }
              >
                {part}
              </span>
            ))}
          </h1>

          <div className="space-y-2.5 text-xs sm:text-sm text-sky-200/85 leading-relaxed max-w-xl mb-6 animate-slide-up delay-200">
            <p>Join the community building India's own airspace intelligence network.</p>
            <p>
              Host an ADS-B receiver station, contribute aircraft signals and help expand flight tracking coverage across India.
            </p>
            <p className="text-sky-100/90 font-medium">
              Be among the first to power AeroSky and earn recognition as a Founding AeroCaptain.
            </p>
          </div>

          {/* CTA Row */}
          <div className="flex flex-col sm:flex-row gap-3 max-w-xl mb-6 animate-slide-up delay-300">
            <Link
              to={cta1Link}
              onClick={() => trackEvent('aerocaptain_cta_clicked', { trigger: 'hero', page: '/' })}
              className="flex-1 px-4 sm:px-5 py-3 sm:py-3.5 rounded-xl text-black font-bold text-xs sm:text-sm whitespace-nowrap transition-all hover:shadow-[0_0_20px_rgba(255,153,51,0.3)] hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer bg-gradient-to-br from-saffron to-gold"
            >
              <Radio size={15} className="shrink-0" /> {cta1Text}
            </Link>
            <a
              href={cta2Link}
              onClick={() => trackEvent('aerocadet_registration_started', { trigger: 'hero', page: '/' })}
              className="flex-1 px-4 sm:px-5 py-3 sm:py-3.5 rounded-xl border border-cyan-400/25 bg-cyan-500/10 hover:bg-cyan-500/15 text-xs sm:text-sm font-bold text-cyan-200 whitespace-nowrap transition-all hover:-translate-y-0.5 flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Users size={15} className="shrink-0" /> {cta2Text}
            </a>
          </div>

          {/* Supporting Launch Info */}
          <p className="text-xs font-mono text-amber-300/90 tracking-wide animate-slide-up delay-400">
            Full flight tracking platform targeted for Q1 2027.
          </p>

          <p className="mt-4 text-[11px] font-mono text-sky-200/70 tracking-wide">
            India's Skies. Our Network. · Powered by Feeders. Built for the Future of Aviation.
          </p>
        </div>
      </div>

      {/* Scroll hint - hidden on mobile */}
      <div className="hidden md:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex-col items-center gap-0.5 animate-bounce opacity-30">
        <ChevronRight size={12} className="text-gray-500 rotate-90" />
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 2: COMMUNITY PATHWAYS — Signup cards
 ═══════════════════════════════════════════════════════════════ */
interface CommunityPathwaysSectionProps {
  metrics: LaunchMetrics;
}

function CommunityPathwaysSection({ metrics }: CommunityPathwaysSectionProps) {
  const [showModal, setShowModal] = useState(false);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [assignedCadetNum, setAssignedCadetNum] = useState('');
  const [assignedCadetSlug, setAssignedCadetSlug] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!showModal) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModal();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [showModal]);

  const cadetCount = metrics.newsletterSubscribers;
  const captainCount = metrics.foundingCaptains;

  const cadetRemaining = Math.max(500 - cadetCount, 0);
  const captainRemaining = Math.max(500 - captainCount, 0);
  const cadetProgress = Math.min(Math.round((cadetCount / 500) * 100), 100);
  const captainProgress = Math.min(Math.round((captainCount / 500) * 100), 100);

  const getInputCls = (isInvalid: boolean) =>
    `w-full px-4 py-3 rounded-xl bg-white/[0.04] border text-sm text-white placeholder-sky-400/30 focus:outline-none focus:ring-1 focus:ring-sky-500/20 transition-colors ${
      isInvalid
        ? 'border-rose-500/50 focus:border-rose-500'
        : 'border-white/[0.08] focus:border-sky-500/50'
    }`;

  const handleCadetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    if (isBotSubmission(honeypot)) {
      setAssignedCadetNum('CAD999');
      setRegistered(true);
      setSubmitting(false);
      return;
    }

    const cleanName = sanitizeInput(userName);
    const cleanEmail = sanitizeInput(userEmail);

    if (!cleanName || !cleanEmail) {
      setError('Please fill in all fields.');
      setSubmitting(false);
      return;
    }

    if (!validateEmail(cleanEmail)) {
      setError('Please enter a valid email address.');
      setSubmitting(false);
      return;
    }

    if (isRateLimited('cadet_signup', 10)) {
      setError('Too many attempts. Please wait 10 seconds.');
      setSubmitting(false);
      return;
    }

    const referrer = localStorage.getItem('aerosky_ref') || '';

    try {
      const result = await addAeroCadet({
        name: cleanName,
        email: cleanEmail,
        invited_by: referrer,
        source_page: 'Home'
      });
      setAssignedCadetNum(result.code);
      setAssignedCadetSlug(result.slug);
      
      // Store in session storage for frictionless instant access
      if (result.slug) {
        sessionStorage.setItem(`verified_member_email_${result.slug}`, cleanEmail);
      }
      if (result.code) {
        sessionStorage.setItem(`verified_member_email_${result.code}`, cleanEmail);
      }

      setRegistered(true);
      trackEvent('aerocadet_registration_completed', { cadetNumber: result.code, referrer });
    } catch (err) {
      setError('An error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    if (registered) {
      setRegistered(false);
      setUserName('');
      setUserEmail('');
      setAssignedCadetNum('');
    }
  };

  const cadetBenefits = [
    'Early platform announcements',
    'Beta programme opportunities',
    'India Airspace Reports',
    'Community discussions and events',
    'Technical briefings',
    'Product updates'
  ];

  const captainBenefits = [
    'Dedicated station onboarding',
    'Hardware and installation guidance',
    'Founding AeroCaptain recognition',
    'Station performance insights as features become available',
    'Coverage contribution recognition',
    'Access to feeder community and technical briefings'
  ];

  return (
    <section id="pathways" className="scroll-mt-20 relative z-10 section-std bg-gradient-to-b from-[#020617] via-black/30 to-transparent">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <header className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-amber-500/15 bg-amber-500/[0.04] text-[10px] font-mono font-bold tracking-widest text-amber-400 uppercase mb-3">
            <Award size={12} /> Founding Membership
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight mb-3">
            Two Ways to Join. One Mission.
          </h2>
          <p className="text-sky-200/80 text-xs sm:text-sm max-w-xl mx-auto leading-relaxed">
            Whether you're an aviation enthusiast or a receiver station host, there's a place for you in AeroSky.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto">
          {/* Pathway 1: Founding AeroCadet */}
          <div className="glass rounded-2xl p-6 sm:p-8 border border-sky-500/15 hover:border-sky-500/30 transition-all duration-300 flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-sky-950/20 via-transparent to-transparent">
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-sky-400/30 to-transparent" />
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="px-3 py-1 rounded-full bg-sky-500/10 border border-sky-500/20 text-[10px] font-mono font-bold text-sky-400 uppercase tracking-wider">
                  L1 · COMMUNITY
                </span>
                <span className="text-[10px] font-mono text-sky-200/70 uppercase">No Hardware Required</span>
              </div>
              <h3 className="text-xl font-bold text-white mb-1">Founding AeroCadet</h3>
              <p className="text-xs font-medium text-sky-300 mb-3">Be Part of India's Aviation Community.</p>
              <p className="text-xs text-sky-200/80 leading-relaxed mb-5">
                For aviation enthusiasts, student pilots, aircraft spotters, engineers, passengers and people interested in aviation technology.
              </p>

              {/* Programme Target (non-scarcity) */}
              <div className="mb-5 bg-white/[0.02] border border-white/[0.05] rounded-xl p-4">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-sky-200/75 font-medium">Registered vs Programme Target</span>
                  <span className="font-mono font-bold text-sky-400">{cadetCount} / 500</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
                  <div className="h-full rounded-full bg-sky-400 transition-all duration-1000" style={{ width: `${cadetProgress}%` }} />
                </div>
                <p className="text-[10px] font-mono text-sky-200/65 mt-2">
                  Founding cohort target: 500 AeroCadets ahead of Q1 2027 launch.
                </p>
              </div>

              <h4 className="text-[10px] font-mono font-bold text-sky-200/70 uppercase tracking-widest mb-3">Membership Benefits</h4>
              <ul className="space-y-2 mb-6">
                {cadetBenefits.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-xs text-sky-100/85">
                    <CheckCircle2 size={12} className="text-sky-400 shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              onClick={() => { setShowModal(true); trackEvent('aerocadet_registration_started', { trigger: 'pathways_section' }); }}
              className="w-full py-3.5 rounded-xl border border-sky-400/25 bg-sky-400/10 hover:bg-sky-400/20 text-sky-300 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
            >
              Join as a Founding AeroCadet
            </button>
          </div>

          {/* Pathway 2: Founding AeroCaptain */}
          <div className="glass rounded-2xl p-6 sm:p-8 border border-saffron/25 hover:border-saffron/45 transition-all duration-300 flex flex-col justify-between relative overflow-hidden bg-gradient-to-br from-orange-950/25 via-transparent to-transparent">
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-saffron/50 to-transparent" />
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="px-3 py-1 rounded-full bg-orange-500/10 border border-orange-500/25 text-[10px] font-mono font-bold text-orange-400 uppercase tracking-wider">
                  L2 · HARDWARE
                </span>
                <span className="text-[10px] font-mono text-amber-300/80 font-bold uppercase">Primary Role</span>
              </div>
              <h3 className="text-xl font-bold text-white mb-1">Founding AeroCaptain</h3>
              <p className="text-xs font-medium text-amber-300 mb-3">Help Power India's Airspace Network.</p>
              <p className="text-xs text-sky-200/80 leading-relaxed mb-5">
                For SDR enthusiasts, radio hobbyists, engineers and contributors willing to host ADS-B ground receiver stations.
              </p>

              {/* Programme Target (differentiating applications vs activated stations) */}
              <div className="mb-5 bg-white/[0.02] border border-white/[0.05] rounded-xl p-4">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-orange-200/70 font-medium">Applications Received vs Target</span>
                  <span className="font-mono font-bold text-orange-400">{captainCount} / 500</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
                  <div className="h-full rounded-full bg-orange-400 transition-all duration-1000" style={{ width: `${captainProgress}%` }} />
                </div>
                <p className="text-[10px] font-mono text-sky-200/65 mt-2">
                  Applications received are reviewed separately from approved and activated receiver stations.
                </p>
              </div>

              <h4 className="text-[10px] font-mono font-bold text-orange-200/60 uppercase tracking-widest mb-3">Founding Benefits</h4>
              <ul className="space-y-2 mb-6">
                {captainBenefits.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-xs text-sky-100/85">
                    <CheckCircle2 size={12} className="text-orange-400 shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              to="/aerocaptains#apply"
              onClick={() => trackEvent('aerocaptain_cta_clicked', { trigger: 'pathways_section', page: '/' })}
              className="w-full py-3.5 rounded-xl text-black font-bold text-xs uppercase tracking-wider text-center transition-all bg-gradient-to-br from-saffron to-gold shadow-[0_0_20px_rgba(255,153,51,0.2)] hover:shadow-[0_0_30px_rgba(255,153,51,0.35)]"
            >
              Become a Founding AeroCaptain
            </Link>
          </div>
        </div>
      </div>

      {/* AeroCadet Signup Modal */}
      {showModal && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
          onClick={(e) => { if (e.target === e.currentTarget) handleCloseModal(); }}
          onKeyDown={(e) => { if (e.key === 'Escape') handleCloseModal(); }}
          role="presentation"
        >
          <div
            className="relative w-full max-w-lg overflow-hidden glass rounded-3xl p-6 sm:p-8 border border-white/10 shadow-2xl max-h-[90vh] overflow-y-auto overscroll-contain"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cadet-modal-title"
          >
            <div className="flex items-center justify-between mb-6">
              <h3 id="cadet-modal-title" className="text-lg font-bold text-white">
                {registered ? 'Welcome to the Community' : 'Join as Founding AeroCadet'}
              </h3>
              <button
                onClick={handleCloseModal}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {registered ? (
              <div className="text-center py-4 flex flex-col items-center animate-fade-in">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center mb-3">
                  <CheckCircle2 size={24} className="text-emerald-400" />
                </div>
                <h4 className="text-base font-bold text-white mb-2">Welcome to the AeroSky Community</h4>
                <p className="text-xs text-sky-200/80 max-w-sm mb-6 leading-relaxed">
                  Thank you for joining AeroSky as a Founding AeroCadet. You'll receive early product updates, invitations to beta programs, community events, and the India Airspace Report as the platform evolves.
                </p>

                <BadgeCard role="cadet" memberNumber={assignedCadetNum} name={userName} memberSlug={assignedCadetSlug} />

                <div className="w-full max-w-sm mt-6 text-left space-y-3.5 p-5 rounded-2xl bg-white/[0.01] border border-white/[0.04]">
                  <h5 className="text-xs font-mono font-bold text-sky-200/70 uppercase tracking-widest mb-1.5">Your Onboarding Checklist</h5>

                  <div className="flex items-start gap-2.5">
                    <div className="w-4.5 h-4.5 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0 mt-0.5">
                      <CheckCircle2 size={11} className="text-emerald-400" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white leading-tight">Claimed Founding Badge</div>
                      <div className="text-[11px] text-sky-200/75">Your serial is #CAD{assignedCadetNum.replace('CAD', '')}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <div className="w-4.5 h-4.5 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0 mt-0.5">
                      <CheckCircle2 size={11} className="text-emerald-400" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white leading-tight">Welcome Email Sent</div>
                      <div className="text-[11px] text-sky-200/75">Invitations and monthly airspace reports active.</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 border-t border-white/5 pt-3.5 mt-3">
                    <div className="w-4.5 h-4.5 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0 mt-0.5 animate-pulse">
                      <div className="w-1 h-1 rounded-full bg-amber-400" />
                    </div>
                    <div className="flex-1 flex justify-between items-center">
                      <div>
                        <div className="text-xs font-bold text-white leading-tight">Next Step: Explore Coverage Gaps</div>
                        <div className="text-[11px] text-sky-200/70">View priority airports across India</div>
                      </div>
                      <Link
                        to="/coverage"
                        className="px-2.5 py-1 rounded bg-indigo-500 hover:bg-indigo-600 text-[11px] font-mono font-bold text-white uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        Explore
                      </Link>
                    </div>
                  </div>
                </div>

                <div className="w-full max-w-sm mt-4 p-5 rounded-2xl bg-white/[0.01] border border-white/[0.04] text-left space-y-4">
                  <div>
                    <h5 className="text-xs font-mono font-bold text-sky-200/70 uppercase tracking-widest mb-2">Milestone Upgrade Program</h5>
                    <p className="text-xs text-sky-200/80 leading-normal">
                      Invite 3 friends using your referral link to unlock a complimentary Silver Tier upgrade at Q1 2027 launch, including historical flight data, 3D tracking, and custom alerts.
                    </p>
                  </div>
                  <div className="pt-3 border-t border-white/5 grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-[11px] text-sky-200/75 uppercase tracking-wider leading-none">Members Invited</div>
                      <div className="text-base font-mono font-bold text-white mt-1">0 / 3</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-sky-200/75 uppercase tracking-wider leading-none">Reward Status</div>
                      <div className="text-xs font-bold text-amber-400 mt-1">Locked (0/3)</div>
                    </div>
                  </div>
                  <div className="mt-2 pt-3 border-t border-white/5 flex items-center justify-between">
                    <span className="text-[11px] text-sky-200/70">Private Dashboard:</span>
                    <Link to={`/member/${assignedCadetSlug || assignedCadetNum}`} className="text-[11px] font-mono font-bold text-sky-400 hover:text-sky-300 flex items-center gap-0.5">
                      aerosky.ai/member/{assignedCadetSlug || assignedCadetNum} <ArrowRight size={8} />
                    </Link>
                  </div>
                </div>

                <ShareOverlay role="cadet" memberNumber={assignedCadetNum} className="mt-6" memberSlug={assignedCadetSlug} />
              </div>
            ) : (
              <form onSubmit={handleCadetSubmit} className="space-y-4">
                <input type="text" name="website" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} style={{ display: 'none' }} tabIndex={-1} autoComplete="off" />

                <div className="space-y-1">
                  <label htmlFor="cadet-name" className="block text-xs font-mono font-bold text-sky-200/70 uppercase tracking-widest">Full Name</label>
                  <input
                    id="cadet-name"
                    required
                    type="text"
                    placeholder="Enter your name"
                    value={userName}
                    autoComplete="name"
                    aria-describedby={error ? "cadet-error" : undefined}
                    onChange={(e) => setUserName(e.target.value)}
                    className={getInputCls(!!error && !userName)}
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="cadet-email" className="block text-xs font-mono font-bold text-sky-200/70 uppercase tracking-widest">Email Address</label>
                  <input
                    id="cadet-email"
                    required
                    type="email"
                    placeholder="name@domain.com"
                    value={userEmail}
                    autoComplete="email"
                    aria-describedby={error ? "cadet-error" : undefined}
                    onChange={(e) => setUserEmail(e.target.value)}
                    className={getInputCls(!!error && (!userEmail || error.includes('email')))}
                  />
                </div>

                <p className="text-xs text-sky-200/80 leading-relaxed pt-2">
                  By joining, you agree to receive platform updates, monthly intelligence newsletters, and Q1 2027 launch notifications. We store all data on Indian servers and never share your personal information.
                </p>

                {error && <p id="cadet-error" className="text-rose-400 text-xs font-mono animate-pulse">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 mt-4 rounded-xl text-black font-bold text-xs uppercase tracking-wider transition-all disabled:opacity-50 cursor-pointer bg-gradient-to-br from-sky-400 to-sky-500 hover:shadow-[0_0_20px_rgba(56,189,248,0.3)]"
                >
                  {submitting ? 'Registering...' : 'Claim My Founding Badge'}
                </button>
              </form>
            )}
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 3: GROUND STATION HOSTING, WHY HOST & PROGRESSION TIERS
 ═══════════════════════════════════════════════════════════════ */
function AeroCaptainProgramSection() {
  const steps = [
    {
      num: '01',
      icon: <Cpu size={18} />,
      title: 'SET UP YOUR RECEIVER',
      desc: 'Install compatible ADS-B hardware, antenna and receiver software.'
    },
    {
      num: '02',
      icon: <Signal size={18} />,
      title: 'CAPTURE AIRCRAFT SIGNALS',
      desc: 'Receive aircraft broadcasts on 1090 MHz.'
    },
    {
      num: '03',
      icon: <Radio size={18} />,
      title: 'CONTRIBUTE TO AEROSKY',
      desc: 'Securely transmit supported receiver data to AeroSky.'
    }
  ];

  const reasons = [
    {
      icon: <Zap size={18} />,
      status: 'IN DEVELOPMENT',
      title: 'Founding Platform Benefits',
      desc: 'Receive founding contributor recognition and access eligible AeroSky platform features as they become available.'
    },
    {
      icon: <Radio size={18} />,
      status: 'IN DEVELOPMENT',
      title: 'Existing Receiver Integration',
      desc: 'Explore connecting your existing ADS-B receiver alongside other supported flight tracking platforms.'
    },
    {
      icon: <BarChart3 size={18} />,
      status: 'COMING SOON',
      title: 'Station Health & Diagnostics',
      desc: 'Monitor station uptime, message reception, antenna performance and coverage insights as these capabilities roll out.'
    },
    {
      icon: <Award size={18} />,
      status: 'CURRENT',
      title: 'Founding Recognition',
      desc: 'Earn milestone badges, community recognition and opportunities to contribute to network expansion.'
    }
  ];

  const tiers = [
    { title: 'AeroCadet', level: 'L1', desc: 'Community members and aviation enthusiasts.' },
    { title: 'AeroCaptain', level: 'L2', desc: 'Active ground station contributors.' },
    { title: 'AeroCommander', level: 'L3', desc: 'High-impact network contributors.' },
    { title: 'AeroMarshal', level: 'L4', desc: 'Exceptional community and network leaders.' },
  ];

  return (
    <section className="relative z-10 section-std">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
        {/* Ground Station Hosting */}
        <div className="glass rounded-2xl p-6 sm:p-10 relative overflow-hidden border border-white/[0.06]">
          <div className="absolute -right-10 -bottom-10 opacity-[0.04] pointer-events-none">
            <Antenna size={220} className="text-saffron" />
          </div>
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-saffron/20 bg-saffron/[0.04] text-saffron text-[10px] font-mono font-bold tracking-widest uppercase mb-4">
                <Radio size={12} className="text-amber-400" /> Ground Station Hosting
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4 leading-tight">
                Your Receiver Can Help Build India's Airspace Network.
              </h2>
              <div className="space-y-3 text-xs sm:text-sm text-sky-200/80 leading-relaxed mb-6">
                <p>
                  AeroCaptains are the backbone of AeroSky's community-powered receiver network.
                </p>
                <p>
                  By hosting an ADS-B ground station, you help receive aircraft broadcast signals and contribute valuable telemetry to our growing network.
                </p>
                <p>
                  Already feeding platforms like Flightradar24, FlightAware or ADS-B Exchange? You may be able to connect your existing receiver to AeroSky as an additional data source without replacing your current setup.
                </p>
                <p className="text-sky-100/90 font-medium">
                  Whether you're setting up your first receiver or expanding an existing installation, we want you on board.
                </p>
              </div>
              <Link
                to="/aerocaptains#apply"
                onClick={() => trackEvent('aerocaptain_cta_clicked', { trigger: 'ground_station_section', page: '/' })}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-black font-bold text-sm transition-all hover:shadow-[0_0_20px_rgba(255,153,51,0.3)] hover:-translate-y-0.5 cursor-pointer bg-gradient-to-br from-saffron to-gold"
              >
                Apply to Become an AeroCaptain <ArrowRight size={14} />
              </Link>
            </div>

            {/* 3-Step Visual */}
            <div className="lg:col-span-6 space-y-3">
              <div className="text-[10px] font-mono font-bold text-sky-200/70 uppercase tracking-widest mb-2">
                How Ground Station Feeding Works
              </div>
              {steps.map((s) => (
                <div key={s.num} className="flex items-start gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <div className="w-10 h-10 rounded-lg bg-saffron/10 border border-saffron/20 flex items-center justify-center text-saffron shrink-0">
                    {s.icon}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-mono font-bold text-saffron">{s.num}</span>
                      <h3 className="text-xs font-mono font-bold text-white uppercase tracking-wider">{s.title}</h3>
                    </div>
                    <p className="text-xs text-sky-200/80 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Why Host a Station? */}
        <div>
          <div className="text-center mb-6">
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">Why Become an AeroCaptain?</h2>
            <p className="text-xs sm:text-sm text-sky-200/75 max-w-xl mx-auto">
              Clear, grounded contributor benefits as the network and platform roll out.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {reasons.map((r) => (
              <div key={r.title} className="glass rounded-2xl p-5 border border-white/[0.06] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                      {r.icon}
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase tracking-wider ${
                      r.status === 'CURRENT'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-white/[0.04] text-sky-200/70 border border-white/[0.06]'
                    }`}>
                      {r.status}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-white mb-2">{r.title}</h3>
                  <p className="text-xs text-sky-200/75 leading-relaxed">{r.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Community Progression Tiers */}
        <div className="glass rounded-2xl p-6 sm:p-8 border border-white/[0.05]">
          <div className="text-center mb-6">
            <span className="text-[10px] font-mono font-bold text-cyan-400 uppercase tracking-widest block mb-1">
              Community Progression Tiers
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-white">Grow With the AeroSky Network.</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            {tiers.map((t, i) => (
              <div
                key={t.title}
                className={`relative rounded-xl p-4 border transition-all ${
                  i === 1
                    ? 'border-saffron/30 bg-saffron/[0.04]'
                    : 'border-white/[0.06] bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-mono font-bold bg-white/5 px-2 py-0.5 rounded text-sky-200/80">{t.level}</span>
                  {i === 1 && <span className="text-[9px] font-mono font-bold text-saffron uppercase">Primary Host Tier</span>}
                </div>
                <div className={`text-sm font-bold mb-1 ${i === 1 ? 'text-saffron' : 'text-white'}`}>{t.title}</div>
                <div className="text-xs text-sky-200/75 leading-relaxed">{t.desc}</div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-sky-200/70 text-center max-w-3xl mx-auto leading-relaxed">
            Progression criteria will be linked to station uptime, data contribution quality, coverage improvement, community participation, and long-term contribution. Advancement is earned through verified contribution and is not automatically guaranteed.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 4: FLIGHT ENTHUSIAST COMMUNITY
 ═══════════════════════════════════════════════════════════════ */
interface CommunitySectionProps {
  upcomingEvent: StrapiEvent | null;
}

function CommunitySection({ upcomingEvent }: CommunitySectionProps) {
  const categories = [
    'Aircraft Spotting',
    'Student Pilots',
    'Airport Operations',
    'SDR Hardware',
    'Multi-Platform Feeding',
    'Regional Feeder Hubs'
  ];

  return (
    <section id="community" className="scroll-mt-20 relative z-10 section-std bg-black/10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="glass rounded-2xl p-6 sm:p-10 border border-white/[0.06] bg-gradient-to-br from-sky-950/35 via-sky-950/10 to-transparent">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-500/25 bg-cyan-500/[0.04] text-[10px] font-mono font-bold tracking-widest text-cyan-400 uppercase mb-4">
                <Users size={12} /> Flight Enthusiast Community
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white mb-3 leading-tight">
                More Than a Tracking Platform. A Community That Powers the Sky.
              </h2>
              <p className="text-xs sm:text-sm text-sky-200/80 leading-relaxed mb-4">
                Bring together aviation enthusiasts, AeroCaptains, aircraft spotters, SDR hobbyists, student pilots, engineers and aviation professionals.
              </p>
              <p className="text-xs sm:text-sm text-sky-200/80 leading-relaxed mb-6">
                Share aircraft sightings, receiver builds, technical knowledge and discoveries from India's skies.
              </p>

              <a
                href="#pathways"
                onClick={() => trackEvent('community_cta_clicked', { trigger: 'community_section', page: '/' })}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-black font-bold text-sm transition-all hover:shadow-[0_0_20px_rgba(255,153,51,0.3)] hover:-translate-y-0.5 bg-gradient-to-br from-saffron to-gold mb-6"
              >
                Explore Membership Paths <ArrowRight size={14} />
              </a>

              {upcomingEvent && (
                <div className="p-4 rounded-xl bg-amber-500/[0.03] border border-amber-500/15 animate-fade-in">
                  <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-amber-400 uppercase tracking-wider mb-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    Upcoming: {upcomingEvent.title}
                  </div>
                  <div className="text-xs text-sky-200/80 mb-2">{upcomingEvent.description}</div>
                  {upcomingEvent.registrationUrl && (
                    <a
                      href={upcomingEvent.registrationUrl}
                      className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-amber-400 hover:text-amber-300 uppercase tracking-wider"
                    >
                      View Launch Readiness <ArrowRight size={10} />
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4">
              <div className="text-[10px] font-mono font-bold text-sky-200/70 uppercase tracking-widest">
                Community Focus Areas
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {categories.map((c) => (
                  <div key={c} className="glass rounded-xl p-3.5 border border-white/[0.05] text-center flex items-center justify-center">
                    <div className="text-[11px] font-mono font-bold text-sky-100/85 uppercase tracking-wider">{c}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 5: COVERAGE, ROADMAP & NETWORK PROGRESS
 ═══════════════════════════════════════════════════════════════ */
interface CoverageRoadmapSectionProps {
  metrics: LaunchMetrics;
  metricsUpdatedAt: string;
}

function CoverageRoadmapSection({ metrics, metricsUpdatedAt }: CoverageRoadmapSectionProps) {
  const phases = [
    {
      stage: 'PHASE 1 · CURRENT',
      title: 'Founding Community & Network Onboarding',
      desc: 'Welcome early AeroCaptains, register receiver stations and establish regional feeder communities.',
      active: true
    },
    {
      stage: 'PHASE 2 · IN DEVELOPMENT',
      title: 'Ground Network Expansion',
      desc: 'Expand ADS-B receiver coverage, identify regional gaps and onboard contributors in priority aviation corridors.',
    },
    {
      stage: 'PHASE 3 · TARGET: Q1 2027',
      title: 'AeroSky Platform Launch',
      desc: 'Launch the full aerosky.ai flight tracking experience as the receiver network and platform are ready.',
    },
    {
      stage: 'PHASE 4 · COMING SOON',
      title: 'Advanced Airspace Intelligence',
      desc: 'Develop historical flight playback, aviation analytics, weather overlays and advanced contributor dashboards.',
    },
    {
      stage: 'PHASE 5 · COMING SOON',
      title: 'Developer Ecosystem',
      desc: 'Expand API capabilities and developer integrations.',
    },
  ];

  const progressMetrics = [
    { id: 'stations', label: 'Receiver Stations Activated', current: 0, target: 500, unit: 'Stations', note: 'Tracked separately from applications' },
    { id: 'cities', label: 'Cities Covered', current: metrics.citiesRegistered, target: 20, unit: 'Cities', note: 'Applicant cities registered' },
    { id: 'states', label: 'States Covered', current: metrics.statesRepresented, target: 15, unit: 'States', note: 'Applicant states represented' },
    { id: 'cadets', label: 'Founding AeroCadets', current: metrics.newsletterSubscribers, target: 500, unit: 'Members', note: 'Registered pre-launch members' },
    { id: 'community', label: 'Community Members', current: metrics.communityMembers, target: 200, unit: 'Members', note: 'Event & community signups' }
  ];

  return (
    <section className="relative z-10 section-std">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <header className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/[0.08] text-[11px] font-mono font-bold tracking-widest text-sky-200/80 uppercase mb-4">
            <Target size={12} className="text-saffron" /> Coverage & Roadmap
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight mb-3">
            Building India's Coverage Network.
          </h2>
          <p className="text-sky-200/80 text-xs sm:text-sm max-w-2xl mx-auto leading-relaxed">
            Every receiver expands our ability to observe aircraft movements and strengthen the foundation of India's airspace intelligence network.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {/* Map preview */}
          <div className="space-y-3">
            <div className="rounded-2xl border border-white/[0.06] overflow-hidden bg-sky-950/20 backdrop-blur-md relative" style={{ height: '380px' }}>
              <Suspense fallback={<div className="w-full h-full bg-[#020617]" />}>
                <MapBackground className="w-full h-full absolute inset-0 z-0" longitude={78} latitude={22} zoom={3.6} />
              </Suspense>
              <div className="absolute inset-0 bg-gradient-to-t from-sky-950/90 via-transparent to-transparent pointer-events-none" />
              <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/70 border border-white/10 text-[10px] font-mono text-sky-200/85">
                <ShieldCheck size={12} className="text-emerald-400" />
                <span>Feeder locations generalized for privacy</span>
              </div>
              <div className="absolute bottom-4 left-4 right-4 z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/75 border border-white/10">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                  <span className="text-[10px] font-mono font-bold text-sky-200/90 uppercase">Network Development & Priority Coverage</span>
                </div>
                <Link
                  to="/coverage"
                  onClick={() => trackEvent('coverage_map_viewed', { from: 'home_preview' })}
                  className="group flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-black/80 border border-amber-500/40 text-[10px] font-mono font-bold text-amber-400 hover:bg-amber-500 hover:text-black hover:border-amber-400 uppercase tracking-wider transition-all duration-300"
                >
                  Explore Coverage <ArrowRight size={10} className="transition-transform duration-300 group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
            <p className="text-[11px] text-sky-200/70 leading-relaxed px-1">
              Priority expansion areas and regional coverage gaps are displayed without exposing residential addresses or exact receiver coordinates.
            </p>
          </div>

          {/* Phase timeline */}
          <div>
            <h3 className="text-lg font-bold text-white mb-5">The Journey to India's Connected Sky.</h3>
            <div className="relative border-l border-white/[0.08] ml-3 space-y-5">
              {phases.map((p) => (
                <div key={p.title} className="relative pl-6 group">
                  <div
                    className={`absolute -left-[7px] top-1.5 w-3.5 h-3.5 rounded-full border-2 border-[#020617] transition-all ${
                      p.active
                        ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.5)]'
                        : 'bg-sky-900 border-white/20'
                    }`}
                  />
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[10px] font-mono font-bold uppercase tracking-wider ${
                        p.active ? 'text-emerald-400' : 'text-amber-400/80'
                      }`}>
                        {p.stage}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-white mb-1">{p.title}</h4>
                    <p className="text-xs text-sky-200/75 leading-relaxed">{p.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Network Health & Platform Readiness */}
        <div id="readiness" className="scroll-mt-20 mt-12 glass rounded-2xl p-6 sm:p-8 border border-white/[0.06]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
            <div className="flex items-center gap-2">
              <Target size={16} className="text-saffron" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">AeroSky Network Progress</h3>
            </div>
            {metricsUpdatedAt && (
              <span className="text-[10px] font-mono text-sky-200/65">
                Last updated: {metricsUpdatedAt}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5 mb-6">
            {progressMetrics.map((m) => {
              const progress = Math.min(Math.round((m.current / m.target) * 100), 100);
              return (
                <div key={m.id} className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.05] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-sky-200/80 uppercase tracking-wide leading-tight">{m.label}</span>
                    <span className="text-[10px] font-mono text-amber-400 font-bold shrink-0">{progress}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-saffron to-gold"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="text-xs text-white font-mono font-bold">
                    {m.current} <span className="text-sky-200/60 font-normal">/ {m.target} target</span>
                  </div>
                  <div className="text-[10px] text-sky-200/60">{m.note}</div>
                </div>
              );
            })}
          </div>

          {/* Application vs Station Activation Breakdown */}
          <div className="pt-4 border-t border-white/[0.06] grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
            <div className="p-2.5 rounded-lg bg-white/[0.02]">
              <div className="text-xs font-mono font-bold text-white">{metrics.foundingCaptains}</div>
              <div className="text-[10px] text-sky-200/65">Applications Received</div>
            </div>
            <div className="p-2.5 rounded-lg bg-white/[0.02]">
              <div className="text-xs font-mono font-bold text-sky-200/75">In Review</div>
              <div className="text-[10px] text-sky-200/65">Applications Approved</div>
            </div>
            <div className="p-2.5 rounded-lg bg-white/[0.02]">
              <div className="text-xs font-mono font-bold text-sky-200/75">0</div>
              <div className="text-[10px] text-sky-200/65">Stations Installed</div>
            </div>
            <div className="p-2.5 rounded-lg bg-white/[0.02]">
              <div className="text-xs font-mono font-bold text-sky-200/75">0</div>
              <div className="text-[10px] text-sky-200/65">Stations Connected</div>
            </div>
            <div className="p-2.5 rounded-lg bg-white/[0.02] col-span-2 sm:col-span-1">
              <div className="text-xs font-mono font-bold text-emerald-400">0</div>
              <div className="text-[10px] text-sky-200/65">Actively Contributing</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 6: AEROSKY ACADEMY (Learn. Build. Contribute.)
 ═══════════════════════════════════════════════════════════════ */
interface LatestArticlesSectionProps {
  articles: StrapiArticle[];
  loading: boolean;
}

function LatestArticlesSection({ articles, loading }: LatestArticlesSectionProps) {
  const recommendedTopics = [
    'Understanding 1090 MHz',
    'How ADS-B Ground Stations Work',
    'What Is MLAT?',
    'Choosing the Right ADS-B Antenna',
    'Improving Receiver Reception',
    'Understanding Aircraft Signal Coverage'
  ];

  if (loading) {
    return (
      <section className="section-std bg-black/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-6 animate-pulse">
            <div className="h-6 w-36 bg-white/5 rounded-full mx-auto mb-3" />
            <div className="h-8 w-48 bg-white/5 rounded-lg mx-auto mb-2" />
            <div className="h-4 w-72 bg-white/5 rounded mx-auto" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-8">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass rounded-2xl overflow-hidden border border-white/[0.04] p-5 flex flex-col justify-between min-h-[220px] animate-pulse">
                <div>
                  <div className="w-full h-32 bg-white/5 rounded-xl mb-4" />
                  <div className="h-5 bg-white/5 rounded-md w-3/4 mb-2.5" />
                  <div className="h-3 bg-white/5 rounded w-full mb-1.5" />
                  <div className="h-3 bg-white/5 rounded w-5/6" />
                </div>
                <div className="border-t border-white/5 pt-3 mt-4 flex justify-between items-center">
                  <div className="h-3 w-10 bg-white/5 rounded" />
                  <div className="h-3 w-16 bg-white/5 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (articles.length === 0) return null;

  return (
    <section className="section-std bg-black/10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-amber-500/15 bg-amber-500/[0.04] text-[10px] font-mono font-bold tracking-widest text-amber-400 uppercase mb-3">
            <BookOpen size={12} /> AeroSky Academy
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2">Learn. Build. Contribute.</h2>
          <p className="text-xs sm:text-sm text-sky-200/80 max-w-xl mx-auto">
            Explore ADS-B technology, receiver configuration tutorials, RF guides and aviation intelligence insights.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6">
          {articles.map((post) => {
            const readTime = calculateReadingTime(post.content);
            return (
              <article
                key={post.slug}
                className="glass rounded-2xl overflow-hidden border border-white/[0.06] hover:border-amber-500/20 transition-all duration-300 hover:shadow-lg flex flex-col justify-between group"
              >
                {post.featuredImage && (
                  <div className="w-full h-32 relative overflow-hidden bg-white/[0.01]">
                    <img
                      src={formatImageUrl(post.featuredImage) || ''}
                      alt={post.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white mb-2 group-hover:text-amber-400 transition-colors leading-snug line-clamp-2">
                      {post.title}
                    </h3>
                    <p className="text-xs text-sky-200/75 leading-relaxed mb-4 line-clamp-3">
                      {post.excerpt}
                    </p>
                  </div>
                  <div className="border-t border-white/5 pt-3 flex items-center justify-between">
                    <span className="flex items-center gap-1 text-[10px] font-mono text-sky-200/70">
                      <Clock size={10} /> {readTime} read
                    </span>
                    <Link
                      to={`/insights/${post.slug}`}
                      onClick={() => trackEvent('academy_article_opened', { slug: post.slug, title: post.title })}
                      className="text-[10px] font-mono font-bold text-amber-400 hover:text-amber-300 uppercase tracking-widest flex items-center gap-1"
                    >
                      Read Guide <ArrowRight size={10} />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Additional Recommended Topics */}
        <div className="mb-8 text-center">
          <div className="text-[10px] font-mono font-bold text-sky-200/65 uppercase tracking-widest mb-3">
            Upcoming & Recommended Topics
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {recommendedTopics.map((topic) => (
              <span
                key={topic}
                className="px-3 py-1 rounded-full bg-white/[0.03] border border-white/[0.06] text-[11px] text-sky-200/80"
              >
                {topic}
              </span>
            ))}
          </div>
        </div>

        <div className="text-center">
          <Link
            to="/insights"
            onClick={() => trackEvent('academy_article_opened', { trigger: 'explore_academy_cta' })}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/15 text-xs font-mono font-bold text-amber-300 uppercase tracking-widest transition-colors"
          >
            Explore AeroSky Academy <ArrowRight size={12} />
          </Link>
        </div>
      </div>
    </section>
  );
}

function calculateReadingTime(text: string): string {
  if (!text) return '1 min';
  const words = text.trim().split(/\s+/).length;
  const minutes = Math.ceil(words / 200);
  return `${minutes} min`;
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 7: FAQ (conditional — only if CMS has data)
 ═══════════════════════════════════════════════════════════════ */
interface FAQSectionProps {
  faqs: StrapiFAQ[];
  loading: boolean;
}

function FAQSection({ faqs, loading }: FAQSectionProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  if (loading) {
    return (
      <section className="section-std bg-black/10">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center gap-2 justify-center mb-8 animate-pulse">
            <div className="w-4 h-4 bg-white/5 rounded-full" />
            <div className="h-6 w-56 bg-white/5 rounded-lg" />
          </div>
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-xl border border-white/[0.04] bg-white/[0.01] p-4 flex justify-between items-center animate-pulse">
                <div className="h-4 bg-white/5 rounded w-2/3" />
                <div className="w-4 h-4 bg-white/5 rounded" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }
  if (faqs.length === 0) return null;

  return (
    <section className="section-std bg-black/10">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-2 justify-center mb-8">
          <HelpCircle size={14} className="text-amber-400" />
          <h2 className="text-lg font-bold text-white uppercase tracking-wider">Frequently Asked Questions</h2>
        </div>
        <div className="space-y-2.5">
          {faqs.map((faq, i) => {
            const isOpen = openIdx === i;
            return (
              <div key={faq.id} className="rounded-xl border border-white/[0.04] bg-white/[0.01] overflow-hidden transition-all duration-300 hover:border-white/10">
                <button
                  onClick={() => setOpenIdx(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between p-4 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
                >
                  <span className="text-sm font-medium text-white pr-4">{faq.question}</span>
                  <ChevronDown size={14} className={`text-amber-400 shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                <div
                  className={`transition-all duration-300 ease-in-out overflow-hidden ${
                    isOpen ? 'max-h-96 opacity-100 border-t border-white/5 p-4 bg-white/[0.005]' : 'max-h-0 opacity-0'
                  }`}
                >
                  <p className="text-xs sm:text-sm text-sky-200/80 leading-relaxed pt-1">
                    {faq.answer}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 8: FOLLOW THE MISSION (Official Social Channels)
 ═══════════════════════════════════════════════════════════════ */
function FollowMissionSection() {
  const channels = [
    {
      name: 'LinkedIn',
      handle: 'AeroLytics AI',
      href: 'https://linkedin.com/company/aerolyticsai',
      icon: <Linkedin size={18} />,
    },
    {
      name: 'Instagram',
      handle: '@AeroLyticsAI',
      href: 'https://instagram.com/AeroLyticsAI',
      icon: <Instagram size={18} />,
    },
    {
      name: 'X (Twitter)',
      handle: '@AeroLyticsAI',
      href: 'https://x.com/AeroLyticsAI',
      icon: <Twitter size={18} />,
    },
  ];

  return (
    <section id="follow-mission" className="relative z-10 section-std bg-black/15 border-t border-white/[0.04]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="glass rounded-2xl p-6 sm:p-8 border border-white/[0.06] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <div className="text-[10px] font-mono font-bold text-cyan-400 uppercase tracking-widest mb-1.5">
              Official Channels
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">Follow the Mission</h2>
            <p className="text-xs sm:text-sm text-sky-200/80 leading-relaxed">
              Follow AeroSky as we build India's community-powered airspace intelligence network. Stay connected for development updates, network milestones, aviation insights and opportunities to contribute.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
            {channels.map((c) => (
              <a
                key={c.name}
                href={c.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Follow AeroSky on ${c.name}`}
                className="inline-flex items-center justify-between gap-4 px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] hover:border-saffron/35 text-xs text-white transition-colors"
              >
                <span className="inline-flex items-center gap-2 font-semibold">
                  <span className="text-saffron">{c.icon}</span>
                  {c.name}
                </span>
                <span className="font-mono text-[11px] text-sky-200/70">{c.handle}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 9: FINAL CONVERSION SECTION
 ═══════════════════════════════════════════════════════════════ */
function FinalConversionSection() {
  return (
    <section className="relative z-10 section-std">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="glass rounded-2xl p-8 sm:p-12 border border-saffron/20 bg-gradient-to-br from-saffron/[0.06] via-sky-950/30 to-transparent text-center">
          <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight mb-4">
            The Sky Is Vast. Our Network Starts With You.
          </h2>
          <p className="text-xs sm:text-sm text-sky-200/85 max-w-2xl mx-auto leading-relaxed mb-3">
            Every receiver matters. Every signal contributes. Every feeder helps bring India's skies into clearer view.
          </p>
          <p className="text-xs sm:text-sm text-sky-200/85 max-w-2xl mx-auto leading-relaxed mb-8">
            Join the AeroSky ground network today and become part of the Founding AeroCaptain community.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-lg mx-auto mb-6">
            <Link
              to="/aerocaptains#apply"
              onClick={() => trackEvent('aerocaptain_cta_clicked', { trigger: 'final_conversion', page: '/' })}
              className="flex-1 px-5 py-3.5 rounded-xl text-black font-bold text-sm transition-all hover:shadow-[0_0_20px_rgba(255,153,51,0.3)] flex items-center justify-center gap-2 bg-gradient-to-br from-saffron to-gold"
            >
              <Radio size={16} /> Become a Founding AeroCaptain
            </Link>
            <a
              href="#pathways"
              onClick={() => trackEvent('aerocadet_registration_started', { trigger: 'final_conversion', page: '/' })}
              className="flex-1 px-5 py-3.5 rounded-xl border border-cyan-400/25 bg-cyan-500/10 hover:bg-cyan-500/15 text-sm font-bold text-cyan-200 transition-all flex items-center justify-center gap-2"
            >
              <Users size={16} /> Join as an AeroCadet
            </a>
          </div>

          <p className="text-xs font-mono font-bold text-amber-400/90 uppercase tracking-widest">
            Your Station. Your Contribution. India's Sky.
          </p>
        </div>
      </div>
    </section>
  );
}

export default Home;
