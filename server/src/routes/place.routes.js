import { Router } from "express";
import { listPlaces, listPlacePosts } from "../controllers/place.controller.js";
import { handle } from "../middleware/handle.js";

export const placeRoutes = Router();

placeRoutes.get("/", handle(listPlaces));
placeRoutes.get("/posts", handle(listPlacePosts));
