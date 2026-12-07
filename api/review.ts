import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handleReview } from "../server/handler.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Use POST." });
    return;
  }
  const fwd = req.headers["x-forwarded-for"];
  const ip = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(",")[0]?.trim() || "unknown";
  const r = await handleReview(req.body, ip);
  res.status(r.status).json(r.json);
}
