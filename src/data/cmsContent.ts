import {
  StrapiSiteSettings,
  StrapiArticle,
  StrapiEvent,
  StrapiFAQ,
  StrapiPage
} from '../types/strapi';

export const STATIC_SITE_SETTINGS: StrapiSiteSettings = {
  siteName: 'AeroSky',
  tagline: "India's Skies. Our Network.",
  heroTitle: "Help Build India's|Eyes in the Sky.",
  heroSubtitle:
    "Join the community building India's own airspace intelligence network. Host an ADS-B receiver station, contribute aircraft signals and help expand flight tracking coverage across India. Be among the first to power AeroSky and earn recognition as a Founding AeroCaptain.",
  announcementBanner: 'FOUNDING AEROCAPTAIN PROGRAM · APPLICATIONS OPEN',
  launchPhase: 'Target · Q1 2027',
  newsletterCta: 'India Airspace Report',
  primaryCtaText: 'Become a Founding AeroCaptain',
  primaryCtaLink: '/aerocaptains#apply',
  secondaryCtaText: 'Join as an AeroCadet',
  secondaryCtaLink: '#pathways',
  footerCopyright: '© 2026 AeroSky · An AeroLytics Intelligence initiative. All rights reserved.',
  defaultSeoTitle: "AeroSky | India's Community-Powered Airspace Intelligence Network",
  defaultSeoDescription:
    "AeroSky is building India's community-powered airspace intelligence network. Host an ADS-B ground receiver station as a Founding AeroCaptain or join as an AeroCadet.",
  socialLinks: {
    github: 'https://github.com/AeroLytics',
  },
};

