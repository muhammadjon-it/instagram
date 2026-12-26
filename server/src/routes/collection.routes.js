import { Router } from "express";
import {
  acceptInvite,
  addCollection,
  addToCollection,
  dismissMember,
  getCollections,
  getMembers,
  inviteMember,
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
collectionRoutes.get("/:id/members", handle(getMembers));
collectionRoutes.put("/:id/members/:accountId", handle(inviteMember));
collectionRoutes.delete("/:id/members/:accountId", handle(dismissMember));
collectionRoutes.post("/:id/accept", handle(acceptInvite));
collectionRoutes.put("/:id/posts/:postId", handle(addToCollection));
collectionRoutes.delete("/:id/posts/:postId", handle(removeFromCollection));
