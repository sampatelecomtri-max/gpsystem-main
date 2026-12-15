/**
 * first-time-setup.js
 *
 * Bootstraps the initial Gram Panchayat profile, SuperAdmin account, and
 * first GP Admin account so you can sign in immediately on a fresh database,
 * and prints the first-time login addresses and credentials.
 *
 * Usage:
 *   node scripts/first-time-setup.js
 *
 * Optional flags:
 *   --gpname="No. 4 Kushmandi Gram Panchayat"
 *   --gpcode="KMGP"
 *   --block="Kushmandi Dev."
 *   --district="Dakshin Dinajpur"
 *   --address="PO+PS: Kushmandi, Dist-Dakshin Dinajpur"
 *   --prodhan="No 4 Kushmandi Gram Panchayat"
 *   --email="superadmin@grampanchayat.in"
 *   --password="SuperAdmin@123"
 *   --admin-email="admin@grampanchayat.in"
 *   --admin-password="Admin@1234"
 *   --base-url="http://localhost:3000"
 */

const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

// Load .env and .env.local if present
try {
  const dotenv = require("dotenv");
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  const envPath = path.resolve(process.cwd(), ".env");
  if (fs.existsSync(envPath)) dotenv.config({ path: envPath });
  if (fs.existsSync(envLocalPath)) dotenv.config({ path: envLocalPath, override: true });
} catch {
  // Ignore if dotenv is unavailable
}

const db = new PrismaClient();

function parseArgs(argv) {
  const result = {};
  for (const arg of argv) {
    if (!arg.startsWith("--")) continue;
    const eqIndex = arg.indexOf("=");
    if (eqIndex === -1) {
      result[arg.slice(2)] = "true";
    } else {
      const key = arg.slice(2, eqIndex);
      const val = arg.slice(eqIndex + 1).replace(/^["']|["']$/g, "");
      result[key] = val;
    }
  }
  return result;
}

function toSlug(input) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function ensureUser({
  email,
  password,
  name,
  role,
  mobileNumber,
  gpProfileId,
}) {
  const normalizedEmail = email.trim().toLowerCase();
  const hashedPassword = await bcrypt.hash(password, 10);

  const existing = await db.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, role: true },
  });

  if (existing) {
    const updated = await db.user.update({
      where: { id: existing.id },
      data: {
        password: hashedPassword,
        role,
        name,
        userStatus: "active",
        emailVerified: new Date(),
        ...(gpProfileId ? { gpProfileId } : {}),
      },
      select: { id: true, email: true, role: true },
    });
    return { user: updated, created: false };
  }

  const existingMobile = mobileNumber
    ? await db.user.findUnique({
        where: { mobileNumber },
        select: { id: true },
      })
    : null;

  const created = await db.user.create({
    data: {
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role,
      userStatus: "active",
      emailVerified: new Date(),
      ...(mobileNumber && !existingMobile ? { mobileNumber } : {}),
      ...(gpProfileId ? { gpProfileId } : {}),
    },
    select: { id: true, email: true, role: true },
  });

  return { user: created, created: true };
}

