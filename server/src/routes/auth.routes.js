import { Router } from "express";
import {
  getAccounts,
  login,
  logout,
  me,
  resendCode,
  resendTwoFactor,
  restore,
  signup,
  switchAccount,
  twoFactor,
  verifyCode,
} from "../controllers/auth.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { handle } from "../middleware/handle.js";
import { readJson } from "../middleware/readJson.js";
import { recoveryRoutes } from "./recovery.routes.js";

// Ин route-ҳо бе вуруд кор мекунанд, ғайр аз /me ва /accounts.
export const authRoutes = Router();

authRoutes.use(readJson);
authRoutes.post("/signup", handle(signup));
authRoutes.post("/signup/resend", handle(resendCode));
authRoutes.post("/signup/verify", handle(verifyCode));
authRoutes.post("/login", handle(login));
authRoutes.post("/two-factor", handle(twoFactor));
authRoutes.post("/two-factor/resend", handle(resendTwoFactor));
authRoutes.post("/restore", handle(restore));
authRoutes.use("/recovery", recoveryRoutes);
authRoutes.get("/accounts", requireAuth, handle(getAccounts));
// Ҳуқуқро токени худи ҳисоб медиҳад, пас сессияи ҷорӣ лозим нест.
authRoutes.post("/switch", handle(switchAccount));
authRoutes.post("/logout", handle(logout));
authRoutes.get("/me", requireAuth, handle(me));