export const STATIC_ARTICLES: StrapiArticle[] = [
  {
    id: 1,
    slug: 'what-is-adsb-guide',
    title: "What is ADS-B? A Beginner's Guide to Tracking Flights",
    excerpt:
      'Automatic Dependent Surveillance-Broadcast explained. Learn how aircraft transmit state vector packets on 1090 MHz.',
    featured: true,
    publishedDate: '2026-06-18',
    seoTitle: "What is ADS-B? A Beginner's Guide | AeroSky Insights",
    seoDescription:
      'Learn how modern aircraft transmit their coordinates via ADS-B frequencies and how AeroSky receivers capture flight telemetry.',
    status: 'Published',
    featuredImage: null,
    content: `Automatic Dependent Surveillance-Broadcast (ADS-B) is a key surveillance technology in modern air traffic management. Unlike legacy radar, which queries aircraft position by bouncing radio pulses (primary radar) or interrogating transponders (secondary surveillance radar), ADS-B is automatic and broadcast-based.

## Technical Architecture

1. **State Vector Computation:** The aircraft uses onboard GNSS systems to calculate its high-precision coordinates, altitude, velocity, and vector data.
2. **RF Broadcast:** A Mode S transponder broadcasts this state vector at a frequency of 1090 MHz using Pulse Position Modulation (PPM).
3. **Receiver Capture:** Local ground stations capture these RF broadcasts, decode the Mode S frames (Downlink Format 17), and stream the JSON payload to local servers.

## Airspace Integration in India

As Indian airspace density scales, building an independent ADS-B ground grid provides critical tracking coverage, particularly for low-altitude traffic, general aviation, and remote valleys. Capturing and hosting these streams locally ensures airspace data remains processed on secure Indian servers.`,
  },
  {
    id: 2,
    slug: 'setup-adsb-receiver-guide',
    title: 'Setting Up Your First DIY ADS-B Station with RTL-SDR',
    excerpt:
      'A technical guide to configuring an unencrypted 1090 MHz receiver using dump1090-fa or readsb and an RTL-SDR dongle.',
    featured: false,
    publishedDate: '2026-06-18',
    seoTitle: 'Build Your Own DIY ADS-B Ground Station | AeroSky Insights',
    seoDescription:
      'Follow our hardware installation guide to capture flight telemetry in India using RTL-SDR dongles.',
    status: 'Published',
    featuredImage: null,
    content: `Configuring a localized ADS-B ground station is straightforward using commercial off-the-shelf software-defined radio (SDR) hardware. This guide outlines the setup for a low-power receiver node.

## Hardware Requirements

- **SBC Unit:** Raspberry Pi (3B+ or newer) or similar single-board computer running headless Debian.
- **SDR Receiver:** RTL-SDR Blog V3 or V4 dongle equipped with an internal 1090 MHz LNA and SAW filter.
- **Antenna:** An omni-directional antenna tuned specifically to the 1090 MHz band.
- **Transmission Line:** Low-loss coaxial cable (e.g., LMR-200 or RG-58) with SMA male connectors.

## Installation Workflow

1. **Flash OS:** Flash Debian or Raspberry Pi OS Lite onto a high-end MicroSD card. Enable SSH and configure a static IP or local interface binding.
2. **Dongle Interface:** Connect the RTL-SDR dongle to a USB 2.0/3.0 port and hook it up to your outdoor coaxial transmission line.
3. **Install Decoder Daemon:** Deploy \`readsb\` to decode the raw Mode S frames:

\`\`\`bash
sudo bash -c "$(wget -O - https://github.com/wiedehopf/adsb-scripts/raw/master/readsb-install.sh)"
\`\`\`

4. **Telemetry Check:** Open \`http://<your-pi-ip>/tar1090\` in your browser to inspect captured flight coordinates, message rates, and polar reception ranges.`,
  },
  {
    id: 3,
    slug: 'behind-aerosky-indian-network',
    title: "Behind AeroSky: Building India's Independent Airspace Network",
    excerpt:
      "The engineering logic driving the creation of India's community-powered airspace intelligence network.",
    featured: false,
    publishedDate: '2026-06-18',
    seoTitle: 'AeroSky: Independent Aviation Data Network | Mission',
    seoDescription:
      'Discover why localized, independent flight telemetry servers are critical for data custody in India.',
    status: 'Published',
    featuredImage: null,
    content: `India is the world's fastest-growing domestic aviation sector. However, flight tracking infrastructure has historically relied on third-party offshore networks. AeroSky was founded to close this local data residency and coverage gap.

## The Coverage and Data Custody Gap

Currently, the vast majority of aircraft transponder signals received in India are streamed to servers outside the country. This limits accessibility for domestic researchers, aviation developers, and academic institutions seeking high-resolution local data.

## Building the Grid

AeroSky is creating an independent airspace telemetry grid by deploying community-powered ground stations hosted by local AeroCaptains. We decode, clean, and cache these flight paths on domestic servers located in Pune, Maharashtra. This ensures local developers have low-latency, open access to high-fidelity airspace data while protecting the location privacy of our hosts.`,
  },
];

export const STATIC_EVENTS: StrapiEvent[] = [
  {
    id: 1,
    slug: 'aerosky-community-kickoff',
    title: 'Pre-Launch Technical Briefing',
    description:
      'Join the engineering team online to discuss SDR receiver architecture, kit distribution guidelines, and live telemetry integrations.',
    startDate: '2026-07-25T19:00:00+05:30',
    endDate: '2026-07-25T21:00:00+05:30',
    online: true,
    location: 'Online Briefing',
    registrationUrl: '/#readiness',
    status: 'Upcoming',
  },
];

