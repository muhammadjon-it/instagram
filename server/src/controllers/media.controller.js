import { readableMedia } from "../services/media.js";

export async function readMedia({ db, storage, actorId, params }) {
  const { objectKey, mimeType } = await readableMedia(db, params.id, actorId);
  const { stream, size } = await storage.read(objectKey);
  return {
    statusCode: 200,
    stream,
    headers: {
      "content-type": mimeType,
      "content-length": size,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  };
}
