// Finds locus / feature / basket / object references inside free text (docs/schema-design.md §5).
// TypeScript port of db/refparse_proto.py; the same rules build strat_relation in db/import_fm.py.

export type RefTarget =
  | { kind: "locus" | "feature"; season: number | null; area: string | null; no: number }
  | { kind: "basket"; no: string }
  | { kind: "object"; no: string };

export type FoundRef = { start: number; end: number; target: RefTarget; uncertain: boolean };
export type RefContext = { season: number | null; area: string | null };

function seasonOf(v: string | undefined): number | null {
  if (!v) return null;
  const m = v.match(/^(?:20)?(\d{2})$/);
  return m ? Number(m[1]) : null;
}

// Most specific first; a span claimed by an earlier pattern is not matched again.
const PATTERNS: { name: string; rx: RegExp }[] = [
  { name: "full", rx: /\bAZK\s*\/\s*(?<season>\d{1,4})\s*\/\s*(?<area>[A-Z]\d{0,2})\s*\/\s*(?<kind>[LF])\s*\.?\s*(?<no>\d{1,3})\b/gi },
  { name: "season_area", rx: /(?<![\d/])(?<season>\d{2})\s*\/\s*(?<area>[A-Z]\d{0,2})\s*\/\s*(?<kind>[LF])\s*\.?\s*(?<no>\d{1,3})\b/gi },
  { name: "area", rx: /\b(?<area>[A-Z]\d{1,2})\s*\/\s*(?<kind>[LF])\s*\.?\s*(?<no>\d{1,3})\b/g },
  { name: "season", rx: /\b(?<season>\d{2})\s*\/\s*(?<kind>[LF])\s*\.?\s*(?<no>\d{1,3})\b/gi },
  { name: "object", rx: /(?<![\d./])(?<basket>\d{5})\s*\/\s*(?<serial>\d{1,3})(?![\d./])/g },
  { name: "prefixed", rx: /(?<![A-Za-z\d/])(?<kind>L|F|Locus|Loc\.|Feature|Feat\.)\s*\.?\s*-?\s*(?<no>\d{1,3})(?![\d.]\d)/gi },
  { name: "basket", rx: /(?<![\d./,])(?:(?:B|Basket|Bsk)\s*\.?\s*#?\s*)?(?<basket>\d{5}(?:\.\d{1,2})?)(?![\d]|[.,/]\d)/gi },
];
// In stratigraphic fields bare numbers are references too: "104, 109", "118?", "12/118".
const BARE = /(?<![\d./A-Za-z])(?:(?<season>\d{2})\s*\/\s*)?(?<no>\d{1,3})(?![\d.]\d)/g;

export function findRefs(text: string, ctx: RefContext, bareNumbers = false): FoundRef[] {
  const taken = new Array<boolean>(text.length).fill(false);
  const out: FoundRef[] = [];
  const claim = (start: number, end: number, target: RefTarget) => {
    for (let i = start; i < end; i++) if (taken[i]) return;
    for (let i = start; i < end; i++) taken[i] = true;
    const uncertain = text[end] === "?";
    out.push({ start, end: end + (uncertain ? 1 : 0), target, uncertain });
  };
  for (const { name, rx } of PATTERNS) {
    for (const m of text.matchAll(rx)) {
      const g = m.groups ?? {};
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (name === "object") {
        claim(start, end, { kind: "object", no: `${g.basket}/${Number(g.serial)}` });
      } else if (name === "basket") {
        claim(start, end, { kind: "basket", no: g.basket });
      } else {
        const kind = g.kind[0].toUpperCase() === "L" ? "locus" : "feature";
        if (kind === "feature" && g.no.length < 3) continue; // grid square F2, E4/F4
        claim(start, end, {
          kind,
          season: g.season ? seasonOf(g.season) : ctx.season,
          area: (g.area ?? ctx.area)?.toUpperCase() ?? null,
          no: Number(g.no),
        });
      }
    }
  }
  if (bareNumbers) {
    for (const m of text.matchAll(BARE)) {
      const no = Number(m.groups!.no);
      if (!no) continue;
      const start = m.index ?? 0;
      claim(start, start + m[0].length, {
        kind: no < 500 ? "locus" : "feature",
        season: m.groups!.season ? Number(m.groups!.season) : ctx.season,
        area: ctx.area,
        no,
      });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}
