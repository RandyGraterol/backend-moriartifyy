import { Router } from 'express';
import { PaymentController } from '@controllers/payment.controller.js';
import { requireAuth, requireAdmin } from '@middlewares/auth.js';

const router = Router();

/**
 * Payment Routes
 * 
 * All routes require authentication
 * Admin routes require admin role
 */

// Create new payment order (authenticated users)
router.post('/create', ...requireAuth, PaymentController.createPayment);

// Get payment status (user must own subscription or be admin)
router.get('/:id/status', ...requireAuth, PaymentController.getPaymentStatus);

// Verify payment with Binance API (admin only)
router.post('/:id/verify', ...requireAdmin, PaymentController.verifyPaymentWithBinance);

export default router;
