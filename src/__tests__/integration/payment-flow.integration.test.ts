/**
 * Integration Test: Complete Payment Flow
 * Feature: binance-pay-premium-content
 * 
 * Tests the complete payment flow from order creation to webhook processing:
 * 1. Create payment order
 * 2. Verify database record created
 * 3. Simulate webhook notification
 * 4. Verify subscription activated
 * 5. Query payment status
 * 6. Verify Binance API called
 * 
 * Validates: Requirements 1.2, 1.3, 1.5, 1.6
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach, jest } from '@jest/globals';
import { Sequelize } from 'sequelize-typescript';
import { Plan, Suscripcion, Usuario } from '@models/index.js';
import { PaymentController } from '@controllers/payment.controller.js';
import { WebhookController } from '@controllers/webhook.controller.js';
import { binancePayService } from '@services/binancePay.service.js';
import { AuthRequest } from '@middlewares/auth.js';
import { Response } from 'express';

describe('Integration Test: Complete Payment Flow', () => {
  let sequelize: Sequelize;
  let testUser: Usuario;
  let testPlan: Plan;

  beforeAll(async () => {
    // Setup in-memory database for integration testing
    sequelize = new Sequelize({
      dialect: 'sqlite',
      storage: ':memory:',
      logging: false,
      models: [Usuario, Plan, Suscripcion],
    });

    await sequelize.sync({ force: true });

    // Create test user
    testUser = await Usuario.create({
      nombre: 'Test',
      apellido: 'User',
      correo: 'test@integration.com',
      cedula: '1234567890',
      password: 'hashedpassword',
      tipo_user: 'cliente',
      status: true,
    } as any);

    // Create test plan
    testPlan = await Plan.create({
      nombre: 'Plan Premium Test',
      descripcion: 'Plan de prueba',
      precio: 9.99,
      duracion_dias: 30,
      nivel: 1,
      contenido_premium: true,
      calidad_max: 'HD',
      max_descargas: 10,
      max_dispositivos: 3,
      max_visualizaciones: 100,
      status: true,
    } as any);
  });

  afterAll(async () => {
    await sequelize.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should complete full payment flow: create order → webhook → activation', async () => {
    // Mock Binance API responses
    const mockBinanceOrder = {
      status: 'SUCCESS',
      code: '000000',
      data: {
        prepayId: 'TEST_ORDER_123',
        checkoutUrl: 'https://binance.com/checkout/test',
        qrcodeLink: 'https://binance.com/qr/test',
        qrContent: 'binance://pay/test',
        universalUrl: 'https://binance.com/universal/test',
      },
    };

    jest.spyOn(binancePayService, 'createOrder').mockResolvedValue(mockBinanceOrder as any);
    jest.spyOn(binancePayService, 'verifyWebhookSignature').mockResolvedValue(true);

    // Step 1: Create payment order
    const createPaymentRequest: Partial<AuthRequest> = {
      user: {
        id: testUser.id,
        correo: testUser.correo,
        tipo_user: testUser.tipo_user,
        nombre: testUser.nombre,
        apellido: testUser.apellido,
      },
      body: {
        plan_id: testPlan.id,
        currency: 'USDT',
      },
    };

    let createdSubscriptionId: number = 0;
    const createPaymentResponse: Partial<Response> = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn((data: any) => {
        if (data.success) {
          createdSubscriptionId = data.data.subscription_id;
        }
        return createPaymentResponse;
      }),
    } as any;

    await PaymentController.createPayment(
      createPaymentRequest as AuthRequest,
      createPaymentResponse as Response
    );

    // Step 2: Verify database record created
    expect(createPaymentResponse.status).toHaveBeenCalledWith(201);
    expect(createdSubscriptionId!).toBeDefined();

    const subscription = await Suscripcion.findByPk(createdSubscriptionId!);
    expect(subscription).toBeDefined();
    expect(subscription!.estado_pago).toBe('pendiente');
    expect(subscription!.binance_order_id).toBe('TEST_ORDER_123');
    expect(subscription!.status).toBe(false);

    // Step 3: Simulate webhook notification
    const webhookRequest: Partial<AuthRequest> = {
      headers: {
        'binancepay-certificate-sn': 'test-cert',
        'binancepay-nonce': 'test-nonce',
        'binancepay-timestamp': Date.now().toString(),
        'binancepay-signature': 'test-signature',
      } as any,
      body: {
        bizType: 'PAY',
        bizId: 'test-biz-id',
        bizStatus: 'PAY_SUCCESS',
        data: {
          merchantTradeNo: createdSubscriptionId!.toString(),
          transactionId: 'TXN_TEST_456',
          transactionTime: Date.now(),
          totalFee: '9.99',
          currency: 'USDT',
          openUserId: 'test-user-id',
          productType: 'subscription',
          productName: 'Plan Premium Test',
        },
      },
    };

    const webhookResponse: Partial<Response> = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    } as any;

    await WebhookController.handleBinanceWebhook(
      webhookRequest as AuthRequest,
      webhookResponse as Response
    );

    // Step 4: Verify subscription activated
    expect(webhookResponse.status).toHaveBeenCalledWith(200);

    const activatedSubscription = await Suscripcion.findByPk(createdSubscriptionId!, {
      include: [{ model: Plan, as: 'planDeSuscripcion' }],
    });

    expect(activatedSubscription).toBeDefined();
    expect(activatedSubscription!.estado_pago).toBe('aprobado');
    expect(activatedSubscription!.binance_transaction_id).toBe('TXN_TEST_456');
    expect(activatedSubscription!.status).toBe(true);
    expect(activatedSubscription!.fecha_inicio).toBeDefined();
    expect(activatedSubscription!.fecha_fin).toBeDefined();

    // Verify dates are correct (30 days apart)
    const daysDiff = Math.ceil(
      ((activatedSubscription!.fecha_fin as any).getTime() - 
       (activatedSubscription!.fecha_inicio as any).getTime()) / 
      (1000 * 60 * 60 * 24)
    );
    expect(daysDiff).toBe(30);

    // Step 5: Query payment status
    const statusRequest: Partial<AuthRequest> = {
      user: {
        id: testUser.id,
        correo: testUser.correo,
        tipo_user: testUser.tipo_user,
        nombre: testUser.nombre,
        apellido: testUser.apellido,
      },
      params: {
        id: createdSubscriptionId!.toString(),
      },
    };

    const statusResponse: Partial<Response> = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    } as any;

    await PaymentController.getPaymentStatus(
      statusRequest as AuthRequest,
      statusResponse as Response
    );

    // Step 6: Verify response includes all payment details
    expect(statusResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        data: expect.objectContaining({
          subscription_id: createdSubscriptionId,
          payment_status: 'aprobado',
          binance_order_id: 'TEST_ORDER_123',
          binance_transaction_id: 'TXN_TEST_456',
          subscription_active: true,
        }),
      })
    );

    // Verify Binance API was called
    expect(binancePayService.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        merchantTradeNo: createdSubscriptionId!.toString(),
        totalFee: 9.99,
        currency: 'USDT',
        productType: 'subscription',
        productName: 'Plan Premium Test',
      })
    );
  });

  it('should handle webhook idempotency - duplicate webhook should not reprocess', async () => {
    // Create a subscription
    const subscription = await Suscripcion.create({
      titulo: 'Test Subscription',
      usuario_id: testUser.id,
      plan_id: testPlan.id,
      status: true,
      metodo_pago: 'binance',
      monto: 9.99,
      estado_pago: 'aprobado',
      binance_order_id: 'ORDER_DUPLICATE_TEST',
      binance_transaction_id: 'TXN_DUPLICATE_123',
      fecha_inicio: new Date(),
      fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    } as any);

    jest.spyOn(binancePayService, 'verifyWebhookSignature').mockResolvedValue(true);

    // Send duplicate webhook
    const webhookRequest: Partial<AuthRequest> = {
      headers: {
        'binancepay-certificate-sn': 'test-cert',
        'binancepay-nonce': 'test-nonce',
        'binancepay-timestamp': Date.now().toString(),
        'binancepay-signature': 'test-signature',
      } as any,
      body: {
        bizType: 'PAY',
        bizId: 'test-biz-id',
        bizStatus: 'PAY_SUCCESS',
        data: {
          merchantTradeNo: subscription.id.toString(),
          transactionId: 'TXN_DUPLICATE_123', // Same transaction ID
          transactionTime: Date.now(),
          totalFee: '9.99',
          currency: 'USDT',
        },
      },
    };

    const webhookResponse: Partial<Response> = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    } as any;

    await WebhookController.handleBinanceWebhook(
      webhookRequest as AuthRequest,
      webhookResponse as Response
    );

    // Should return 200 but indicate already processed
    expect(webhookResponse.status).toHaveBeenCalledWith(200);
    expect(webhookResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: true,
        message: expect.stringContaining('ya procesado'),
      })
    );
  });

  it('should reject webhook with invalid signature', async () => {
    jest.spyOn(binancePayService, 'verifyWebhookSignature').mockResolvedValue(false);

    const webhookRequest: Partial<AuthRequest> = {
      headers: {
        'binancepay-certificate-sn': 'invalid-cert',
        'binancepay-nonce': 'invalid-nonce',
        'binancepay-timestamp': Date.now().toString(),
        'binancepay-signature': 'invalid-signature',
      } as any,
      body: {
        bizType: 'PAY',
        bizStatus: 'PAY_SUCCESS',
        data: {
          merchantTradeNo: '999',
          transactionId: 'TXN_INVALID',
        },
      },
    };

    const webhookResponse: Partial<Response> = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    } as any;

    await WebhookController.handleBinanceWebhook(
      webhookRequest as AuthRequest,
      webhookResponse as Response
    );

    // Should return 401 Unauthorized
    expect(webhookResponse.status).toHaveBeenCalledWith(401);
    expect(webhookResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: 'INVALID_SIGNATURE',
      })
    );
  });
});
