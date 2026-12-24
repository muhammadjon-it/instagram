import { Router } from 'express';
import { readMedia } from '../controllers/media.controller.js';
import { handle } from '../middleware/handle.js';

export const mediaRoutes = Router();

mediaRoutes.get('/:id', handle(readMedia));
