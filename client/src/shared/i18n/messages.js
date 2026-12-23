// Матнҳои ҳар feature зери номи худаш: messages.tg.profile.title
import auth from '@/features/auth/messages.js';
import posts from '@/features/posts/messages.js';
import interactions from '@/features/interactions/messages.js';
import stories from '@/features/stories/messages.js';
import reels from '@/features/reels/messages.js';
import explore from '@/features/explore/messages.js';
import groups from '@/features/groups/messages.js';
import calls from '@/features/calls/messages.js';
import profile from '@/features/profile/messages.js';
import settings from '@/features/settings/messages.js';
import notifications from '@/features/notifications/messages.js';
import search from '@/features/search/messages.js';
import direct from '@/features/direct/messages.js';
import business from '@/features/business/messages.js';
import common from './common.js';

const parts = { common, auth, posts, interactions, stories, reels, explore, groups, calls, profile, settings, notifications, search, direct, business };

export const locales = ['tg', 'ru', 'en'];

export const messages = Object.fromEntries(
  locales.map((locale) => [locale, Object.fromEntries(Object.entries(parts).map(([name, part]) => [name, part[locale]]))]),
);
