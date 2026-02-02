import { Request, Response } from 'express';
import { Suscripcion, Plan } from '@models/index.js';
import { binancePayService, WebhookHeaders } from '@services/binancePay.service.js';

/**
 * Webhook payload from Binance Pay
 */
interface WebhookPayload {
  bizType: string;
  bizId: string;
  bizStatus: 'PAY_SUCCESS' | 'PAY_CLOSED';
  data: {
    merchantTradeNo: string;
    transactionId: string;
    transactionTime: number;
    totalFee: string;
    currency: string;
    openUserId: string;
    productType: string;
    productName: string;
  };
}

/**
 * Webhook Controller
 * 
 * Handles incoming webhook notifications from Binance Pay for automatic payment verification
 * and subscription activation.
 * 
 * Requirements: 1.5, 1.6
 */
export class WebhookController {
  
  // Track processed transactions for idempotency
  private static processedTransactions = new Set<string>();
  
  /**
   * Handle Binance Pay webhook notification
   * 
   * POST /api/webhooks/binance-pay
   * 
   * Requirements: 1.5, 1.6
   */
  static handleBinanceWebhook = async (req: Request, res: Response): Promise<any> => {
    const startTime = Date.now();
    
    try {
      console.log('[WebhookController] Received webhook notification');
      
      // Extract webhook headers
      const headers: WebhookHeaders = {
        'binancepay-certificate-sn': req.headers['binancepay-certificate-sn'] as string,
        'binancepay-nonce': req.headers['binancepay-nonce'] as string,
        'binancepay-timestamp': req.headers['binancepay-timestamp'] as string,
        'binancepay-signature': req.headers['binancepay-signature'] as string,
      };
      
      // Validate required headers
      if (!headers['binancepay-signature'] || !headers['binancepay-timestamp'] || !headers['binancepay-nonce']) {
        console.warn('[WebhookController] Missing required headers');
        return res.status(400).json({
          success: false,
          error: 'MISSING_HEADERS',
          message: 'Missing required webhook headers'
        });
      }
      
      // Get raw body as string for signature verification
      const rawBody = JSON.stringify(req.body);
      
      // Verify webhook signature
      const isValidSignature = await binancePayService.verifyWebhookSignature(headers, rawBody);
      
      if (!isValidSignature) {
        console.error('[WebhookController] Invalid webhook signature');
        return res.status(401).json({
          success: false,
          error: 'INVALID_SIGNATURE',
          message: 'Webhook signature verification failed'
        });
      }
      
      console.log('[WebhookController] Signature verified successfully');
      
      // Parse webhook payload
      const payload: WebhookPayload = req.body;
      
      // Validate payload structure
      if (!payload.data || !payload.data.merchantTradeNo || !payload.data.transactionId) {
        console.warn('[WebhookController] Invalid payload structure');
        return res.status(400).json({
          success: false,
          error: 'INVALID_PAYLOAD',
          message: 'Invalid webhook payload structure'
        });
      }
      
      const { merchantTradeNo, transactionId, transactionTime, totalFee, currency } = payload.data;
      const subscriptionId = parseInt(merchantTradeNo);
      
      // Check idempotency - prevent duplicate processing
      if (this.processedTransactions.has(transactionId)) {
        console.log('[WebhookController] Transaction already processed:', transactionId);
        return res.status(200).json({
          success: true,
          message: 'Transaction already processed',
          data: {
            transactionId,
            status: 'duplicate'
          }
        });
      }
      
      // Query subscription from database
      const suscripcion = await Suscripcion.findByPk(subscriptionId, {
        include: [
          {
            model: Plan,
            as: 'planDeSuscripcion',
            attributes: ['id', 'nombre', 'precio', 'duracion_dias']
          }
        ]
      });
      
      if (!suscripcion) {
        console.error('[WebhookController] Subscription not found:', subscriptionId);
        return res.status(404).json({
          success: false,
          error: 'SUBSCRIPTION_NOT_FOUND',
          message: 'Subscription not found',
          data: {
            merchantTradeNo,
            subscriptionId
          }
        });
      }
      
      // Check if payment was successful
      if (payload.bizStatus === 'PAY_SUCCESS') {
        console.log('[WebhookController] Processing successful payment for subscription:', subscriptionId);
        
        // Get plan details
        const plan = (suscripcion as any).planDeSuscripcion;
        
        if (!plan) {
          console.error('[WebhookController] Plan not found for subscription:', subscriptionId);
          return res.status(500).json({
            success: false,
            error: 'PLAN_NOT_FOUND',
            message: 'Plan not found for subscription'
          });
        }
        
        // Calculate subscription dates
        const fechaInicio = new Date();
        const fechaFin = new Date();
        fechaFin.setDate(fechaFin.getDate() + plan.duracion_dias);
        
        // Update subscription with payment details
        await suscripcion.update({
          binance_transaction_id: transactionId,
          estado_pago: 'aprobado',
          status: true, // Activate subscription
          fecha_inicio: fechaInicio,
          fecha_fin: fechaFin,
          fecha_pago: new Date(transactionTime)
        });
        
        // Mark transaction as processed
        this.processedTransactions.add(transactionId);
        
        // Clean up old processed transactions (keep last 1000)
        if (this.processedTransactions.size > 1000) {
          const transactionsArray = Array.from(this.processedTransactions);
          this.processedTransactions = new Set(transactionsArray.slice(-1000));
        }
        
        console.log('[WebhookController] Subscription activated successfully:', {
          subscriptionId,
          transactionId,
          fechaInicio,
          fechaFin,
          processingTime: Date.now() - startTime
        });
        
        // Log webhook event for audit
        console.log('[WebhookController] Webhook processed:', {
          bizType: payload.bizType,
          bizStatus: payload.bizStatus,
          subscriptionId,
          transactionId,
          totalFee,
          currency,
          processingTime: Date.now() - startTime
        });
        
        // Return 200 OK to Binance
        return res.status(200).json({
          success: true,
          message: 'Webhook processed successfully',
          data: {
            subscriptionId,
            transactionId,
            status: 'activated'
          }
        });
        
      } else if (payload.bizStatus === 'PAY_CLOSED') {
        console.log('[WebhookController] Payment closed/failed for subscription:', subscriptionId);
        
        // Update subscription to rejected status
        await suscripcion.update({
          binance_transaction_id: transactionId,
          estado_pago: 'rechazado',
          status: false,
          notas_admin: `Pago cerrado/cancelado por Binance. Transaction ID: ${transactionId}`
        });
        
        // Mark transaction as processed
        this.processedTransactions.add(transactionId);
        
        console.log('[WebhookController] Subscription marked as rejected:', {
          subscriptionId,
          transactionId,
          processingTime: Date.now() - startTime
        });
        
        // Return 200 OK to Binance
        return res.status(200).json({
          success: true,
          message: 'Webhook processed successfully',
          data: {
            subscriptionId,
            transactionId,
            status: 'rejected'
          }
        });
        
      } else {
        console.warn('[WebhookController] Unknown payment status:', payload.bizStatus);
        
        // Return 200 OK anyway to prevent retries
        return res.status(200).json({
          success: true,
          message: 'Webhook received but not processed',
          data: {
            subscriptionId,
            transactionId,
            status: 'unknown',
            bizStatus: payload.bizStatus
          }
        });
      }
      
    } catch (error: any) {
      console.error('[WebhookController] Error processing webhook:', error);
      
      // Return 200 OK to prevent Binance from retrying
      // Log the error for manual investigation
      return res.status(200).json({
        success: false,
        error: 'PROCESSING_ERROR',
        message: 'Error processing webhook',
        details: {
          message: error.message,
          processingTime: Date.now() - startTime
        }
      });
    }
  };
}