export const STATIC_FAQS: StrapiFAQ[] = [
  {
    id: 1,
    question: 'Do I need aviation experience?',
    answer:
      'No. Anyone comfortable with basic hardware connections and having internet access can set up a station.',
    displayOrder: 1,
    active: true,
  },
  {
    id: 2,
    question: 'Is hosting a ground station legal in India?',
    answer:
      'ADS-B transponders broadcast unencrypted public telemetry on 1090 MHz for aviation situational awareness, and passive receive-only SDR setups are widely used by hobbyists. However, AeroSky does not provide legal advice; hosts are responsible for complying with applicable local regulations and any site or building rules.',
    displayOrder: 2,
    active: true,
  },
  {
    id: 3,
    question: 'How much internet bandwidth does it consume?',
    answer:
      'The data transmission is very lightweight, using less than 1-2 GB of bandwidth per month.',
    displayOrder: 3,
    active: true,
  },
  {
    id: 4,
    question: 'Where should I place the antenna?',
    answer:
      'Rooftops or outdoor poles with a clear, unobstructed line of sight to the horizon provide the maximum tracking range.',
    displayOrder: 4,
    active: true,
  },
  {
    id: 5,
    question: 'Will AeroSky provide hardware receiver kits?',
    answer:
      'AeroSky evaluates applications for priority coverage zones to determine hardware kit eligibility as programme resources allow. We also support contributors who feed using their own compatible DIY RTL-SDR and Raspberry Pi setups.',
    displayOrder: 5,
    active: true,
  },
  {
    id: 6,
    question: 'How is my privacy protected?',
    answer:
      'Public maps do not expose exact residential addresses or precise receiver coordinates. Station markers are rounded and generalized to protect host privacy, and application details are handled in accordance with our Privacy Policy.',
    displayOrder: 6,
    active: true,
  },
  {
    id: 7,
    question: 'What is ADS-B coverage?',
    answer:
      'ADS-B coverage is the line-of-sight range where ground stations can capture signals broadcasted by aircraft transponders. Dense regional setups allow seamless tracking.',
    displayOrder: 7,
    active: true,
  },
  {
    id: 8,
    question: 'How can I help expand the network?',
    answer:
      'You can apply to host an AeroSky receiver ground station. We provide hardware kits to qualified nodes, or you can feed data using your own DIY receiver.',
    displayOrder: 8,
    active: true,
  },
  {
    id: 9,
    question: 'Which airports need coverage most?',
    answer:
      'Chennai, Kolkata, Hyderabad, Ahmedabad, Jaipur, Kochi, Goa, Lucknow, and over 100 other locations currently represent critical coverage gaps.',
    displayOrder: 9,
    active: true,
  },
  {
    id: 10,
    question: 'Do I need to live near an airport?',
    answer:
      'No. ADS-B signals travel line-of-sight up to 200+ nautical miles at cruising altitude. Stations located 50 km or more from major airports can still capture high-altitude en-route traffic.',
    displayOrder: 10,
    active: true,
  },
  {
    id: 11,
    question: 'What is the difference between an AeroCadet and an AeroCaptain?',
    answer:
      'An AeroCadet (L1 · Community) is an aviation enthusiast, student pilot, spotter, or supporter who joins the community for updates, briefings, and airspace reports without hosting hardware. An AeroCaptain (L2 · Hardware) applies to host an ADS-B ground receiver station and contribute live aircraft signal data to the network.',
    displayOrder: 11,
    active: true,
  },
  {
    id: 12,
    question: 'Can I feed AeroSky and other tracking platforms simultaneously?',
    answer:
      'Yes. If you already feed platforms such as Flightradar24, FlightAware, or ADS-B Exchange from a Raspberry Pi or Linux host, you can run an additional feeder client to share 1090 MHz data with AeroSky without replacing your existing setup.',
    displayOrder: 12,
    active: true,
  },
  {
    id: 13,
    question: 'What benefits do Founding AeroCaptains receive?',
    answer:
      'Founding AeroCaptains receive dedicated station onboarding, hardware and installation guidance, Founding AeroCaptain recognition, coverage contribution recognition, access to the feeder community and technical briefings, and eligible platform features as they roll out.',
    displayOrder: 13,
    active: true,
  },
];

