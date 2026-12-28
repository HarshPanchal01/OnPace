import { execFileSync } from "node:child_process";

/**
 * Runs new migrations on the live database, after noting how to go back.
 * With --check, it only shows what would run and changes nothing.
 *
 * Any failure ends the script with an error, which stops a release before the app is deployed.
 */

const DATABASE = "onpace"; // The same name as in cloudflare.config.ts.
const checkOnly = process.argv.includes("--check");

/** Runs a cf command that only reads, and returns its JSON answer. */
function read(...args) {
  const answer = execFileSync("npx", ["cf", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    env: { ...process.env, DO_NOT_TRACK: "1" },
  });
  return JSON.parse(answer);
}

// Searching by name also finds longer names, so look for the exact one.
const databases = read("d1", "list", "--name", DATABASE, "--fields", "uuid,name");
const id = databases.find(({ name }) => name === DATABASE)?.uuid;
if (!id) {
  console.error(`There is no live database called "${DATABASE}". Create it first, so that you choose where it is kept.`);
  process.exit(1);
}
// Hides the ID in GitHub's logs, which anyone can read once the repo is public.
if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${id}`);

const waiting = read("d1", "migrations", "list", id);
if (waiting.length === 0) {
  console.log("The live database is up to date.");
  process.exit(0);
}
console.log("Migrations to run:", waiting);

const { bookmark } = read("d1", "time-travel", "get-bookmark", id);
if (!bookmark) throw new Error("Cloudflare gave no restore point, so nothing was changed");
console.log(`Restore point, kept for 7 days: ${bookmark}`);

if (!checkOnly) {
  execFileSync("npx", ["cf", "d1", "migrations", "apply", id], {
    stdio: "inherit",
    env: { ...process.env, DO_NOT_TRACK: "1" },
  });
}
