
const { PrismaClient, Role, UserStatus } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  const name = process.env.SUPER_ADMIN_NAME?.trim();
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD;

  // Validate environment configuration.
  if (!name || !email || !password) {
    throw new Error(
      "SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be configured."
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Invalid Super Admin email address.");
  }

  if (password.length < 12) {
    throw new Error(
      "Super Admin password must contain at least 12 characters."
    );
  }

  // Check whether this email already exists.
  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      role: true,
      status: true,
      isDeleted: true,
    },
  });

  if (existingUser) {
    if (
      existingUser.role !== Role.SUPER_ADMIN ||
      existingUser.isDeleted ||
      existingUser.status !== UserStatus.ACTIVE
    ) {
      throw new Error(
        "The configured Super Admin email already belongs to another or inactive account. Resolve this manually."
      );
    }

    console.log("Super Admin already exists. No changes made.");
    return;
  }

  // Hash the password.
  const hashedPassword = await bcrypt.hash(password, 12);

  // Create Super Admin without an NGO.
  const superAdmin = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role: Role.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
      ngoId: null,
      isDeleted: false,
      isRegisteredAccount: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  console.log("Initial Super Admin created successfully:", {
    id: superAdmin.id,
    email: superAdmin.email,
    role: superAdmin.role,
  });
}

main()
  .catch((error) => {
    console.error("SUPER ADMIN BOOTSTRAP FAILED:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
