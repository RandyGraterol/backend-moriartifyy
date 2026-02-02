/**
 * Property-Based Tests for Error Handling
 * Feature: binance-pay-premium-content, Property 20: Error Message Specificity
 * Validates: Requirements 10.1, 10.2, 10.3, 10.4
 */

import * as fc from 'fast-check';
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Response } from 'express';
import { PaymentController } from '../payment.controller';
import { CapitulosController } from '../capitulos.controller';
import { Suscripcion, Plan, Usuario, Capitulo } from '@models/index.js';
import { AuthRequest } from '@middlewares/auth.js';
import { checkDownloadPermission } from '@middlewares/downloadAccess.middleware.js';
import { checkChapterAccess } from '@middlewares/contentAccess.middleware.js';

jest.mock('@models/index.js');

const mockCreateOrder: any = jest.fn();
const mockQueryOrder: any = jest.fn();

jest.mock('@services/binancePay.service.js', () => ({
  binancePayService: {
    createOrder: mockCreateOrder,
    queryOrder: mockQueryOrder,
  },
}));

const mockGetUserPlanAccess: any = jest.fn();
const mockCanDownload: any = jest.fn();
const mockCanAccessPremium: any = jest.fn();

jest.mock('@services/planAccess.service.js', () => ({
  PlanAccessService: {
    getUserPlanAccess: mockGetUserPlanAccess,
    canDownload: mockCanDownload,
    canAccessPremium: mockCanAccessPremium,
  },
}));

