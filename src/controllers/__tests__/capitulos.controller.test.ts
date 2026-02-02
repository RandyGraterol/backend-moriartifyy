/**
 * Chapter Premium Toggle Property Tests
 * 
 * Tests Property 9: Chapter Premium Toggle Persistence
 * Validates: Requirements 5.2
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Response } from 'express';
import { CapitulosController } from '../capitulos.controller';
import { Capitulo } from '@models/index.js';
import { AuthRequest } from '@middlewares/auth.js';
import * as fc from 'fast-check';

// Mock the Capitulo model
jest.mock('@models/index.js');

describe('CapitulosController - Premium Toggle', () => {
  let mockRequest: Partial<AuthRequest>;
  let mockResponse: Partial<Response>;
  let responseJson: any;
  let responseStatus: any;

  beforeEach(() => {
    jest.clearAllMocks();

    // Setup response mock
    responseJson = jest.fn().mockReturnThis();
    responseStatus = jest.fn().mockReturnThis();

    mockResponse = {
      json: responseJson,
      status: responseStatus,
    } as any;

    // Setup default admin request
    mockRequest = {
      user: {
        id: 1,
        correo: 'admin@example.com',
        tipo_user: 'admin',
        nombre: 'Admin',
        apellido: 'User',
      },
      body: {},
      params: {},
    };

    // Setup model mocks
    (Capitulo.findByPk as any) = jest.fn();
    (Capitulo.update as any) = jest.fn();
  });

  describe('Property 9: Chapter Premium Toggle Persistence', () => {
    // Feature: binance-pay-premium-content, Property 9: Chapter Premium Toggle Persistence
    // Validates: Requirements 5.2

    it('should persist premium status toggle for any chapter and boolean value', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            chapterId: fc.integer({ min: 1, max: 10000 }),
            chapterTitle: fc.string({ minLength: 1, maxLength: 100 }),
            initialPremiumStatus: fc.boolean(),
            newPremiumStatus: fc.boolean(),
          }),
          async ({ chapterId, chapterTitle, initialPremiumStatus, newPremiumStatus }) => {
            // Setup: Mock chapter with initial status
            const mockUpdate: any = (jest.fn() as any).mockResolvedValue(true);
            const mockChapter: any = {
              id: chapterId,
              titulo: chapterTitle,
              es_premium: initialPremiumStatus,
              update: mockUpdate,
            };

            (Capitulo.findByPk as any).mockResolvedValue(mockChapter);

            // Simulate the update by changing the value
            mockUpdate.mockImplementation(async (updates: any) => {
              mockChapter.es_premium = updates.es_premium;
              return true;
            });

            mockRequest.params = { id: chapterId.toString() };
            mockRequest.body = { es_premium: newPremiumStatus };

            // Execute
            await CapitulosController.toggleChapterPremium(
              mockRequest as AuthRequest,
              mockResponse as Response
            );

            // Verify: Database update was called with correct value
            expect(mockUpdate).toHaveBeenCalledWith({ es_premium: newPremiumStatus });

            // Verify: Response indicates success
            expect(responseJson).toHaveBeenCalledWith(
              expect.objectContaining({
                success: true,
                data: expect.objectContaining({
                  id: chapterId,
                  es_premium: newPremiumStatus,
                }),
              })
            );

            // Verify: The chapter's premium status was updated
            expect(mockChapter.es_premium).toBe(newPremiumStatus);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle toggling from false to true', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          async (chapterId) => {
            const mockUpdate: any = (jest.fn() as any).mockResolvedValue(true);
            const mockChapter: any = {
              id: chapterId,
              titulo: 'Test Chapter',
              es_premium: false,
              update: mockUpdate,
            };

            mockUpdate.mockImplementation(async (updates: any) => {
              mockChapter.es_premium = updates.es_premium;
              return true;
            });

            (Capitulo.findByPk as any).mockResolvedValue(mockChapter);

            mockRequest.params = { id: chapterId.toString() };
            mockRequest.body = { es_premium: true };

            await CapitulosController.toggleChapterPremium(
              mockRequest as AuthRequest,
              mockResponse as Response
            );

            expect(mockUpdate).toHaveBeenCalledWith({ es_premium: true });
            expect(mockChapter.es_premium).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle toggling from true to false', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 10000 }),
          async (chapterId) => {
            const mockUpdate: any = (jest.fn() as any).mockResolvedValue(true);
            const mockChapter: any = {
              id: chapterId,
              titulo: 'Premium Chapter',
              es_premium: true,
              update: mockUpdate,
            };

            mockUpdate.mockImplementation(async (updates: any) => {
              mockChapter.es_premium = updates.es_premium;
              return true;
            });

            (Capitulo.findByPk as any).mockResolvedValue(mockChapter);

            mockRequest.params = { id: chapterId.toString() };
            mockRequest.body = { es_premium: false };

            await CapitulosController.toggleChapterPremium(
              mockRequest as AuthRequest,
              mockResponse as Response
            );

            expect(mockUpdate).toHaveBeenCalledWith({ es_premium: false });
            expect(mockChapter.es_premium).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should maintain idempotency - setting same value twice', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            chapterId: fc.integer({ min: 1, max: 10000 }),
            premiumStatus: fc.boolean(),
          }),
          async ({ chapterId, premiumStatus }) => {
            const mockUpdate: any = (jest.fn() as any).mockResolvedValue(true);
            const mockChapter: any = {
              id: chapterId,
              titulo: 'Test Chapter',
              es_premium: premiumStatus,
              update: mockUpdate,
            };

            mockUpdate.mockImplementation(async (updates: any) => {
              mockChapter.es_premium = updates.es_premium;
              return true;
            });

            (Capitulo.findByPk as any).mockResolvedValue(mockChapter);

            mockRequest.params = { id: chapterId.toString() };
            mockRequest.body = { es_premium: premiumStatus };

            // First toggle (same value)
            await CapitulosController.toggleChapterPremium(
              mockRequest as AuthRequest,
              mockResponse as Response
            );

            const firstCallCount = mockUpdate.mock.calls.length;
            const firstStatus = mockChapter.es_premium;

            // Reset mocks for second call
            jest.clearAllMocks();
            responseJson = jest.fn().mockReturnThis();
            responseStatus = jest.fn().mockReturnThis();
            mockResponse.json = responseJson;
            mockResponse.status = responseStatus;

            // Second toggle (same value again)
            await CapitulosController.toggleChapterPremium(
              mockRequest as AuthRequest,
              mockResponse as Response
            );

            // Both calls should succeed and maintain the same value
            expect(mockChapter.es_premium).toBe(premiumStatus);
            expect(firstStatus).toBe(premiumStatus);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Batch Update Property Tests', () => {
    it('should update multiple chapters with same premium status', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            chapterIds: fc.array(fc.integer({ min: 1, max: 10000 }), { minLength: 1, maxLength: 50 }),
            premiumStatus: fc.boolean(),
          }),
          async ({ chapterIds, premiumStatus }) => {
            // Remove duplicates
            const uniqueIds = [...new Set(chapterIds)];

            (Capitulo.update as any).mockResolvedValue([uniqueIds.length]);

            mockRequest.body = {
              chapter_ids: uniqueIds,
              es_premium: premiumStatus,
            };

            await CapitulosController.batchUpdatePremiumStatus(
              mockRequest as AuthRequest,
              mockResponse as Response
            );

            // Verify: Update was called with correct parameters
            expect(Capitulo.update).toHaveBeenCalledWith(
              { es_premium: premiumStatus },
              {
                where: {
                  id: uniqueIds,
                },
              }
            );

            // Verify: Response indicates correct count
            expect(responseJson).toHaveBeenCalledWith(
              expect.objectContaining({
                success: true,
                data: expect.objectContaining({
                  updated_count: uniqueIds.length,
                  es_premium: premiumStatus,
                }),
              })
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Authorization Tests', () => {
    it('should reject non-admin users', async () => {
      mockRequest.user!.tipo_user = 'cliente';
      mockRequest.params = { id: '1' };
      mockRequest.body = { es_premium: true };

      await CapitulosController.toggleChapterPremium(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(responseStatus).toHaveBeenCalledWith(403);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'ADMIN_REQUIRED',
        })
      );
    });

    it('should allow admin users', async () => {
      const mockUpdate: any = (jest.fn() as any).mockResolvedValue(true);
      const mockChapter: any = {
        id: 1,
        titulo: 'Test',
        es_premium: false,
        update: mockUpdate,
      };

      (Capitulo.findByPk as any).mockResolvedValue(mockChapter);

      mockRequest.user!.tipo_user = 'admin';
      mockRequest.params = { id: '1' };
      mockRequest.body = { es_premium: true };

      await CapitulosController.toggleChapterPremium(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(mockUpdate).toHaveBeenCalled();
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
        })
      );
    });
  });

  describe('Validation Tests', () => {
    it('should reject invalid es_premium type', async () => {
      mockRequest.params = { id: '1' };
      mockRequest.body = { es_premium: 'invalid' };

      await CapitulosController.toggleChapterPremium(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(responseStatus).toHaveBeenCalledWith(400);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'VALIDATION_ERROR',
        })
      );
    });

    it('should reject non-existent chapter', async () => {
      (Capitulo.findByPk as any).mockResolvedValue(null);

      mockRequest.params = { id: '999' };
      mockRequest.body = { es_premium: true };

      await CapitulosController.toggleChapterPremium(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(responseStatus).toHaveBeenCalledWith(404);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'CHAPTER_NOT_FOUND',
        })
      );
    });

    it('should reject empty chapter_ids array in batch update', async () => {
      mockRequest.body = {
        chapter_ids: [],
        es_premium: true,
      };

      await CapitulosController.batchUpdatePremiumStatus(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(responseStatus).toHaveBeenCalledWith(400);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'VALIDATION_ERROR',
        })
      );
    });

    it('should reject non-array chapter_ids in batch update', async () => {
      mockRequest.body = {
        chapter_ids: 'not-an-array',
        es_premium: true,
      };

      await CapitulosController.batchUpdatePremiumStatus(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(responseStatus).toHaveBeenCalledWith(400);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'VALIDATION_ERROR',
        })
      );
    });
  });

  describe('Error Handling', () => {
    it('should handle database errors gracefully', async () => {
      (Capitulo.findByPk as any).mockRejectedValue(new Error('Database error'));

      mockRequest.params = { id: '1' };
      mockRequest.body = { es_premium: true };

      await CapitulosController.toggleChapterPremium(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(responseStatus).toHaveBeenCalledWith(500);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'INTERNAL_ERROR',
        })
      );
    });

    it('should handle batch update database errors', async () => {
      (Capitulo.update as any).mockRejectedValue(new Error('Database error'));

      mockRequest.body = {
        chapter_ids: [1, 2, 3],
        es_premium: true,
      };

      await CapitulosController.batchUpdatePremiumStatus(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(responseStatus).toHaveBeenCalledWith(500);
      expect(responseJson).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: 'INTERNAL_ERROR',
        })
      );
    });
  });
});
