import { Router } from 'express';
import { PublicPortfolioController } from '@/controllers/v1/public/PublicPortfolio.controller.js';

const router = Router();

// GET /api/v1/public/portfolio/:slug — resolves custom_slug or portfolio_slug, no auth required
router.get('/portfolio/:slug', PublicPortfolioController.getPortfolio);

export default router;
