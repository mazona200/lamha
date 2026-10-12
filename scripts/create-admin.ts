// Creates (or resets) a Dblshot team login and prints a one-time password.
// Usage: npm run create-admin -- you@dblshot.co "Your Name"
import { eq } from "drizzle-orm";
import { hashPassword, randomPassword } from "../src/lib/crypto";
import { getDb, users } from "../src/lib/db";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const name = process.argv[3]?.trim() || email;
  if (!email) throw new Error('Usage: npm run create-admin -- you@dblshot.co "Your Name"');
  const password = randomPassword();
  const passwordHash = await hashPassword(password);
  const db = getDb();
  const [existing] = await db.select().from(users).where(eq(users.email, email));
  if (existing) await db.update(users).set({ passwordHash, role: "admin", clientId: null }).where(eq(users.id, existing.id));
  else await db.insert(users).values({ email, name: name!, role: "admin", passwordHash });
  console.log(`\nLogin: ${email}\nPassword: ${password}\n\nSign in, then change it under Account.`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e.message);
    process.exit(1);
  },
);
