import { Suspense } from "react";
import type { Metadata } from "next";
import type { RowDataPacket } from "mysql2/promise";
import { connection } from "next/server";
import { PageHeader, Section, Skeleton, Table } from "@/components/app-ui";
import { requireUser } from "@/lib/auth";
import { db, dbStatus } from "@/lib/db";

export const metadata: Metadata = { title: "System" };

export default function Page() {
  return (
    <div className="space-y-4">
      <PageHeader title="System" />
      <Suspense fallback={<Skeleton />}>
        <SystemInfo />
      </Suspense>
    </div>
  );
}

async function SystemInfo() {
  const me = await requireUser();
  if (me.role !== "admin") return <p className="text-sm text-muted-foreground">Only admins can see this page.</p>;
  await connection();
  const s = await dbStatus();
  if (!s.ok) return <p className="text-sm text-destructive">Database not reachable: {s.error}</p>;
  const [issues] = await db().query<RowDataPacket[]>(
    `SELECT fm_table, issue, COUNT(*) n FROM legacy_import_issue
      GROUP BY fm_table, issue ORDER BY n DESC LIMIT 60`);
  const [[{ total }]] = await db().query<RowDataPacket[]>("SELECT COUNT(*) total FROM legacy_import_issue");
  return (
    <>
      <Section title="Server">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
          <dt className="text-muted-foreground">MySQL</dt><dd>{s.version}</dd>
          <dt className="text-muted-foreground">Database updates</dt><dd className="code">{s.migrations.join(", ")}</dd>
          {Object.entries(s.records).map(([k, v]) => (
            <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="tabular-nums">{v.toLocaleString("en")}</dd></div>
          ))}
        </dl>
      </Section>
      <Section title="FileMaker import: values to review" aside={`${Number(total).toLocaleString("en")} in total`}>
        <p className="mb-3 text-sm text-muted-foreground">
          Values the import could not place cleanly. The full list, with every record and original value, is in <span className="code">review/import-issues.csv</span> on the import PC.
        </p>
        <Table rows={issues} rowKey={(r) => `${r.fm_table}|${r.issue}`} columns={[
          { label: "Table", cell: (r) => String(r.fm_table), sortValue: (r) => String(r.fm_table) },
          { label: "Issue", cell: (r) => String(r.issue), sortValue: (r) => String(r.issue) },
          { label: "Count", cell: (r) => Number(r.n).toLocaleString("en"), sortValue: (r) => Number(r.n), className: "text-right tabular-nums" },
        ]} />
      </Section>
    </>
  );
}
