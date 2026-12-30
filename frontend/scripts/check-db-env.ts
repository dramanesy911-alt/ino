// Runs before `prisma migrate deploy`: says which database setting is malformed
// and why. Never prints any part of the value (it holds the password).
import { pathToFileURL } from 'node:url';

const NAMES = ['DATABASE_URL', 'DIRECT_URL'] as const;

export function problemsWith(value: string | undefined): string[] {
  if (!value) return ['elle est vide ou absente (pour Production)'];
  const problems: string[] = [];
  const start = value.search(/postgres(ql)?:\/\//);
  if (start === -1) return ['elle ne contient pas « postgresql:// »'];
  if (start > 0) {
    problems.push(
      `il y a ${start} caractère(s) en trop AVANT « postgresql:// » (psql, guillemet, espace, nom=…)`,
    );
  }
  if (/\s/.test(value)) problems.push('elle contient un espace ou un retour à la ligne');
  if (/["'`]/.test(value)) problems.push('elle contient un guillemet ou une apostrophe');
  if (/\*\*|•|…/.test(value)) problems.push('le mot de passe est masqué (**** ou ••••)');
  if (value.indexOf('://', start + 13) !== -1) problems.push('elle semble collée deux fois');
  if (!URL.canParse(value.slice(start))) problems.push("sa forme n'est pas celle d'une adresse");
  return problems;
}

function main(): void {
  let failed = false;
  for (const name of NAMES) {
    const problems = problemsWith(process.env[name]);
    if (problems.length === 0) console.log(`[verification] ${name} : OK`);
    for (const problem of problems) {
      failed = true;
      console.error(`[verification] ${name} : ${problem}`);
    }
  }
  if (failed) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
