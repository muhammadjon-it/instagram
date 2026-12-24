import { Router } from 'express';
import { getConversation } from '../controllers/conversation.controller.js';
import { handle } from '../middleware/handle.js';

export const conversationRoutes = Router();

conversationRoutes.get('/:id', handle(getConversation));
