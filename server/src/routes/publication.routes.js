import { Router } from "express";
import {
  getPublication,
  publish,
} from "../controllers/publication.controller.js";
import { handle } from "../middleware/handle.js";

// Пост, Story ва Reel як хел сохта ва хонда мешаванд.
export function publicationRoutes(model) {
  const router = Router();
  router.post("/", handle(publish(model), { requireKey: true }));
  router.get("/:id", handle(getPublication(model)));
  return router;
}
