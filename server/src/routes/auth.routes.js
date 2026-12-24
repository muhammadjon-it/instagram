import { Router } from "express";
import {
  login,
  logout,
  me,
  resendCode,
  signup,
  verifyCode,
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { handle } from "../middleware/handle.js";
import { readJson } from "../middleware/readJson.js";

// Ин route-ҳо бе вуруд кор мекунанд, ғайр аз /me.
export const authRoutes = Router();

authRoutes.use(readJson);
authRoutes.post("/signup", handle(signup));
authRoutes.post("/signup/resend", handle(resendCode));
authRoutes.post("/signup/verify", handle(verifyCode));
authRoutes.post("/login", handle(login));
authRoutes.post("/logout", handle(logout));
authRoutes.get("/me", requireAuth, handle(me));
