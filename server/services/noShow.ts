import { prisma } from "../db.js";
import { broadcastEvent } from "../realtime.js";

export async function markExpiredNoShows(now: Date = new Date()): Promise<number> {
  const result = await prisma.order.updateMany({
    where: {
      status: "RESERVED",
      pickupWindowEnd: { lt: now }
    },
    data: {
      status: "NO_SHOW"
    }
  });
  if (result.count > 0) {
    broadcastEvent("ORDER_UPDATED");
  }
  return result.count;
}
