// Field definitions for each record type: drive the detail screens, the edit forms and
// the server-side validation of edits. Columns and sizes follow db/migrations/0001_initial.sql.

export type FieldType = "text" | "textarea" | "decimal" | "int" | "date" | "bool" | "status";

export type FieldDef = {
  col: string;
  label: string;
  type: FieldType;
  section: string;
  max?: number; // VARCHAR size
  suggest?: boolean; // offer values already used (like a FileMaker value list)
  refs?: boolean; // turn references in the text into links
  bare?: boolean; // bare numbers are locus/feature references (stratigraphy fields)
  readOnly?: boolean;
  wide?: boolean;
  /** Taken off every screen at the team's request; the data stays in the database. */
  hidden?: boolean;
  /** Not offered for new entries; shown only on records that already have a value. */
  retired?: boolean;
};

export type EntityKey = "locus" | "feature" | "basket" | "object" | "pottery_type" | "archaeobotany";

export type EntityDef = { key: EntityKey; table: string; label: string; fields: FieldDef[] };

const f = (col: string, label: string, type: FieldType, section: string, opts: Partial<FieldDef> = {}): FieldDef => ({
  col, label, type, section, ...opts,
});

export const ENTITIES: Record<EntityKey, EntityDef> = {
  locus: {
    key: "locus", table: "locus", label: "Locus",
    fields: [
      f("square", "Square", "text", "Identification", { max: 40 }),
      f("locus_type", "Type", "text", "Identification", { max: 80, suggest: true }),
      f("status", "Status", "status", "Identification", { max: 20 }),
      f("activity", "Activity", "text", "Identification", { max: 20, suggest: true }),
      f("unit", "Unit", "text", "Identification", { max: 120, suggest: true }),
      f("complex", "Complex", "text", "Identification", { max: 120, suggest: true }),
      f("context", "Context", "text", "Identification", { max: 190, suggest: true, refs: true, hidden: true }),
      f("quality", "Quality", "text", "Identification", { max: 40, suggest: true }),
      f("short_description", "Short description", "text", "Description", { max: 500, wide: true }),
      f("description", "Description", "textarea", "Description", { refs: true, wide: true }),
      f("soil_type", "Soil type", "textarea", "Description", { refs: true, wide: true }),
      f("inclusions", "Inclusions", "text", "Description", { max: 120, suggest: true }),
      f("process_of_excavation", "Process of excavation", "textarea", "Description", { refs: true, wide: true }),
      f("border_north", "North", "text", "Borders", { max: 190, refs: true, bare: true }),
      f("border_east", "East", "text", "Borders", { max: 190, refs: true, bare: true }),
      f("border_south", "South", "text", "Borders", { max: 190, refs: true, bare: true }),
      f("border_west", "West", "text", "Borders", { max: 190, refs: true, bare: true }),
      f("date_open", "Date open", "date", "Levels and dates"),
      f("date_close", "Date close", "date", "Levels and dates"),
      f("opening_level", "Opening level", "decimal", "Levels and dates"),
      f("closing_level", "Closing level", "decimal", "Levels and dates"),
      f("levels_raw", "Levels as written", "text", "Levels and dates", { max: 190, hidden: true }),
      f("period", "Period", "text", "Phasing", { max: 120, suggest: true }),
      f("stratum", "Stratum", "text", "Phasing", { max: 40 }),
      f("phase", "Phase", "text", "Phasing", { max: 120, suggest: true }),
      f("original_phase", "Original phase", "text", "Phasing", { readOnly: true }),
      f("contemporary", "Contemporary", "text", "Phasing", { max: 190, refs: true, bare: true }),
      f("relevant_for_report", "Relevant for report", "bool", "Phasing", { hidden: true }),
      // "Finds and report" (FileMaker): not needed for now (team, 2026-12-02); the data stays in the database.
      f("has_pottery", "Pottery", "bool", "Finds and report", { hidden: true }),
      f("has_faunal", "Faunal", "bool", "Finds and report", { hidden: true }),
      f("other_finds", "Other finds", "text", "Finds and report", { max: 500, hidden: true }),
      f("objects_report", "Objects report", "textarea", "Finds and report", { refs: true, wide: true, hidden: true }),
      f("context_report", "Context report", "textarea", "Finds and report", { refs: true, wide: true, hidden: true }),
      f("comment_for_editing", "Comment for editing", "textarea", "Finds and report", { wide: true, hidden: true }),
    ],
  },
  feature: {
    key: "feature", table: "feature", label: "Feature",
    fields: [
      f("square", "Square", "text", "Identification", { max: 40 }),
      f("feature_type", "Type", "text", "Identification", { max: 80, suggest: true }),
      f("status", "Status", "text", "Identification", { max: 20, suggest: true }),
      f("unit", "Unit", "text", "Identification", { max: 120, suggest: true }),
      f("complex", "Complex", "text", "Identification", { max: 120, suggest: true, refs: true }),
      f("open_date", "Open date", "date", "Identification"),
      f("short_description", "Short description", "text", "Description", { max: 500, wide: true, refs: true }),
      f("description", "Description", "textarea", "Description", { refs: true, wide: true }),
      f("building_technique", "Building technique", "text", "Construction", { max: 190, suggest: true }),
      f("material", "Material", "text", "Construction", { max: 120, suggest: true }),
      f("binding", "Binding", "text", "Construction", { max: 120, suggest: true }),
      f("foundations", "Foundations", "text", "Construction", { max: 190 }),
      f("delineation", "Delineation", "text", "Construction", { max: 190, suggest: true }),
      f("course_min", "Courses (min)", "text", "Construction", { max: 40 }),
      f("course_max", "Courses (max)", "text", "Construction", { max: 40 }),
      f("stone_size", "Stone size", "text", "Construction", { max: 80 }),
      f("stone_height", "Stone height", "text", "Construction", { max: 80 }),
      f("floor_type", "Type of floor", "text", "Construction", { max: 40, suggest: true }),
      f("pit_type", "Type of pit", "text", "Construction", { max: 40, suggest: true }),
      f("length", "Length", "text", "Dimensions", { max: 80 }),
      f("width", "Width", "text", "Dimensions", { max: 80 }),
      f("depth", "Depth", "text", "Dimensions", { max: 80 }),
      f("diameter", "Diameter", "text", "Dimensions", { max: 80 }),
      f("period", "Period", "text", "Phasing", { max: 120, suggest: true }),
      f("stratum", "Stratum", "text", "Phasing", { max: 40 }),
      f("phase", "Phase", "text", "Phasing", { max: 120, suggest: true }),
      f("construction_phase", "Construction phase", "text", "Phasing", { max: 120, suggest: true }),
      f("original_phase", "Original phase", "text", "Phasing", { readOnly: true }),
      f("final_feature", "Final feature", "text", "Phasing", { max: 190, refs: true }),
      f("relevant_for_report", "Relevant for report", "bool", "Phasing"),
    ],
  },
  basket: {
    key: "basket", table: "basket", label: "Basket",
    fields: [
      f("basket_date", "Date", "date", "Basket"),
      f("square", "Square", "text", "Basket", { max: 40 }),
      f("content", "Content", "text", "Basket", { max: 80, suggest: true }),
      f("status", "Status", "status", "Basket", { max: 20 }),
      f("general_quantity", "General quantity", "int", "Basket"),
      // Levels and coordinates are on the basket's Levels tab (table basket_level, migration 0005); these columns
      // keep the highest / lowest level for the lists and are not edited directly.
      f("from_level", "From level", "decimal", "Levels and position", { hidden: true }),
      f("to_level", "Level", "decimal", "Levels and position", { hidden: true }),
      f("easting", "Easting (ITM)", "decimal", "Levels and position", { hidden: true }),
      f("northing", "Northing (ITM)", "decimal", "Levels and position", { hidden: true }),
      f("comment", "Comment", "textarea", "Comment", { refs: true, wide: true }),
    ],
  },
  object: {
    key: "object", table: "find_object", label: "Object",
    fields: [
      f("object_name", "Object", "text", "Object", { max: 120, suggest: true }),
      f("type_text", "Type (not in typology)", "text", "Object", { max: 80 }),
      f("material", "Material", "text", "Object", { max: 80, suggest: true }),
      f("material_desc", "Material description", "textarea", "Object", { wide: true }),
      f("description", "Description", "textarea", "Object", { refs: true, wide: true }),
      f("period", "Period", "text", "Context", { max: 80, suggest: true }),
      f("stratum", "Stratum", "text", "Context", { max: 40 }),
      f("level", "Level", "decimal", "Context"),
      f("level_raw", "Level as written", "text", "Context", { readOnly: true }),
      f("context", "Context", "text", "Context", { max: 190, suggest: true }),
      f("diameter", "Diameter", "text", "Measurements", { max: 40 }),
      f("length", "Length", "text", "Measurements", { max: 80 }),
      f("width", "Width", "text", "Measurements", { max: 40 }),
      f("weight", "Weight", "text", "Measurements", { max: 40 }),
      f("measure_unit", "Unit", "text", "Measurements", { max: 10, suggest: true }),
      f("weight_unit", "Weight unit", "text", "Measurements", { max: 10, suggest: true }),
      f("slipped", "Slipped", "bool", "Surface"),
      f("burnished", "Burnished", "text", "Surface", { max: 20, suggest: true }),
      f("storage_location", "Storage location", "text", "Status", { max: 120, suggest: true }),
      f("is_drawn", "Drawn", "bool", "Status"),
      f("is_pictured", "Pictured", "bool", "Status"),
      f("included_in_azekah_i", "Included in Azekah I", "bool", "Status"),
      f("taken_to_research", "Taken to research", "bool", "Status"),
      f("relevant_for_spatial", "Relevant for spatial plan", "bool", "Status"),
    ],
  },
  pottery_type: {
    key: "pottery_type", table: "pottery_type", label: "Pottery type",
    fields: [
      f("vessel_class", "Class", "text", "Type", { max: 40, suggest: true }),
      f("general_type", "General type", "text", "Type", { max: 20, suggest: true }),
      f("sub_type", "Sub type", "text", "Type", { max: 40 }),
      f("sub_sub_type", "Sub sub type", "text", "Type", { max: 40 }),
      f("main_feature", "Main feature", "text", "Type", { max: 120 }),
      f("period", "Period", "text", "Type", { max: 80, suggest: true }),
      f("rim", "Rim", "textarea", "Description"),
      f("body", "Body", "textarea", "Description"),
      f("base", "Base", "textarea", "Description"),
      f("handle", "Handle", "textarea", "Description"),
      f("decoration", "Decoration", "textarea", "Description"),
      f("fabric", "Fabric", "textarea", "Description"),
      f("slipped", "Slipped", "text", "Description", { max: 20, suggest: true }),
      f("burnished", "Burnished", "text", "Description", { max: 20, suggest: true }),
      f("measurements", "Measurements", "textarea", "Description"),
      f("description", "Description", "textarea", "Description", { wide: true }),
      f("references_text", "References", "textarea", "References", { wide: true }),
    ],
  },
  archaeobotany: {
    key: "archaeobotany", table: "archaeobotany_sample", label: "Archaeobotany sample",
    fields: [
      f("sample_type", "Type", "text", "Sample", { max: 40, suggest: true }),
      f("species", "Species", "text", "Sample", { max: 190 }),
      f("element", "Element", "text", "Sample", { max: 190 }),
      f("subelement", "Subelement", "text", "Sample", { max: 190 }),
      f("measurements", "Measurements", "textarea", "Sample"),
      f("c14_relevant", "C14 relevant", "bool", "C14"),
      f("c14_results", "C14 results", "text", "C14", { max: 190 }),
      f("finds_summary", "Archaeobotanical finds", "textarea", "Description", { wide: true }),
      f("description", "Description", "textarea", "Description", { wide: true }),
    ],
  },
};

/** The record's fields by section, as shown on its page (hidden fields left out). */
export function sections(def: EntityDef): [string, FieldDef[]][] {
  const out = new Map<string, FieldDef[]>();
  for (const fd of def.fields.filter((f) => !f.hidden)) out.set(fd.section, [...(out.get(fd.section) ?? []), fd]);
  return [...out.entries()];
}

/** The fields offered in a form: no hidden ones, and retired ones only where the record already has a value. */
export function formSections(def: EntityDef, values: Record<string, string> = {}, { withReadOnly = true } = {}): [string, FieldDef[]][] {
  return sections(def)
    .map(([name, fs]) => [name, fs.filter((f) => (!f.retired || !!values[f.col]) && (withReadOnly || !f.readOnly))] as [string, FieldDef[]])
    .filter(([, fs]) => fs.length > 0);
}
