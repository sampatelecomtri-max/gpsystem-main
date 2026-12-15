import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { getActiveGpProfileId, withGpScope } from "@/lib/gp-context";
import BookingsPageClient from "./BookingsPageClient";

export default async function BookingsPage() {
  const [cUser, gpProfileId] = await Promise.all([currentUser(), getActiveGpProfileId()]);
  const isAdmin = cUser?.role === "admin";

  const bookings = await db.booking.findMany({
    orderBy: { bookingDate: "desc" },
    where: withGpScope(
      {
        serviceType: "WATER_TANKER",
      },
      gpProfileId,
    ),
    select: {
      id: true,
      serviceType: true,
      bookingDate: true,
      status: true,
      amount: true,
      address: true,
      phone: true,
      receiptNumber: true,
      name: true,
      user: { select: { name: true, role: true, id: true } },
    },
  });

  return <BookingsPageClient bookings={bookings} isAdmin={isAdmin} />;
}
