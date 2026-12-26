import { appError } from "../utils/errors.js";
import { createSmsLimits } from "./limits.js";
import { SmsRejected } from "./sms.js";

// Рамзро бо SMS мефиристад ва ҳадҳоро нигоҳ медорад.
export function createSmsDelivery({ db, sms, now, address, logger }) {
  const limits = createSmsLimits({ db, now });
  // real: false — ҳисоб нест: ҷой дар ҳад гирифта мешавад, то ҷавоб ҳамон бошад, SMS намеравад.
  return async (to, text, { real = true } = {}) => {
    const place = await limits.take(to, address);
    if (!real) return;
    try {
      await sms.send({ to, text });
    } catch (error) {
      // Рақам ва матн ба log намераванд.
      logger.error("sms.failed", {
        errorName: error.name,
        errorCode: error.code,
        reason: error.reason,
      });
      // Баъди таймаут SMS шояд рафта бошад, пас он дар ҳад мемонад.
      if (error instanceof SmsRejected) await limits.giveBack(place);
      throw appError(503, "SMS_UNAVAILABLE");
    }
  };
}
