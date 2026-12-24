export const createKinds = ["post", "story", "reel", "live"] as const;

export type CreateKind = (typeof createKinds)[number];
