import type { CSSProperties } from "react";
import type { StaticImageData } from "next/image";
import ApygeeLogo from "public/images/projects/apygee_logo.jpg";
import AvalancheLogo from "public/images/projects/avalanche_logo.png";
import PlanetariumLogo from "public/images/projects/planetarium_logo.png";
import HexaflexImage from "public/images/projects/hexaflex_logo.png";
import WikigraphImage from "public/images/projects/wikigraph_logo_new_w_1024.png";
import WhcImage from "public/images/projects/whc.png";

/** Shown on /projects and listed in /llms.txt. */
export type Project = {
  title: string;
  description: string;
  tags: string[];
  url: string;
  image?: {
    src: string | StaticImageData;
    style?: CSSProperties;
  };
  date: {
    year: number;
    month: number;
  };
};

export const projects: Project[] = [
  {
    title: "planetarium",
    description:
      "Interactive solar system viewer using threejs, based on data from DE440, Astronomy Engine, JPL Small-Body Database and CelesTrak.",
    tags: ["Astrodynamics"],
    url: "https://pocket-titan.github.io/planetarium",
    image: {
      src: PlanetariumLogo,
    },
    date: {
      year: 2026,
      month: 12,
    },
  },
  {
    title: "apygee",
    description:
      "A Python package for creating, manipulating and visualizing Kepler orbits.",
    tags: ["Python", "Astrodynamics"],
    url: "https://pypi.org/project/apygee/",
    image: {
      src: ApygeeLogo,
    },
    date: {
      year: 2024,
      month: 5,
    },
  },
  {
    title: "avalanche",
    description:
      "A physically based slab avalanche simulation (written in Rust) that runs in the browser.",
    tags: ["Rust", "Physics"],
    url: "https://pocket-titan.github.io/avalanche/",
    image: {
      src: AvalancheLogo,
    },
    date: {
      year: 2024,
      month: 3,
    },
  },
  {
    title: "Hexaflex",
    description:
      "Peer-to-peer hexagonal board games in your browser using WebRTC.",
    tags: ["React"],
    url: "https://pocket-titan.github.io/hexaflex/",
    image: {
      src: HexaflexImage,
    },
    date: {
      year: 2023,
      month: 7,
    },
  },
  {
    title: "WikiGraph",
    description:
      "A tool to visualise connections between Wikipedia articles and the images found on them. Useful for creating Wikipedia puzzles.",
    tags: ["React", "Math"],
    url: "https://pocket-titan.github.io/wikigraph/",
    image: {
      src: WikigraphImage,
    },
    date: {
      year: 2022,
      month: 1,
    },
  },
  {
    title: "World Heritage map",
    description:
      "A better map of UNESCO World Heritage sites, with a focus on usability and clarity.",
    url: "https://pocket-titan.github.io/world-heritage/",
    tags: ["React", "GIS"],
    image: {
      src: WhcImage,
    },
    date: {
      year: 2017,
      month: 1,
    },
  },
];
