/**
 * SSG InnoVoice Landing Page Content & Placeholder Media Config
 *
 * HOW TO SWAP PLACEHOLDER IMAGES:
 * Replace any `image` path below with your official CTU Daanbantayan SSG photo
 * (e.g. '/landing/your-photo.jpg' inside client/public/landing/) or a direct
 * image URL (e.g. a Pinterest i.pinimg.com image link).
 */

export const LANDING_MEDIA = {
  // Official CTU Daanbantayan SSG photos (copied from /images into client/public/landing/)
  ssgCover: '/landing/ssg-cover.jpg',
  heroCampus: '/landing/ssg-cover.jpg',
  academicLibrary: '/landing/academic-services.jpg',
  campusFacilities: '/landing/administrative-facilities.jpg',
  studentActivities: '/landing/student-activities-orgs.jpg',
  ssgAssembly: '/landing/welfare-safety.jpg',
};

export const HERO_TRACKING_PREVIEW = {
  code: 'SSG-2026-8K2P',
  category: 'Campus Facilities',
  title: 'Evening hallway lighting repair in Building B',
  stages: [
    {
      key: 'submitted',
      label: 'Submitted',
      time: '08:14 AM',
      note: 'Logged anonymously via SSG InnoVoice.'
    },
    {
      key: 'under_review',
      label: 'Under Review',
      time: '09:02 AM',
      note: 'Flagged High Priority by safety triage; assigned to the SSG Feedback & Suggestions Committee.'
    },
    {
      key: 'forwarded',
      label: 'Forwarded',
      time: '11:30 AM',
      note: 'Endorsed to CTU Campus Maintenance & Physical Plant Office.'
    },
    {
      key: 'resolved',
      label: 'Resolved',
      time: 'Next Day',
      note: 'Replacement LED fixtures installed across 2nd-floor corridor.'
    }
  ]
};

export const SSG_PILLARS = [
  {
    id: 'academic',
    number: '01',
    name: 'Academic Services',
    shortLabel: 'Academic',
    committee: 'Academic Affairs & Faculty Coordination',
    headline: 'Better classrooms, fair policies, stronger learning support.',
    description:
      'Raise concerns on lab equipment, scheduling conflicts, instructional resources, or classroom conditions. Each report is reviewed with student academic representatives and endorsed to department chairs.',
    exampleAction: 'Laboratory workstation upgrades & exam week study hall extensions',
    image: LANDING_MEDIA.academicLibrary,
    imageAlt: 'CTU Daanbantayan First Semester Student Dialogue addressing student academic concerns'
  },
  {
    id: 'administrative',
    number: '02',
    name: 'Administrative & Facilities',
    shortLabel: 'Facilities',
    committee: 'Campus Maintenance & Administrative Liaison',
    headline: 'Campus upkeep and office workflows that respect student time.',
    description:
      'Report broken lighting, restroom maintenance, enrollment bottlenecks, or records processing delays. Attach photo proof so SSG officers can inspect and endorse directly to campus administration.',
    exampleAction: 'Faster enrollment queuing & priority facility safety repairs',
    image: LANDING_MEDIA.campusFacilities,
    imageAlt: 'CTU Daanbantayan students testing headsets in the new COED Speech Laboratory'
  },
  {
    id: 'extracurricular',
    number: '03',
    name: 'Student Activities & Orgs',
    shortLabel: 'Activities',
    committee: 'SSG Student Activities & Campus Events',
    headline: 'Inclusive events, active organizations, and campus spirit.',
    description:
      'Propose university-wide events, intramural improvements, club funding transparency, or cultural initiatives. Help shape a vibrant campus calendar designed by Technologists, for Technologists.',
    exampleAction: 'Campus org fairs, leadership summits, and student-led festivals',
    image: LANDING_MEDIA.studentActivities,
    imageAlt: 'CTU Daanbantayan SSG Interorganizational Assembly and Strategic Planning session'
  },
  {
    id: 'general',
    number: '04',
    name: 'Welfare & Safety',
    shortLabel: 'Welfare',
    committee: 'SSG Welfare, Safety & Suggestions Committee',
    headline: 'Every student safe, heard, and protected on campus.',
    description:
      'Flag urgent campus hazards, student welfare proposals, accessibility gaps, or general campus improvements. Safety-critical reports are automatically prioritized for immediate officer review.',
    exampleAction: 'Campus lighting audits, emergency walkways, and student welfare desks',
    image: LANDING_MEDIA.ssgAssembly,
    imageAlt: 'CTU Daanbantayan SSG officers during a courtesy visit with the Municipality of Daanbantayan'
  }
];

