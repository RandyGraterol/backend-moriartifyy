import { Router } from 'express';
import { WebhookController } from '@controllers/webhook.controller.js';

const router = Router();

/**
 * Webhook Routes
 * 
 * Handles incoming webhook notifications from Binance Pay
 * No authentication required - signature verification is done in the controller
 */

/**
 * POST /api/webhooks/binance-pay
 * Handle Binance Pay webhook notification
 * 
 * Requirements: 1.5, 1.6
 */
router.post('/binance-pay', WebhookController.handleBinanceWebhook);

export default router;
