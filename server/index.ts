import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { handleReview } from "./handler.js";

const app = express();
app.use(express.json({ limit: "20kb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, aiConfigured: Boolean(process.env.GROQ_API_KEY) });
});

app.post("/api/review", async (req, res) => {
  const ip = req.ip ?? "unknown";
  const r = await handleReview(req.body, ip);
  res.status(r.status).json(r.json);
});

const dist = path.resolve(process.cwd(), "dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

const port = Number(process.env.PORT) || 3001;
app.listen(port, () => console.log(`BriefReady API on http://localhost:${port}`));