export const LIFECYCLE_STEPS = [
  {
    step: '01',
    id: 'compose',
    title: 'Speak in your own words',
    summary: 'Write in English, Tagalog, or Bisaya — with optional photo proof up to 2MB.',
    detail:
      'No bureaucratic forms or office lines. Pick one of 4 campus areas, explain what matters clearly, and choose whether to remain 100% anonymous or include your details for direct follow-up.',
    previewTag: '3-Step Guided Portal',
    previewMetric: 'EN · TL · CEB',
    previewCaption: 'Multilingual campus intake open 24/7 on phone or desktop'
  },
  {
    step: '02',
    id: 'triage',
    title: 'Automatic safety prioritization',
    summary: 'InnoVoice AI analyzes urgency immediately so hazards never sit at the bottom.',
    detail:
      'The moment you hit submit, urgent safety issues, broken facilities, and welfare concerns are flagged High or Urgent with a clear reason, helping SSG officers act on critical issues first.',
    previewTag: 'Instant Triage',
    previewMetric: 'LOW → URGENT',
    previewCaption: 'Every report receives a transparent priority classification'
  },
  {
    step: '03',
    id: 'committee',
    title: 'Reviewed by the SSG Feedback & Suggestions Committee',
    summary: 'Evaluated by student officers and endorsed to the right CTU campus office.',
    detail:
      'The SSG Feedback & Suggestions Committee, chaired by Hon. Marco C. Montellano, reviews submissions, coordinates with campus offices, and records official action notes on every stage.',
    previewTag: 'Official Governance',
    previewMetric: 'SSG COMMITTEE',
    previewCaption: 'Structured routing from student voice to administrative action'
  },
  {
    step: '04',
    id: 'track',
    title: 'Track every milestone live',
    summary: 'Follow your unique SSG tracking code from Submitted all the way to Resolved.',
    detail:
      'Every submission generates a unique SSG code (like SSG-MX6Y-4JXO). Check live timestamps and official officer remarks anytime, or sign in with Google to auto-save every report across devices.',
    previewTag: 'Full Transparency',
    previewMetric: 'SSG-XXXX-XXXX',
    previewCaption: 'Zero black holes — verify status updates anytime'
  }
];

export const SSG_GALLERY = [
  {
    id: 'courtesy-visit',
    size: 'standard',
    tag: 'Welfare & Partnership',
    title: 'Municipal Courtesy Visit',
    caption: 'SSG officers coordinating student welfare and community initiatives with Daanbantayan local leadership.',
    image: LANDING_MEDIA.ssgAssembly,
    alt: 'CTU Daanbantayan SSG officers in a courtesy visit at the Municipality of Daanbantayan'
  },
  {
    id: 'interorg-assembly',
    size: 'standard',
    tag: 'Student Leadership',
    title: 'Interorganizational Assembly',
    caption: 'Campus organizations aligning on strategic planning, student programs, and shared initiatives.',
    image: LANDING_MEDIA.studentActivities,
    alt: 'CTU Daanbantayan student leaders in an Interorganizational Assembly and Strategic Planning session'
  },
  {
    id: 'campus-facilities',
    size: 'standard',
    tag: 'Campus Facilities',
    title: 'Upgraded Learning Spaces',
    caption: 'Advocating for modern campus equipment and facilities such as the CTU-DB COED Speech Laboratory.',
    image: LANDING_MEDIA.campusFacilities,
    alt: 'CTU Daanbantayan students using the new COED Speech Laboratory'
  }
];

export const SSG_CONTACTS = {
  facebookHandle: 'ssgctudb',
  facebookUrl: 'https://www.facebook.com/ssgctudb',
  instagramHandle: 'ssgctudb',
  instagramUrl: 'https://www.instagram.com/ssgctudb',
  email: 'ctudbssg@gmail.com',
  phone: '09061791034'
};

export const PRIVACY_MODES = {
  anonymous: {
    label: '100% Anonymous',
    badge: 'Zero-Knowledge Mode',
    summary:
      'Even if you sign in with Google to bookmark reports in My Saved Reports, SSG admin officers never see your name, email, or student ID.',
    fields: [
      { label: 'Category, Title & Description', visible: true, status: 'Visible to SSG Committee' },
      { label: 'Attached Photo Evidence', visible: true, status: 'Visible if attached' },
      { label: 'Full Name & Student ID', visible: false, status: 'Never stored or shown' },
      { label: 'Google Account & Email', visible: false, status: '100% hidden from officers' }
    ]
  },
  identified: {
    label: 'Include My Details',
    badge: 'Direct Follow-Up Mode',
    summary:
      'Choose this when you want SSG officers to coordinate directly with you on a proposal, org request, or individual academic concern.',
    fields: [
      { label: 'Category, Title & Description', visible: true, status: 'Visible to SSG Committee' },
      { label: 'Attached Photo Evidence', visible: true, status: 'Visible if attached' },
      { label: 'Name, Course & Year Level', visible: true, status: 'Shared for coordination' },
      { label: 'Email / Contact Number', visible: true, status: 'Used for officer follow-up' }
    ]
  }
};

export const SSG_CREED = {
  eyebrow: 'Supreme Student Government · Official Creed',
  motto: {
    subtitle: 'Latin Maxim',
    latinWords: ['Ducere', 'non', 'ducor'],
    latinFull: 'Ducere non ducor',
    translation: 'To Lead Not To Be Led'
  },
  tagline: {
    subtitle: 'Our Mandate',
    lines: [
      { words: ['For', 'the', 'Students,'], accentWords: [] },
      { words: ['By', 'the', 'Students,'], accentWords: [] },
      { words: ['Always', 'for', 'the', 'Students.'], accentWords: ['Always', 'Students.'] }
    ],
    full: 'For the Students, By the Students, Always for the Students.'
  }
};
