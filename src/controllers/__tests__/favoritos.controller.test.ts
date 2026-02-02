import { Response } from 'express';
import { FavoritosController } from '../favoritos.controller.js';
import { Favorito, Pelicula, Serie } from '../../models/index.js';
import { AuthRequest } from '../../middlewares/auth.js';
import * as fc from 'fast-check';
import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// Mock the models
jest.mock('../../models/index.js');

describe('FavoritosController - Property-Based Tests', () => {
  let mockRequest: Partial<AuthRequest>;
  let mockResponse: Partial<Response>;
  let jsonMock: any;
  let statusMock: any;
  let mockFavoritoFindOne: any;
  let mockFavoritoFindAll: any;
  let mockFavoritoCreate: any;
  let mockFavoritoDestroy: any;
  let mockPeliculaFindByPk: any;
  let mockSerieFindByPk: any;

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
      },
      body: {},
      params: {}
    };
    
    mockResponse = {
      status: statusMock,
      json: jsonMock
    } as any;
    
    // Get mocked methods
    mockFavoritoFindOne = jest.spyOn(Favorito, 'findOne');
    mockFavoritoFindAll = jest.spyOn(Favorito, 'findAll');
    mockFavoritoCreate = jest.spyOn(Favorito, 'create');
    mockPeliculaFindByPk = jest.spyOn(Pelicula, 'findByPk');
    mockSerieFindByPk = jest.spyOn(Serie, 'findByPk');
    
    jest.clearAllMocks();
  });

  describe('Property 11: Favorite Operations Idempotence', () => {
    // Feature: binance-pay-premium-content, Property 11: Favorite Operations Idempotence
    // Validates: Requirements 6.5
    
    it('should maintain idempotence - toggling twice returns to original state', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            userId: fc.integer({ min: 1, max: 10000 }),
            contentId: fc.integer({ min: 1, max: 10000 }),
            contentType: fc.constantFrom('pelicula' as const, 'serie' as const),
            initiallyFavorited: fc.boolean()
          }),
          async ({ userId, contentId, contentType, initiallyFavorited }) => {
            // Clear all mocks before each property test iteration
            jest.clearAllMocks();
            jsonMock = jest.fn();
            statusMock = jest.fn().mockReturnValue({ json: jsonMock });
            mockResponse.status = statusMock;
            mockResponse.json = jsonMock;
            
            mockRequest.user!.id = userId;
            mockRequest.body = {
              contenido_id: contentId,
              tipo_contenido: contentType
            };

            // First toggle
            if (initiallyFavorited) {
              // Exists, will be removed
              const mockFavorito = {
                id: 1,
                usuario_id: userId,
                contenido_id: contentId,
                tipo_contenido: contentType,
                destroy: (jest.fn() as any).mockResolvedValue(true)
              };
              (mockFavoritoFindOne as any).mockResolvedValueOnce(mockFavorito);
            } else {
              // Doesn't exist, will be added
              (mockFavoritoFindOne as any).mockResolvedValueOnce(null);
              (mockFavoritoCreate as any).mockResolvedValueOnce({
                id: 1,
                usuario_id: userId,
                contenido_id: contentId,
                tipo_contenido: contentType
              });
            }

            await FavoritosController.toggleFavorito(
              mockRequest as AuthRequest,
              mockResponse as Response
            );

            const firstToggleResponse = jsonMock.mock.calls[0][0];
            
            // Reset mocks for second toggle
            jest.clearAllMocks();
            jsonMock = jest.fn();
            statusMock = jest.fn().mockReturnValue({ json: jsonMock });
            mockResponse.status = statusMock;
            mockResponse.json = jsonMock;

            // Second toggle (opposite of first)
            if (initiallyFavorited) {
              // Was removed, now add it back
              (mockFavoritoFindOne as any).mockResolvedValueOnce(null);
              (mockFavoritoCreate as any).mockResolvedValueOnce({
                id: 2,
                usuario_id: userId,
                contenido_id: contentId,
                tipo_contenido: contentType
              });
            } else {
              // Was added, now remove it
              const mockFavorito = {
                id: 1,
                usuario_id: userId,
                contenido_id: contentId,
                tipo_contenido: contentType,
                destroy: (jest.fn() as any).mockResolvedValue(true)
              };
              (mockFavoritoFindOne as any).mockResolvedValueOnce(mockFavorito);
            }

            await FavoritosController.toggleFavorito(
              mockRequest as AuthRequest,
              mockResponse as Response
            );

            const secondToggleResponse = jsonMock.mock.calls[0][0];

            // Verify idempotence: after two toggles, state should match initial state
            if (initiallyFavorited) {
              // Started favorited → removed → added back
              expect(firstToggleResponse.data.action).toBe('removed');
              expect(secondToggleResponse.data.action).toBe('added');
              expect(secondToggleResponse.data.isFavorito).toBe(true);
            } else {
              // Started not favorited → added → removed
              expect(firstToggleResponse.data.action).toBe('added');
              expect(secondToggleResponse.data.action).toBe('removed');
              expect(secondToggleResponse.data.isFavorito).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 12: Favorite Uniqueness Constraint', () => {
    // Feature: binance-pay-premium-content, Property 12: Favorite Uniqueness Constraint
    // Validates: Requirements 6.6
    
    it('should reject duplicate favorites with same usuario_id, contenido_id, and tipo_contenido', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            userId: fc.integer({ min: 1, max: 10000 }),
            contentId: fc.integer({ min: 1, max: 10000 }),
            contentType: fc.constantFrom('pelicula' as const, 'serie' as const)
          }),
          async ({ userId, contentId, contentType }) => {
            mockRequest.user!.id = userId;
            mockRequest.body = {
              contenido_id: contentId,
              tipo_contenido: contentType
            };

            // Mock content exists
            if (contentType === 'pelicula') {
              (mockPeliculaFindByPk as any).mockResolvedValue({ id: contentId });
            } else {
              (mockSerieFindByPk as any).mockResolvedValue({ id: contentId });
            }

            // Mock existing favorite
            const existingFavorito = {
              id: 1,
              usuario_id: userId,
              contenido_id: contentId,
              tipo_contenido: contentType
            };
            (mockFavoritoFindOne as any).mockResolvedValue(existingFavorito);

            await FavoritosController.addFavorito(
              mockRequest as AuthRequest,
              mockResponse as Response
            );

            // Verify: Should return 409 Conflict
            expect(statusMock).toHaveBeenCalledWith(409);
            expect(jsonMock).toHaveBeenCalledWith(
              expect.objectContaining({
                success: false,
                message: expect.stringContaining('ya está en tus favoritos')
              })
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Property 13: Favorite Retrieval Completeness', () => {
    // Feature: binance-pay-premium-content, Property 13: Favorite Retrieval Completeness
    // Validates: Requirements 6.3, 6.4
    
    it('should return exactly the set of favorited content for a user', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            userId: fc.integer({ min: 1, max: 10000 }),
            numFavorites: fc.integer({ min: 0, max: 20 })
          }),
          async ({ userId, numFavorites }) => {
            // Clear all mocks before each property test iteration
            jest.clearAllMocks();
            jsonMock = jest.fn();
            statusMock = jest.fn().mockReturnValue({ json: jsonMock });
            mockResponse.status = statusMock;
            mockResponse.json = jsonMock;
            
            mockRequest.user!.id = userId;

            // Generate random favorites
            const favorites = Array.from({ length: numFavorites }, (_, i) => ({
              id: i + 1,
              usuario_id: userId,
              contenido_id: i + 100,
              tipo_contenido: i % 2 === 0 ? 'pelicula' : 'serie',
              createdAt: new Date()
            }));

            (mockFavoritoFindAll as any).mockResolvedValue(favorites);

            // Mock content retrieval for each favorite
            (mockPeliculaFindByPk as any).mockImplementation((id: number) => {
              return Promise.resolve({
                id,
                titulo: `Content ${id}`,
                portada: 'image.jpg',
                toJSON: function() { return this; }
              });
            });
            
            (mockSerieFindByPk as any).mockImplementation((id: number) => {
              return Promise.resolve({
                id,
                titulo: `Content ${id}`,
                portada: 'image.jpg',
                toJSON: function() { return this; }
              });
            });

            await FavoritosController.getMisFavoritos(
              mockRequest as AuthRequest,
              mockResponse as Response
            );

            // Verify: Should return all favorites
            expect(jsonMock).toHaveBeenCalledWith(
              expect.objectContaining({
                success: true,
                data: expect.any(Array)
              })
            );

            const response = jsonMock.mock.calls[0][0];
            expect(response.data).toHaveLength(numFavorites);
            
            // Verify each favorite has correct structure
            if (numFavorites > 0) {
              response.data.forEach((fav: any, index: number) => {
                expect(fav).toMatchObject({
                  usuario_id: userId,
                  contenido_id: favorites[index].contenido_id,
                  tipo_contenido: favorites[index].tipo_contenido
                });
              });
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe('Unit Tests - Specific Scenarios', () => {
    // Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5
    
    it('should add a new favorite successfully', async () => {
      mockRequest.body = {
        contenido_id: 1,
        tipo_contenido: 'pelicula'
      };

      (mockPeliculaFindByPk as any).mockResolvedValue({ id: 1 });
      (mockFavoritoFindOne as any).mockResolvedValue(null);
      (mockFavoritoCreate as any).mockResolvedValue({
        id: 1,
        usuario_id: 1,
        contenido_id: 1,
        tipo_contenido: 'pelicula'
      });

      await FavoritosController.addFavorito(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(201);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            contenido_id: 1,
            tipo_contenido: 'pelicula'
          })
        })
      );
    });

    it('should remove a favorite successfully', async () => {
      mockRequest.params = { id: '1' };

      const mockFavorito = {
        id: 1,
        usuario_id: 1,
        contenido_id: 1,
        tipo_contenido: 'pelicula',
        destroy: (jest.fn() as any).mockResolvedValue(true)
      };

      (mockFavoritoFindOne as any).mockResolvedValue(mockFavorito);

      await FavoritosController.removeFavorito(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(mockFavorito.destroy).toHaveBeenCalled();
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          message: expect.stringContaining('eliminado')
        })
      );
    });

    it('should check if content is favorited', async () => {
      mockRequest.params = { tipo: 'pelicula', contenidoId: '1' };

      (mockFavoritoFindOne as any).mockResolvedValue({
        id: 1,
        usuario_id: 1,
        contenido_id: 1,
        tipo_contenido: 'pelicula'
      });

      await FavoritosController.checkFavorito(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            isFavorito: true,
            favoritoId: 1
          })
        })
      );
    });

    it('should toggle favorite from not favorited to favorited', async () => {
      mockRequest.body = {
        contenido_id: 1,
        tipo_contenido: 'pelicula'
      };

      (mockFavoritoFindOne as any).mockResolvedValue(null);
      (mockFavoritoCreate as any).mockResolvedValue({
        id: 1,
        usuario_id: 1,
        contenido_id: 1,
        tipo_contenido: 'pelicula'
      });

      await FavoritosController.toggleFavorito(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(201);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            action: 'added',
            isFavorito: true
          })
        })
      );
    });

    it('should toggle favorite from favorited to not favorited', async () => {
      mockRequest.body = {
        contenido_id: 1,
        tipo_contenido: 'pelicula'
      };

      const mockFavorito = {
        id: 1,
        usuario_id: 1,
        contenido_id: 1,
        tipo_contenido: 'pelicula',
        destroy: (jest.fn() as any).mockResolvedValue(true)
      };

      (mockFavoritoFindOne as any).mockResolvedValue(mockFavorito);

      await FavoritosController.toggleFavorito(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(mockFavorito.destroy).toHaveBeenCalled();
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: expect.objectContaining({
            action: 'removed',
            isFavorito: false
          })
        })
      );
    });

    it('should return empty array when user has no favorites', async () => {
      (mockFavoritoFindAll as any).mockResolvedValue([]);

      await FavoritosController.getMisFavoritos(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: []
        })
      );
    });

    it('should reject unauthenticated requests', async () => {
      mockRequest.user = undefined;

      await FavoritosController.addFavorito(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: expect.stringContaining('autenticado')
        })
      );
    });

    it('should reject invalid content type', async () => {
      mockRequest.body = {
        contenido_id: 1,
        tipo_contenido: 'invalid'
      };

      await FavoritosController.addFavorito(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(400);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: expect.stringContaining('pelicula')
        })
      );
    });

    it('should return 404 when content does not exist', async () => {
      mockRequest.body = {
        contenido_id: 999,
        tipo_contenido: 'pelicula'
      };

      (mockPeliculaFindByPk as any).mockResolvedValue(null);

      await FavoritosController.addFavorito(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(404);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: expect.stringContaining('no encontrado')
        })
      );
    });

    it('should return 404 when trying to remove non-existent favorite', async () => {
      mockRequest.params = { id: '999' };

      (mockFavoritoFindOne as any).mockResolvedValue(null);

      await FavoritosController.removeFavorito(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(404);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: expect.stringContaining('no encontrado')
        })
      );
    });

    it('should handle database errors gracefully', async () => {
      mockRequest.body = {
        contenido_id: 1,
        tipo_contenido: 'pelicula'
      };

      (mockPeliculaFindByPk as any).mockRejectedValue(new Error('Database error'));

      await FavoritosController.addFavorito(
        mockRequest as AuthRequest,
        mockResponse as Response
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: expect.stringContaining('Error')
        })
      );
    });
  });
});
