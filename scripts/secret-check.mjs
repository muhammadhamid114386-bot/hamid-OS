import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
const env = await readFile(".env.local", "utf8");
const secrets = env.split(/\r?\n/).flatMap((line) => {
  const match = line.match(/^([A-Z_]+)=(.*)$/);
  if (
    !match ||
    !/(KEY|TOKEN|PASSWORD|SECRET)/.test(match[1]) ||
    match[1].startsWith("NEXT_PUBLIC_")
  )
    return [];
  const value = match[2].trim().replace(/^['"]|['"]$/g, "");
  return value.length >= 14 ? [value] : [];
});
for (const file of [".hamid-founder-login.txt", ".hamid-private-access.txt"]) {
  try {
    const text = await readFile(file, "utf8");
    for (const match of text.matchAll(/^Password: (.+)$/gm))
      if (match[1].trim().length >= 14) secrets.push(match[1].trim());
  } catch {}
}
const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter(Boolean),
  found = [];
for (const file of files) {
  const bytes = await readFile(file);
  if (secrets.some((secret) => bytes.includes(Buffer.from(secret))))
    found.push(file);
}
if (found.length) {
  console.error(
    "Private credential content found in tracked files: " + found.join(", "),
  );
  process.exitCode = 1;
} else
  console.log(
    `Secret check passed: ${files.length} tracked files; no configured private credentials found.`,
  );
