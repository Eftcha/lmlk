import Link from "next/link";
import { TextSearch } from "lucide-react";
import { A, Badge, Section, sortText, Table, type Column } from "@/components/app-ui";
import { mentionsOf, type Mention, type MentionTarget } from "@/lib/mentions";

/**
 * A search for a record number on a list page: first the record itself (one row, or several when the number
 * exists in several seasons or was used twice), then every record whose text mentions it.
 */
export async function SearchSplit<T>({ found, columns, rowKey, plainHref }: {
  found: { title: string; rows: T[]; targets: MentionTarget[] };
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** The same search as plain text (every record containing the characters). */
  plainHref: string;
}) {
  const mentions = await mentionsOf(found.targets);
  const several = found.targets.length > 1;
  const mentionCols: Column<Mention>[] = [
    { label: "Type", sortValue: (m) => m.kind, cell: (m) => <Badge>{m.kind}</Badge>, className: "w-24" },
    { label: "Record", sortValue: (m) => m.label, cell: (m) => <A href={m.href}>{m.label}</A> },
    ...(several ? [{ label: "Mentions", sortValue: (m: Mention) => m.target, cell: (m: Mention) => <span className="code">{m.target}</span> }] : []),
    { label: "Field", sortValue: (m) => sortText(m.field), cell: (m) => <span className="text-muted-foreground">{m.field}</span> },
    { label: "Text", cell: (m) => (
      <span className="block max-w-xl whitespace-normal text-muted-foreground">
        {m.before}<mark className="rounded bg-accent px-0.5 font-medium text-accent-foreground">{m.match}</mark>{m.after}
      </span>
    ) },
  ];
  return (
    <div className="space-y-5">
      <Section title={found.title} aside={found.rows.length > 1 ? `${found.rows.length} records with this number` : undefined}>
        <Table rows={found.rows} columns={columns} rowKey={rowKey} />
      </Section>
      <Section title="Mentioned in" aside={mentions.length ? `${mentions.length}${mentions.length >= 300 ? "+" : ""}` : undefined}>
        {mentions.length ? (
          <Table rows={mentions} columns={mentionCols} rowKey={(m) => `${m.href}|${m.field}`} />
        ) : (
          <p className="text-sm text-muted-foreground">No other record mentions {several ? "these records" : "it"} in its text.</p>
        )}
      </Section>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <TextSearch className="size-3.5" />
        Looking for something else?{" "}
        <Link href={plainHref} className="text-primary hover:underline">Search every text for these characters instead</Link>
      </p>
    </div>
  );
}
