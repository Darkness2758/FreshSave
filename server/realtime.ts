import type { Response } from "express";

type EventPayload = {
  type: "LISTING_UPDATED" | "ORDER_UPDATED" | "SHOP_UPDATED";
  timestamp: string;
  entityId?: string;
};

const clients = new Set<Response>();

export function addSseClient(res: Response) {
  clients.add(res);
  res.on("close", () => {
    clients.delete(res);
  });
}

export function broadcastEvent(type: EventPayload["type"], entityId?: string) {
  const payload: EventPayload = {
    type,
    timestamp: new Date().toISOString(),
    entityId
  };
  const frame = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    try {
      res.write(frame);
    } catch {
      clients.delete(res);
    }
  }
}
