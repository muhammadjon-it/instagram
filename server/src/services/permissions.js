export function canReadPrivateMedia({
  ownerId,
  viewerId,
  visibility,
  acceptedFollower,
}) {
  if (!viewerId) return false;
  if (ownerId === viewerId) return true;
  return (
    visibility === "PUBLIC" ||
    (visibility === "PRIVATE" && acceptedFollower === true)
  );
}

export function canAccessConversation({ participantIds, viewerId }) {
  return Boolean(
    viewerId &&
    Array.isArray(participantIds) &&
    participantIds.includes(viewerId),
  );
}
