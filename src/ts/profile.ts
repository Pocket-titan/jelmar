/**
 * Single source of truth for professional profile data (mirrors public/cv.pdf).
 *
 * Used by the landing page "highlights", the schema.org Person JSON-LD, and /llms.txt,
 * so recruiters' AI tools get the same facts wherever they land. Update this when the CV changes.
 */

export const SITE_URL = "https://www.jelmar.eu";
export const SITE_NAME = "Jelmar.eu";
export const SITE_DESCRIPTION =
  "Jelmar Gerritsen is a scientific software engineer (MSc Aerospace Engineering, TU Delft) building realtime sensing software at Waving. Co-author of a PNAS paper on satellite methane remote sensing.";

export const profile = {
  name: "Jelmar Gerritsen",
  jobTitle: "Scientific Software Engineer",
  location: "The Hague, Netherlands",
  email: "jelmargerritsen@gmail.com",
  summary:
    "Scientific software engineer with a background in physics and aerospace engineering. I build realtime sensing software for edge devices, and co-authored a PNAS paper based on my MSc research into satellite remote sensing of methane. I'm most interested in turning sensor and satellite data into clean, reliable software, drawing on experience in remote sensing, signal processing, numerical modeling, machine learning and astrodynamics.",
  links: {
    website: SITE_URL,
    cv: `${SITE_URL}/cv.pdf`,
    github: "https://github.com/Pocket-titan",
    linkedin: "https://www.linkedin.com/in/jelmargerritsen/",
    x: "https://x.com/JelmarGerritsen",
  },
  skills: {
    Languages: ["Python", "Rust", "Julia", "C++", "TypeScript", "MATLAB", "Bash"],
    "Scientific computing": ["NumPy", "SciPy", "PyTorch", "Xarray", "GIS"],
    "Web & tooling": ["React", "Docker", "Git", "CI/CD"],
  },
  experience: [
    {
      role: "Software Engineer",
      org: "Waving",
      location: "Amsterdam",
      period: "March 2026 – present",
      current: true,
      description: "Startup using Wi-Fi signals and machine learning for presence sensing.",
      highlights: [
        "Authored the core, realtime sensing pipeline that runs on embedded edge devices.",
        "Built an automatic data recording and labeling framework to support ML training.",
        "Showcased PoCs in collaboration with major critical infrastructure operators.",
      ],
    },
    {
      role: "MSc Intern & Thesis Student",
      org: "SRON Space Research Organisation Netherlands",
      location: "Leiden",
      period: "September 2024 – December 2025",
      highlights: [
        "Developed a generalized multi-band algorithm to retrieve methane plume enhancements from the OCI instrument aboard NASA's PACE satellite.",
        "Co-authored a PNAS paper with MIT, SRON and NOAA, based in part on this work.",
        "Presented the work to 2 teams at NASA.",
        "Internship: compared satellite observations of fire emissions with simulations based on bottom-up emission inventories.",
      ],
    },
    {
      role: "Programming Teacher (Section Leader, Code in Place)",
      org: "Stanford University",
      location: "Online",
      period: "April 2021 – May 2021",
      highlights: ["Taught Python to an international class of 10 students over ~5 weeks."],
    },
    {
      role: "Teaching Assistant, Energy & Sustainability",
      org: "Radboud University",
      location: "Nijmegen",
      period: "Winter 2019",
      highlights: [
        "Designed a case study on the renewability of a campus building for students.",
      ],
    },
  ],
  education: [
    {
      degree: "MSc Aerospace Engineering",
      org: "TU Delft",
      period: "2021 – 2025",
      details:
        'Profile: Spaceflight, track: Planetary Sciences. Thesis: "Generalized multi-band methane enhancement retrievals using PACE-OCI".',
    },
    {
      degree: "BSc Physics & Astronomy",
      org: "Radboud University",
      period: "2016 – 2021",
      details:
        'Minors: Astronomy, Climate science; plus 2 semesters towards a BSc in Computer Science. Thesis: "Noise-induced replay in shallow autoencoders: learning by dreaming".',
    },
  ],
  achievements: [
    {
      title: "Co-author, PNAS (2026)",
      description:
        '"Coordinated satellite, aircraft, and ground-based observations of a large transient methane release" — Proceedings of the National Academy of Sciences. Joint work by MIT, SRON and NOAA, including part of my MSc thesis work.',
    },
    {
      title: "First author, IAC (2024)",
      description:
        '"NOMAD: Neptune Orbiter Mission for Auroral Detection" — presented at the International Astronautical Congress in Milan and published in its proceedings.',
    },
    {
      title: "BAPC preliminaries, 3rd place (2017)",
      description:
        "3rd place in the Benelux Algorithm Programming Contest preliminaries, qualifying for the finals.",
    },
  ],
  languages: [
    "Dutch (native)",
    "English (C2)",
    "German (B2)",
    "French (A2)",
    "Swedish (A1)",
    "Chinese (A1)",
  ],
};

/** schema.org `Person` structured data for the landing page. */
export function personJsonLd() {
  const current = profile.experience.find((x) => x.current);

  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    url: SITE_URL,
    image: `${SITE_URL}/images/og-default.png`,
    jobTitle: profile.jobTitle,
    description: profile.summary,
    email: `mailto:${profile.email}`,
    address: {
      "@type": "PostalAddress",
      addressLocality: "The Hague",
      addressCountry: "NL",
    },
    ...(current && {
      worksFor: { "@type": "Organization", name: current.org },
    }),
    alumniOf: profile.education.map((x) => ({
      "@type": "CollegeOrUniversity",
      name: x.org,
    })),
    hasCredential: profile.education.map((x) => ({
      "@type": "EducationalOccupationalCredential",
      credentialCategory: "degree",
      name: x.degree,
      recognizedBy: { "@type": "CollegeOrUniversity", name: x.org },
    })),
    knowsAbout: [
      ...Object.values(profile.skills).flat(),
      "Remote sensing",
      "Signal processing",
      "Numerical modeling",
      "Machine learning",
      "Astrodynamics",
    ],
    knowsLanguage: ["nl", "en", "de", "fr", "sv", "zh"],
    sameAs: [profile.links.github, profile.links.linkedin, profile.links.x],
  };
}
