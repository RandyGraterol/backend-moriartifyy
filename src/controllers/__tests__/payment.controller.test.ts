/**
 * Payment Controller Unit Tests
 * 
 * Tests all payment controller endpoints:
 * - createPayment with valid/invalid plans
 * - getPaymentStatus for own/other user's subscription
 * - verifyPaymentWithBinance as admin/non-admin
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Request, Response } from 'express';
import { PaymentController } from '../payment.controller';
import { Suscripcion, Plan, Usuario } from '@models/index.js';
import { AuthRequest } from '@middlewares/auth.js';

// Mock dependencies
jest.mock('@models/index.js');

// Mock binancePayService
const mockCreateOrder: any = jest.fn();
const mockQueryOrder: any = jest.fn();

jest.mock('@services/binancePay.service.js', () => ({
  binancePayService: {
    createOrder: mockCreateOrder,
    queryOrder: mockQueryOrder,
  },
}));

describe('PaymentController', () => {
  let mockRequest: Partial<AuthRequest>;
  let mockResponse: Partial<Response>;
  let responseJson: any;
  let responseStatus: any;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    mockCreateOrder.mockReset();
    mockQueryOrder.mockReset();

    // Setup model mocks
    (Plan.findByPk as any) = jest.fn();
    (Usuario.findByPk as any) = jest.fn();
    (Suscripcion.findByPk as any) = jest.fn();
    (Suscripcion.create as any) = jest.fn();

    // Setup response mock
    responseJson = jest.fn().mockReturnThis();
    responseStatus = jest.fn().mockReturnThis();

    mockResponse = {
      json: responseJson,
      status: responseStatus,
    } as any;

    // Setup default request
    mockRequest = {
      user: {
        id: 1,
        correo: 'test@example.com',
        tipo_user: 'cliente',
        nombre: 'Test',
        apellido: 'User',
      },
      body: {},
      params: {},
    };
  });

  describe('createPayment', () => {
    it('should create payment with valid plan', async () => {
      // Arrange
      const mockUpdate: any = (jest.fn() as any).mockResolvedValue(true);
      const mockDestroy: any = (jest.fn() as any).mockResolvedValue(true);
      
      const mockPlan = {
        id: 1,
        nombre: 'Plan Premium',
        descripcion: 'Plan premium mensual',
        precio: 9.99,
        duracion_dias: 30,
        status: true,
      };

      const mockUsuario = {
        id: 1,
        nombre: 'Test',
        apellido: 'User',
        correo: 'test@example.com',
      };

      const mockSuscripcion: any = {
        id: 123,
        usuario_id: 1,
        plan_id: 1,
        titulo: 'Plan Premium',
        status: false,
        metodo_pago: 'binance',
        monto: 9.99,
        estado_pago: 'pendiente',
        update: mockUpdate,
        destroy: mockDestroy,
      };

      const mockBinanceResponse = {
        status: 'SUCCESS',
        code: '000000',
        data: {
          prepayId: 'BINANCE_ORDER_123',
          checkoutUrl: 'https://binance.com/checkout/123',
          qrcodeLink: 'https://binance.com/qr/123',
          qrContent: 'binance://pay/123',
          universalUrl: 'https://binance.com/universal/123',
        },
      };

      mockRequest.body = { plan_id: 1, currency: 'USDT' };

      (Plan.findByPk as any).mockResolvedValue(mockPlan);
      (Usuario.findByPk as any).mockResolvedValue(mockUsuario);
      (Suscripcion.create as any).mockResolvedValue(mockSuscripcion);
      mockCreateOrder.mockResolvedValue(mockBinanceResponse as any);

      // Act
      await PaymentController.createPayment(mockRequest as AuthRequest, mockResponse as Response);

      // Assert
      expect(Plan.findByPk).toHaveBeenCalledWith(1);
      expect(Usuario.findByPk).toHaveBeenCalledWith(1);
      expect(Suscripcion.create).toHaveBeenCalledWith(
        expect.objectContaining({
          usuario_id: 1,
          plan_id: 1,
          titulo: 'Plan Premium',
          status: false,
          metodo_pago: 'binance',
          monto: 9.99,
          estado_pago: 'pendiente',
        })
      );
      expect(mockCreateOrder).toHaveBeenCalledWith({
        merchantTradeNo: '123',
        totalFee: 9.99,
        currency: 'USDT',
        productType: 'subscription',
        productName: 'Plan Premium',
        productDetail: 'Plan premium mensual',
      });
      expect(mockSuscripcion.update).toHaveBeenCalledWith({
        binance_order_id: 'BINANCE_ORDER_123',
        binance_payment_url: 'https://binance.com/checkout/123',
      });
      expect(responseStatus).toHaveBeenCalledWith(201);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Orden de pago creada exitosamente',
          data: expect.objectContaining({
            subscription_id: 123,
            binance_order_id: 'BINANCE_ORDER_123',
            payment_url: 'https://binance.com/checkout/123',
          }),
        })
      );
    });

    it('should return 400 when plan_id is missing', async () => {
      // Arrange
      mockRequest.body = {};

      // Act
      await PaymentController.createPayment(mockRequest as AuthRequest, mockResponse as Response);

      // Assert
      expect(responseStatus).toHaveBeenCalledWith(400);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'Se requiere plan_id',
        })
      );
    });

    it('should return 404 when plan does not exist', async () => {
      // Arrange
      mockRequest.body = { plan_id: 999 };
      (Plan.findByPk as any).mockResolvedValue(null);

      // Act
      await PaymentController.createPayment(mockRequest as AuthRequest, mockResponse as Response);

      // Assert
      expect(responseStatus).toHaveBeenCalledWith(404);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'PLAN_NOT_FOUND',
          message: 'Plan no encontrado',
        })
      );
    });

    it('should return 400 when plan is inactive', async () => {
      // Arrange
      const mockPlan = {
        id: 1,
        nombre: 'Plan Inactivo',
        precio: 9.99,
        status: false,
      };

      mockRequest.body = { plan_id: 1 };
      (Plan.findByPk as any).mockResolvedValue(mockPlan);

      // Act
      await PaymentController.createPayment(mockRequest as AuthRequest, mockResponse as Response);

      // Assert
      expect(responseStatus).toHaveBeenCalledWith(400);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'PLAN_INACTIVE',
          message: 'El plan seleccionado no está disponible',
        })
      );
    });

    it('should handle Binance API error and cleanup subscription', async () => {
      // Arrange
      const mockDestroy: any = (jest.fn() as any).mockResolvedValue(true);
      
      const mockPlan = {
        id: 1,
        nombre: 'Plan Premium',
        descripcion: 'Plan premium',
        precio: 9.99,
        duracion_dias: 30,
        status: true,
      };

      const mockUsuario = {
        id: 1,
        nombre: 'Test',
        apellido: 'User',
      };

      const mockSuscripcion: any = {
        id: 123,
        destroy: mockDestroy,
      };

      mockRequest.body = { plan_id: 1 };

      (Plan.findByPk as any).mockResolvedValue(mockPlan);
      (Usuario.findByPk as any).mockResolvedValue(mockUsuario);
      (Suscripcion.create as any).mockResolvedValue(mockSuscripcion);
      mockCreateOrder.mockRejectedValue(new Error('Binance API unavailable') as any);

      // Act
      await PaymentController.createPayment(mockRequest as AuthRequest, mockResponse as Response);

      // Assert
      expect(mockSuscripcion.destroy).toHaveBeenCalled();
      expect(responseStatus).toHaveBeenCalledWith(500);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'PAYMENT_CREATION_FAILED',
          message: 'No se pudo crear la orden de pago. Por favor, intenta nuevamente.',
        })
      );
    });
  });

  describe('getPaymentStatus', () => {
    it('should return payment status for own subscription', async () => {
      // Arrange
      const mockSuscripcion = {
        id: 123,
        usuario_id: 1,
        plan_id: 1,
        estado_pago: 'pendiente',
        metodo_pago: 'binance',
        monto: 9.99,
        binance_order_id: 'BINANCE_ORDER_123',
        binance_transaction_id: null,
        binance_payment_url: 'https://binance.com/checkout/123',
        status: false,
        fecha_inicio: null,
        fecha_fin: null,
        fecha_pago: new Date(),
        notas_admin: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        planDeSuscripcion: {
          id: 1,
          nombre: 'Plan Premium',
          precio: 9.99,
          duracion_dias: 30,
        },
      };

      mockRequest.params = { id: '123' };

      (Suscripcion.findByPk as any).mockResolvedValue(mockSuscripcion);

      // Act
      await PaymentController.getPaymentStatus(mockRequest as AuthRequest, mockResponse as Response);

      // Assert
      expect(Suscripcion.findByPk).toHaveBeenCalledWith('123', expect.any(Object));
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            subscription_id: 123,
            payment_status: 'pendiente',
            binance_order_id: 'BINANCE_ORDER_123',
          }),
        })
      );
    });

    it('should return 403 when accessing other user subscription', async () => {
      // Arrange
      const mockSuscripcion = {
        id: 123,
        usuario_id: 2, // Different user
        estado_pago: 'pendiente',
      };

      mockRequest.params = { id: '123' };
      mockRequest.user!.tipo_user = 'cliente'; // Not admin

      (Suscripcion.findByPk as any).mockResolvedValue(mockSuscripcion);

      // Act
      await PaymentController.getPaymentStatus(mockRequest as AuthRequest, mockResponse as Response);

      // Assert
      expect(responseStatus).toHaveBeenCalledWith(403);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'ACCESS_DENIED',
          message: 'No tienes permiso para ver esta suscripción',
        })
      );
    });

    it('should allow admin to view any subscription', async () => {
      // Arrange
      const mockSuscripcion = {
        id: 123,
        usuario_id: 2, // Different user
        estado_pago: 'aprobado',
        metodo_pago: 'binance',
        monto: 9.99,
        status: true,
        planDeSuscripcion: {
          id: 1,
          nombre: 'Plan Premium',
        },
      };

      mockRequest.params = { id: '123' };
      mockRequest.user!.tipo_user = 'admin'; // Admin user

      (Suscripcion.findByPk as any).mockResolvedValue(mockSuscripcion);

      // Act
      await PaymentController.getPaymentStatus(mockRequest as AuthRequest, mockResponse as Response);

      // Assert
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            subscription_id: 123,
            payment_status: 'aprobado',
          }),
        })
      );
    });

    it('should return 404 when subscription not found', async () => {
      // Arrange
      mockRequest.params = { id: '999' };
      (Suscripcion.findByPk as any).mockResolvedValue(null);

      // Act
      await PaymentController.getPaymentStatus(mockRequest as AuthRequest, mockResponse as Response);

      // Assert
      expect(responseStatus).toHaveBeenCalledWith(404);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'SUBSCRIPTION_NOT_FOUND',
        })
      );
    });
  });

  describe('verifyPaymentWithBinance', () => {
    it('should verify payment as admin', async () => {
      // Arrange
      const mockSuscripcion = {
        id: 123,
        usuario_id: 1,
        binance_order_id: 'BINANCE_ORDER_123',
        estado_pago: 'pendiente',
        planDeSuscripcion: {
          id: 1,
          nombre: 'Plan Premium',
        },
      };

      const mockBinanceResponse = {
        status: 'SUCCESS',
        code: '000000',
        data: {
          merchantTradeNo: '123',
          transactionId: 'TXN_456',
          transactionTime: 1234567890,
          status: 'PAID',
          totalFee: '9.99',
          currency: 'USDT',
        },
      };

      mockRequest.params = { id: '123' };
      mockRequest.user!.tipo_user = 'admin';

      (Suscripcion.findByPk as any).mockResolvedValue(mockSuscripcion);
      mockQueryOrder.mockResolvedValue(mockBinanceResponse as any);

      // Act
      await PaymentController.verifyPaymentWithBinance(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      // Assert
      expect(mockQueryOrder).toHaveBeenCalledWith('BINANCE_ORDER_123');
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: 'Estado verificado con Binance Pay',
          data: expect.objectContaining({
            subscription_id: 123,
            local_status: 'pendiente',
            binance_status: 'PAID',
            binance_transaction_id: 'TXN_456',
          }),
        })
      );
    });

    it('should return 403 when non-admin tries to verify', async () => {
      // Arrange
      mockRequest.params = { id: '123' };
      mockRequest.user!.tipo_user = 'cliente'; // Not admin

      // Act
      await PaymentController.verifyPaymentWithBinance(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      // Assert
      expect(responseStatus).toHaveBeenCalledWith(403);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'ADMIN_REQUIRED',
          message: 'Se requieren permisos de administrador',
        })
      );
    });

    it('should return 400 when subscription has no Binance order', async () => {
      // Arrange
      const mockSuscripcion = {
        id: 123,
        usuario_id: 1,
        binance_order_id: null, // No Binance order
        metodo_pago: 'manual',
      };

      mockRequest.params = { id: '123' };
      mockRequest.user!.tipo_user = 'admin';

      (Suscripcion.findByPk as any).mockResolvedValue(mockSuscripcion);

      // Act
      await PaymentController.verifyPaymentWithBinance(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      // Assert
      expect(responseStatus).toHaveBeenCalledWith(400);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'NO_BINANCE_ORDER',
          message: 'Esta suscripción no tiene una orden de Binance Pay asociada',
        })
      );
    });

    it('should handle Binance API error during verification', async () => {
      // Arrange
      const mockSuscripcion = {
        id: 123,
        binance_order_id: 'BINANCE_ORDER_123',
        estado_pago: 'pendiente',
      };

      mockRequest.params = { id: '123' };
      mockRequest.user!.tipo_user = 'admin';

      (Suscripcion.findByPk as any).mockResolvedValue(mockSuscripcion);
      mockQueryOrder.mockRejectedValue(new Error('Binance API error') as any);

      // Act
      await PaymentController.verifyPaymentWithBinance(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      // Assert
      expect(responseStatus).toHaveBeenCalledWith(500);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'BINANCE_VERIFICATION_FAILED',
          message: 'No se pudo verificar el pago con Binance Pay',
        })
      );
    });
  });
});
