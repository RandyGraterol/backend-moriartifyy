/**
 * Property-Based Tests for Suscripcion Model
 * Feature: binance-pay-premium-content
 */

import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import fc from 'fast-check';
import { Sequelize } from 'sequelize-typescript';
import { Suscripcion } from '../suscripcion.model.js';
import { Usuario } from '../user.model.js';
import { Plan } from '../plan.model.js';

describe('Suscripcion Model - Payment Method Validation', () => {
  let sequelize: Sequelize;

  beforeAll(async () => {
    // Setup in-memory SQLite database for testing
    sequelize = new Sequelize({
      dialect: 'sqlite',
      storage: ':memory:',
      models: [Suscripcion, Usuario, Plan],
      logging: false,
    });

    await sequelize.sync({ force: true });

    // Create test user and plan
    await Usuario.create({
      nombre: 'Test',
      apellido: 'User',
      correo: 'test@example.com',
      password: 'hashedpassword',
      cedula: '12345678',
      telefono: '1234567890',
      tipo_user: 'cliente',
      status: true,
    });

    await Plan.create({
      nombre: 'Plan Test',
      descripcion: 'Plan de prueba',
      precio: 9.99,
      duracion_dias: 30,
      contenido_premium: true,
      max_descargas: 10,
      max_dispositivos: 2,
      max_visualizaciones: 100,
      calidad_max: 'HD',
      nivel: 1,
      status: true,
    });
  });

  afterAll(async () => {
    await sequelize.close();
  });

  /**
   * Feature: binance-pay-premium-content, Property 4: Payment Method Restriction
   * 
   * For any attempt to create or update a subscription, if metodo_pago is not 'binance',
   * the system should reject the operation with a validation error.
   * 
   * Validates: Requirements 2.4
   */
  it('Property 4: should reject any payment method other than "binance"', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate random payment methods (excluding 'binance', null, undefined)
        fc.oneof(
          fc.constant('paypal'),
          fc.constant('zelle'),
          fc.constant('zinli'),
          fc.constant('pago_movil'),
          fc.constant('stripe'),
          fc.constant(''),
          fc.string({ minLength: 1, maxLength: 20 }).filter(s => s !== 'binance')
        ),
        async (invalidMethod) => {
          // Attempt to create subscription with invalid payment method
          try {
            await Suscripcion.create({
              titulo: 'Test Subscription',
              status: false,
              usuario_id: 1,
              plan_id: 1,
              metodo_pago: invalidMethod as any,
              estado_pago: 'pendiente',
            });
            
            // If we reach here, the validation failed (should have thrown)
            return false;
          } catch (error: any) {
            // Validation should fail for any method other than 'binance'
            const isValidationError = 
              error.name === 'SequelizeValidationError' ||
              (error.message && error.message.includes('Validation'));
            
            return isValidationError;
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('Property 4: should accept "binance" as valid payment method', async () => {
    // Create subscription with 'binance' payment method
    const suscripcion = await Suscripcion.create({
      titulo: 'Binance Subscription',
      status: false,
      usuario_id: 1,
      plan_id: 1,
      metodo_pago: 'binance',
      estado_pago: 'pendiente',
    });

    expect(suscripcion).toBeDefined();
    expect(suscripcion.metodo_pago).toBe('binance');
  });

  it('Property 4: should reject update to non-binance payment method', async () => {
    // Create valid subscription
    const suscripcion = await Suscripcion.create({
      titulo: 'Test Subscription',
      status: false,
      usuario_id: 1,
      plan_id: 1,
      metodo_pago: 'binance',
      estado_pago: 'pendiente',
    });

    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.constant('paypal'),
          fc.constant('zelle'),
          fc.constant('stripe')
        ),
        async (invalidMethod) => {
          try {
            await suscripcion.update({ metodo_pago: invalidMethod });
            return false; // Should have thrown
          } catch (error: any) {
            return error.name === 'SequelizeValidationError';
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  it('should store Binance-specific fields correctly', async () => {
    const suscripcion = await Suscripcion.create({
      titulo: 'Binance Test',
      status: false,
      usuario_id: 1,
      plan_id: 1,
      metodo_pago: 'binance',
      estado_pago: 'pendiente',
      binance_order_id: 'ORDER123456',
      binance_transaction_id: 'TXN789012',
      binance_payment_url: 'https://binance.com/pay/ORDER123456',
    });

    expect(suscripcion.binance_order_id).toBe('ORDER123456');
    expect(suscripcion.binance_transaction_id).toBe('TXN789012');
    expect(suscripcion.binance_payment_url).toBe('https://binance.com/pay/ORDER123456');
  });

  it('should allow null Binance fields for pending payments', async () => {
    const suscripcion = await Suscripcion.create({
      titulo: 'Pending Payment',
      status: false,
      usuario_id: 1,
      plan_id: 1,
      metodo_pago: 'binance',
      estado_pago: 'pendiente',
    });

    expect(suscripcion.binance_order_id).toBeUndefined();
    expect(suscripcion.binance_transaction_id).toBeUndefined();
    expect(suscripcion.binance_payment_url).toBeUndefined();
  });
});
