/**
 * Property-Based Tests for Content Access Middleware
 * 
 * Feature: binance-pay-premium-content
 * Tests: Property 5 (Free User Content Restrictions - chapter part)
 *        Property 6 (Premium User Universal Access)
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Request, Response, NextFunction } from 'express';
import { checkChapterAccess } from '../contentAccess.middleware.js';
import { AuthRequest } from '../auth.js';
import { PlanAccessService } from '../../services/planAccess.service.js';
import { Capitulo } from '../../models/capitulos.model.js';
import * as fc from 'fast-check';

// Mock dependencies
jest.mock('../../services/planAccess.service.js');
jest.mock('../../models/capitulos.model.js');

describe('ContentAccessMiddleware - Property-Based Tests', () => {
  let mockRequest: Partial<AuthRequest>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;
  let jsonMock: any;
  let statusMock: any;

  beforeEach(() => {
    jsonMock = jest.fn();
    statusMock = jest.fn(() => ({ json: jsonMock }));
    
    mockRequest = {
      user: { 
        id: 1, 
        tipo_user: 'cliente',
        correo: 'test@example.com',
        nombre: 'Test',
        apellido: 'User'
      },
      params: { id: '1' }
    };
    
    mockResponse = {
      status: statusMock,
      json: jsonMock
    } as any;
    
    mockNext = jest.fn() as any;
    
    jest.clearAllMocks();
  });

  describe('Property 5: Free User Content Restrictions (Chapter Part)', () => {
    /**
     * Property 5: Free User Content Restrictions
     * For any user without an active paid subscription (es_plan_pago=false),
     * attempting to access premium chapters (es_premium=true) should result
     * in a 403 Forbidden response with an upgrade prompt.
     * 
     * Validates: Requirements 5.4
     */
    it('should block free users from accessing premium chapters across all inputs', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }), // userId
          fc.integer({ min: 1, max: 10000 }), // chapterId
          fc.string({ minLength: 1, maxLength: 100 }), // chapterTitle
          async (userId, chapterId, chapterTitle) => {
            // Setup: Free user (es_plan_pago = false)
            mockRequest.user = { 
              id: userId, 
              tipo_user: 'cliente',
              correo: 'test@example.com',
              nombre: 'Test',
              apellido: 'User'
            };
            mockRequest.params = { id: chapterId.toString() };

            // Mock chapter as premium
            const mockChapter = {
              id: chapterId,
              titulo: chapterTitle,
              es_premium: true
            };
            (Capitulo.findByPk as any) = (jest.fn() as any).mockResolvedValue(mockChapter);

            // Mock user as free (no paid plan)
            (PlanAccessService.canAccessPremium as any) = (jest.fn() as any).mockResolvedValue(false);
            (PlanAccessService.getUserPlanAccess as any) = (jest.fn() as any).mockResolvedValue({
              hasActiveSubscription: false,
              plan: { nombre: 'Gratis', es_plan_pago: false },
              suscripcion: null
            });

            // Execute
            await checkChapterAccess(
              mockRequest as AuthRequest,
              mockResponse as Response,
              mockNext
            );

            // Verify: Should return 403 with upgrade prompt
            expect(statusMock).toHaveBeenCalledWith(403);
            expect(jsonMock).toHaveBeenCalledWith(
              expect.objectContaining({
                success: false,
                code: 'PREMIUM_CONTENT_ACCESS_DENIED',
                message: expect.stringContaining('premium'),
                details: expect.objectContaining({
                  chapter_id: chapterId,
                  is_premium: true,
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

    it('should allow free users to access non-premium chapters', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }), // userId
          fc.integer({ min: 1, max: 10000 }), // chapterId
          fc.string({ minLength: 1, maxLength: 100 }), // chapterTitle
          async (userId, chapterId, chapterTitle) => {
            // Setup: Free user
            mockRequest.user = { 
              id: userId, 
              tipo_user: 'cliente',
              correo: 'test@example.com',
              nombre: 'Test',
              apellido: 'User'
            };
            mockRequest.params = { id: chapterId.toString() };

            // Mock chapter as non-premium
            const mockChapter = {
              id: chapterId,
              titulo: chapterTitle,
              es_premium: false
            };
            (Capitulo.findByPk as any) = (jest.fn() as any).mockResolvedValue(mockChapter);

            // Execute
            await checkChapterAccess(
              mockRequest as AuthRequest,
              mockResponse as Response,
              mockNext
            );

            // Verify: Should allow access (call next())
            expect(mockNext).toHaveBeenCalled();
            expect(statusMock).not.toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 6: Premium User Universal Access', () => {
    /**
     * Property 6: Premium User Universal Access
     * For any user with an active paid subscription (es_plan_pago=true),
     * accessing any chapter regardless of es_premium status should be allowed,
     * subject only to visualization limits.
     * 
     * Validates: Requirements 5.5
     */
    it('should allow premium users to access all chapters regardless of premium status', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }), // userId
          fc.integer({ min: 1, max: 10000 }), // chapterId
          fc.boolean(), // es_premium (any value)
          fc.string({ minLength: 1, maxLength: 100 }), // chapterTitle
          async (userId, chapterId, isPremium, chapterTitle) => {
            // Setup: Premium user (es_plan_pago = true)
            mockRequest.user = { 
              id: userId, 
              tipo_user: 'cliente',
              correo: 'test@example.com',
              nombre: 'Test',
              apellido: 'User'
            };
            mockRequest.params = { id: chapterId.toString() };

            // Mock chapter with any premium status
            const mockChapter = {
              id: chapterId,
              titulo: chapterTitle,
              es_premium: isPremium
            };
            (Capitulo.findByPk as any) = (jest.fn() as any).mockResolvedValue(mockChapter);

            // Mock user as premium (has paid plan)
            (PlanAccessService.canAccessPremium as any) = (jest.fn() as any).mockResolvedValue(true);

            // Execute
            await checkChapterAccess(
              mockRequest as AuthRequest,
              mockResponse as Response,
              mockNext
            );

            // Verify: Should allow access (call next())
            expect(mockNext).toHaveBeenCalled();
            expect(statusMock).not.toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow premium users to access premium chapters specifically', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }), // userId
          fc.integer({ min: 1, max: 10000 }), // chapterId
          fc.string({ minLength: 1, maxLength: 100 }), // chapterTitle
          async (userId, chapterId, chapterTitle) => {
            // Setup: Premium user
            mockRequest.user = { 
              id: userId, 
              tipo_user: 'cliente',
              correo: 'test@example.com',
              nombre: 'Test',
              apellido: 'User'
            };
            mockRequest.params = { id: chapterId.toString() };

            // Mock chapter as premium
            const mockChapter = {
              id: chapterId,
              titulo: chapterTitle,
              es_premium: true
            };
            (Capitulo.findByPk as any) = (jest.fn() as any).mockResolvedValue(mockChapter);

            // Mock user as premium
            (PlanAccessService.canAccessPremium as any) = (jest.fn() as any).mockResolvedValue(true);

            // Execute
            await checkChapterAccess(
              mockRequest as AuthRequest,
              mockResponse as Response,
              mockNext
            );

            // Verify: Should allow access
            expect(mockNext).toHaveBeenCalled();
            expect(statusMock).not.toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should reject unauthenticated users', async () => {
      mockRequest.user = undefined;

      await checkChapterAccess(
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

    it('should reject invalid chapter IDs', async () => {
      mockRequest.params = { id: 'invalid' };

      await checkChapterAccess(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'INVALID_CHAPTER_ID'
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should return 404 for non-existent chapters', async () => {
      (Capitulo.findByPk as any) = (jest.fn() as any).mockResolvedValue(null);

      await checkChapterAccess(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(statusMock).toHaveBeenCalledWith(404);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          code: 'CHAPTER_NOT_FOUND'
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle database errors gracefully', async () => {
      (Capitulo.findByPk as any) = (jest.fn() as any).mockRejectedValue(new Error('Database error'));

      await checkChapterAccess(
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

  describe('Integration with PlanAccessService', () => {
    it('should correctly call PlanAccessService methods', async () => {
      const mockChapter = {
        id: 1,
        titulo: 'Test Chapter',
        es_premium: true
      };
      (Capitulo.findByPk as any) = (jest.fn() as any).mockResolvedValue(mockChapter);
      (PlanAccessService.canAccessPremium as any) = (jest.fn() as any).mockResolvedValue(false);
      (PlanAccessService.getUserPlanAccess as any) = (jest.fn() as any).mockResolvedValue({
        hasActiveSubscription: false,
        plan: { nombre: 'Gratis', es_plan_pago: false },
        suscripcion: null
      });

      await checkChapterAccess(
        mockRequest as AuthRequest,
        mockResponse as Response,
        mockNext
      );

      expect(PlanAccessService.canAccessPremium).toHaveBeenCalledWith(1);
      expect(PlanAccessService.getUserPlanAccess).toHaveBeenCalledWith(1);
    });
  });
});
