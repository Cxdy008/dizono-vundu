// Creates a user, or updates the name and password of an existing one.
// Usage: bun run user:set <email> <name>   (the password is read from the terminal)
import z from "zod";
import { db } from "@/db/client";
import { usersRepository } from "@/repositories/usersRepository";
import { authService } from "@/services/authService";

const MIN_PASSWORD_LENGTH = 12;

const [email, ...nameParts] = Bun.argv.slice(2);
const parsedEmail = z.email().safeParse(email?.trim().toLowerCase());
const name = nameParts.join(" ").trim();

if (!parsedEmail.success || !name) {
  console.error("Usage: bun run user:set <email> <name>");
  process.exit(1);
}

const setEcho = (on: boolean) => {
  if (process.stdin.isTTY) Bun.spawnSync(["stty", on ? "echo" : "-echo"], { stdin: "inherit" });
};

const readPassword = async (label: string) => {
  process.stdout.write(label);
  setEcho(false);
  try {
    for await (const line of console) return line;
    return "";
  } finally {
    setEcho(true);
    process.stdout.write("\n");
  }
};

const password = await readPassword("Password: ");
if (password.length < MIN_PASSWORD_LENGTH) {
  console.error(`Password must have at least ${MIN_PASSWORD_LENGTH} characters`);
  process.exit(1);
}
if (process.stdin.isTTY && await readPassword("Confirm password: ") !== password) {
  console.error("Passwords do not match");
  process.exit(1);
}

const [user] = await usersRepository.upsert({
  email: parsedEmail.data,
  name,
  passwordHash: await authService.hashPassword(password),
});
console.log(`Saved user ${user.email}`);
await db.$client.end();
