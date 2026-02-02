import { Response, NextFunction } from 'express';
import { checkDownloadPermission } from '../downloadAccess.middleware.js';
import { PlanAccessService } from '../../services/planAccess.service.js';
import { AuthRequest } from '../auth.js';
import * as fc from 'fast-check';
import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// Mock the PlanAccessService
jest.mock('../../services/planAccess.service.js');

describe('DownloadMiddleware', () => {
  let mockRequest: Partial<AuthRequest>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;
  let jsonMock: any;
  let statusMock: any;
  let mockGetUserPlanAccess: any;
  let mockCanDownload: any;

  beforeEach(() => {
    jsonMock = jest.fn();
    statusMock = jest.fn().mockReturnValue({ json: jsonMock });
    
    mockRequest = {
      user: {
        id: 1,
        correo: 'test@example.com',
        tipo_user: 'cliente',
        nombre: 'Test',
        apellido: 'User'
      }
    };
    
    mockResponse = {
      status: statusMock,
      json: jsonMock
    } as any;
    
    mockNext = jest.fn();
    
    // Get mocked methods
    mockGetUserPlanAccess = jest.spyOn(PlanAccessService, 'getUserPlanAccess');
    mockCanDownload = jest.spyOn(PlanAccessService, 'canDownload');
    
    jest.clearAllMocks();
  });

  describe('Property 5: Free User Content Restrictions (Download Part)', () => {
    // Feature: binance-pay-premium-content, Property 5: Free User Content Restrictions
    // Validates: Requirements 4.1, 4.2, 4.5
    
    it('should block all free users from downloading regardless of input variations', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            userId: fc.integer({ min: 1, max: 10000 }),
            planName: fc.constantFrom('Gratis', 'Free', 'Basic Free', 'Trial'),
            planLevel: fc.integer({ min: 0, max: 0 }),
            maxDownloads: fc.constantFrom(0, -1, 5, 10)
          }),
          async ({ userId, planName, planLevel, maxDownloads }) => {
            // Setup: Free user (es_plan_pago = false)
            (mockGetUserPlanAccess as any).mockResolvedValue({
              hasActiveSubscription: false,
              plan: {
                id: 0,
                nombre: planName,
                nivel: planLevel,
                contenido_premium: false,
                es_plan_pago: false, // KEY: Free user
                calidad_max: 'SD',
                max_descargas: maxDownloads,
                max_dispositivos: 1,
                max_visualizaciones: 10
              },
              suscripcion: null
            });

            (mockCanDownload as any).mockResolvedValue({
              allowed: false,
              current: 0,
              max: 0
            });

            mockRequest.user!.id = userId;

            // Execute
            await checkDownloadPermission(
              mockRequest as AuthRequest,
              mockResponse as Response,
              mockNext
            );

            // Verify: Should always return 403 for free users
            expect(statusMock).toHaveBeenCalledWith(403);
            expect(jsonMock).toHaveBeenCalledWith(
              expect.objectContaining({
                success: false,
                code: 'FREE_USER_DOWNLOAD_BLOCKED',
                details: expect.objectContaining({
                  upgrade_required: true
                })
              })
            );
            expect(mockNext).not.toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 7: Download Limit Enforcement', () => {
    // Feature: binance-pay-premium-content, Property 7: Download Limit Enforcement
    // Validates: Requirements 4.2, 4.5
    
    it('should block premium users when download limit is reached', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            userId: fc.integer({ min: 1, max: 10000 }),
            planName: fc.constantFrom('Premium', 'Gold', 'Platinum', 'VIP'),
            maxDownloads: fc.integer({ min: 1, max: 50 }),
            currentDownloads: fc.integer({ min: 0, max: 100 })
          }).filter(({ maxDownloads, currentDownloads }) => currentDownloads >= maxDownloads),
          async ({ userId, planName, maxDownloads, currentDownloads }) => {
            // Setup: Premium user who has reached limit
            (mockGetUserPlanAccess as any).mockResolvedValue({
              hasActiveSubscription: true,
              plan: {
                id: 2,
                nombre: planName,
                nivel: 2,
                contenido_premium: true,
                es_plan_pago: true, // Premium user
                calidad_max: 'FHD',
                max_descargas: maxDownloads,
                max_dispositivos: 3,
                max_visualizaciones: 0
              },
              suscripcion: {
                id: 1,
                fecha_inicio: new Date(),
                fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                dias_restantes: 30
              }
            });

            (mockCanDownload as any).mockResolvedValue({
              allowed: false, // Limit exceeded
              current: currentDownloads,
              max: maxDownloads
            });

            mockRequest.user!.id = userId;

            // Execute
            await checkDownloadPermission(
              mockRequest as AuthRequest,
              mockResponse as Response,
              mockNext
            );

            // Verify: Should return 429 with limit info
            expect(statusMock).toHaveBeenCalledWith(429);
            expect(jsonMock).toHaveBeenCalledWith(
              expect.objectContaining({
                success: false,
                code: 'DOWNLOAD_LIMIT_EXCEEDED',
                details: expect.objectContaining({
                  current: currentDownloads,
                  max: maxDownloads,
                  plan: planName
                })
              })
            );
            expect(mockNext).not.toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow premium users within download limits', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            userId: fc.integer({ min: 1, max: 10000 }),
            planName: fc.constantFrom('Premium', 'Gold', 'Platinum', 'VIP'),
            maxDownloads: fc.integer({ min: 5, max: 100 }),
            currentDownloads: fc.integer({ min: 0, max: 50 })
          }).filter(({ maxDownloads, currentDownloads }) => currentDownloads < maxDownloads),
          async ({ userId, planName, maxDownloads, currentDownloads }) => {
            // Setup: Premium user within limits
            (mockGetUserPlanAccess as any).mockResolvedValue({
              hasActiveSubscription: true,
              plan: {
                id: 2,
                nombre: planName,
                nivel: 2,
                contenido_premium: true,
                es_plan_pago: true,
                calidad_max: 'FHD',
                max_descargas: maxDownloads,
                max_dispositivos: 3,
                max_visualizaciones: 0
              },
              suscripcion: {
                id: 1,
                fecha_inicio: new Date(),
                fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                dias_restantes: 30
              }
            });

            (mockCanDownload as any).mockResolvedValue({
              allowed: true,
              current: currentDownloads,
              max: maxDownloads
            });

            mockRequest.user!.id = userId;

            // Execute
            await checkDownloadPermission(
              mockRequest as AuthRequest,
              mockResponse as Response,
              mockNext
            );

            // Verify: Should call next() to allow download
            expect(mockNext).toHaveBeenCalled();
            expect(statusMock).not.toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow premium users with unlimited downloads (-1)', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            userId: fc.integer({ min: 1, max: 10000 }),
            planName: fc.constantFrom('Ultimate', 'Unlimited', 'Enterprise'),
            currentDownloads: fc.integer({ min: 0, max: 1000 })
          }),
          async ({ userId, planName, currentDownloads }) => {
            // Setup: Premium user with unlimited downloads
            (mockGetUserPlanAccess as any).mockResolvedValue({
              hasActiveSubscription: true,
              plan: {
                id: 3,
                nombre: planName,
                nivel: 3,
                contenido_premium: true,
                es_plan_pago: true,
                calidad_max: '4K',
                max_descargas: -1, // Unlimited
                max_dispositivos: 5,
                max_visualizaciones: 0
              },
              suscripcion: {
                id: 1,
                fecha_inicio: new Date(),
                fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                dias_restantes: 30
              }
            });

            (mockCanDownload as any).mockResolvedValue({
              allowed: true,
              current: currentDownloads,
              max: -1
            });

            mockRequest.user!.id = userId;

            // Execute
            await checkDownloadPermission(
              mockRequest as AuthRequest,
              mockResponse as Response,
              mockNext
            );

            // Verify: Should always allow download
            expect(mockNext).toHaveBeenCalled();
            expect(statusMock).not.toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Authentication checks', () => {
    it('should reject unauthenticated requests', async () => {
      mockRequest.user = undefined;

      await checkDownloadPermission(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'NOT_AUTHENTICATED'
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('Error handling', () => {
    it('should handle service errors gracefully', async () => {
      mockGetUserPlanAccess.mockRejectedValue(
        new Error('Database connection failed')
      );

      await checkDownloadPermission(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INTERNAL_ERROR'
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('Unit Tests - Specific Scenarios', () => {
    // Validates: Requirements 4.1, 4.2, 4.5
    
    it('should block free user from download', async () => {
      (mockGetUserPlanAccess as any).mockResolvedValue({
        hasActiveSubscription: false,
        plan: {
          id: 0,
          nombre: 'Gratis',
          nivel: 0,
          contenido_premium: false,
          es_plan_pago: false,
          calidad_max: 'SD',
          max_descargas: 0,
          max_dispositivos: 1,
          max_visualizaciones: 10
        },
        suscripcion: null
      });

      (mockCanDownload as any).mockResolvedValue({
        allowed: false,
        current: 0,
        max: 0
      });

      await checkDownloadPermission(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(403);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'FREE_USER_DOWNLOAD_BLOCKED',
          message: expect.stringContaining('premium'),
          details: expect.objectContaining({
            upgrade_required: true,
            current_plan: 'Gratis'
          })
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should allow premium user to download', async () => {
      (mockGetUserPlanAccess as any).mockResolvedValue({
        hasActiveSubscription: true,
        plan: {
          id: 2,
          nombre: 'Premium',
          nivel: 2,
          contenido_premium: true,
          es_plan_pago: true,
          calidad_max: 'FHD',
          max_descargas: 10,
          max_dispositivos: 3,
          max_visualizaciones: 0
        },
        suscripcion: {
          id: 1,
          fecha_inicio: new Date(),
          fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          dias_restantes: 30
        }
      });

      (mockCanDownload as any).mockResolvedValue({
        allowed: true,
        current: 5,
        max: 10
      });

      await checkDownloadPermission(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalled();
      expect(statusMock).not.toHaveBeenCalled();
    });

    it('should block premium user after exceeding limit', async () => {
      (mockGetUserPlanAccess as any).mockResolvedValue({
        hasActiveSubscription: true,
        plan: {
          id: 2,
          nombre: 'Premium',
          nivel: 2,
          contenido_premium: true,
          es_plan_pago: true,
          calidad_max: 'FHD',
          max_descargas: 10,
          max_dispositivos: 3,
          max_visualizaciones: 0
        },
        suscripcion: {
          id: 1,
          fecha_inicio: new Date(),
          fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          dias_restantes: 30
        }
      });

      (mockCanDownload as any).mockResolvedValue({
        allowed: false,
        current: 10,
        max: 10
      });

      await checkDownloadPermission(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(429);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'DOWNLOAD_LIMIT_EXCEEDED',
          message: expect.stringContaining('límite'),
          details: expect.objectContaining({
            current: 10,
            max: 10,
            plan: 'Premium'
          })
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should block unauthenticated user', async () => {
      mockRequest.user = undefined;

      await checkDownloadPermission(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'NOT_AUTHENTICATED',
          message: expect.stringContaining('autenticado')
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle edge case: premium user with 0 max downloads', async () => {
      (mockGetUserPlanAccess as any).mockResolvedValue({
        hasActiveSubscription: true,
        plan: {
          id: 2,
          nombre: 'Premium Basic',
          nivel: 1,
          contenido_premium: true,
          es_plan_pago: true,
          calidad_max: 'HD',
          max_descargas: 0, // No downloads allowed
          max_dispositivos: 2,
          max_visualizaciones: 0
        },
        suscripcion: {
          id: 1,
          fecha_inicio: new Date(),
          fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          dias_restantes: 30
        }
      });

      (mockCanDownload as any).mockResolvedValue({
        allowed: false,
        current: 0,
        max: 0
      });

      await checkDownloadPermission(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(429);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'DOWNLOAD_LIMIT_EXCEEDED'
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle edge case: expired premium subscription', async () => {
      (mockGetUserPlanAccess as any).mockResolvedValue({
        hasActiveSubscription: false,
        plan: {
          id: 0,
          nombre: 'Gratis',
          nivel: 0,
          contenido_premium: false,
          es_plan_pago: false,
          calidad_max: 'SD',
          max_descargas: 0,
          max_dispositivos: 1,
          max_visualizaciones: 10
        },
        suscripcion: null
      });

      (mockCanDownload as any).mockResolvedValue({
        allowed: false,
        current: 0,
        max: 0
      });

      await checkDownloadPermission(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(403);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'FREE_USER_DOWNLOAD_BLOCKED'
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });
  });
});
