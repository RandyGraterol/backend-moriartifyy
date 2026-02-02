import { Response } from 'express';
import { AuthRequest } from '@middlewares/auth.js';
import { Suscripcion, Plan, Usuario } from '@models/index.js';
import { binancePayService } from '@services/binancePay.service.js';

/**
 * Payment Controller
 * 
 * Handles payment operations for subscriptions using Binance Pay:
 * - Creating payment orders
 * - Querying payment status
 * - Admin verification with Binance API
 */
export class PaymentController {
  
  /**
   * Create a new payment order for a subscription
   * 
   * POST /api/payments/create
   * Body: { plan_id: number, currency?: string }
   * 
   * Requirements: 1.2, 1.3
   */
  static createPayment = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      console.log('[PaymentController] createPayment - inicio');
      const { plan_id, currency = 'USDT' } = req.body;
      const userId = req.user?.id;
      
      // Validate required fields
      if (!plan_id) {
        return res.status(400).json({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'Se requiere plan_id',
          details: {
            field: 'plan_id',
            reason: 'Campo requerido'
          }
        });
      }
      
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'NOT_AUTHENTICATED',
          message: 'Usuario no autenticado'
        });
      }
      
      // Verify plan exists and is active
      const plan = await Plan.findByPk(plan_id);
      
      if (!plan) {
        return res.status(404).json({
          success: false,
          error: 'PLAN_NOT_FOUND',
          message: 'Plan no encontrado',
          details: {
            plan_id
          }
        });
      }
      
      if (!plan.status) {
        return res.status(400).json({
          success: false,
          error: 'PLAN_INACTIVE',
          message: 'El plan seleccionado no está disponible',
          details: {
            plan_id,
            plan_name: plan.nombre
          }
        });
      }
      
      // Get user information
      const usuario = await Usuario.findByPk(userId);
      
      if (!usuario) {
        return res.status(404).json({
          success: false,
          error: 'USER_NOT_FOUND',
          message: 'Usuario no encontrado'
        });
      }
      
      // Create subscription record with pending status
      const nuevaSuscripcion = await Suscripcion.create({
        usuario_id: userId,
        plan_id,
        titulo: plan.nombre,
        status: false, // Not active until payment is confirmed
        metodo_pago: 'binance',
        monto: plan.precio,
        estado_pago: 'pendiente',
        fecha_pago: new Date()
      });
      
      console.log('[PaymentController] Subscription created:', nuevaSuscripcion.id);
      
      // Create Binance Pay order
      try {
        const orderResponse = await binancePayService.createOrder({
          merchantTradeNo: nuevaSuscripcion.id.toString(),
          totalFee: parseFloat(plan.precio.toString()),
          currency,
          productType: 'subscription',
          productName: plan.nombre,
          productDetail: plan.descripcion || `Suscripción ${plan.nombre} - ${plan.duracion_dias} días`
        });
        
        // Check if order creation was successful
        if (orderResponse.status !== 'SUCCESS' || !orderResponse.data) {
          throw new Error(`Binance API error: ${orderResponse.code}`);
        }
        
        // Update subscription with Binance order details
        await nuevaSuscripcion.update({
          binance_order_id: orderResponse.data.prepayId,
          binance_payment_url: orderResponse.data.checkoutUrl
        });
        
        console.log('[PaymentController] Binance order created:', orderResponse.data.prepayId);
        
        // Calculate expiration time (30 minutes from now)
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
        
        // Return payment details to client
        return res.status(201).json({
          success: true,
          message: 'Orden de pago creada exitosamente',
          data: {
            subscription_id: nuevaSuscripcion.id,
            binance_order_id: orderResponse.data.prepayId,
            payment_url: orderResponse.data.checkoutUrl,
            qr_code_url: orderResponse.data.qrcodeLink,
            qr_content: orderResponse.data.qrContent,
            universal_url: orderResponse.data.universalUrl,
            expires_at: expiresAt.toISOString(),
            plan: {
              id: plan.id,
              nombre: plan.nombre,
              precio: plan.precio,
              duracion_dias: plan.duracion_dias
            },
            currency,
            amount: plan.precio
          }
        });
        
      } catch (binanceError: any) {
        console.error('[PaymentController] Binance API error:', binanceError.message);
        
        // Delete the subscription record since payment creation failed
        await nuevaSuscripcion.destroy();
        
        return res.status(500).json({
          success: false,
          error: 'PAYMENT_CREATION_FAILED',
          message: 'No se pudo crear la orden de pago. Por favor, intenta nuevamente.',
          details: {
            code: 'BINANCE_API_ERROR',
            retryable: true
          }
        });
      }
      
    } catch (error: any) {
      console.error('[PaymentController] Error creating payment:', error);
      return res.status(500).json({
        success: false,
        error: 'INTERNAL_ERROR',
        message: 'Error al procesar la solicitud de pago',
        details: {
          message: error.message
        }
      });
    }
  };
  
  /**
   * Get payment status for a subscription
   * 
   * GET /api/payments/:id/status
   * 
   * Requirements: 3.2
   */
  static getPaymentStatus = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      console.log('[PaymentController] getPaymentStatus - inicio');
      const { id } = req.params;
      const userId = req.user?.id;
      const userRole = req.user?.tipo_user;
      
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'NOT_AUTHENTICATED',
          message: 'Usuario no autenticado'
        });
      }
      
      // Query subscription from database
      const suscripcion = await Suscripcion.findByPk(id, {
        include: [
          {
            model: Plan,
            as: 'planDeSuscripcion',
            attributes: ['id', 'nombre', 'precio', 'duracion_dias']
          }
        ]
      });
      
      if (!suscripcion) {
        return res.status(404).json({
          success: false,
          error: 'SUBSCRIPTION_NOT_FOUND',
          message: 'Suscripción no encontrada',
          details: {
            subscription_id: id
          }
        });
      }
      
      // Verify user owns subscription (unless admin)
      if (userRole !== 'admin' && suscripcion.usuario_id !== userId) {
        return res.status(403).json({
          success: false,
          error: 'ACCESS_DENIED',
          message: 'No tienes permiso para ver esta suscripción',
          details: {
            reason: 'NOT_OWNER'
          }
        });
      }
      
      // Return payment status and details
      return res.json({
        success: true,
        data: {
          subscription_id: suscripcion.id,
          plan: (suscripcion as any).planDeSuscripcion || null,
          payment_status: suscripcion.estado_pago,
          payment_method: suscripcion.metodo_pago,
          amount: suscripcion.monto,
          binance_order_id: suscripcion.binance_order_id,
          binance_transaction_id: suscripcion.binance_transaction_id,
          binance_payment_url: suscripcion.binance_payment_url,
          subscription_active: suscripcion.status,
          fecha_inicio: suscripcion.fecha_inicio,
          fecha_fin: suscripcion.fecha_fin,
          fecha_pago: suscripcion.fecha_pago,
          notas_admin: suscripcion.notas_admin,
          createdAt: suscripcion.createdAt,
          updatedAt: suscripcion.updatedAt
        }
      });
      
    } catch (error: any) {
      console.error('[PaymentController] Error getting payment status:', error);
      return res.status(500).json({
        success: false,
        error: 'INTERNAL_ERROR',
        message: 'Error al obtener el estado del pago',
        details: {
          message: error.message
        }
      });
    }
  };
  
  /**
   * Verify payment with Binance API (admin only)
   * 
   * POST /api/payments/:id/verify
   * 
   * Requirements: 3.2, 3.3, 3.4
   */
  static verifyPaymentWithBinance = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      console.log('[PaymentController] verifyPaymentWithBinance - inicio');
      const { id } = req.params;
      const userRole = req.user?.tipo_user;
      
      // Verify user is admin
      if (userRole !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'ADMIN_REQUIRED',
          message: 'Se requieren permisos de administrador',
          details: {
            currentRole: userRole
          }
        });
      }
      
      // Query subscription from database
      const suscripcion = await Suscripcion.findByPk(id, {
        include: [
          {
            model: Plan,
            as: 'planDeSuscripcion',
            attributes: ['id', 'nombre', 'precio', 'duracion_dias']
          }
        ]
      });
      
      if (!suscripcion) {
        return res.status(404).json({
          success: false,
          error: 'SUBSCRIPTION_NOT_FOUND',
          message: 'Suscripción no encontrada',
          details: {
            subscription_id: id
          }
        });
      }
      
      // Check if subscription has Binance order ID
      if (!suscripcion.binance_order_id) {
        return res.status(400).json({
          success: false,
          error: 'NO_BINANCE_ORDER',
          message: 'Esta suscripción no tiene una orden de Binance Pay asociada',
          details: {
            subscription_id: id,
            payment_method: suscripcion.metodo_pago
          }
        });
      }
      
      // Query Binance API for order status
      try {
        const orderStatus = await binancePayService.queryOrder(suscripcion.binance_order_id);
        
        if (orderStatus.status !== 'SUCCESS' || !orderStatus.data) {
          throw new Error(`Binance API error: ${orderStatus.code}`);
        }
        
        console.log('[PaymentController] Binance order status:', orderStatus.data.status);
        
        // Return Binance API status to admin
        return res.json({
          success: true,
          message: 'Estado verificado con Binance Pay',
          data: {
            subscription_id: suscripcion.id,
            local_status: suscripcion.estado_pago,
            binance_status: orderStatus.data.status,
            binance_order_id: orderStatus.data.merchantTradeNo,
            binance_transaction_id: orderStatus.data.transactionId,
            transaction_time: orderStatus.data.transactionTime,
            total_fee: orderStatus.data.totalFee,
            currency: orderStatus.data.currency,
            status_match: this.mapBinanceStatus(orderStatus.data.status) === suscripcion.estado_pago,
            plan: (suscripcion as any).planDeSuscripcion || null
          }
        });
        
      } catch (binanceError: any) {
        console.error('[PaymentController] Binance API error:', binanceError.message);
        
        return res.status(500).json({
          success: false,
          error: 'BINANCE_VERIFICATION_FAILED',
          message: 'No se pudo verificar el pago con Binance Pay',
          details: {
            code: 'BINANCE_API_ERROR',
            message: binanceError.message,
            subscription_id: id,
            binance_order_id: suscripcion.binance_order_id
          }
        });
      }
      
    } catch (error: any) {
      console.error('[PaymentController] Error verifying payment:', error);
      return res.status(500).json({
        success: false,
        error: 'INTERNAL_ERROR',
        message: 'Error al verificar el pago',
        details: {
          message: error.message
        }
      });
    }
  };
  
  /**
   * Helper: Map Binance payment status to local status
   */
  private static mapBinanceStatus(binanceStatus: string): string {
    switch (binanceStatus) {
      case 'PAID':
        return 'aprobado';
      case 'PENDING':
        return 'pendiente';
      case 'CANCELED':
      case 'ERROR':
      case 'EXPIRED':
        return 'rechazado';
      default:
        return 'pendiente';
    }
  }
}
