"use server";

import { UserRole } from "@prisma/client"; // Ensure UserRole is imported
import { auth } from "@/auth";
import { db } from "./db";
import { getActiveGpProfileId } from "./gp-context";

export const currentUser = async () => {
  const session = await auth();

  return session?.user;
};

export const currentRole = async () => {
  const session = await auth();

  return session?.user?.role;
};

export const currentGpProfileId = async () => {
  return await getActiveGpProfileId();
};

export const bidagencybyid = async (id: string) => {
  const bidder = await db.bidagency.findUnique({
    where: {
      id: id,
    },
    include: {
      agencydetails: true,
    },
  });

  return bidder;
};

export async function createNotification(
  userId: string,
  message: string,
  gpProfileId?: string | null
) {
  const resolvedGpId = gpProfileId ?? (await getActiveGpProfileId());
  return await db.notification.create({
    data: {
      userId,
      message,
      ...(resolvedGpId ? { gpProfileId: resolvedGpId } : {}),
    },
  });
}

export async function createMessage(
  senderId: string,
  recipientId: string,
  content: string,
  gpProfileId?: string | null
) {
  const resolvedGpId = gpProfileId ?? (await getActiveGpProfileId());
  return await db.message.create({
    data: {
      senderId,
      recipientId,
      content,
      ...(resolvedGpId ? { gpProfileId: resolvedGpId } : {}),
    },
  });
}

export async function notifyUsers(
  actionUserId: string,
  message: string,
  gpProfileId?: string | null
) {
  const actionUser = await db.user.findUnique({
    where: { id: actionUserId },
  });

  if (!actionUser) {
    throw new Error("User not found");
  }

  const effectiveGpId = gpProfileId ?? actionUser.gpProfileId ?? null;

  const notifyRole: UserRole[] =
    actionUser.role === UserRole.admin
      ? [UserRole.staff, UserRole.user]
      : [UserRole.admin];

  const usersToNotify = await db.user.findMany({
    where: {
      role: { in: notifyRole },
      ...(effectiveGpId ? { gpProfileId: effectiveGpId } : {}),
    },
  });

  const notifications = usersToNotify.map((user) =>
    createNotification(user.id, message, effectiveGpId)
  );

  await Promise.all(notifications);

  return notifications;
}

export async function getworklenthbynitno(
  nitno: number,
  nitid: string,
  gpProfileId?: string | null
) {
  const workLength = await db.nitDetails.findFirst({
    where: {
      id: nitid,
      memoNumber: nitno,
      ...(gpProfileId ? { gpProfileId } : {}),
    },
    select: {
      WorksDetail: true,
    },
  });

  return workLength?.WorksDetail.length;
}