function deriveGpCode(name) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  return (letters.length >= 2 ? letters : "GP").slice(0, 10);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  const gpname =
    args.gpname ||
    process.env.FIRST_GP_NAME ||
    process.env.NEXT_PUBLIC_DEFAULT_GP_NAME ||
    "No. 4 Kushmandi Gram Panchayat";

  const gpcode = (
    args.gpcode ||
    process.env.FIRST_GP_CODE ||
    (args.gpname ? deriveGpCode(args.gpname) : process.env.NEXT_PUBLIC_DEFAULT_GP_CODE) ||
    "KMGP"
  )
    .trim()
    .toUpperCase();

  const blockname =
    args.block ||
    process.env.FIRST_GP_BLOCK ||
    process.env.NEXT_PUBLIC_DEFAULT_GP_BLOCK ||
    "Kushmandi Dev.";

  const district =
    args.district ||
    process.env.FIRST_GP_DISTRICT ||
    process.env.NEXT_PUBLIC_DEFAULT_GP_DISTRICT ||
    "Dakshin Dinajpur";

  const gpaddress =
    args.address ||
    process.env.FIRST_GP_ADDRESS ||
    process.env.NEXT_PUBLIC_DEFAULT_GP_ADDRESS ||
    `PO+PS: ${blockname}, Dist-${district}`;

  const nameinprodhan =
    args.prodhan ||
    process.env.FIRST_GP_PRODHAN ||
    process.env.NEXT_PUBLIC_DEFAULT_GP_PRODHAN_TITLE ||
    gpname;

  const gpnameinshort =
    gpname.replace(/gram\s*panchayat/i, "").trim() || gpname;
  const gpshortname = gpnameinshort.split(/\s+/)[0] || gpnameinshort;

  const superAdminEmail =
    args.email ||
    process.env.FIRST_SUPERADMIN_EMAIL ||
    "superadmin@grampanchayat.in";
  const superAdminPassword =
    args.password ||
    process.env.FIRST_SUPERADMIN_PASSWORD ||
    "SuperAdmin@123";

  const gpAdminEmail =
    args["admin-email"] ||
    process.env.FIRST_GP_ADMIN_EMAIL ||
    `admin.${gpcode.toLowerCase()}@grampanchayat.in`;
  const gpAdminPassword =
    args["admin-password"] ||
    process.env.FIRST_GP_ADMIN_PASSWORD ||
    "Admin@1234";

  const baseUrl = (
    args["base-url"] ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  console.log("================================================================");
  console.log("  Multi-GP Portal — First-Time Setup & Login Bootstrap");
  console.log("================================================================");

  let gpProfile = await db.gPProfile.findFirst({
    where: {
      OR: [
        { gpcode },
        { gpname: { equals: gpname, mode: "insensitive" } },
      ],
    },
  });

  if (!gpProfile) {
    gpProfile = await db.gPProfile.create({
      data: {
        gpname,
        gpcode,
        slug: toSlug(`${gpname}-${gpcode}`),
        gpnameinshort,
        gpshortname,
        blockname,
        district,
        gpaddress,
        nameinprodhan,
        state: "West Bengal",
        isActive: true,
      },
    });
    console.log(`\n[+] Created Gram Panchayat: ${gpProfile.gpname} (${gpProfile.gpcode})`);
  } else {
    console.log(`\n[=] Using existing Gram Panchayat: ${gpProfile.gpname} (${gpProfile.gpcode})`);
  }

  const superAdminRes = await ensureUser({
    email: superAdminEmail,
    password: superAdminPassword,
    name: "Super Administrator",
    role: "superadmin",
    mobileNumber: "9000000001",
    gpProfileId: gpProfile.id,
  });

  const gpAdminRes = await ensureUser({
    email: gpAdminEmail,
    password: gpAdminPassword,
    name: `${gpProfile.gpnameinshort} Admin`,
    role: "admin",
    mobileNumber: "9000000002",
    gpProfileId: gpProfile.id,
  });

  console.log(
    `[${superAdminRes.created ? "+" : "="}] SuperAdmin account ready: ${superAdminRes.user.email}`
  );
  console.log(
    `[${gpAdminRes.created ? "+" : "="}] GP Admin account ready:   ${gpAdminRes.user.email}`
  );

  console.log("\n----------------------------------------------------------------");
  console.log("  FIRST-TIME LOGIN ADDRESSES");
  console.log("----------------------------------------------------------------");
  console.log(`  SuperAdmin Login      : ${baseUrl}/auth/superadminlogin`);
  console.log(`  Citizen / Main Login  : ${baseUrl}/auth/login`);
  console.log(`  GP Admin Login        : ${baseUrl}/auth/adminlogin`);
  console.log(`  GP Staff Login        : ${baseUrl}/auth/stafflogin`);
  console.log(`  Register (with GP)    : ${baseUrl}/auth/register`);
  console.log(`  SuperAdmin Dashboard  : ${baseUrl}/superadmindashboard`);
  console.log(`  Manage Gram Panchayats: ${baseUrl}/superadmindashboard/gram-panchayats`);
  console.log("----------------------------------------------------------------");
  console.log("  FIRST-TIME CREDENTIALS");
  console.log("----------------------------------------------------------------");
  console.log(`  Gram Panchayat Name   : ${gpProfile.gpname} (${gpProfile.gpcode})`);
  console.log(`  SuperAdmin Email      : ${superAdminRes.user.email}`);
  console.log(`  SuperAdmin Password   : ${superAdminPassword}`);
  console.log(`  GP Admin Email        : ${gpAdminRes.user.email}`);
  console.log(`  GP Admin Password     : ${gpAdminPassword}`);
  console.log("----------------------------------------------------------------");
  console.log("  NOTE: Change these passwords immediately after your first login.");
  console.log("================================================================\n");
}

main()
  .catch((err) => {
    console.error("\n[!] First-time setup failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
