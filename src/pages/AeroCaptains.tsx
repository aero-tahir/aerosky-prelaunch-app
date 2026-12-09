import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Map, { Marker } from 'react-map-gl/mapbox';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
  Radio, Cpu, Antenna, Wifi, Shield, BarChart3, Zap,
  Radar, ArrowRight, ArrowLeft, CheckCircle2, Plane, Users,
  HelpCircle, ChevronDown, Award, Signal, MapPin,
  TowerControl, ShieldCheck, Layers, Wrench
} from 'lucide-react';
import SEO from '../components/SEO';
import Schema from '../components/Schema';
import { trackEvent } from '../utils/analytics';
import {
  submitAeroCaptainApplication,
  getAeroCaptainsDirectory,
  getAirports,
  AirportTarget
} from '../utils/db';
import { sanitizeInput, validateEmail, isBotSubmission, isRateLimited } from '../utils/security';
import { BadgeCard } from '../components/BadgeCard';
import { ShareOverlay } from '../components/ShareOverlay';

const MAPBOX_ACCESS_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || '';
const MAPBOX_STYLE = 'mapbox://styles/mapbox/dark-v11';

const AEROCAPTAIN_FAQS = [
  {
    q: 'Do I need aviation experience?',
    a: 'No. Anyone comfortable with basic hardware connections and a home internet connection can set up and host an ADS-B ground station with our guided documentation.'
  },
  {
    q: 'Is hosting an ADS-B ground station legal in India?',
    a: 'ADS-B transponders broadcast unencrypted public telemetry on 1090 MHz, and passive receive-only SDR setups are widely used by aviation enthusiasts. AeroSky does not provide legal advice; hosts are responsible for complying with applicable local laws and building rules.'
  },
  {
    q: 'How much internet bandwidth does it consume?',
    a: 'ADS-B telemetry is lightweight text/packet data and typically uses less than 1–2 GB of bandwidth per month.'
  },
  {
    q: 'Where should I place the antenna?',
    a: 'An outdoor rooftop or mast with a clear, unobstructed 360-degree line of sight to the horizon provides the best reception range. Balcony and window setups can also capture overhead traffic.'
  },
  {
    q: 'Will AeroSky provide hardware receiver kits?',
    a: 'AeroSky may offer hardware kit assistance to selected contributors in priority high-demand airport regions, subject to business approval, availability, and programme eligibility. DIY RTL-SDR and Raspberry Pi setups are also supported.'
  },
  {
    q: 'How is my privacy protected?',
    a: 'AeroSky does not publish exact residential addresses or precise receiver coordinates. Public coverage maps generalize locations, and personal contact details are handled in accordance with our Privacy Policy.'
  },
  {
    q: 'How can I help expand network coverage?',
    a: 'Apply to become a Founding AeroCaptain with your city, state, and setup details. Placing stations in underrepresented cities and raising your antenna above obstructions expands regional coverage.'
  },
  {
    q: 'Can I use my existing Raspberry Pi setup?',
    a: 'Yes. Raspberry Pi (3B+ or newer) and similar Debian-based single-board computers running compatible 1090 MHz decoder software are supported.'
  },
  {
    q: 'Can I feed AeroSky and other platforms simultaneously?',
    a: 'Yes, where a compatible multi-feeding configuration is available on your receiver host (such as readsb or dump1090-fa), you can contribute data to AeroSky alongside platforms like Flightradar24, FlightAware, or ADS-B Exchange.'
  },
  {
    q: 'Do I need a fixed public IP address?',
    a: 'No. Your feeder initiates an outbound connection to AeroSky, so a standard dynamic residential or cellular (4G/5G) IP address works.'
  },
  {
    q: 'Does AeroSky support readsb and dump1090?',
    a: 'Yes. Standard 1090 MHz decoders including readsb and dump1090-fa are supported for receiver telemetry ingestion.'
  },
  {
    q: 'What happens if my internet connection goes down?',
    a: 'Your receiver continues decoding locally and automatically resumes streaming once internet connectivity is restored, with no manual intervention required.'
  },
  {
    q: 'Do I need to run my receiver 24/7?',
    a: 'Continuous 24/7 operation provides the most consistent coverage and uptime metrics, though occasional maintenance or power interruptions are normal.'
  },
  {
    q: 'How are feeder contributions measured?',
    a: 'As station diagnostics roll out, contributions will be evaluated using metrics such as receiver uptime, message reception quality, and regional coverage impact.'
  },
  {
    q: 'How do I qualify for Founding AeroCaptain benefits?',
    a: 'Submit a Founding AeroCaptain application, complete onboarding once approved for a coverage region, and maintain an active, compliant receiver feed according to published programme criteria.'
  },
  {
    q: 'When will the full AeroSky platform launch?',
    a: 'The full AeroSky flight tracking intelligence platform is targeted for Q1 2027, subject to network and platform readiness.'
  }
];

const AVAILABILITY_STYLES: Record<string, string> = {
  AVAILABLE: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
  'IN DEVELOPMENT': 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
  'COMING SOON': 'bg-white/[0.05] text-sky-200/75 border-white/10',
  'SUBJECT TO ELIGIBILITY': 'bg-amber-500/15 text-amber-300 border-amber-500/25',
};

