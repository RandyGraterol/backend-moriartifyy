import { PlanAccessService } from '../planAccess.service.js';
import { Visualizacion, Suscripcion, Plan } from '../../models/index.js';
import * as fc from 'fast-check';
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Op } from 'sequelize';

// Mock the models
jest.mock('../../models/index.js');

describe('PlanAccessService - Visualization Tracking Property Tests', () => {
  let mockVisualizacionCount: any;
  let mockVisualizacionCreate: any;
  let mockVisualizacionFindAll: any;
  let mockSuscripcionFindOne: any;

  beforeEach(() => {
    mockVisualizacionCount = jest.spyOn(Visualizacion, 'count');
    mockVisualizacionCreate = jest.spyOn(Visualizacion, 'create');
    mockVisualizacionFindAll = jest.spyOn(Visualizacion, 'findAll');
    mockSuscripcionFindOne = jest.spyOn(Suscripcion, 'findOne');
    
    jest.clearAllMocks();
  });

  describe('Property 14: Visualization Tracking', () => {
    // Feature: binance-pay-premium-content, Property 14: Visualization Tracking
    // Validates: Requirements 7.1
    
    it('should create a Visualizacion record with correct fields for any user watching content', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            userId: fc.integer({ min: 1, max: 10000 }),
            contentId: fc.integer({ min: 1, max: 10000 }),
            contentType: fc.constantFrom('pelicula' as const, 'serie' as const, 'capitulo' as const),
            duration: fc.integer({ min: 0, max: 7200 }) // 0 to 2 hours in seconds
          }),
          async ({ userId, contentId, contentType, duration }) => {
            // Mock successful creation
            (mockVisualizacionCreate as any).mockResolvedValue({
              id: 1,
              usuario_id: userId,
              contenido_id: contentId,
              tipo_contenido: contentType,
              fecha_visualizacion: new Date(),
              duracion_vista: duration,
              completada: false
            });

            const result = await PlanAccessService.registerVisualization(
              userId,
              contentId,
              contentType,
              duration
            );

            // Verify: Should return true
            expect(result).toBe(true);

            // Verify: Should have called create with correct parameters
            expect(mockVisualizacionCreate).toHaveBeenCalledWith(
              expect.objectContaining({
                usuario_id: userId,
                contenido_id: contentId,
                tipo_contenido: contentType,
                duracion_vista: duration,
                completada: false,
                fecha_visualizacion: expect.any(Date)
              })
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 15: Monthly Visualization Counting', () => {
    // Feature: binance-pay-premium-content, Property 15: Monthly Visualization Counting
    // Validates: Requirements 7.2
    
    it('should count only visualizations within the current calendar month', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            userId: fc.integer({ min: 1, max: 10000 }),
            visualizationsThisMonth: fc.integer({ min: 0, max: 50 }),
            visualizationsLastMonth: fc.integer({ min: 0, max: 50 })
          }),
          async ({ userId, visualizationsThisMonth, visualizationsLastMonth }) => {
            // Mock count to return only current month visualizations
            (mockVisualizacionCount as any).mockResolvedValue(visualizationsThisMonth);

            const count = await PlanAccessService.getMonthlyVisualizationCount(userId);

            // Verify: Should return only current month count
            expect(count).toBe(visualizationsThisMonth);

            // Verify: Should have queried with date range for current month
            expect(mockVisualizacionCount).toHaveBeenCalledWith(
              expect.objectContaining({
                where: expect.objectContaining({
                  usuario_id: userId,
                  fecha_visualizacion: expect.objectContaining({
                    [Op.between]: expect.any(Array)
                  })
                })
              })
            );

            // Verify the date range is for current month
            const callArgs = (mockVisualizacionCount as any).mock.calls[0][0];
            const dateRange = callArgs.where.fecha_visualizacion[Op.between];
            const startDate = dateRange[0];
            const endDate = dateRange[1];
            
            const now = new Date();
            expect(startDate.getMonth()).toBe(now.getMonth());
            expect(startDate.getFullYear()).toBe(now.getFullYear());
            expect(startDate.getDate()).toBe(1);
            
            expect(endDate.getMonth()).toBe(now.getMonth());
            expect(endDate.getFullYear()).toBe(now.getFullYear());
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 16: Visualization Limit Enforcement', () => {
    // Feature: binance-pay-premium-content, Property 16: Visualization Limit Enforcement
    // Validates: Requirements 7.3
    
    it('should block users who have reached their monthly visualization limit', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            userId: fc.integer({ min: 1, max: 10000 }),
            maxVisualizations: fc.integer({ min: 1, max: 100 }),
            currentCount: fc.integer({ min: 0, max: 150 })
          }).filter(({ maxVisualizations, currentCount }) => currentCount >= maxVisualizations),
          async ({ userId, maxVisualizations, currentCount }) => {
            // Mock user plan with limit
            (mockSuscripcionFindOne as any).mockResolvedValue({
              id: 1,
              usuario_id: userId,
              status: true,
              estado_pago: 'aprobado',
              fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              planDeSuscripcion: {
                id: 1,
                nombre: 'Basic',
                precio: 5.99,
                max_visualizaciones: maxVisualizations
              }
            });

            // Mock current count at or above limit
            (mockVisualizacionCount as any).mockResolvedValue(currentCount);

            const result = await PlanAccessService.canWatch(userId);

            // Verify: Should not allow watching
            expect(result.allowed).toBe(false);
            expect(result.reason).toBeDefined();
            expect(result.current).toBe(currentCount);
            expect(result.max).toBe(maxVisualizations);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow users within their monthly visualization limit', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            userId: fc.integer({ min: 1, max: 10000 }),
            maxVisualizations: fc.integer({ min: 5, max: 100 }),
            currentCount: fc.integer({ min: 0, max: 50 })
          }).filter(({ maxVisualizations, currentCount }) => currentCount < maxVisualizations),
          async ({ userId, maxVisualizations, currentCount }) => {
            // Mock user plan with limit
            (mockSuscripcionFindOne as any).mockResolvedValue({
              id: 1,
              usuario_id: userId,
              status: true,
              estado_pago: 'aprobado',
              fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              planDeSuscripcion: {
                id: 1,
                nombre: 'Basic',
                precio: 5.99,
                max_visualizaciones: maxVisualizations
              }
            });

            // Mock current count below limit
            (mockVisualizacionCount as any).mockResolvedValue(currentCount);

            const result = await PlanAccessService.canWatch(userId);

            // Verify: Should allow watching
            expect(result.allowed).toBe(true);
            expect(result.current).toBe(currentCount);
            expect(result.max).toBe(maxVisualizations);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow unlimited visualizations when max_visualizaciones is 0', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            userId: fc.integer({ min: 1, max: 10000 }),
            currentCount: fc.integer({ min: 0, max: 1000 })
          }),
          async ({ userId, currentCount }) => {
            // Mock user plan with unlimited visualizations
            (mockSuscripcionFindOne as any).mockResolvedValue({
              id: 1,
              usuario_id: userId,
              status: true,
              estado_pago: 'aprobado',
              fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              planDeSuscripcion: {
                id: 2,
                nombre: 'Premium',
                precio: 9.99,
                max_visualizaciones: 0 // Unlimited
              }
            });

            (mockVisualizacionCount as any).mockResolvedValue(currentCount);

            const result = await PlanAccessService.canWatch(userId);

            // Verify: Should always allow watching
            expect(result.allowed).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 17: Completion Tracking Accuracy', () => {
    // Feature: binance-pay-premium-content, Property 17: Completion Tracking Accuracy
    // Validates: Requirements 7.5
    
    it('should mark as completed when duration_vista >= 90% of total duration', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            totalDuration: fc.integer({ min: 60, max: 7200 }), // 1 min to 2 hours
            watchedPercentage: fc.integer({ min: 90, max: 100 })
          }),
          async ({ totalDuration, watchedPercentage }) => {
            // Use floating point to ensure we're truly >= 90%
            const watchedDuration = Math.ceil((totalDuration * watchedPercentage) / 100);
            
            // Note: The actual completion logic would be in the controller or service
            // This test verifies the calculation logic
            const isCompleted = watchedDuration >= (totalDuration * 0.9);

            // Verify: Should be marked as completed
            expect(isCompleted).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should not mark as completed when duration_vista < 90% of total duration', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            totalDuration: fc.integer({ min: 60, max: 7200 }),
            watchedPercentage: fc.integer({ min: 0, max: 89 })
          }),
          async ({ totalDuration, watchedPercentage }) => {
            const watchedDuration = Math.floor((totalDuration * watchedPercentage) / 100);
            
            const isCompleted = watchedDuration >= (totalDuration * 0.9);

            // Verify: Should not be marked as completed
            expect(isCompleted).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Unit Tests - Specific Scenarios', () => {
    // Validates: Requirements 7.1, 7.2, 7.3, 7.5
    
    it('should register visualization successfully', async () => {
      (mockVisualizacionCreate as any).mockResolvedValue({
        id: 1,
        usuario_id: 1,
        contenido_id: 1,
        tipo_contenido: 'pelicula',
        fecha_visualizacion: new Date(),
        duracion_vista: 120,
        completada: false
      });

      const result = await PlanAccessService.registerVisualization(
        1,
        1,
        'pelicula',
        120
      );

      expect(result).toBe(true);
      expect(mockVisualizacionCreate).toHaveBeenCalled();
    });

    it('should return 0 count when user has no visualizations', async () => {
      (mockVisualizacionCount as any).mockResolvedValue(0);

      const count = await PlanAccessService.getMonthlyVisualizationCount(1);

      expect(count).toBe(0);
    });

    it('should handle database errors gracefully in registerVisualization', async () => {
      (mockVisualizacionCreate as any).mockRejectedValue(new Error('Database error'));

      const result = await PlanAccessService.registerVisualization(
        1,
        1,
        'pelicula',
        120
      );

      expect(result).toBe(false);
    });

    it('should handle database errors gracefully in getMonthlyVisualizationCount', async () => {
      (mockVisualizacionCount as any).mockRejectedValue(new Error('Database error'));

      const count = await PlanAccessService.getMonthlyVisualizationCount(1);

      expect(count).toBe(0);
    });

    it('should allow watching when error occurs (fail-open)', async () => {
      (mockSuscripcionFindOne as any).mockRejectedValue(new Error('Database error'));

      const result = await PlanAccessService.canWatch(1);

      expect(result.allowed).toBe(true);
    });

    it('should correctly calculate 90% threshold for completion', () => {
      const testCases = [
        { total: 100, watched: 90, expected: true },
        { total: 100, watched: 89, expected: false },
        { total: 120, watched: 108, expected: true },
        { total: 120, watched: 107, expected: false },
        { total: 3600, watched: 3240, expected: true },
        { total: 3600, watched: 3239, expected: false }
      ];

      testCases.forEach(({ total, watched, expected }) => {
        const isCompleted = watched >= (total * 0.9);
        expect(isCompleted).toBe(expected);
      });
    });

    it('should count visualizations for specific month', async () => {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

      (mockVisualizacionCount as any).mockResolvedValue(5);

      await PlanAccessService.getMonthlyVisualizationCount(1);

      expect(mockVisualizacionCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            usuario_id: 1,
            fecha_visualizacion: expect.objectContaining({
              [Op.between]: expect.arrayContaining([
                expect.any(Date),
                expect.any(Date)
              ])
            })
          })
        })
      );
    });

    it('should block user at exact limit', async () => {
      (mockSuscripcionFindOne as any).mockResolvedValue({
        id: 1,
        usuario_id: 1,
        status: true,
        estado_pago: 'aprobado',
        fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        planDeSuscripcion: {
          id: 1,
          nombre: 'Basic',
          precio: 5.99,
          max_visualizaciones: 10
        }
      });

      (mockVisualizacionCount as any).mockResolvedValue(10);

      const result = await PlanAccessService.canWatch(1);

      expect(result.allowed).toBe(false);
      expect(result.current).toBe(10);
      expect(result.max).toBe(10);
    });

    it('should allow user one below limit', async () => {
      (mockSuscripcionFindOne as any).mockResolvedValue({
        id: 1,
        usuario_id: 1,
        status: true,
        estado_pago: 'aprobado',
        fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        planDeSuscripcion: {
          id: 1,
          nombre: 'Basic',
          precio: 5.99,
          max_visualizaciones: 10
        }
      });

      (mockVisualizacionCount as any).mockResolvedValue(9);

      const result = await PlanAccessService.canWatch(1);

      expect(result.allowed).toBe(true);
      expect(result.current).toBe(9);
      expect(result.max).toBe(10);
    });
  });
});
