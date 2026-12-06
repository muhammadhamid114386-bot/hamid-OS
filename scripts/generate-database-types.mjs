import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
const db = new PGlite();
const quote = (value) => JSON.stringify(value);
function type(name) {
  if (name.startsWith("_")) return `${type(name.slice(1))}[]`;
  if (["int2", "int4", "int8", "float4", "float8", "numeric"].includes(name))
    return "number";
  if (name === "bool") return "boolean";
  if (["json", "jsonb"].includes(name)) return "Json";
  if (name === "void") return "undefined";
  return "string";
}
try {
  await db.exec(await readFile("scripts/database-test-bootstrap.sql", "utf8"));
  for (const file of (await readdir("supabase/migrations"))
    .filter((f) => f.endsWith(".sql"))
    .sort())
    await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
  const { rows: columns } = await db.query(
    `select table_name,column_name,udt_name,is_nullable,column_default from information_schema.columns where table_schema='public' order by table_name,ordinal_position`,
  );
  const { rows: keys } = await db.query(
    `select c.relname as table_name,k.conname as name,r.relname as target,n.nspname as target_schema,array(select a.attname from unnest(k.conkey) with ordinality x(att,ord) join pg_attribute a on a.attrelid=k.conrelid and a.attnum=x.att order by x.ord) as columns,array(select a.attname from unnest(k.confkey) with ordinality x(att,ord) join pg_attribute a on a.attrelid=k.confrelid and a.attnum=x.att order by x.ord) as referenced from pg_constraint k join pg_class c on c.oid=k.conrelid join pg_namespace s on s.oid=c.relnamespace join pg_class r on r.oid=k.confrelid join pg_namespace n on n.oid=r.relnamespace where k.contype='f' and s.nspname='public'`,
  );
  const { rows: functions } = await db.query(
    `select p.proname as name,p.proargnames as names,p.pronargdefaults as defaults,t.typname as result,array(select z.typname from unnest(p.proargtypes::oid[]) with ordinality x(oid,ord) join pg_type z on z.oid=x.oid order by x.ord) as types from pg_proc p join pg_namespace n on n.oid=p.pronamespace join pg_type t on t.oid=p.prorettype where n.nspname='public' and p.proname like 'hamid_%' order by p.proname`,
  );
  let output = `// Generated from the actual migration catalogue by scripts/generate-database-types.mjs.\n// Hosted verification/regeneration: npx supabase gen types --remote=sdpzblhoweupdcnopzrk --schema public\nexport type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];\nexport type Database = { public: { Tables: {\n`;
  for (const table of [...new Set(columns.map((c) => c.table_name))]) {
    const fields = columns.filter((c) => c.table_name === table);
    output += `${quote(table)}: { Row: {${fields.map((c) => `${quote(c.column_name)}: ${type(c.udt_name)}${c.is_nullable === "YES" ? " | null" : ""}`).join(";")}};\n`;
    for (const mode of ["Insert", "Update"])
      output += `${mode}: {${fields.map((c) => `${quote(c.column_name)}${mode === "Update" || c.column_default || c.is_nullable === "YES" ? "?" : ""}: ${type(c.udt_name)}${c.is_nullable === "YES" ? " | null" : ""}`).join(";")}};\n`;
    output += `Relationships: [${keys
      .filter((k) => k.table_name === table)
      .map(
        (k) =>
          `{ foreignKeyName: ${quote(k.name)}; columns: ${quote(k.columns)}; isOneToOne: false; referencedRelation: ${quote(k.target)}; referencedColumns: ${quote(k.referenced)} }`,
      )
      .join(",")}]; };\n`;
  }
  output += `}; Views: { [_ in never]: never }; Functions: {\n`;
  for (const f of functions)
    output += `${quote(f.name)}: { Args: { ${f.names.map((name, i) => `${quote(name)}${i >= f.names.length - f.defaults ? "?" : ""}: ${type(f.types[i])}`).join(";")} }; Returns: ${type(f.result)} };\n`;
  output += `}; Enums: { [_ in never]: never }; CompositeTypes: { [_ in never]: never } } };\n`;
  await mkdir("src/lib/supabase", { recursive: true });
  await writeFile("src/lib/supabase/database.types.ts", output);
  console.log(
    `Generated database types for ${new Set(columns.map((c) => c.table_name)).size} public tables and ${functions.length} RPC functions from real PostgreSQL metadata.`,
  );
} catch (error) {
  console.error(
    `Database generation failed: ${error.message} (${error.code ?? "unknown"}, position ${error.position ?? "unknown"})`,
  );
  process.exitCode = 1;
} finally {
  await db.close();
}
