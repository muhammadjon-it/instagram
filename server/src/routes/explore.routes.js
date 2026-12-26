import { Router } from "express";
import {
  addFavorite,
  addHiddenWords,
  getExplore,
  getFavorites,
  getHiddenWords,
  getPreferences,
  getSuggestions,
  removeFavorite,
  removeHiddenWord,
  resetTaste,
} from "../controllers/explore.controller.js";
import { handle } from "../middleware/handle.js";

export const exploreRoutes = Router();
exploreRoutes.get("/", handle(getExplore));

export const recommendationRoutes = Router();
recommendationRoutes.get("/accounts", handle(getSuggestions));
recommendationRoutes.get("/preferences", handle(getPreferences));
recommendationRoutes.post("/reset", handle(resetTaste));

export const favoriteRoutes = Router();
favoriteRoutes.get("/", handle(getFavorites));
favoriteRoutes.put("/:accountId", handle(addFavorite));
favoriteRoutes.delete("/:accountId", handle(removeFavorite));

export const hiddenWordRoutes = Router();
hiddenWordRoutes.get("/", handle(getHiddenWords));
hiddenWordRoutes.post("/", handle(addHiddenWords));
hiddenWordRoutes.delete("/:id", handle(removeHiddenWord));
