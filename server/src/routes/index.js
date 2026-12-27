import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { keepAdminOut } from "../middleware/admin.js";
import { readJson } from "../middleware/readJson.js";
import { accountRoutes } from "./account.routes.js";
import { adminRoutes } from "./admin.routes.js";
import { audioRoutes } from "./audio.routes.js";
import { authRoutes } from "./auth.routes.js";
import { businessRoutes, insightsRoutes } from "./business.routes.js";
import { closeFriendsRoutes } from "./closeFriends.routes.js";
import { collectionRoutes } from "./collection.routes.js";
import { commentRoutes } from "./comment.routes.js";
import { conversationRoutes } from "./conversation.routes.js";
import { draftRoutes } from "./draft.routes.js";
import { placeRoutes } from "./place.routes.js";
import {
  exploreRoutes,
  favoriteRoutes,
  hiddenWordRoutes,
  recommendationRoutes,
} from "./explore.routes.js";
import { feedRoutes } from "./feed.routes.js";
import { followRoutes } from "./follow.routes.js";
import { hiddenPostRoutes } from "./hiddenPost.routes.js";
import { groupRoutes } from "./group.routes.js";
import { adRoutes } from "./ad.routes.js";
import { channelRoutes } from "./channel.routes.js";
import { peopleListRoutes } from "./peopleList.routes.js";
import { highlightRoutes } from "./highlight.routes.js";
import { instantRoutes } from "./instant.routes.js";
import { likeRoutes } from "./like.routes.js";
import { liveRoutes } from "./live.routes.js";
import { mediaRoutes } from "./media.routes.js";
import { messageRoutes } from "./message.routes.js";
import { noteRoutes } from "./note.routes.js";
import { notificationRoutes } from "./notification.routes.js";
import { postRoutes } from "./post.routes.js";
import { profileRoutes } from "./profile.routes.js";
import { reelRoutes } from "./reel.routes.js";
import { reportRoutes } from "./report.routes.js";
import { repostRoutes } from "./repost.routes.js";
import { saveRoutes } from "./save.routes.js";
import { scheduledRoutes } from "./scheduled.routes.js";
import { searchRoutes } from "./search.routes.js";
import { shareRoutes } from "./share.routes.js";
import { securityRoutes } from "./security.routes.js";
import { settingsRoutes } from "./settings.routes.js";
import { storyRoutes } from "./story.routes.js";
import { uploadRoutes } from "./upload.routes.js";

// Ҳамаи route-ҳо. Ҳар қисми нав файли худро дорад ва ин ҷо як сатр илова мекунад.
export const apiRoutes = Router();

// Route-и бе вуруд (масалан сабти ном) бояд болои ин сатр истад. Ҳама чизи поён сессия мехоҳад.
apiRoutes.use("/auth", authRoutes);
apiRoutes.use(requireAuth);
apiRoutes.use(keepAdminOut);

apiRoutes.use("/uploads", uploadRoutes);
apiRoutes.use("/live", liveRoutes);
apiRoutes.use(readJson);

apiRoutes.use("/admin", adminRoutes);
apiRoutes.use("/accounts", accountRoutes);
apiRoutes.use("/profiles", profileRoutes);
apiRoutes.use("/follows", followRoutes);
apiRoutes.use("/posts", postRoutes);
apiRoutes.use("/feed", feedRoutes);
apiRoutes.use("/explore", exploreRoutes);
apiRoutes.use("/recommendations", recommendationRoutes);
apiRoutes.use("/favorites", favoriteRoutes);
apiRoutes.use("/hidden-words", hiddenWordRoutes);
apiRoutes.use("/stories", storyRoutes);
apiRoutes.use("/highlights", highlightRoutes);
apiRoutes.use("/close-friends", closeFriendsRoutes);
apiRoutes.use("/reels", reelRoutes);
apiRoutes.use("/audio", audioRoutes);
apiRoutes.use("/business", businessRoutes);
apiRoutes.use("/insights", insightsRoutes);
apiRoutes.use("/likes", likeRoutes);
apiRoutes.use("/comments", commentRoutes);
apiRoutes.use("/saves", saveRoutes);
apiRoutes.use("/collections", collectionRoutes);
apiRoutes.use("/reposts", repostRoutes);
apiRoutes.use("/reports", reportRoutes);
apiRoutes.use("/hidden-posts", hiddenPostRoutes);
apiRoutes.use("/notifications", notificationRoutes);
apiRoutes.use("/notes", noteRoutes);
apiRoutes.use("/search", searchRoutes);
apiRoutes.use("/drafts", draftRoutes);
apiRoutes.use("/places", placeRoutes);
apiRoutes.use("/media", mediaRoutes);
apiRoutes.use("/conversations", conversationRoutes);
apiRoutes.use("/groups", groupRoutes);
apiRoutes.use("/channels", channelRoutes);
apiRoutes.use("/people-lists", peopleListRoutes);
apiRoutes.use("/messages", messageRoutes);
apiRoutes.use("/ads", adRoutes);
apiRoutes.use("/scheduled", scheduledRoutes);
apiRoutes.use("/instants", instantRoutes);
apiRoutes.use("/shares", shareRoutes);
apiRoutes.use("/settings", settingsRoutes);
apiRoutes.use("/security", securityRoutes);
