// Labels for suggestions, shared by the dialog (browser) and the Suggestions page (server).

export const KINDS = ["feature", "problem", "change"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABEL: Record<Kind, string> = {
  feature: "New feature",
  problem: "Something's wrong",
  change: "Change something",
};

export const STATUSES = ["new", "planned", "done", "not_now"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = {
  new: "New",
  planned: "Planned",
  done: "Done",
  not_now: "Not now",
};

export const isKind = (v: string): v is Kind => (KINDS as readonly string[]).includes(v);
export const isStatus = (v: string): v is Status => (STATUSES as readonly string[]).includes(v);
