/** What the database does not know about a bank. */
interface Extra {
  /** The full name, for the sample. With a database the name comes from there. */
  name: string;
  /** For narrow places. */
  short: string;
  logo?: string;
}

const EXTRA: Record<string, Extra> = {
  boc: { name: "Bank of Ceylon", short: "Bank of Ceylon", logo: "/logos/boc.svg" },
  commercial: { name: "Commercial Bank of Ceylon", short: "Commercial Bank", logo: "/logos/commercial.svg" },
  dfcc: { name: "DFCC Bank", short: "DFCC Bank", logo: "/logos/dfcc.png" },
  hnb: { name: "Hatton National Bank", short: "HNB", logo: "/logos/hnb.png" },
  nationstrust: { name: "Nations Trust Bank", short: "Nations Trust", logo: "/logos/nationstrust.svg" },
  ndb: { name: "National Development Bank", short: "NDB Bank", logo: "/logos/ndb.png" },
  nsb: { name: "National Savings Bank", short: "NSB", logo: "/logos/nsb.png" },
  panasia: { name: "Pan Asia Banking Corporation", short: "Pan Asia Bank" },
  peoples: { name: "People's Bank", short: "People's Bank", logo: "/logos/peoples.png" },
  sampath: { name: "Sampath Bank", short: "Sampath Bank", logo: "/logos/sampath.jpg" },
  seylan: { name: "Seylan Bank", short: "Seylan Bank", logo: "/logos/seylan.png" },
};

export function shortName(code: string, name = code): string {
  return EXTRA[code]?.short ?? name;
}

export function fullName(code: string): string {
  return EXTRA[code]?.name ?? code;
}

export function logoOf(code: string): string | undefined {
  return EXTRA[code]?.logo;
}

/** "HNB", "HNB and Seylan Bank", "HNB, Seylan Bank and 3 more" */
export function listBanks(codes: string[], show = 2): string {
  const names = codes.map((code) => shortName(code));
  if (names.length <= 1) return names[0] ?? "";
  if (names.length <= show) return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  return `${names.slice(0, show).join(", ")} and ${names.length - show} more`;
}
