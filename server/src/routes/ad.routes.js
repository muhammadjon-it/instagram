import { Router } from "express";
import {
  changeAd,
  createAd,
  getAds,
  getNextAds,
  viewAd,
} from "../controllers/ad.controller.js";
import { handle } from "../middleware/handle.js";

// Таблиғи намоишӣ бо холҳои виртуалӣ (R-230 – R-233). Пули ҳақиқӣ нест.
export const adRoutes = Router();

adRoutes.get("/", handle(getAds));
adRoutes.post("/", handle(createAd));
adRoutes.get("/next", handle(getNextAds));
adRoutes.patch("/:id", handle(changeAd));
adRoutes.post("/:id/view", handle(viewAd));
