import { Router } from "express";
import {
  addCollection,
  addToCollection,
  getCollections,
  removeCollection,
  removeFromCollection,
  renameCollection,
} from "../controllers/collection.controller.js";
import { handle } from "../middleware/handle.js";

export const collectionRoutes = Router();

collectionRoutes.get("/", handle(getCollections));
collectionRoutes.post("/", handle(addCollection));
collectionRoutes.patch("/:id", handle(renameCollection));
collectionRoutes.delete("/:id", handle(removeCollection));
collectionRoutes.put("/:id/posts/:postId", handle(addToCollection));
collectionRoutes.delete("/:id/posts/:postId", handle(removeFromCollection));
