import { useEffect, useRef } from "react";
import { getApiBase } from "./api";

export interface RealtimeMessage {
  type: "CONNECTED" | "LISTING_UPDATED" | "ORDER_UPDATED" | "SHOP_UPDATED";
  timestamp: string;
  entityId?: string;
}

export function useRealtime(onEvent: (event: RealtimeMessage) => void) {
  const handlerRef = useRef(onEvent);
  handlerRef.current = onEvent;

  useEffect(() => {
    const source = new EventSource(`${getApiBase()}/api/events`);
    source.onmessage = (e) => {
      try {
        const parsed = JSON.parse(e.data) as RealtimeMessage;
        if (parsed.type !== "CONNECTED") {
          handlerRef.current(parsed);
        }
      } catch {
        return;
      }
    };
    return () => {
      source.close();
    };
  }, []);
}
