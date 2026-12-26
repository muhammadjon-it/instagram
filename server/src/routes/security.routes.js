import { Router } from "express";
import {
  askDeletion,
  changePassword,
  confirmDeletion,
  confirmEmail,
  confirmTwoFactor,
  deactivate,
  disableTwoFactor,
  getSecurity,
  getSessions,
  removeSession,
  renewBackupCodes,
  resendEmail,
  resendTwoFactor,
  startEmail,
  startTwoFactor,
} from "../controllers/security.controller.js";
import { handle } from "../middleware/handle.js";

export const securityRoutes = Router();

// idempotent: false — ҷавоби ин ҷо метавонад рамз ё калид бошад, он набояд ба IdempotencyRecord навишта шавад.
const once = (controller) => handle(controller, { idempotent: false });

securityRoutes.get("/", once(getSecurity));
securityRoutes.post("/password", once(changePassword));
securityRoutes.post("/email", once(startEmail));
securityRoutes.post("/email/resend", once(resendEmail));
securityRoutes.post("/email/confirm", once(confirmEmail));
securityRoutes.post("/two-factor", once(startTwoFactor));
securityRoutes.post("/two-factor/resend", once(resendTwoFactor));
securityRoutes.post("/two-factor/confirm", once(confirmTwoFactor));
securityRoutes.post("/two-factor/disable", once(disableTwoFactor));
securityRoutes.post("/two-factor/backup-codes", once(renewBackupCodes));
securityRoutes.get("/sessions", once(getSessions));
securityRoutes.delete("/sessions/:id", once(removeSession));
securityRoutes.post("/deactivate", once(deactivate));
securityRoutes.post("/delete", once(askDeletion));
securityRoutes.post("/delete/confirm", once(confirmDeletion));
