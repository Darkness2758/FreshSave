import express from "express";
import cors from "cors";
import path from "path";
import { env } from "./env.js";
import authRoutes from "./routes/auth.js";
import listingsRoutes from "./routes/listings.js";
import ordersRoutes from "./routes/orders.js";
import shopRoutes from "./routes/shop.js";
import adminRoutes from "./routes/admin.js";
import { addSseClient } from "./realtime.js";
import { markExpiredNoShows } from "./services/noShow.js";

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api/events", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();
  res.write(`data: ${JSON.stringify({ type: "CONNECTED", timestamp: new Date().toISOString() })}\n\n`);
  addSseClient(res);
  const keepAlive = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      clearInterval(keepAlive);
    }
  }, 25000);
  req.on("close", () => clearInterval(keepAlive));
});

app.use("/api/auth", authRoutes);
app.use("/api/listings", listingsRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/shop", shopRoutes);
app.use("/api/admin", adminRoutes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(400).json({ error: err.message || "Unexpected request error" });
});

const distClient = path.resolve(process.cwd(), "dist");
app.use(express.static(distClient));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) {
    next();
    return;
  }
  res.sendFile(path.join(distClient, "index.html"));
});

setInterval(() => {
  markExpiredNoShows().catch((err) => console.error(err));
}, 60 * 1000);

app.listen(env.port, () => {
  console.log(`FreshSave API running on http://localhost:${env.port}`);
  markExpiredNoShows().catch((err) => console.error(err));
});
