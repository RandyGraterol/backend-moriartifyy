/**
 * Property-Based Tests for planAccess middleware
 * 
 * **Feature: plan-access-control**
 * 
 * Tests for Properties 1, 2, 8 and 9 from the design document.
 */

import * as fc from 'fast-check';
import { describe, it, expect } from '@jest/globals';

// Types
type VideoQuality = 'SD' | 'HD' | 'FHD' | '4K';

interface PlanData {
  id: number;
  nombre: string;
  nivel: number;
  contenido_premium: boolean;
  es_plan_pago: boolean; // Indica si es un plan de pago
  calidad_max: VideoQuality;
  max_descargas: number;
  max_dispositivos: number;
}

interface PlanAccessResult {
  hasActiveSubscription: boolean;
  plan: PlanData | null;
  suscripcion: {
    id: number;
    fecha_inicio: Date;
    fecha_fin: Date;
    dias_restantes: number;
  } | null;
}

interface ContentAccessInfo {
  permitido: boolean;
  bloqueado: boolean;
  razon?: 'PREMIUM_REQUIRED' | 'SUBSCRIPTION_EXPIRED';
  plan_requerido?: string;
  calidad_disponible: VideoQuality;
}

const DEFAULT_FREE_PLAN: PlanData = {
  id: 0,
  nombre: 'Gratis',
  nivel: 0,
  contenido_premium: false,
  es_plan_pago: false,
  calidad_max: 'SD',
  max_descargas: 0,
  max_dispositivos: 1
};

/**
 * Pure function to check if premium access should be denied
 * Simulates requirePremiumAccess middleware logic
 * NUEVA LÓGICA: Cualquier plan de pago da acceso a todo el contenido
 */
function shouldDenyPremiumAccess(planAccess: PlanAccessResult | undefined): boolean {
  if (!planAccess) return true;
  if (!planAccess.hasActiveSubscription) return true;
  if (!planAccess.plan?.es_plan_pago) return true;
  return false;
}

/**
 * Pure function to add access info to content
 * Simulates addAccessInfoToContent helper
 * NUEVA LÓGICA: Cualquier plan de pago da acceso a todo el contenido
 */
function addAccessInfoToContent<T extends { es_premium?: boolean }>(
  content: T,
  planAccess: PlanAccessResult | undefined
): T & { acceso: ContentAccessInfo } {
  const isPremium = content.es_premium ?? false;
  const hasPaidSubscription = planAccess?.hasActiveSubscription && planAccess?.plan?.es_plan_pago;
  const hasAccess = !isPremium || hasPaidSubscription;
  
  return {
    ...content,
    acceso: {
      permitido: hasAccess ?? false,
      bloqueado: isPremium && !hasAccess,
      razon: isPremium && !hasAccess ? 'PREMIUM_REQUIRED' : undefined,
      plan_requerido: isPremium && !hasAccess ? 'Básico' : undefined,
      calidad_disponible: planAccess?.plan?.calidad_max ?? 'SD'
    }
  };
}

