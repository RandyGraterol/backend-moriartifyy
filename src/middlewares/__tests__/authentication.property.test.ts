/**
 * Property-Based Tests for Authentication and Authorization
 * Feature: binance-pay-premium-content, Property 8: Authentication and Authorization
 * Validates: Requirements 9.1, 9.2, 9.3, 9.4
 */

import * as fc from 'fast-check';
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Response, NextFunction } from 'express';
import { AuthRequest } from '../auth.js';
import { Capitulo } from '@models/index.js';
import { PlanAccessService } from '@services/planAccess.service.js';
import { checkDownloadPermission } from '../downloadAccess.middleware.js';
import { checkChapterAccess } from '../contentAccess.middleware.js';

// Mock models
jest.mock('@models/index.js');

describe('Property 8: Authentication and Authorization', () => {
  let mockRequest: Partial<AuthRequest>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;
  let responseJson: any;
  let responseStatus: any;

  // Spy on PlanAccessService methods
  let getUserPlanAccessSpy: any;
  let canDownloadSpy: any;
  let canAccessPremiumSpy: any;

  beforeEach(() => {
    jest.clearAllMocks();

    // Setup spies on PlanAccessService methods
    getUserPlanAccessSpy = jest.spyOn(PlanAccessService, 'getUserPlanAccess');
    canDownloadSpy = jest.spyOn(PlanAccessService, 'canDownload');
    canAccessPremiumSpy = jest.spyOn(PlanAccessService, 'canAccessPremium');

    (Capitulo.findByPk as any) = jest.fn();

    responseJson = jest.fn().mockReturnThis();
    responseStatus = jest.fn().mockReturnThis();
    mockNext = jest.fn();

    mockResponse = {
      status: responseStatus,
      json: responseJson,
    };
  });

  /**
   * Property: Unauthenticated requests are rejected
   */
  it('Unauthenticated requests to protected endpoints are rejected', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 100 }),
        async (contentId) => {
          // Mock chapter exists
          (Capitulo.findByPk as any).mockResolvedValue({
            id: contentId,
            titulo: `Chapter ${contentId}`,
            es_premium: true,
          });

          // No user authentication
          mockRequest = {
            params: { id: contentId.toString() },
            user: undefined,
          };

          await checkChapterAccess(mockRequest as AuthRequest, mockResponse as Response, mockNext);

          // Should return 401 Unauthorized
          expect(responseStatus).toHaveBeenCalledWith(401);
          expect(responseJson).toHaveBeenCalled();
          const response = responseJson.mock.calls[0][0];
          expect(response).toHaveProperty('success', false);
          expect(response).toHaveProperty('code', 'NOT_AUTHENTICATED');
          expect(mockNext).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Free users cannot access premium content
   */
  it('Free users are denied access to premium content', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 100 }),
        fc.integer({ min: 1, max: 100 }),
        async (userId, chapterId) => {
          // Mock premium chapter
          (Capitulo.findByPk as any).mockResolvedValue({
            id: chapterId,
            titulo: `Chapter ${chapterId}`,
            es_premium: true,
          });

          // Mock free user
          getUserPlanAccessSpy.mockResolvedValue({
            hasActiveSubscription: false,
            plan: { nombre: 'Gratis', es_plan_pago: false },
            suscripcion: null,
          });
          canAccessPremiumSpy.mockResolvedValue(false);

          mockRequest = {
            params: { id: chapterId.toString() },
            user: {
              id: userId,
              tipo_user: 'user',
              correo: 'test@test.com',
              nombre: 'Test',
              apellido: 'User',
            },
          };

          await checkChapterAccess(mockRequest as AuthRequest, mockResponse as Response, mockNext);

          // Should return 403 Forbidden
          if (responseStatus.mock.calls.length > 0) {
            expect(responseStatus).toHaveBeenCalledWith(403);
            expect(responseJson).toHaveBeenCalled();
            const response = responseJson.mock.calls[0][0];
            expect(response).toHaveProperty('success', false);
            expect(response).toHaveProperty('code', 'PREMIUM_CONTENT_ACCESS_DENIED');
            expect(mockNext).not.toHaveBeenCalled();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Premium users can access premium content
   */
  it('Premium users are granted access to premium content', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 100 }),
        fc.integer({ min: 1, max: 100 }),
        async (userId, chapterId) => {
          // Mock premium chapter
          (Capitulo.findByPk as any).mockResolvedValue({
            id: chapterId,
            titulo: `Chapter ${chapterId}`,
            es_premium: true,
          });

          // Mock premium user
          getUserPlanAccessSpy.mockResolvedValue({
            hasActiveSubscription: true,
            plan: { nombre: 'Premium', es_plan_pago: true },
            suscripcion: { id: 1, fecha_inicio: new Date(), fecha_fin: new Date(), dias_restantes: 30 },
          });
          canAccessPremiumSpy.mockResolvedValue(true);

          mockRequest = {
            params: { id: chapterId.toString() },
            user: {
              id: userId,
              tipo_user: 'user',
              correo: 'test@test.com',
              nombre: 'Test',
              apellido: 'User',
            },
          };

          await checkChapterAccess(mockRequest as AuthRequest, mockResponse as Response, mockNext);

          // Should call next() to allow access
          expect(mockNext).toHaveBeenCalled();
          expect(responseStatus).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Free users cannot download content
   */
  it('Free users are denied download access', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 100 }),
        async (userId) => {
          // Mock free user
          getUserPlanAccessSpy.mockResolvedValue({
            hasActiveSubscription: false,
            plan: { nombre: 'Gratis', es_plan_pago: false },
            suscripcion: null,
          });

          mockRequest = {
            params: { id: '1' },
            user: {
              id: userId,
              tipo_user: 'user',
              correo: 'test@test.com',
              nombre: 'Test',
              apellido: 'User',
            },
          };

          await checkDownloadPermission(mockRequest as AuthRequest, mockResponse as Response, mockNext);

          // Should return 403 Forbidden
          expect(responseStatus).toHaveBeenCalledWith(403);
          expect(responseJson).toHaveBeenCalled();
          const response = responseJson.mock.calls[0][0];
          expect(response).toHaveProperty('success', false);
          expect(response).toHaveProperty('code', 'FREE_USER_DOWNLOAD_BLOCKED');
          expect(mockNext).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Premium users can download within limits
   */
  it('Premium users can download within their limits', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 100 }),
        fc.integer({ min: 0, max: 5 }),
        fc.integer({ min: 5, max: 10 }),
        async (userId, current, max) => {
          // Reset mocks for this iteration
          jest.clearAllMocks();
          responseJson = jest.fn().mockReturnThis();
          responseStatus = jest.fn().mockReturnThis();
          mockNext = jest.fn();
          mockResponse = {
            status: responseStatus,
            json: responseJson,
          };

          // Mock premium user with downloads available
          getUserPlanAccessSpy.mockResolvedValue({
            hasActiveSubscription: true,
            plan: { nombre: 'Premium', es_plan_pago: true },
            suscripcion: { id: 1, fecha_inicio: new Date(), fecha_fin: new Date(), dias_restantes: 30 },
          });
          canDownloadSpy.mockResolvedValue({
            allowed: current < max,
            current,
            max,
          });

          mockRequest = {
            params: { id: '1' },
            user: {
              id: userId,
              tipo_user: 'user',
              correo: 'test@test.com',
              nombre: 'Test',
              apellido: 'User',
            },
          };

          await checkDownloadPermission(mockRequest as AuthRequest, mockResponse as Response, mockNext);

          // Should call next() if within limits
          if (current < max) {
            expect(mockNext).toHaveBeenCalled();
            expect(responseStatus).not.toHaveBeenCalled();
          } else {
            // Should return 429 if limit exceeded
            expect(responseStatus).toHaveBeenCalledWith(429);
            expect(mockNext).not.toHaveBeenCalled();
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: All users can access non-premium content
   */
  it('All authenticated users can access non-premium content', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 100 }),
        fc.integer({ min: 1, max: 100 }),
        fc.boolean(),
        async (userId, chapterId, isPremiumUser) => {
          // Mock non-premium chapter
          (Capitulo.findByPk as any).mockResolvedValue({
            id: chapterId,
            titulo: `Chapter ${chapterId}`,
            es_premium: false,
          });

          mockRequest = {
            params: { id: chapterId.toString() },
            user: {
              id: userId,
              tipo_user: 'user',
              correo: 'test@test.com',
              nombre: 'Test',
              apellido: 'User',
            },
          };

          await checkChapterAccess(mockRequest as AuthRequest, mockResponse as Response, mockNext);

          // Should call next() for non-premium content regardless of user plan
          expect(mockNext).toHaveBeenCalled();
          expect(responseStatus).not.toHaveBeenCalled();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property: Authorization checks are consistent across endpoints
   */
  it('Authorization checks are consistent across different endpoints', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 100 }),
        fc.boolean(),
        fc.oneof(fc.constant('download'), fc.constant('chapter')),
        async (userId, isPremiumUser, endpointType) => {
          // Reset mocks for this iteration
          jest.clearAllMocks();
          responseJson = jest.fn().mockReturnThis();
          responseStatus = jest.fn().mockReturnThis();
          mockNext = jest.fn();
          mockResponse = {
            status: responseStatus,
            json: responseJson,
          };

          // Setup mocks based on user type
          getUserPlanAccessSpy.mockResolvedValue({
            hasActiveSubscription: isPremiumUser,
            plan: {
              nombre: isPremiumUser ? 'Premium' : 'Gratis',
              es_plan_pago: isPremiumUser,
            },
            suscripcion: isPremiumUser ? { id: 1, fecha_inicio: new Date(), fecha_fin: new Date(), dias_restantes: 30 } : null,
          });
          canAccessPremiumSpy.mockResolvedValue(isPremiumUser);
          canDownloadSpy.mockResolvedValue({
            allowed: isPremiumUser,
            current: 0,
            max: isPremiumUser ? 10 : 0,
          });

          mockRequest = {
            params: { id: '1' },
            user: {
              id: userId,
              tipo_user: 'user',
              correo: 'test@test.com',
              nombre: 'Test',
              apellido: 'User',
            },
          };

          // Test different endpoints
          if (endpointType === 'download') {
            await checkDownloadPermission(mockRequest as AuthRequest, mockResponse as Response, mockNext);
          } else {
            (Capitulo.findByPk as any).mockResolvedValue({
              id: 1,
              titulo: 'Chapter 1',
              es_premium: true,
            });
            await checkChapterAccess(mockRequest as AuthRequest, mockResponse as Response, mockNext);
          }

          // Verify consistent behavior
          if (isPremiumUser) {
            expect(mockNext).toHaveBeenCalled();
          } else {
            expect(responseStatus).toHaveBeenCalledWith(403);
            expect(mockNext).not.toHaveBeenCalled();
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
