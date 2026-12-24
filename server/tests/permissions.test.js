import test from "node:test";
import assert from "node:assert/strict";
import {
  canReadPrivateMedia,
  canAccessConversation,
} from "../src/services/permissions.js";

test("[001-AC2] owner and accepted follower can read private media", () => {
  assert.equal(
    canReadPrivateMedia({
      ownerId: "a",
      viewerId: "a",
      visibility: "PRIVATE",
      acceptedFollower: false,
    }),
    true,
  );
  assert.equal(
    canReadPrivateMedia({
      ownerId: "a",
      viewerId: "b",
      visibility: "PRIVATE",
      acceptedFollower: true,
    }),
    true,
  );
});

test("[001-AC3] strangers cannot read private media or conversations", () => {
  assert.equal(
    canReadPrivateMedia({
      ownerId: "a",
      viewerId: "b",
      visibility: "PRIVATE",
      acceptedFollower: false,
    }),
    false,
  );
  assert.equal(
    canAccessConversation({ participantIds: ["a", "b"], viewerId: "c" }),
    false,
  );
});