const AeroCaptains: React.FC = () => {
  const [formStep, setFormStep] = useState<1 | 2 | 3>(1);
  const [submitted, setSubmitted] = useState(false);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [assignedNumber, setAssignedNumber] = useState('');
  const [assignedSlug, setAssignedSlug] = useState('');
  const [error, setError] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [startedTracking, setStartedTracking] = useState(false);

  const [directory, setDirectory] = useState<{ num: string; state: string; status: string; date?: string }[]>([]);
  const [activeAirports, setActiveAirports] = useState<AirportTarget[]>([]);
  const [neededAirports, setNeededAirports] = useState<AirportTarget[]>([]);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '+91 ',
    city: '',
    state: '',
    pinCode: '',
    approxArea: '',
    placement: '',
    internet: '',
    hardware: [] as string[],
    existingFeeder: 'None',
    receiverSoftware: 'Not Yet Configured',
    installationStatus: 'Planning Installation',
    motivation: '',
    consentLegal: false,
    consentUpdates: true,
  });

  useEffect(() => {
    async function loadData() {
      try {
        const [dirData, airportsData] = await Promise.all([
          getAeroCaptainsDirectory(),
          getAirports()
        ]);
        setDirectory(dirData);
        setActiveAirports(airportsData.active);
        setNeededAirports(airportsData.needed);
      } catch (err) {
        console.error('Failed to load AeroCaptain page data:', err);
      }
    }
    loadData();
  }, [submitted]);

  const approvedContributors = directory.filter((d) => d.status === 'Approved');

  const handleInputFocus = () => {
    if (!startedTracking) {
      setStartedTracking(true);
      trackEvent('aerocaptain_application_started', { page: '/aerocaptains' });
    }
  };

  const handleCheckboxChange = (val: string, checked: boolean) => {
    setFormData((prev) => ({
      ...prev,
      hardware: checked
        ? [...prev.hardware, val]
        : prev.hardware.filter((h) => h !== val)
    }));
  };

  const validateStep1 = () => {
    const cleanName = sanitizeInput(formData.name);
    const cleanEmail = sanitizeInput(formData.email);
    const cleanPhone = sanitizeInput(formData.phone);
    const cleanCity = sanitizeInput(formData.city);
    const cleanState = sanitizeInput(formData.state);
    const cleanPin = sanitizeInput(formData.pinCode);

    if (!cleanName || !cleanEmail || !cleanPhone || !cleanCity || !cleanState || !cleanPin) {
      setError('Please complete all required personal and location fields.');
      return false;
    }
    if (!validateEmail(cleanEmail)) {
      setError('Please enter a valid email address.');
      return false;
    }
    if (cleanPhone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid phone number with country code.');
      return false;
    }
    if (!/^[A-Za-z0-9\-\s]{4,12}$/.test(cleanPin)) {
      setError('Please enter a valid PIN code.');
      return false;
    }
    setError('');
    return true;
  };

  const validateStep2 = () => {
    if (!formData.placement || !formData.internet) {
      setError('Please select both Antenna Placement and Internet Type.');
      return false;
    }
    setError('');
    return true;
  };

  const handleNextStep = () => {
    if (formStep === 1 && validateStep1()) {
      setFormStep(2);
    } else if (formStep === 2 && validateStep2()) {
      setFormStep(3);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isBotSubmission(honeypot)) {
      setAssignedNumber('AC999');
      setSubmitted(true);
      return;
    }

    if (!validateStep1()) {
      setFormStep(1);
      return;
    }
    if (!validateStep2()) {
      setFormStep(2);
      return;
    }
    if (!formData.consentLegal) {
      setError('Please agree to the AeroSky Privacy Policy and Terms of Service.');
      return;
    }
    if (isRateLimited('aerocaptain_apply', 15)) {
      setError('Too many attempts. Please wait 15 seconds.');
      return;
    }

    const cleanName = sanitizeInput(formData.name);
    const cleanEmail = sanitizeInput(formData.email);
    const cleanPhone = sanitizeInput(formData.phone);
    const cleanCity = sanitizeInput(formData.city);
    const cleanState = sanitizeInput(formData.state);
    const cleanPin = sanitizeInput(formData.pinCode);
    const cleanArea = sanitizeInput(formData.approxArea);
    const cleanMotivation = sanitizeInput(formData.motivation);
    const referralCode = localStorage.getItem('aerosky_ref') || '';

    setSubmitting(true);

    try {
      const result = await submitAeroCaptainApplication({
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        city: cleanCity,
        state: cleanState,
        country: 'India',
        pin_code: cleanPin,
        approx_area: cleanArea,
        antenna_placement: formData.placement,
        internet_type: formData.internet,
        rooftop_available: formData.placement === 'Rooftop',
        existing_hardware: formData.hardware,
        existing_feeder: formData.existingFeeder,
        receiver_software: formData.receiverSoftware,
        installation_status: formData.installationStatus,
        motivation: cleanMotivation,
        consent_updates: formData.consentUpdates,
        referral_code: referralCode
      });

      setAssignedNumber(result.code);
      setAssignedSlug(result.slug);
      setIsDuplicate(Boolean(result.duplicate));

      if (result.slug) {
        sessionStorage.setItem(`verified_member_email_${result.slug}`, cleanEmail);
      }
      if (result.code) {
        sessionStorage.setItem(`verified_member_email_${result.code}`, cleanEmail);
      }

      trackEvent('aerocaptain_application_submitted', {
        foundingNumber: result.code,
        city: cleanCity,
        state: cleanState,
        duplicate: Boolean(result.duplicate)
      });
      setSubmitted(true);
    } catch (err) {
      setError('An error occurred while submitting your application. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const getInputCls = (isInvalid: boolean) =>
    `w-full px-3 py-2 rounded-xl bg-white/[0.05] border text-xs sm:text-sm text-white placeholder-sky-300/30 focus:outline-none transition-all ${
      isInvalid
        ? 'border-rose-500/50 focus:border-rose-500 focus:ring-1 focus:ring-rose-500/20'
        : 'border-white/[0.10] focus:border-saffron/60 focus:ring-1 focus:ring-saffron/30'
    }`;
  const labelCls = 'block text-[10px] font-mono font-bold text-sky-200/70 uppercase tracking-wider mb-1';

  return (
    <div className="relative pt-16 bg-[#020617]">
      <SEO
        title="Become a Founding AeroCaptain | AeroSky"
        description="Host an ADS-B ground receiver station and help build India's community-powered airspace intelligence network. Apply to become a Founding AeroCaptain."
      />
      <Schema
        type="BreadcrumbList"
        data={{
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://aerosky.ai/' },
            { '@type': 'ListItem', position: 2, name: 'AeroCaptains', item: 'https://aerosky.ai/aerocaptains' }
          ]
        }}
      />
      <Schema
        type="FAQPage"
        data={{
          mainEntity: AEROCAPTAIN_FAQS.map((faq) => ({
            '@type': 'Question',
            name: faq.q,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.a
            }
          }))
        }}
      />

      {/* ═══════════════════════════════════════════════════════
          1. COMPACT HERO + 3-STEP APPLICATION WIZARD
      ═══════════════════════════════════════════════════════ */}
      <section className="relative overflow-hidden px-4 sm:px-6 md:px-10 lg:px-16 py-8 lg:py-10">
        <div className="absolute inset-0 pointer-events-none">
          <div
            className="absolute inset-0 opacity-[0.02]"
            style={{
              backgroundImage: 'radial-gradient(circle, rgba(56,189,248,0.6) 1px, transparent 1px)',
              backgroundSize: '28px 28px'
            }}
          />
          <div className="absolute -left-40 top-1/4 w-[460px] h-[460px] bg-cyan-500/[0.04] rounded-full blur-[120px]" />
          <div className="absolute right-0 bottom-0 w-[360px] h-[360px] bg-saffron/[0.03] rounded-full blur-[100px]" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-saffron/30 bg-saffron/[0.08] text-saffron text-[10px] font-mono font-bold tracking-wider uppercase mb-4">
              <Plane size={12} className="text-amber-500 rotate-[-45deg]" />
              FOUNDING AEROCAPTAIN PROGRAM · APPLICATIONS OPEN
            </div>

            <h1 className="text-[clamp(1.75rem,6.5vw,3.25rem)] font-bold tracking-tight leading-[1.08] mb-2.5 text-white">
              Become a Founding{' '}
              <span className="bg-gradient-to-r from-saffron via-amber-400 to-gold bg-clip-text text-transparent">
                AeroCaptain.
              </span>
            </h1>

            <p className="text-base sm:text-xl font-semibold text-cyan-200/90 mb-3.5">
              Help Build India's Airspace Intelligence Network.
            </p>

            <p className="text-xs sm:text-sm text-sky-200/85 max-w-xl leading-relaxed mb-5">
              Host an ADS-B ground receiver station, contribute 1090 MHz aircraft signals and help expand flight tracking coverage across India. Join the founding community powering AeroSky's next generation of aviation intelligence.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row gap-2.5 max-w-lg mb-5">
              <a
                href="#apply"
                onClick={() => trackEvent('aerocaptain_hero_cta_clicked', { trigger: 'hero_primary', page: '/aerocaptains' })}
                className="flex-1 px-4 py-3 rounded-xl text-black font-bold text-xs sm:text-sm whitespace-nowrap text-center transition-all hover:shadow-[0_0_20px_rgba(255,153,51,0.3)] flex items-center justify-center gap-2 bg-gradient-to-br from-saffron to-gold"
              >
                <Radio size={15} className="shrink-0" /> Apply to Become an AeroCaptain
              </a>
              <a
                href="#ground-station-setup"
                onClick={() => trackEvent('hardware_guide_viewed', { trigger: 'hero_secondary', page: '/aerocaptains' })}
                className="flex-1 px-4 py-3 rounded-xl border border-cyan-400/25 bg-cyan-500/10 hover:bg-cyan-500/15 text-xs sm:text-sm font-bold text-cyan-200 whitespace-nowrap transition-all flex items-center justify-center gap-2"
              >
                Explore Ground Station Setup <ArrowRight size={14} className="shrink-0" />
              </a>
            </div>

            {/* Compact Supporting Labels */}
            <div className="flex flex-wrap gap-1.5 mb-4">
              {[
                'Existing Receiver Friendly',
                'Founding Community',
                'Free to Apply',
                'Guided Receiver Setup',
                'Target Launch: Q1 2027',
              ].map((label) => (
                <span
                  key={label}
                  className="text-[10px] font-mono text-sky-200/80 bg-white/[0.03] border border-white/[0.07] rounded-full px-2.5 py-1"
                >
                  {label}
                </span>
              ))}
            </div>

            <p className="text-[11px] font-mono text-sky-200/60">
              India's Skies. Our Network. · Powered by Feeders. Built for the Future of Aviation.
            </p>
          </div>

          {/* Right: Compact 3-Step Application Wizard */}
          <div className="lg:col-span-6 w-full">
            {submitted ? (
              <div className="rounded-2xl border border-emerald-500/25 bg-gradient-to-b from-emerald-500/[0.07] to-black/50 backdrop-blur-xl p-5 sm:p-6 flex flex-col items-center text-center">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mb-3">
                  <CheckCircle2 size={24} className="text-emerald-400" />
                </div>
                <h2 className="text-lg font-bold text-white mb-1.5">
                  {isDuplicate ? 'Application Already on File!' : 'Your application has been received!'}
                </h2>
                <p className="text-xs text-sky-200/80 max-w-md mb-4 leading-relaxed">
                  Welcome to the journey of building India's community-powered airspace intelligence network. Our team will review your location and setup details based on network coverage priorities and contact you with the next steps.
                </p>

                <BadgeCard role="captain" memberNumber={assignedNumber} name={formData.name} memberSlug={assignedSlug} />

                <div className="w-full mt-4 text-left space-y-2 p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-sky-200/75">Founding Reference:</span>
                    <span className="font-mono font-bold text-saffron">#{assignedNumber}</span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/5">
                    <span className="text-sky-200/70">Member page:</span>
                    <Link
                      to={`/member/${assignedSlug || assignedNumber}`}
                      className="font-mono font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                    >
                      aerosky.ai/member/{assignedSlug || assignedNumber} <ArrowRight size={10} />
                    </Link>
                  </div>
                </div>

                <ShareOverlay role="captain" memberNumber={assignedNumber} className="mt-4 w-full" memberSlug={assignedSlug} />
              </div>
            ) : (
              <div
                id="apply"
                className="scroll-mt-24 relative rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-2xl shadow-2xl overflow-hidden"
              >
                <div className="h-px bg-gradient-to-r from-transparent via-saffron/60 to-transparent" />
                <div className="p-5 sm:p-6">
                  {/* Card Header with Matching Main AeroSky Logo */}
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="relative w-8 h-8 flex items-center justify-center rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/25 shrink-0">
                        <Plane className="text-amber-500 rotate-[-45deg]" size={16} />
                      </div>
                      <div>
                        <h2 className="text-base sm:text-lg font-bold text-white leading-tight">
                          Apply to Become a Founding AeroCaptain
                        </h2>
                        <p className="text-[11px] text-sky-200/70">
                          Reviewed by network coverage priorities
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-saffron bg-saffron/10 border border-saffron/25 px-2.5 py-1 rounded-full shrink-0">
                      Step {formStep} / 3
                    </span>
                  </div>

                  {/* Stepper Pills */}
                  <div className="grid grid-cols-3 gap-1.5 mb-4">
                    {[
                      { step: 1 as const, label: '1. Contact & City' },
                      { step: 2 as const, label: '2. Receiver Setup' },
                      { step: 3 as const, label: '3. Consent & Submit' },
                    ].map((s) => (
                      <button
                        key={s.step}
                        type="button"
                        onClick={() => {
                          if (s.step < formStep) {
                            setError('');
                            setFormStep(s.step);
                          } else if (s.step === 2 && validateStep1()) {
                            setFormStep(2);
                          } else if (s.step === 3 && validateStep1() && validateStep2()) {
                            setFormStep(3);
                          }
                        }}
                        className={`py-1.5 px-2 rounded-lg text-[10px] font-mono font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                          formStep === s.step
                            ? 'bg-saffron/15 border-saffron/45 text-saffron'
                            : formStep > s.step
                            ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                            : 'bg-white/[0.02] border-white/[0.06] text-sky-200/55'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-3" noValidate>
                    <input
                      type="text"
                      name="website_url"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                      style={{ display: 'none' }}
                      tabIndex={-1}
                      autoComplete="off"
                    />

                    {/* STEP 1: Personal + Location */}
                    {formStep === 1 && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label htmlFor="ac-name" className={labelCls}>Full Name *</label>
                            <input
                              id="ac-name"
                              required
                              type="text"
                              placeholder="Your full name"
                              value={formData.name}
                              autoComplete="name"
                              onFocus={handleInputFocus}
                              onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                              className={getInputCls(!!error && !formData.name)}
                            />
                          </div>
                          <div>
                            <label htmlFor="ac-email" className={labelCls}>Email Address *</label>
                            <input
                              id="ac-email"
                              required
                              type="email"
                              placeholder="you@domain.com"
                              value={formData.email}
                              autoComplete="email"
                              onFocus={handleInputFocus}
                              onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                              className={getInputCls(!!error && (!formData.email || error.includes('email')))}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label htmlFor="ac-phone" className={labelCls}>Phone (with country code) *</label>
                            <input
                              id="ac-phone"
                              required
                              type="tel"
                              placeholder="+91 98765 43210"
                              value={formData.phone}
                              autoComplete="tel"
                              onFocus={handleInputFocus}
                              onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                              className={getInputCls(!!error && error.includes('phone'))}
                            />
                          </div>
                          <div>
                            <label htmlFor="ac-pin" className={labelCls}>PIN Code *</label>
                            <input
                              id="ac-pin"
                              required
                              type="text"
                              inputMode="numeric"
                              placeholder="e.g. 411001"
                              value={formData.pinCode}
                              autoComplete="postal-code"
                              onFocus={handleInputFocus}
                              onChange={(e) => setFormData((p) => ({ ...p, pinCode: e.target.value }))}
                              className={getInputCls(!!error && (!formData.pinCode || error.includes('PIN')))}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label htmlFor="ac-city" className={labelCls}>City *</label>
                            <input
                              id="ac-city"
                              required
                              type="text"
                              placeholder="e.g. Pune"
                              value={formData.city}
                              autoComplete="address-level2"
                              onFocus={handleInputFocus}
                              onChange={(e) => setFormData((p) => ({ ...p, city: e.target.value }))}
                              className={getInputCls(!!error && !formData.city)}
                            />
                          </div>
                          <div>
                            <label htmlFor="ac-state" className={labelCls}>State *</label>
                            <input
                              id="ac-state"
                              required
                              type="text"
                              placeholder="e.g. Maharashtra"
                              value={formData.state}
                              autoComplete="address-level1"
                              onFocus={handleInputFocus}
                              onChange={(e) => setFormData((p) => ({ ...p, state: e.target.value }))}
                              className={getInputCls(!!error && !formData.state)}
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="ac-area" className={labelCls}>Approximate Area (Optional)</label>
                          <input
                            id="ac-area"
                            type="text"
                            placeholder="e.g. Western Suburbs (no exact address needed)"
                            value={formData.approxArea}
                            onFocus={handleInputFocus}
                            onChange={(e) => setFormData((p) => ({ ...p, approxArea: e.target.value }))}
                            className={getInputCls(false)}
                          />
                        </div>
                      </div>
                    )}

                    {/* STEP 2: Installation & Hardware */}
                    {formStep === 2 && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label htmlFor="ac-placement" className={labelCls}>Antenna Placement *</label>
                            <select
                              id="ac-placement"
                              required
                              value={formData.placement}
                              onChange={(e) => setFormData((p) => ({ ...p, placement: e.target.value }))}
                              className={getInputCls(!!error && !formData.placement) + ' cursor-pointer'}
                            >
                              <option value="" className="bg-[#0c1222]">Select placement</option>
                              <option value="Rooftop" className="bg-[#0c1222]">Rooftop</option>
                              <option value="Balcony" className="bg-[#0c1222]">Balcony</option>
                              <option value="Window" className="bg-[#0c1222]">Window</option>
                              <option value="Indoor" className="bg-[#0c1222]">Indoor</option>
                              <option value="Other" className="bg-[#0c1222]">Other</option>
                            </select>
                          </div>
                          <div>
                            <label htmlFor="ac-internet" className={labelCls}>Internet Type *</label>
                            <select
                              id="ac-internet"
                              required
                              value={formData.internet}
                              onChange={(e) => setFormData((p) => ({ ...p, internet: e.target.value }))}
                              className={getInputCls(!!error && !formData.internet) + ' cursor-pointer'}
                            >
                              <option value="" className="bg-[#0c1222]">Select internet</option>
                              <option value="Fiber" className="bg-[#0c1222]">Fiber</option>
                              <option value="Broadband" className="bg-[#0c1222]">Broadband</option>
                              <option value="4G" className="bg-[#0c1222]">4G</option>
                              <option value="5G" className="bg-[#0c1222]">5G</option>
                              <option value="Other" className="bg-[#0c1222]">Other</option>
                            </select>
                          </div>
                        </div>

                        <div>
                          <span className={labelCls}>Hardware Ownership</span>
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            {[
                              'Complete ADS-B Setup',
                              'Raspberry Pi',
                              'RTL-SDR Receiver',
                              '1090 MHz Antenna',
                              'No Hardware Yet'
                            ].map((hw) => (
                              <label
                                key={hw}
                                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.03] border border-white/[0.08] cursor-pointer hover:border-saffron/40 text-[11px] text-sky-100/85 select-none"
                              >
                                <input
                                  type="checkbox"
                                  checked={formData.hardware.includes(hw)}
                                  onChange={(e) => handleCheckboxChange(hw, e.target.checked)}
                                  className="w-3 h-3 rounded border-white/20 bg-white/[0.04] text-saffron"
                                />
                                {hw}
                              </label>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label htmlFor="ac-feeder" className={labelCls}>Existing Feeder</label>
                            <select
                              id="ac-feeder"
                              value={formData.existingFeeder}
                              onChange={(e) => setFormData((p) => ({ ...p, existingFeeder: e.target.value }))}
                              className={getInputCls(false) + ' cursor-pointer'}
                            >
                              <option value="None" className="bg-[#0c1222]">None</option>
                              <option value="Flightradar24" className="bg-[#0c1222]">Flightradar24</option>
                              <option value="FlightAware" className="bg-[#0c1222]">FlightAware</option>
                              <option value="ADS-B Exchange" className="bg-[#0c1222]">ADS-B Exchange</option>
                              <option value="Multiple Platforms" className="bg-[#0c1222]">Multiple Platforms</option>
                            </select>
                          </div>
                          <div>
                            <label htmlFor="ac-software" className={labelCls}>Receiver Software</label>
                            <select
                              id="ac-software"
                              value={formData.receiverSoftware}
                              onChange={(e) => setFormData((p) => ({ ...p, receiverSoftware: e.target.value }))}
                              className={getInputCls(false) + ' cursor-pointer'}
                            >
                              <option value="Not Yet Configured" className="bg-[#0c1222]">Not Yet Configured</option>
                              <option value="readsb" className="bg-[#0c1222]">readsb</option>
                              <option value="dump1090-fa" className="bg-[#0c1222]">dump1090-fa</option>
                              <option value="Other" className="bg-[#0c1222]">Other</option>
                            </select>
                          </div>
                          <div>
                            <label htmlFor="ac-status" className={labelCls}>Install Status</label>
                            <select
                              id="ac-status"
                              value={formData.installationStatus}
                              onChange={(e) => setFormData((p) => ({ ...p, installationStatus: e.target.value }))}
                              className={getInputCls(false) + ' cursor-pointer'}
                            >
                              <option value="Planning Installation" className="bg-[#0c1222]">Planning</option>
                              <option value="Ready to Install" className="bg-[#0c1222]">Ready to Install</option>
                              <option value="Already Operational" className="bg-[#0c1222]">Operational</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* STEP 3: Motivation & Consent */}
                    {formStep === 3 && (
                      <div className="space-y-3">
                        <div>
                          <label htmlFor="ac-motivation" className={labelCls}>
                            Why do you want to join AeroSky? (Optional)
                          </label>
                          <textarea
                            id="ac-motivation"
                            rows={2}
                            placeholder="Tell us about your aviation interests, technical experience or existing receiver setup."
                            value={formData.motivation}
                            onChange={(e) => setFormData((p) => ({ ...p, motivation: e.target.value }))}
                            className={getInputCls(false) + ' resize-none'}
                          />
                        </div>

                        <div className="space-y-2 pt-1">
                          <label className="flex items-start gap-2.5 text-xs text-sky-100/85 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={formData.consentLegal}
                              onChange={(e) => setFormData((p) => ({ ...p, consentLegal: e.target.checked }))}
                              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-white/[0.04] text-saffron"
                            />
                            <span>
                              I agree to the AeroSky{' '}
                              <Link to="/privacy" className="text-cyan-400 underline hover:text-cyan-300">Privacy Policy</Link>
                              {' '}and{' '}
                              <Link to="/terms" className="text-cyan-400 underline hover:text-cyan-300">Terms of Service</Link>. *
                            </span>
                          </label>
                          <label className="flex items-start gap-2.5 text-xs text-sky-200/75 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={formData.consentUpdates}
                              onChange={(e) => setFormData((p) => ({ ...p, consentUpdates: e.target.checked }))}
                              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-white/[0.04] text-saffron"
                            />
                            <span>I agree to receive onboarding updates and programme announcements. (Optional)</span>
                          </label>
                        </div>
                      </div>
                    )}

                    {error && (
                      <p id="ac-error" role="alert" className="text-rose-400 text-xs font-mono text-center bg-rose-500/10 border border-rose-500/20 rounded-xl p-2">
                        {error}
                      </p>
                    )}

                    {/* Navigation / Submit Footer */}
                    <div className="flex items-center gap-2.5 pt-1">
                      {formStep > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setFormStep((prev) => (prev === 3 ? 2 : 1));
                          }}
                          className="px-4 py-3 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                        >
                          <ArrowLeft size={14} /> Back
                        </button>
                      )}

                      {formStep < 3 ? (
                        <button
                          type="button"
                          onClick={handleNextStep}
                          className="flex-1 py-3 rounded-xl text-black font-bold text-xs sm:text-sm transition-all hover:shadow-[0_0_20px_rgba(255,153,51,0.3)] cursor-pointer bg-gradient-to-br from-saffron via-amber-400 to-gold flex items-center justify-center gap-2"
                        >
                          {formStep === 1 ? 'Next: Receiver Setup' : 'Next: Consent & Submit'} <ArrowRight size={15} />
                        </button>
                      ) : (
                        <button
                          type="submit"
                          disabled={submitting}
                          className="flex-1 py-3 rounded-xl text-black font-bold text-xs sm:text-sm transition-all hover:shadow-[0_0_24px_rgba(255,153,51,0.3)] disabled:opacity-50 cursor-pointer bg-gradient-to-br from-saffron via-amber-400 to-gold"
                        >
                          {submitting ? 'Submitting Application...' : 'Submit Founding AeroCaptain Application'}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-center gap-3 pt-1.5 border-t border-white/[0.05] text-[10px] font-mono text-sky-200/65">
                      <span>Applicants without hardware welcome</span>
                      <span>·</span>
                      <span>Free to apply</span>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
          2. BENEFITS + PLATINUM PRIVILEGE (Compact Grid)
      ═══════════════════════════════════════════════════════ */}
      <section className="section-compact border-t border-white/[0.05] bg-black/15">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-6">
            <div>
              <span className="text-[10px] font-mono font-bold tracking-widest text-saffron uppercase">
                Founding Benefits
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
                What You Get as a Founding AeroCaptain.
              </h2>
            </div>
            <p className="text-xs text-sky-200/75 max-w-md">
              Recognition, technical insights and opportunities for those helping build India's airspace intelligence infrastructure.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
            {[
              { icon: <Award size={16} />, title: 'Founding Recognition', desc: "Be recognised as an early contributor helping establish India's community-powered airspace intelligence network." },
              { icon: <BarChart3 size={16} />, title: 'Station Performance Analytics', desc: 'Gain insights into receiver uptime, message reception, antenna performance and geographic coverage as these capabilities become available.' },
              { icon: <Radio size={16} />, title: 'Existing Receiver Compatibility', desc: 'Explore connecting your existing ADS-B receiver to AeroSky alongside other supported feeder platforms.' },
              { icon: <ShieldCheck size={16} />, title: 'Milestone Badges & Hall of Fame', desc: 'Earn recognition for contribution milestones, sustained station uptime and meaningful coverage improvements.' },
              { icon: <Radar size={16} />, title: 'Early Platform Opportunities', desc: 'Participate in eligible beta programmes, technical briefings and future API access opportunities.' },
              { icon: <Wrench size={16} />, title: 'Direct Engineering Support', desc: 'Receive onboarding guidance and connect with the AeroSky technical community.' },
            ].map((b) => (
              <div key={b.title} className="glass rounded-xl p-4 border border-white/[0.06] flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-saffron/10 border border-saffron/20 flex items-center justify-center text-saffron shrink-0 mt-0.5">
                  {b.icon}
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-white mb-1">{b.title}</h3>
                  <p className="text-[11px] text-sky-200/75 leading-relaxed">{b.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="glass rounded-xl p-4 border border-amber-500/20 bg-amber-500/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Zap size={15} className="text-amber-400 shrink-0" />
              <span className="text-xs font-bold text-white">Founding AeroCaptain Platinum Privilege:</span>
              <span className="text-xs text-sky-200/80">
                Active Founding AeroCaptains may receive complimentary Platinum platform access per published eligibility terms.
              </span>
            </div>
            <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase border bg-amber-500/15 text-amber-300 border-amber-500/25 shrink-0 self-start sm:self-center">
              Subject to Eligibility
            </span>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
          3. GROUND STATION SETUP + HARDWARE (Compact 2-Column)
      ═══════════════════════════════════════════════════════ */}
      <section id="ground-station-setup" className="scroll-mt-20 section-compact border-t border-white/[0.05]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: 4-Step Setup */}
            <div className="lg:col-span-6 glass rounded-2xl p-5 border border-white/[0.06]">
              <span className="text-[10px] font-mono font-bold text-saffron uppercase tracking-widest">Ground Station Setup</span>
              <h2 className="text-lg sm:text-xl font-bold text-white mt-1 mb-2">
                From Your Rooftop to India's Airspace Network.
              </h2>
              <p className="text-xs text-sky-200/75 mb-4">
                Your ADS-B receiver becomes part of a distributed network collecting aircraft telemetry across India.
              </p>

              <div className="space-y-2.5 mb-4">
                {[
                  { step: '01', title: 'Aircraft Broadcasts', desc: 'Aircraft transmit ADS-B information over 1090 MHz.', icon: <Plane size={14} /> },
                  { step: '02', title: 'Antenna Receives Signals', desc: 'Your outdoor antenna captures broadcasts within reception range.', icon: <Antenna size={14} /> },
                  { step: '03', title: 'Receiver Decodes Data', desc: 'An RTL-SDR and Raspberry Pi decode the received signals.', icon: <Cpu size={14} /> },
                  { step: '04', title: 'AeroSky Receives Contribution', desc: "Your feeder securely transmits telemetry to AeroSky's ingestion network.", icon: <Wifi size={14} /> },
                ].map((s) => (
                  <div key={s.step} className="flex items-start gap-3 p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.05]">
                    <div className="w-7 h-7 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center shrink-0 mt-0.5">
                      {s.icon}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">
                        <span className="font-mono text-saffron mr-1.5">{s.step}</span>{s.title}
                      </div>
                      <p className="text-[11px] text-sky-200/75">{s.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-cyan-300 bg-cyan-500/[0.04] border border-cyan-500/15 rounded-xl p-2.5">
                {['Aircraft', '1090 MHz', 'Antenna', 'RTL-SDR', 'Raspberry Pi', 'Feeder Agent', 'AeroSky'].map((n, i, arr) => (
                  <React.Fragment key={n}>
                    <span>{n}</span>
                    {i < arr.length - 1 && <ArrowRight size={10} className="text-saffron shrink-0" />}
                  </React.Fragment>
                ))}
              </div>
              <p className="text-[10px] text-sky-200/65 mt-2.5">
                Coverage depends on antenna height, placement, terrain, RF interference, receiver configuration, and aircraft signal visibility.
              </p>
            </div>

            {/* Right: Hardware + Multi-Feeding */}
            <div id="hardware" className="scroll-mt-20 lg:col-span-6 space-y-4">
              <div className="glass rounded-2xl p-5 border border-white/[0.06]">
                <span className="text-[10px] font-mono font-bold text-cyan-400 uppercase tracking-widest">Hardware Requirements</span>
                <h2 className="text-lg sm:text-xl font-bold text-white mt-1 mb-3">What Hardware Do You Need?</h2>
                <div className="grid grid-cols-2 gap-2.5 mb-3">
                  {[
                    { icon: <Cpu size={15} />, name: 'Raspberry Pi / SBC', desc: 'Runs decoder software' },
                    { icon: <Radio size={15} />, name: 'RTL-SDR Receiver', desc: '1090 MHz USB SDR' },
                    { icon: <Antenna size={15} />, name: '1090 MHz Antenna', desc: 'Omnidirectional outdoor' },
                    { icon: <Wifi size={15} />, name: 'Internet Connection', desc: 'Fiber / Broadband / 4G / 5G' },
                  ].map((hw) => (
                    <div key={hw.name} className="p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.05] flex items-start gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-saffron/10 text-saffron flex items-center justify-center shrink-0">{hw.icon}</div>
                      <div>
                        <div className="text-xs font-bold text-white leading-tight">{hw.name}</div>
                        <div className="text-[10px] text-sky-200/65 mt-0.5">{hw.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {['LNA', 'SAW Filter', 'SMA Coax', 'Weatherproof Enclosure', 'Rooftop Mast'].map((opt) => (
                    <span key={opt} className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.03] border border-white/[0.07] text-sky-200/75">
                      + {opt}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-sky-200/70 leading-relaxed">
                  DIY RTL-SDR + Pi setups are supported. Hardware kit assistance may be offered to selected contributors in priority high-demand airport locations, subject to business approval and availability.
                </p>
              </div>

              {/* Existing Receiver / Multi-Feeding */}
              <div className="glass rounded-2xl p-5 border border-cyan-500/20 bg-cyan-950/15">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 className="text-sm sm:text-base font-bold text-white">Already Tracking Aircraft? Bring Your Receiver.</h3>
                  <Layers size={16} className="text-cyan-400 shrink-0" />
                </div>
                <p className="text-xs text-sky-200/80 leading-relaxed mb-3">
                  Feeding Flightradar24, FlightAware, or ADS-B Exchange on a Raspberry Pi (<code className="text-cyan-300">readsb</code> / <code className="text-cyan-300">dump1090-fa</code>)? You may contribute to AeroSky alongside your existing setup without replacing it.
                </p>
                <a
                  href="#apply"
                  onClick={() => trackEvent('existing_receiver_cta_clicked', { page: '/aerocaptains' })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-black font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-saffron to-gold"
                >
                  Connect My Existing Receiver <ArrowRight size={12} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
          4. PRIVILEGES + HALL OF FAME (Compact)
      ═══════════════════════════════════════════════════════ */}
      <section className="section-compact border-t border-white/[0.05] bg-black/15">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
              <h2 className="text-xl sm:text-2xl font-bold text-white">Built for the People Who Power the Network.</h2>
              <span className="text-[11px] text-sky-200/65">Transparent availability status</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { title: 'Founding AeroCaptain Status', status: 'AVAILABLE', desc: 'Assigned upon application review and cohort onboarding.' },
                { title: 'Station Health & Coverage Analytics', status: 'IN DEVELOPMENT', desc: 'Uptime, message rate, and coverage diagnostics.' },
                { title: 'Compatible Multi-Feeding', status: 'IN DEVELOPMENT', desc: 'Feeder client integration for readsb and dump1090-fa.' },
                { title: 'Hall of Fame Recognition', status: 'AVAILABLE', desc: 'Public contributor directory for approved Founding AeroCaptains.' },
                { title: 'Early Platform & API Opportunities', status: 'COMING SOON', desc: 'Beta access and developer APIs targeted for Q1 2027.' },
                { title: 'Hardware Kit Assistance', status: 'SUBJECT TO ELIGIBILITY', desc: 'Evaluated for priority high-demand airport locations.' },
              ].map((priv) => (
                <div key={priv.title} className="glass rounded-xl p-4 border border-white/[0.06]">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <h3 className="text-xs sm:text-sm font-bold text-white">{priv.title}</h3>
                    <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-bold uppercase border shrink-0 ${AVAILABILITY_STYLES[priv.status]}`}>
                      {priv.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-sky-200/75">{priv.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Hall of Fame */}
          <div className="glass rounded-2xl p-5 border border-white/[0.06]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white">The Founding AeroCaptains.</h2>
                <p className="text-xs text-sky-200/75">
                  Verified approved contributors only; locations generalized for host privacy.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a href="#apply" className="px-3.5 py-2 rounded-lg text-black font-bold text-[11px] uppercase tracking-wider bg-gradient-to-r from-saffron to-gold">
                  Be Among the First
                </a>
                <Link to="/aerocaptains/hall-of-fame" className="px-3.5 py-2 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-[11px] font-bold text-white uppercase tracking-wider">
                  Hall of Fame
                </Link>
              </div>
            </div>

            {approvedContributors.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {approvedContributors.slice(0, 8).map((c) => (
                  <div key={c.num} className="rounded-xl p-3 border border-emerald-500/20 bg-emerald-500/[0.02]">
                    <div className="text-[11px] font-mono font-bold text-saffron">AEROCAPTAIN {c.num}</div>
                    <div className="text-xs font-bold text-white mt-0.5">{c.state || 'India'}</div>
                    <div className="text-[10px] text-emerald-400 font-mono mt-1">Approved</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-sky-200/75 bg-white/[0.02] border border-white/[0.05] rounded-xl p-3.5">
                {directory.length > 0
                  ? `${directory.length} application${directory.length === 1 ? '' : 's'} currently under review. Approved Founding AeroCaptains will appear here once verified.`
                  : 'Founding cohort onboarding is open. Approved Founding AeroCaptains will appear here once verified.'}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
          5. COVERAGE PRIORITY MAP + PROGRESSION (Compact)
      ═══════════════════════════════════════════════════════ */}
      <section className="section-compact border-t border-white/[0.05]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5">
              <span className="text-[10px] font-mono font-bold text-saffron uppercase tracking-widest">Coverage Priority</span>
              <h2 className="text-xl sm:text-2xl font-bold text-white mt-1 mb-2.5">
                Help Us Close India's Airspace Coverage Gaps.
              </h2>
              <p className="text-xs text-sky-200/80 leading-relaxed mb-3">
                AeroSky prioritises strategically positioned stations that strengthen regional reception around {activeAirports.length + neededAirports.length} target airport zones. Residential locations are never exposed publicly.
              </p>
              <Link
                to="/coverage"
                onClick={() => trackEvent('coverage_map_viewed', { from: 'aerocaptains_page' })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/15 text-[11px] font-mono font-bold text-amber-300 uppercase tracking-wider"
              >
                Explore Full Coverage Map <ArrowRight size={12} />
              </Link>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-white/[0.07] overflow-hidden relative bg-sky-950/20" style={{ height: '280px' }}>
                <Map
                  mapboxAccessToken={MAPBOX_ACCESS_TOKEN}
                  projection="mercator"
                  initialViewState={{ longitude: 78.5, latitude: 22, zoom: 3.5 }}
                  style={{ width: '100%', height: '100%' }}
                  mapStyle={MAPBOX_STYLE}
                  interactive={false}
                  attributionControl={false}
                >
                  {activeAirports.map((airport) => (
                    <Marker key={`active-${airport.name}`} longitude={airport.lng} latitude={airport.lat} anchor="center">
                      <div className="w-3.5 h-3.5 rounded-full bg-emerald-500 border border-white flex items-center justify-center">
                        <TowerControl size={7} color="#ffffff" />
                      </div>
                    </Marker>
                  ))}
                  {neededAirports.map((airport) => (
                    <Marker key={`needed-${airport.name}`} longitude={airport.lng} latitude={airport.lat} anchor="center">
                      <div className="w-3 h-3 rounded-full bg-amber-500/60 border border-amber-200/50 flex items-center justify-center">
                        <TowerControl size={6} color="#ffffff" />
                      </div>
                    </Marker>
                  ))}
                </Map>
                <div className="absolute bottom-2.5 left-2.5 z-10 px-2.5 py-1 rounded-lg bg-black/75 border border-white/10 text-[10px] font-mono text-sky-200/85">
                  Target Airport Planning Zones · Privacy-Protected
                </div>
              </div>
            </div>
          </div>

          {/* Community Progression Strip */}
          <div className="glass rounded-2xl p-5 border border-white/[0.06]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <h2 className="text-base sm:text-lg font-bold text-white">Grow With the AeroSky Network.</h2>
              <span className="text-[10px] font-mono text-sky-200/65">Earned via uptime, quality & contribution</span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                { level: 'L1', title: 'AeroCadet', desc: 'Community & enthusiasts' },
                { level: 'L2', title: 'AeroCaptain', desc: 'Ground station hosts' },
                { level: 'L3', title: 'AeroCommander', desc: 'High-impact contributors' },
                { level: 'L4', title: 'AeroMarshal', desc: 'Network leaders' },
              ].map((t, i) => (
                <div key={t.title} className={`rounded-xl p-3 border ${i === 1 ? 'border-saffron/35 bg-saffron/[0.05]' : 'border-white/[0.06] bg-white/[0.02]'}`}>
                  <div className="text-[10px] font-mono font-bold text-sky-200/70">{t.level}</div>
                  <div className={`text-xs sm:text-sm font-bold ${i === 1 ? 'text-saffron' : 'text-white'}`}>{t.title}</div>
                  <div className="text-[11px] text-sky-200/70">{t.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
          6. FAQ + FINAL CONVERSION (Compact)
      ═══════════════════════════════════════════════════════ */}
      <section className="section-compact border-t border-white/[0.05] bg-black/15">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-8">
          <div>
            <div className="flex items-center justify-center gap-2 mb-4">
              <HelpCircle size={15} className="text-saffron" />
              <h2 className="text-xl sm:text-2xl font-bold text-white">AeroCaptain FAQ</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {AEROCAPTAIN_FAQS.map((faq, i) => {
                const isOpen = openFaqIndex === i;
                return (
                  <div key={faq.q} className="glass rounded-xl overflow-hidden border border-white/[0.06]">
                    <button
                      onClick={() => {
                        const next = isOpen ? null : i;
                        setOpenFaqIndex(next);
                        if (next !== null) {
                          trackEvent('faq_expanded', { question: faq.q, page: '/aerocaptains' });
                        }
                      }}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between p-3.5 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-bold text-white pr-3">{faq.q}</span>
                      <ChevronDown size={14} className={`text-saffron shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen && (
                      <p className="px-3.5 pb-3.5 text-xs text-sky-200/80 leading-relaxed border-t border-white/5 pt-2">
                        {faq.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Final Conversion */}
          <div className="glass rounded-2xl p-6 sm:p-8 border border-saffron/20 bg-gradient-to-br from-saffron/[0.06] via-sky-950/30 to-transparent text-center">
            <h2 className="text-xl sm:text-3xl font-bold text-white mb-2.5">
              Be More Than a Feeder. Be a Founding AeroCaptain.
            </h2>
            <p className="text-xs sm:text-sm text-sky-200/85 max-w-2xl mx-auto leading-relaxed mb-5">
              Every receiver matters. Every signal contributes. Join the founding community and help us build the future of aviation intelligence.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center max-w-lg mx-auto mb-4">
              <a
                href="#apply"
                onClick={() => trackEvent('aerocaptain_hero_cta_clicked', { trigger: 'final_conversion', page: '/aerocaptains' })}
                className="flex-1 px-4 py-3 rounded-xl text-black font-bold text-xs sm:text-sm bg-gradient-to-br from-saffron to-gold flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Radio size={15} /> Apply to Become an AeroCaptain
              </a>
              <a
                href="#ground-station-setup"
                onClick={() => trackEvent('hardware_guide_viewed', { trigger: 'final_conversion', page: '/aerocaptains' })}
                className="flex-1 px-4 py-3 rounded-xl border border-cyan-400/25 bg-cyan-500/10 hover:bg-cyan-500/15 text-xs sm:text-sm font-bold text-cyan-200 flex items-center justify-center gap-2 whitespace-nowrap"
              >
                Explore Ground Station Setup
              </a>
            </div>
            <p className="text-[11px] font-mono font-bold text-amber-400/90 uppercase tracking-widest">
              Your Station. Your Signal. India's Sky.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default AeroCaptains;
