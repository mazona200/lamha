// Makes the empty workspace that a platform's app reviewers sign in to, so they
// never see real clients. The password is typed here and only its hash is saved.
//   npm run reviewer -- reviewer@agency.com
// Run it again with the same email to change the password.
import { eq } from "drizzle-orm";
import { hashPassword } from "../src/lib/crypto";
import { getDb, orgs, users } from "../src/lib/db";

const NAME = "App review";

// Reads one line from the keyboard without showing it.
function askHidden(question: string) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error("Run this in a terminal, so the password can be typed.");
  return new Promise<string>((resolve, reject) => {
    let typed = "";
    const finish = (then: () => void) => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
      then();
    };
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") return finish(() => resolve(typed));
        if (ch === "\u0003") return finish(() => reject(new Error("Stopped. Nothing was saved.")));
        if (ch === "\u007f" || ch === "\b") typed = typed.slice(0, -1);
        else if (ch >= " ") typed += ch;
      }
    };
    stdout.write(question);
    stdin.setEncoding("utf8");
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("data", onData);
  });
}

async function main() {
  const email = (process.argv[2] ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Usage: npm run reviewer -- reviewer@agency.com");

  const db = getDb();
  const [found] = await db.select({ id: users.id, org: orgs.name }).from(users).innerJoin(orgs, eq(orgs.id, users.orgId)).where(eq(users.email, email));
  if (found && found.org !== NAME) throw new Error("That email already belongs to another workspace. Pick a different one.");

  const password = await askHidden(`New password for ${email} (10 characters or more, hidden while you type): `);
  if (password.length < 10) throw new Error("Too short. Nothing was saved.");
  if ((await askHidden("Type it once more: ")) !== password) throw new Error("The two don't match. Nothing was saved.");
  const passwordHash = await hashPassword(password);

  if (found) {
    await db.update(users).set({ passwordHash }).where(eq(users.id, found.id));
    console.log(`Password changed for ${email}.`);
    return;
  }
  const [org] = await db.insert(orgs).values({ name: NAME, currency: "USD", timezone: "UTC", lang: "en" }).returning({ id: orgs.id });
  await db.insert(users).values({ orgId: org.id, email, name: "Reviewer", role: "owner", passwordHash });
  console.log(`Done. ${email} can now sign in to an empty workspace called "${NAME}".`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
