import { db } from "@/lib/db";

export const getUserEmail = async (email: string) => {
  try {
    const user = await db.user.findUnique({
      where: {
        email,
      },
    });

    return user;
  } catch {
    return null;
  }
};

export const getUserById = async (id: string | undefined) => {
  try {
    const user = await db.user.findUnique({
      where: {
        id,
      },
      include: {
        agencyDetails: true,
        gpProfile: true,
      },
    });

    return user;
  } catch {
    return null;
  }
};

export const getUserByUserRole = async (gpProfileId?: string | null) => {
  try {
    const user = await db.user.findMany({
      where: {
        role: "user",
        ...(gpProfileId ? { gpProfileId } : {}),
      },
    });
    return user;
  } catch (error) {}
};

export const getUserByCitizenRole = async (gpProfileId?: string | null) => {
  try {
    const user = await db.user.findMany({
      where: {
        role: "citizen",
        ...(gpProfileId ? { gpProfileId } : {}),
      },
    });
    return user;
  } catch (error) {}
};

// Current active prodhan (optionally scoped by GP)

export const getCurrentActiveProdhan = async (gpProfileId?: string | null) => {
  try {
    const prodhan = await db.activeProdhanDetails.findFirst({
      where: {
        status: "active",
        ...(gpProfileId ? { gpProfileId } : {}),
      },
    });

    return prodhan;
  } catch (error) {
    return null;
  }
};
