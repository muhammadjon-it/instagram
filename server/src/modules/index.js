// Рӯйхати ҳамаи модулҳо. Барои route-и нав ин файлро не, routes.js-и модули худро таҳрир кунед.
import { routes as auth } from './auth/routes.js';
import { routes as posts } from './posts/routes.js';
import { routes as interactions } from './interactions/routes.js';
import { routes as stories } from './stories/routes.js';
import { routes as reels } from './reels/routes.js';
import { routes as explore } from './explore/routes.js';
import { routes as groups } from './groups/routes.js';
import { routes as calls } from './calls/routes.js';
import { routes as profile } from './profile/routes.js';
import { routes as settings } from './settings/routes.js';
import { routes as notifications } from './notifications/routes.js';
import { routes as search } from './search/routes.js';
import { routes as direct } from './direct/routes.js';
import { routes as business } from './business/routes.js';

export const moduleRoutes = [
  ...auth,
  ...posts,
  ...interactions,
  ...stories,
  ...reels,
  ...explore,
  ...groups,
  ...calls,
  ...profile,
  ...settings,
  ...notifications,
  ...search,
  ...direct,
  ...business,
];
