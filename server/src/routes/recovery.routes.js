import { Router } from "express";
import {
  resendRecovery,
  resetPassword,
  startRecovery,
  verifyRecovery,
} from "../controllers/recovery.controller.js";
import { handle } from "../middleware/handle.js";

// Бе вуруд: /api/auth/recovery
export const recoveryRoutes = Router();

recoveryRoutes.post("/", handle(startRecovery));
recoveryRoutes.post("/resend", handle(resendRecovery));
recoveryRoutes.post("/verify", handle(verifyRecovery));
recoveryRoutes.post("/password", handle(resetPassword));