export const STATIC_PAGES: StrapiPage[] = [
  {
    id: 1,
    slug: 'about',
    title: 'Built For Indian Skies',
    seoTitle: "About Us | AeroSky: India's Airspace Intelligence Network",
    seoDescription:
      "AeroSky is building India's community-powered airspace intelligence network. Learn about our mission to build independent aviation intelligence infrastructure.",
    published: true,
    content: `## India's Airspace Intelligence Network

AeroSky is building **India's independent, community-powered airspace intelligence network** as an initiative by **AeroLytics Intelligence**. By deploying a distributed grid of citizen-hosted ADS-B ground receiver stations, we are creating a resilient tracking infrastructure for Indian skies.

## Why it Matters

Traditional aviation tracking relies on centralized commercial receivers or foreign-hosted infrastructure. AeroSky decentralizes this by empowering aviation enthusiasts, developers, and professionals to host ground stations. This community-first approach ensures:

* **Expanded Local Coverage**: Capturing low-altitude and terrain-shielded flights that centralized grids miss.
* **Resilient Infrastructure**: A distributed network designed for regional redundancy and resilience.
* **Independent Airspace Data**: Ensuring that critical aviation intelligence is generated by the community, for the community, within India.

## Why Trust AeroSky?

* **Engineering-First Architecture**: Built on open-source protocols, modern hardware interfaces (RTL-SDR, Raspberry Pi), and high-frequency data pipelines.
* **Community-Owned Grid**: We do not claim to operate a pre-existing national tracking grid; instead, we are actively co-creating the network alongside our members.
* **Data Integrity**: Telemetry feeds are validated and timestamped from ground station ingestion to API delivery.

## How You Can Contribute

The network grows block by block, receiver by receiver. You can participate in two primary ways:

1. **Become a Founding AeroCaptain (Host a Ground Station)**
   Host an ADS-B ground receiver station on your rooftop or balcony. You will feed live 1090 MHz airspace telemetry to the network and earn Founding AeroCaptain recognition.
2. **Join as a Founding AeroCadet**
   Join the pre-launch community ahead of the full platform targeted for Q1 2027, receive India Airspace Reports, and follow our technical briefings.`,
  },
  {
    id: 2,
    slug: 'privacy',
    title: 'Privacy Policy',
    seoTitle: 'Privacy Policy | AeroSky',
    seoDescription:
      'Learn how AeroSky collects, protects, and handles your email, receiver coordinates, and telemetry data.',
    published: true,
    content: `# Privacy Policy

AeroSky collects data necessary to maintain pre-launch subscriptions, evaluate prospective ground station hosts, and audit system performance.

## 1. Data Collection and Usage

- **Newsletter Signups:** We store email addresses submitted to our monthly airspace report forms.
- **AeroCaptain Applications:** If you apply to host a ground station, we collect your name, contact details, approximate coordinate grid, rooftop availability, and network speeds.
- **Telemetry Submissions:** Feeds from operational ADS-B receivers process aircraft flight data, packet metadata, and station coordinates.

## 2. Contributor Geolocation Privacy

Airspace mapping requires geographical reference tags. To safeguard the privacy and physical security of our AeroCaptains:

> Public-facing coverage maps generalize regional locations and do not publish exact residential addresses or precise receiver coordinates.

## 3. Cookies and Analytical Tools

AeroSky integrates industry-standard optimization plugins to review layout usage, load metrics, and site performance:

- **Google Tag Manager (GTM):** Handles active marketing triggers and tag distribution.
- **Google Analytics (GA4):** Analyzes search conversions, geographic user groupings, and page flows.
- **Microsoft Clarity:** Records visual heatmaps to identify design hurdles and render failures.

## 4. Security and Indian Data Residency

All collected records, databases, and logs are hosted on secure servers located within India. We do not sell user, applicant, or telemetry records to commercial third-party marketing brokers.`,
  },
  {
    id: 3,
    slug: 'terms',
    title: 'Terms of Service',
    seoTitle: 'Terms of Service | AeroSky',
    seoDescription:
      'Review user rights, contributor data parameters, and platform limits for the AeroSky pre-launch network.',
    published: true,
    content: `# Terms of Service

AeroSky is currently operating under a pre-launch community beta framework. Feature structures, analytics datasets, coverage visualization tools, and metrics reports are supplied "as-is" for evaluation, hobbyist, and academic interest.

## 1. Pre-Launch Beta Services

The pre-launch website is intended to register interest in ground stations, gather email subscriptions, and highlight coverage statistics. We make no guarantees about uptime or feature persistence.

## 2. Contributor Telemetry Feeds

Founding AeroCaptains hosting receiver nodes and DIY feeders who choose to stream raw 1090 MHz transponder broadcasts (ADS-B, Mode S) agree to:

- Stream raw signals captured locally without modifying flight tracking packet values.
- Provide stable hardware availability to the best of their ability to support network statistics.
- Acknowledge that raw transponder data feeds submitted to our server coordinates are granted under a universal, royalty-free, perpetual license to map airspace metrics.

## 3. Educational and Safety Disclaimer

AeroSky is not a primary source of official, safety-critical navigation flight routing controls. It should not be used as a replacement for official air traffic management radars, airline dispatch systems, or state civil aviation channels. Users are solely responsible for verifying flight paths through certified aeronautical publications.

## 4. General Terms

AeroSky reserves the right to suspend or block specific ground station feeds that are found to transmit corrupted packets, fake coordinates, or modified signal streams. These terms are governed under Indian jurisdiction.`,
  },
  {
    id: 4,
    slug: 'cookie-policy',
    title: 'Cookie Policy',
    seoTitle: 'Cookie Policy | AeroSky',
    seoDescription:
      'Learn how AeroSky uses cookies and tracking technologies to optimize our pre-launch community platform.',
    published: true,
    content: `# Cookie Policy

Cookies are small text files stored on your computer or mobile device by websites you visit. They are widely used to make websites run efficiently and provide analytical data to site operators.

## 1. What Are Cookies?

Cookies do not harm your computer and are stored locally for duration limits. They let us understand navigation loops, optimize page components, and store local parameters.

## 2. Cookies We Use

AeroSky uses basic optimization cookies to track traffic, referrals, and layout performance:

- **Essential Session Variables:** We store small variables locally (such as referral source codes: \`aerosky_ref\`) to identify what campaign referred an application.
- **Google Analytics (GA4) Cookies:** These cookies gather anonymous logs about page visits, clicks, conversion registrations, and session lengths.
- **Microsoft Clarity Cookies:** Help record mouse maps and rendering patterns to prevent navigation bugs on dynamic screens.

## 3. Managing Your Cookies

You can instruct your browser to block cookies or notify you when they are set by adjusting your browser options. Disabling cookies will not break the pre-launch landing page or form submissions, but will disable referral tracking parameters.`,
  },
  {
    id: 5,
    slug: 'support',
    title: 'AeroSky Support Channels',
    seoTitle: 'Support and Contact Channels | AeroSky',
    seoDescription:
      'Get in touch with AeroSky support, partnerships, security response, or press inquiries.',
    published: true,
    content: `# Support and Contact Channels

Reach out to the appropriate team for hardware assistance, data access, partnerships, or security reports.

## Contact Directory

- **Support and AeroCaptains:** support@aerosky.ai
  *Hardware configurations, RTL-SDR setups, receiver kit deliveries, and connection logs.*
- **Press and Media:** press@aerosky.ai
  *Airspace data requests, media publications, and pre-launch report citations.*
- **Partnerships:** partners@aerosky.ai
  *Academic research collaborations, commercial airspace analytics, and local database integrations.*
- **Security (VDP):** security@aerosky.ai
  *Report transponder decode issues, network vulnerabilities, or data leakage reports.*
- **General Administrative:** contact@aerosky.ai
  *General inquiries, startup details, and AeroLytics Intelligence correspondence.*

For institutional queries or official business correspondence, please email contact@aerosky.ai.`,
  },
];
