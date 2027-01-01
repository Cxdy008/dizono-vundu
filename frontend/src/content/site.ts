// Fixed site content that isn't interface copy. The status line text lives in
// i18n/strings.ts (`status`); set it to "" there to hide the line.
import bun from "devicon/icons/bun/bun-original.svg";
import docker from "devicon/icons/docker/docker-original.svg";
import git from "devicon/icons/git/git-original.svg";
import go from "devicon/icons/go/go-original.svg";
import java from "devicon/icons/java/java-original.svg";
import kotlin from "devicon/icons/kotlin/kotlin-original.svg";
import linux from "devicon/icons/linux/linux-original.svg";
import nodejs from "devicon/icons/nodejs/nodejs-original.svg";
import numpy from "devicon/icons/numpy/numpy-original.svg";
import pandas from "devicon/icons/pandas/pandas-original.svg";
import postgresql from "devicon/icons/postgresql/postgresql-original.svg";
import python from "devicon/icons/python/python-original.svg";
import react from "devicon/icons/react/react-original.svg";
import typescript from "devicon/icons/typescript/typescript-original.svg";

export const person = { name: "Dizono Vundu" };

export const links = {
  github: "https://github.com/Cxdy008",
  linkedin: "https://www.linkedin.com/in/dizono-vundu/",
  x: "https://x.com/Cxdy008",
  // Set in frontend/.env.local (see .env.example): the address is in the built site, never in the repo.
  email: (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim() || null,
};

/** The technology strip, in order. Logos: Devicon (MIT), the projects' own colour marks. */
export const technologies: { name: string; logo: string }[] = [
  { name: "TypeScript", logo: typescript },
  { name: "Python", logo: python },
  { name: "Kotlin", logo: kotlin },
  { name: "Node.js", logo: nodejs },
  { name: "Bun", logo: bun },
  { name: "React", logo: react },
  { name: "PostgreSQL", logo: postgresql },
  { name: "Docker", logo: docker },
  { name: "Git", logo: git },
  { name: "Linux", logo: linux },
  { name: "Java", logo: java },
  { name: "Go", logo: go },
  { name: "NumPy", logo: numpy },
  { name: "pandas", logo: pandas },
];

/** How many items the home page shows. */
export const HOME_PROJECTS = 4;
export const HOME_POSTS = 3;