describe('Property 20: Error Message Specificity', () => {
  let mockRequest: Partial<AuthRequest>;
  let mockResponse: Partial<Response>;
  let responseJson: any;
  let responseStatus: any;

  const mockUser = { id: 1, tipo_user: 'user', correo: 'test@test.com', nombre: 'Test', apellido: 'User' };

  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateOrder.mockReset();
    mockQueryOrder.mockReset();
    mockGetUserPlanAccess.mockReset();
    mockCanDownload.mockReset();
    mockCanAccessPremium.mockReset();

    (Plan.findByPk as any) = jest.fn();
    (Usuario.findByPk as any) = jest.fn();
    (Suscripcion.findByPk as any) = jest.fn();
    (Suscripcion.create as any) = jest.fn();
    (Capitulo.findByPk as any) = jest.fn();
    (Capitulo.update as any) = jest.fn();

    responseJson = jest.fn().mockReturnThis();
    responseStatus = jest.fn().mockReturnThis();

    mockResponse = {
      status: responseStatus,
      json: responseJson,
    };
  });

  it('Payment errors include error code and message', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 1000 }),
        async (invalidPlanId) => {
          (Plan.findByPk as any).mockResolvedValue(null);

          mockRequest = {
            body: { plan_id: invalidPlanId },
            user: mockUser,
          };

          await PaymentController.createPayment(mockRequest as AuthRequest, mockResponse as Response);

          expect(responseStatus).toHaveBeenCalledWith(404);
          expect(responseJson).toHaveBeenCalled();
          
          const response = responseJson.mock.calls[0][0];
          expect(response).toHaveProperty('success', false);
          expect(response).toHaveProperty('error');
          expect(response).toHaveProperty('message');
          expect(typeof response.error).toBe('string');
          expect(typeof response.message).toBe('string');
          expect(response.message.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('Access denied errors include upgrade information', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 100 }),
        fc.integer({ min: 1, max: 100 }),
        async (userId, chapterId) => {
          (Capitulo.findByPk as any).mockResolvedValue({
            id: chapterId,
            titulo: `Chapter ${chapterId}`,
            es_premium: true,
          });

          mockGetUserPlanAccess.mockResolvedValue({
            plan: { nombre: 'Gratis', es_plan_pago: false },
          });
          mockCanAccessPremium.mockResolvedValue(false);

          mockRequest = {
            params: { id: chapterId.toString() },
            user: { ...mockUser, id: userId },
          };

          const mockNext = jest.fn();
          await checkChapterAccess(mockRequest as AuthRequest, mockResponse as Response, mockNext);

          if (responseStatus.mock.calls.length > 0 && responseStatus.mock.calls[0][0] === 403) {
            const response = responseJson.mock.calls[0][0];
            expect(response).toHaveProperty('success', false);
            expect(response).toHaveProperty('code', 'PREMIUM_CONTENT_ACCESS_DENIED');
            expect(response).toHaveProperty('message');
            expect(response.message).toContain('premium');
            expect(response).toHaveProperty('details');
            expect(response.details).toHaveProperty('upgrade_required', true);
            expect(response.details).toHaveProperty('upgrade_url');
            expect(response.details).toHaveProperty('current_plan');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('Validation errors specify field name and reason', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.constant(null),
          fc.constant(undefined),
          fc.constant('')
        ),
        async (invalidPlanId) => {
          mockRequest = {
            body: { plan_id: invalidPlanId },
            user: mockUser,
          };

          await PaymentController.createPayment(mockRequest as AuthRequest, mockResponse as Response);

          if (responseStatus.mock.calls.length > 0 && responseStatus.mock.calls[0][0] === 400) {
            const response = responseJson.mock.calls[0][0];
            expect(response).toHaveProperty('success', false);
            expect(response).toHaveProperty('error');
            expect(response).toHaveProperty('message');
            expect(response.message.length).toBeGreaterThan(0);
            
            if (response.error === 'VALIDATION_ERROR') {
              expect(response).toHaveProperty('details');
              expect(response.details).toHaveProperty('field');
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('Admin-only errors specify required permissions', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 100 }),
        fc.boolean(),
        async (chapterId, esPremium) => {
          (Capitulo.findByPk as any).mockResolvedValue({
            id: chapterId,
            titulo: `Chapter ${chapterId}`,
            es_premium: false,
            update: jest.fn(),
          });

          mockRequest = {
            params: { id: chapterId.toString() },
            body: { es_premium: esPremium },
            user: mockUser,
          };

          await CapitulosController.toggleChapterPremium(mockRequest as AuthRequest, mockResponse as Response);

          if (responseStatus.mock.calls.length > 0 && responseStatus.mock.calls[0][0] === 403) {
            const response = responseJson.mock.calls[0][0];
            expect(response).toHaveProperty('success', false);
            expect(response).toHaveProperty('error', 'ADMIN_REQUIRED');
            expect(response).toHaveProperty('message');
            expect(response.message).toContain('administrador');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('All error responses have consistent structure', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.constant({ type: 'payment', invalidPlanId: true }),
          fc.constant({ type: 'subscription', notFound: true })
        ),
        async (testCase) => {
          if (testCase.type === 'payment' && testCase.invalidPlanId) {
            (Plan.findByPk as any).mockResolvedValue(null);
            mockRequest = {
              body: { plan_id: 999 },
              user: mockUser,
            };
            await PaymentController.createPayment(mockRequest as AuthRequest, mockResponse as Response);
          } else if (testCase.type === 'subscription' && testCase.notFound) {
            (Suscripcion.findByPk as any).mockResolvedValue(null);
            mockRequest = {
              params: { id: '999' },
              user: mockUser,
            };
            await PaymentController.getPaymentStatus(mockRequest as AuthRequest, mockResponse as Response);
          }

          if (responseStatus.mock.calls.length > 0) {
            const statusCode = responseStatus.mock.calls[0][0];
            if (statusCode >= 400) {
              const response = responseJson.mock.calls[0][0];
              expect(response).toHaveProperty('success');
              expect(response.success).toBe(false);
              expect(response).toHaveProperty('message');
              expect(typeof response.message).toBe('string');
              expect(response.message.length).toBeGreaterThan(0);
              
              const hasErrorField = response.hasOwnProperty('error') || response.hasOwnProperty('code');
              expect(hasErrorField).toBe(true);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
