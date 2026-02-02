/**
 * Webhook Controller Tests
 * 
 * Tests for Binance Pay webhook processing including:
 * - Property-based tests for payment verification round trip
 * - Unit tests for error handling scenarios
 * 
 * Feature: binance-pay-premium-content
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Request, Response } from 'express';
import { WebhookController } from '../webhook.controller';
import { Suscripcion } from '@models/index.js';
import * as fc from 'fast-check';
import * as binancePayServiceModule from '@services/binancePay.service.js';

// Mock dependencies
jest.mock('@models/index.js');
jest.mock('@services/binancePay.service.js');

describe('WebhookController', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let jsonMock: any;
  let statusMock: any;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Setup model mocks
    (Suscripcion.findByPk as any) = jest.fn();
    
    // Setup response mock
    jsonMock = jest.fn().mockReturnThis();
    statusMock = jest.fn().mockReturnThis();
    
    mockResponse = {
      status: statusMock,
      json: jsonMock,
    };
    
    // Mock binancePayService
    (binancePayServiceModule.binancePayService.verifyWebhookSignature as any) = jest.fn();
  });

  describe('Property 3: Payment Verification Round Trip', () => {
    /**
     * Feature: binance-pay-premium-content, Property 3: Payment Verification Round Trip
     * 
     * For any successful payment webhook with status='PAY_SUCCESS', processing the webhook
     * should update the subscription's binance_transaction_id, set estado_pago='aprobado',
     * set status=true, and set appropriate fecha_inicio and fecha_fin dates.
     * 
     * Validates: Requirements 1.6
     */
    it('should process successful payment webhooks correctly', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          fc.string({ minLength: 10, maxLength: 50 }),
          fc.integer({ min: 1, max: 365 }),
          fc.double({ min: 1, max: 1000 }),
          fc.string({ minLength: 5, maxLength: 50 }),
          
          async (subscriptionId, transactionId, duracionDias, precio, planNombre) => {
            const mockSuscripcion: any = {
              id: subscriptionId,
              usuario_id: 1,
              plan_id: 1,
              titulo: planNombre,
              status: false,
              estado_pago: 'pendiente',
              binance_order_id: 'test-order-id',
              update: (jest.fn() as any).mockResolvedValue(true),
              planDeSuscripcion: {
                id: 1,
                nombre: planNombre,
                precio: precio,
                duracion_dias: duracionDias
              }
            };
            
            (Suscripcion.findByPk as any).mockResolvedValue(mockSuscripcion);
            (binancePayServiceModule.binancePayService.verifyWebhookSignature as any).mockResolvedValue(true);
            
            mockRequest = {
              headers: {
                'binancepay-certificate-sn': 'test-cert',
                'binancepay-nonce': 'test-nonce',
                'binancepay-timestamp': Date.now().toString(),
                'binancepay-signature': 'test-signature',
              },
              body: {
                bizType: 'PAY',
                bizId: 'test-biz-id',
                bizStatus: 'PAY_SUCCESS',
                data: {
                  merchantTradeNo: subscriptionId.toString(),
                  transactionId: transactionId,
                  transactionTime: Date.now(),
                  totalFee: precio.toString(),
                  currency: 'USDT',
                  openUserId: 'test-user',
                  productType: 'subscription',
                  productName: planNombre
                }
              }
            };
            
            await WebhookController.handleBinanceWebhook(
              mockRequest as Request,
              mockResponse as Response
            );
            
            expect(mockSuscripcion.update).toHaveBeenCalledWith(
              expect.objectContaining({
                binance_transaction_id: transactionId,
                estado_pago: 'aprobado',
                status: true,
                fecha_inicio: expect.any(Date),
                fecha_fin: expect.any(Date),
                fecha_pago: expect.any(Date)
              })
            );
            
            const updateCall = (mockSuscripcion.update as any).mock.calls[0][0];
            const fechaInicio = new Date(updateCall.fecha_inicio);
            const fechaFin = new Date(updateCall.fecha_fin);
            const daysDiff = Math.round((fechaFin.getTime() - fechaInicio.getTime()) / (1000 * 60 * 60 * 24));
            
            expect(daysDiff).toBe(duracionDias);
            expect(statusMock).toHaveBeenCalledWith(200);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Unit Tests: Error Handling', () => {
    it('should reject webhook with invalid signature', async () => {
      (binancePayServiceModule.binancePayService.verifyWebhookSignature as any).mockResolvedValue(false);
      
      mockRequest = {
        headers: {
          'binancepay-certificate-sn': 'test-cert',
          'binancepay-nonce': 'test-nonce',
          'binancepay-timestamp': Date.now().toString(),
          'binancepay-signature': 'invalid-signature',
        },
        body: {
          bizType: 'PAY',
          bizId: 'test-biz-id',
          bizStatus: 'PAY_SUCCESS',
          data: {
            merchantTradeNo: '123',
            transactionId: 'test-tx-id',
            transactionTime: Date.now(),
            totalFee: '10.00',
            currency: 'USDT',
            openUserId: 'test-user',
            productType: 'subscription',
            productName: 'Test Plan'
          }
        }
      };
      
      await WebhookController.handleBinanceWebhook(
        mockRequest as Request,
        mockResponse as Response
      );
      
      expect(statusMock).toHaveBeenCalledWith(401);
    });

    it('should reject webhook with missing headers', async () => {
      mockRequest = {
        headers: {
          'binancepay-certificate-sn': 'test-cert',
        },
        body: {}
      };
      
      await WebhookController.handleBinanceWebhook(
        mockRequest as Request,
        mockResponse as Response
      );
      
      expect(statusMock).toHaveBeenCalledWith(400);
    });

    it('should handle webhook for non-existent subscription', async () => {
      (binancePayServiceModule.binancePayService.verifyWebhookSignature as any).mockResolvedValue(true);
      (Suscripcion.findByPk as any).mockResolvedValue(null);
      
      mockRequest = {
        headers: {
          'binancepay-certificate-sn': 'test-cert',
          'binancepay-nonce': 'test-nonce',
          'binancepay-timestamp': Date.now().toString(),
          'binancepay-signature': 'test-signature',
        },
        body: {
          bizType: 'PAY',
          bizId: 'test-biz-id',
          bizStatus: 'PAY_SUCCESS',
          data: {
            merchantTradeNo: '999999',
            transactionId: 'test-tx-id',
            transactionTime: Date.now(),
            totalFee: '10.00',
            currency: 'USDT',
            openUserId: 'test-user',
            productType: 'subscription',
            productName: 'Test Plan'
          }
        }
      };
      
      await WebhookController.handleBinanceWebhook(
        mockRequest as Request,
        mockResponse as Response
      );
      
      expect(statusMock).toHaveBeenCalledWith(404);
    });
  });
});