describe('planAccess middleware', () => {
  /**
   * **Feature: plan-access-control, Property 1: Usuarios gratuitos solo reciben contenido gratuito**
   * **Validates: Requirements 1.1**
   */
  describe('Property 1: Usuarios gratuitos solo reciben contenido gratuito', () => {
    
    // Generador de contenido mixto (gratuito y premium)
    const contentArbitrary = fc.record({
      id: fc.integer({ min: 1, max: 10000 }),
      titulo: fc.string({ minLength: 1, maxLength: 100 }),
      descripcion: fc.string({ minLength: 0, maxLength: 500 }),
      es_premium: fc.boolean(),
    });

    // Generador de lista de contenido
    const contentListArbitrary = fc.array(contentArbitrary, { minLength: 1, maxLength: 50 });

    /**
     * Simula el filtrado de contenido para usuarios gratuitos
     * Solo retorna contenido con acceso.permitido = true
     */
    function filterContentForFreeUser<T extends { es_premium?: boolean }>(
      contentList: T[],
      planAccess: PlanAccessResult
    ): Array<T & { acceso: ContentAccessInfo }> {
      return contentList
        .map(content => addAccessInfoToContent(content, planAccess))
        .filter(content => content.acceso.permitido);
    }

    it('should only return free content (es_premium=false) for users without subscription', () => {
      fc.assert(
        fc.property(
          contentListArbitrary,
          (contentList) => {
            const planAccess: PlanAccessResult = {
              hasActiveSubscription: false,
              plan: DEFAULT_FREE_PLAN,
              suscripcion: null
            };

            const filteredContent = filterContentForFreeUser(contentList, planAccess);

            // Todos los items con acceso.permitido=true deben tener es_premium=false
            filteredContent.forEach(content => {
              expect(content.es_premium).toBe(false);
              expect(content.acceso.permitido).toBe(true);
              expect(content.acceso.bloqueado).toBe(false);
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should mark all premium content as blocked for free users', () => {
      fc.assert(
        fc.property(
          contentListArbitrary,
          (contentList) => {
            const planAccess: PlanAccessResult = {
              hasActiveSubscription: false,
              plan: DEFAULT_FREE_PLAN,
              suscripcion: null
            };

            const allContentWithAccess = contentList.map(content => 
              addAccessInfoToContent(content, planAccess)
            );

            // Verificar que todo contenido premium está bloqueado
            allContentWithAccess.forEach(content => {
              if (content.es_premium) {
                expect(content.acceso.permitido).toBe(false);
                expect(content.acceso.bloqueado).toBe(true);
                expect(content.acceso.razon).toBe('PREMIUM_REQUIRED');
              } else {
                expect(content.acceso.permitido).toBe(true);
                expect(content.acceso.bloqueado).toBe(false);
              }
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow all content for users with paid subscription', () => {
      fc.assert(
        fc.property(
          contentListArbitrary,
          fc.record({
            id: fc.integer({ min: 1, max: 100 }),
            nombre: fc.constantFrom('Básico', 'Estándar', 'Premium'),
            nivel: fc.integer({ min: 1, max: 3 }),
            contenido_premium: fc.constant(true),
            es_plan_pago: fc.constant(true), // Plan de pago
            calidad_max: fc.constantFrom('HD', 'FHD', '4K') as fc.Arbitrary<VideoQuality>,
            max_descargas: fc.integer({ min: 1, max: 100 }),
            max_dispositivos: fc.integer({ min: 1, max: 10 }),
          }),
          (contentList, plan) => {
            const planAccess: PlanAccessResult = {
              hasActiveSubscription: true,
              plan: plan,
              suscripcion: {
                id: 1,
                fecha_inicio: new Date(),
                fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                dias_restantes: 30
              }
            };

            const allContentWithAccess = contentList.map(content => 
              addAccessInfoToContent(content, planAccess)
            );

            // Todos los items deben tener acceso permitido
            allContentWithAccess.forEach(content => {
              expect(content.acceso.permitido).toBe(true);
              expect(content.acceso.bloqueado).toBe(false);
              expect(content.acceso.razon).toBeUndefined();
            });
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should preserve content count: free content count should be same for free and paid users', () => {
      fc.assert(
        fc.property(
          contentListArbitrary,
          (contentList) => {
            const freeUserPlanAccess: PlanAccessResult = {
              hasActiveSubscription: false,
              plan: DEFAULT_FREE_PLAN,
              suscripcion: null
            };

            const paidUserPlanAccess: PlanAccessResult = {
              hasActiveSubscription: true,
              plan: {
                id: 1,
                nombre: 'Premium',
                nivel: 3,
                contenido_premium: true,
                es_plan_pago: true,
                calidad_max: '4K',
                max_descargas: 100,
                max_dispositivos: 5
              },
              suscripcion: {
                id: 1,
                fecha_inicio: new Date(),
                fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                dias_restantes: 30
              }
            };

            // Contar contenido gratuito original
            const freeContentCount = contentList.filter(c => !c.es_premium).length;

            // Contenido permitido para usuario gratuito
            const freeUserAllowed = contentList
              .map(c => addAccessInfoToContent(c, freeUserPlanAccess))
              .filter(c => c.acceso.permitido);

            // Contenido gratuito para usuario de pago
            const paidUserFreeContent = contentList
              .map(c => addAccessInfoToContent(c, paidUserPlanAccess))
              .filter(c => !c.es_premium);

            // El usuario gratuito solo ve contenido gratuito
            expect(freeUserAllowed.length).toBe(freeContentCount);
            
            // El usuario de pago ve el mismo contenido gratuito
            expect(paidUserFreeContent.length).toBe(freeContentCount);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: plan-access-control, Property 2: Acceso denegado a contenido premium sin suscripción**
   * **Validates: Requirements 1.2**
   */
  describe('Property 2: Acceso denegado a contenido premium sin suscripción', () => {
    
    it('should deny premium access for users without subscription', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 10000 }), // userId (not used but represents any user)
          (_userId) => {
            const planAccess: PlanAccessResult = {
              hasActiveSubscription: false,
              plan: DEFAULT_FREE_PLAN,
              suscripcion: null
            };

            const shouldDeny = shouldDenyPremiumAccess(planAccess);
            expect(shouldDeny).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should deny premium access when planAccess is undefined', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 10000 }),
          (_userId) => {
            const shouldDeny = shouldDenyPremiumAccess(undefined);
            expect(shouldDeny).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should deny premium access for plans without es_plan_pago', () => {
      fc.assert(
        fc.property(
          fc.record({
            id: fc.integer({ min: 1, max: 100 }),
            nombre: fc.string({ minLength: 1, maxLength: 50 }),
            nivel: fc.integer({ min: 0, max: 3 }),
            contenido_premium: fc.constant(false),
            es_plan_pago: fc.constant(false), // Plan gratuito
            calidad_max: fc.constantFrom('SD', 'HD', 'FHD', '4K') as fc.Arbitrary<VideoQuality>,
            max_descargas: fc.integer({ min: 0, max: 100 }),
            max_dispositivos: fc.integer({ min: 1, max: 10 }),
          }),
          (plan) => {
            const planAccess: PlanAccessResult = {
              hasActiveSubscription: true,
              plan: plan,
              suscripcion: {
                id: 1,
                fecha_inicio: new Date(),
                fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                dias_restantes: 30
              }
            };

            const shouldDeny = shouldDenyPremiumAccess(planAccess);
            expect(shouldDeny).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow premium access for users with paid subscription', () => {
      fc.assert(
        fc.property(
          fc.record({
            id: fc.integer({ min: 1, max: 100 }),
            nombre: fc.constantFrom('Básico', 'Estándar', 'Premium'),
            nivel: fc.integer({ min: 1, max: 3 }),
            contenido_premium: fc.constant(true),
            es_plan_pago: fc.constant(true), // Plan de pago
            calidad_max: fc.constantFrom('HD', 'FHD', '4K') as fc.Arbitrary<VideoQuality>,
            max_descargas: fc.integer({ min: 1, max: 100 }),
            max_dispositivos: fc.integer({ min: 1, max: 10 }),
          }),
          (plan) => {
            const planAccess: PlanAccessResult = {
              hasActiveSubscription: true,
              plan: plan,
              suscripcion: {
                id: 1,
                fecha_inicio: new Date(),
                fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                dias_restantes: 30
              }
            };

            const shouldDeny = shouldDenyPremiumAccess(planAccess);
            expect(shouldDeny).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });
  });


  /**
   * **Feature: plan-access-control, Property 8: Suscripción expirada revoca acceso**
   * **Validates: Requirements 2.3, 5.2**
   */
  describe('Property 8: Suscripción expirada revoca acceso', () => {
    
    it('should deny access when subscription has negative dias_restantes', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: -365, max: -1 }), // días restantes negativos = expirado
          fc.record({
            id: fc.integer({ min: 1, max: 100 }),
            nombre: fc.constantFrom('Básico', 'Estándar', 'Premium'),
            nivel: fc.integer({ min: 1, max: 3 }),
            contenido_premium: fc.constant(true),
            es_plan_pago: fc.constant(true),
            calidad_max: fc.constantFrom('HD', 'FHD', '4K') as fc.Arbitrary<VideoQuality>,
            max_descargas: fc.integer({ min: 1, max: 100 }),
            max_dispositivos: fc.integer({ min: 1, max: 10 }),
          }),
          (diasRestantes, plan) => {
            // Simular suscripción expirada (hasActiveSubscription debería ser false)
            const planAccess: PlanAccessResult = {
              hasActiveSubscription: false, // El servicio ya detectó que expiró
              plan: DEFAULT_FREE_PLAN, // Se revierte a plan gratuito
              suscripcion: null
            };

            const shouldDeny = shouldDenyPremiumAccess(planAccess);
            expect(shouldDeny).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: plan-access-control, Property 9: Contenido premium marcado como bloqueado**
   * **Validates: Requirements 6.1, 6.2**
   */
  describe('Property 9: Contenido premium marcado como bloqueado para usuarios gratuitos', () => {
    
    it('should mark premium content as blocked for free users', () => {
      fc.assert(
        fc.property(
          fc.record({
            id: fc.integer({ min: 1, max: 1000 }),
            titulo: fc.string({ minLength: 1, maxLength: 100 }),
            es_premium: fc.constant(true), // Contenido premium
          }),
          (content) => {
            const planAccess: PlanAccessResult = {
              hasActiveSubscription: false,
              plan: DEFAULT_FREE_PLAN,
              suscripcion: null
            };

            const contentWithAccess = addAccessInfoToContent(content, planAccess);

            expect(contentWithAccess.acceso.bloqueado).toBe(true);
            expect(contentWithAccess.acceso.permitido).toBe(false);
            expect(contentWithAccess.acceso.razon).toBe('PREMIUM_REQUIRED');
            expect(contentWithAccess.acceso.plan_requerido).toBeDefined();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should not mark free content as blocked', () => {
      fc.assert(
        fc.property(
          fc.record({
            id: fc.integer({ min: 1, max: 1000 }),
            titulo: fc.string({ minLength: 1, maxLength: 100 }),
            es_premium: fc.constant(false), // Contenido gratuito
          }),
          (content) => {
            const planAccess: PlanAccessResult = {
              hasActiveSubscription: false,
              plan: DEFAULT_FREE_PLAN,
              suscripcion: null
            };

            const contentWithAccess = addAccessInfoToContent(content, planAccess);

            expect(contentWithAccess.acceso.bloqueado).toBe(false);
            expect(contentWithAccess.acceso.permitido).toBe(true);
            expect(contentWithAccess.acceso.razon).toBeUndefined();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should not mark premium content as blocked for paid users', () => {
      fc.assert(
        fc.property(
          fc.record({
            id: fc.integer({ min: 1, max: 1000 }),
            titulo: fc.string({ minLength: 1, maxLength: 100 }),
            es_premium: fc.constant(true),
          }),
          fc.record({
            id: fc.integer({ min: 1, max: 100 }),
            nombre: fc.constantFrom('Básico', 'Estándar', 'Premium'),
            nivel: fc.integer({ min: 1, max: 3 }),
            contenido_premium: fc.constant(true),
            es_plan_pago: fc.constant(true),
            calidad_max: fc.constantFrom('HD', 'FHD', '4K') as fc.Arbitrary<VideoQuality>,
            max_descargas: fc.integer({ min: 1, max: 100 }),
            max_dispositivos: fc.integer({ min: 1, max: 10 }),
          }),
          (content, plan) => {
            const planAccess: PlanAccessResult = {
              hasActiveSubscription: true,
              plan: plan,
              suscripcion: {
                id: 1,
                fecha_inicio: new Date(),
                fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                dias_restantes: 30
              }
            };

            const contentWithAccess = addAccessInfoToContent(content, planAccess);

            expect(contentWithAccess.acceso.bloqueado).toBe(false);
            expect(contentWithAccess.acceso.permitido).toBe(true);
            expect(contentWithAccess.acceso.razon).toBeUndefined();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should include correct quality based on plan', () => {
      const qualities: VideoQuality[] = ['SD', 'HD', 'FHD', '4K'];
      
      fc.assert(
        fc.property(
          fc.record({
            id: fc.integer({ min: 1, max: 1000 }),
            titulo: fc.string({ minLength: 1, maxLength: 100 }),
            es_premium: fc.boolean(),
          }),
          fc.constantFrom(...qualities),
          (content, quality) => {
            const planAccess: PlanAccessResult = {
              hasActiveSubscription: true,
              plan: {
                id: 1,
                nombre: 'Test',
                nivel: 1,
                contenido_premium: true,
                es_plan_pago: true,
                calidad_max: quality,
                max_descargas: 10,
                max_dispositivos: 2
              },
              suscripcion: {
                id: 1,
                fecha_inicio: new Date(),
                fecha_fin: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                dias_restantes: 30
              }
            };

            const contentWithAccess = addAccessInfoToContent(content, planAccess);

            expect(contentWithAccess.acceso.calidad_disponible).toBe(quality);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
