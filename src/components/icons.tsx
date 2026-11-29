import { createLucideIcon } from "lucide-react";

/**
 * Excavation bucket (a gufa, with its handle), for Baskets. Drawn on Lucide's 24-px grid with its stroke,
 * so it sits with the other menu icons. Lucide itself only has a paint bucket.
 */
export const Bucket = createLucideIcon("excavation-bucket", [
  ["path", { d: "M4.5 8a7.5 5.5 0 0 1 15 0", key: "handle" }],
  ["ellipse", { cx: "12", cy: "8", rx: "8.5", ry: "2.2", key: "rim" }],
  ["path", { d: "M3.5 8 5.8 19.2c.2 1 2.9 1.8 6.2 1.8s6-.8 6.2-1.8L20.5 8", key: "body" }],
  ["path", { d: "M5 13.5c1.6.8 4.2 1.3 7 1.3s5.4-.5 7-1.3", key: "band" }],
]);
