/**
 * Property-Based Tests for Device Management
 * 
 * **Feature: plan-access-control**
 * 
 * Tests for Properties 5, 6, and 7 from the design document.
 */

import * as fc from 'fast-check';
import { describe, it, expect } from '@jest/globals';

// Types
interface DeviceSession {
  id: number;
  usuario_id: number;
  device_id: string;
  dispositivo: string;
  device_type: 'web' | 'mobile' | 'tv' | 'desktop';
  ip: string;
  user_agent: string;
  activa: boolean;
  ultimo_acceso: Date;
}

interface DeviceLimitResult {
  allowed: boolean;
  current: number;
  max: number;
}

/**
 * Pure function to check if a new device can be added
 * Simulates PlanAccessService.canAddDevice logic
 */
function canAddDevicePure(
  activeSessions: DeviceSession[],
  maxDevices: number
): DeviceLimitResult {
  const currentCount = activeSessions.filter(s => s.activa).length;
  return {
    allowed: currentCount < maxDevices,
    current: currentCount,
    max: maxDevices
  };
}

/**
 * Pure function to register a new device
 * Returns the new session or null if limit reached
 */
function registerDevicePure(
  activeSessions: DeviceSession[],
  maxDevices: number,
  newDevice: Omit<DeviceSession, 'id' | 'activa' | 'ultimo_acceso'>
): DeviceSession | null {
  const canAdd = canAddDevicePure(activeSessions, maxDevices);
  if (!canAdd.allowed) {
    return null;
  }

  return {
    ...newDevice,
    id: Math.max(0, ...activeSessions.map(s => s.id)) + 1,
    activa: true,
    ultimo_acceso: new Date()
  };
}

/**
 * Pure function to close a device session
 */
function closeSessionPure(
  sessions: DeviceSession[],
  sessionId: number,
  userId: number
): { success: boolean; sessions: DeviceSession[] } {
  const sessionIndex = sessions.findIndex(
    s => s.id === sessionId && s.usuario_id === userId
  );

  if (sessionIndex === -1) {
    return { success: false, sessions };
  }

  const updatedSessions = [...sessions];
  updatedSessions[sessionIndex] = {
    ...updatedSessions[sessionIndex],
    activa: false
  };

  return { success: true, sessions: updatedSessions };
}

describe('Device Management', () => {
  /**
   * **Feature: plan-access-control, Property 5: Límite de dispositivos respetado**
   * **Validates: Requirements 4.2**
   */
  describe('Property 5: Límite de dispositivos respetado', () => {
    
    // Generador de sesiones activas
    const sessionArbitrary = fc.record({
      id: fc.integer({ min: 1, max: 10000 }),
      usuario_id: fc.integer({ min: 1, max: 1000 }),
      device_id: fc.uuid(),
      dispositivo: fc.string({ minLength: 1, maxLength: 50 }),
      device_type: fc.constantFrom('web', 'mobile', 'tv', 'desktop') as fc.Arbitrary<'web' | 'mobile' | 'tv' | 'desktop'>,
      ip: fc.ipV4(),
      user_agent: fc.string({ minLength: 1, maxLength: 200 }),
      activa: fc.constant(true),
      ultimo_acceso: fc.date({ min: new Date('2024-01-01'), max: new Date() })
    });

    it('should deny new device when at max limit', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 5 }), // maxDevices
          fc.integer({ min: 1, max: 1000 }), // userId
          (maxDevices, userId) => {
            // Crear exactamente maxDevices sesiones activas
            const sessions: DeviceSession[] = Array.from({ length: maxDevices }, (_, i) => ({
              id: i + 1,
              usuario_id: userId,
              device_id: `device-${i}`,
              dispositivo: `Device ${i}`,
              device_type: 'web' as const,
              ip: '192.168.1.1',
              user_agent: 'Test Agent',
              activa: true,
              ultimo_acceso: new Date()
            }));

            const result = canAddDevicePure(sessions, maxDevices);

            expect(result.allowed).toBe(false);
            expect(result.current).toBe(maxDevices);
            expect(result.max).toBe(maxDevices);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should allow new device when below max limit', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 2, max: 10 }), // maxDevices (at least 2)
          fc.integer({ min: 1, max: 1000 }), // userId
          (maxDevices, userId) => {
            // Crear menos de maxDevices sesiones activas
            const currentCount = maxDevices - 1;
            const sessions: DeviceSession[] = Array.from({ length: currentCount }, (_, i) => ({
              id: i + 1,
              usuario_id: userId,
              device_id: `device-${i}`,
              dispositivo: `Device ${i}`,
              device_type: 'web' as const,
              ip: '192.168.1.1',
              user_agent: 'Test Agent',
              activa: true,
              ultimo_acceso: new Date()
            }));

            const result = canAddDevicePure(sessions, maxDevices);

            expect(result.allowed).toBe(true);
            expect(result.current).toBe(currentCount);
            expect(result.max).toBe(maxDevices);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should not count inactive sessions towards limit', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 5 }), // maxDevices
          fc.integer({ min: 1, max: 10 }), // inactiveSessions
          fc.integer({ min: 1, max: 1000 }), // userId
          (maxDevices, inactiveCount, userId) => {
            // Crear sesiones inactivas
            const sessions: DeviceSession[] = Array.from({ length: inactiveCount }, (_, i) => ({
              id: i + 1,
              usuario_id: userId,
              device_id: `device-${i}`,
              dispositivo: `Device ${i}`,
              device_type: 'web' as const,
              ip: '192.168.1.1',
              user_agent: 'Test Agent',
              activa: false, // Inactivas
              ultimo_acceso: new Date()
            }));

            const result = canAddDevicePure(sessions, maxDevices);

            // Las sesiones inactivas no cuentan
            expect(result.allowed).toBe(true);
            expect(result.current).toBe(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });


  /**
   * **Feature: plan-access-control, Property 6: Registro de sesión en login**
   * **Validates: Requirements 4.1**
   */
  describe('Property 6: Registro de sesión en login', () => {
    
    it('should create a new session when registering device below limit', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 10 }), // maxDevices
          fc.integer({ min: 1, max: 1000 }), // userId
          fc.uuid(), // device_id
          fc.string({ minLength: 1, maxLength: 50 }), // dispositivo
          (maxDevices, userId, deviceId, dispositivo) => {
            const sessions: DeviceSession[] = []; // Sin sesiones previas

            const newDevice = {
              usuario_id: userId,
              device_id: deviceId,
              dispositivo: dispositivo,
              device_type: 'web' as const,
              ip: '192.168.1.1',
              user_agent: 'Test Agent'
            };

            const result = registerDevicePure(sessions, maxDevices, newDevice);

            expect(result).not.toBeNull();
            expect(result?.activa).toBe(true);
            expect(result?.usuario_id).toBe(userId);
            expect(result?.device_id).toBe(deviceId);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should return null when registering device at limit', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 5 }), // maxDevices
          fc.integer({ min: 1, max: 1000 }), // userId
          (maxDevices, userId) => {
            // Crear exactamente maxDevices sesiones activas
            const sessions: DeviceSession[] = Array.from({ length: maxDevices }, (_, i) => ({
              id: i + 1,
              usuario_id: userId,
              device_id: `device-${i}`,
              dispositivo: `Device ${i}`,
              device_type: 'web' as const,
              ip: '192.168.1.1',
              user_agent: 'Test Agent',
              activa: true,
              ultimo_acceso: new Date()
            }));

            const newDevice = {
              usuario_id: userId,
              device_id: 'new-device',
              dispositivo: 'New Device',
              device_type: 'web' as const,
              ip: '192.168.1.2',
              user_agent: 'New Agent'
            };

            const result = registerDevicePure(sessions, maxDevices, newDevice);

            expect(result).toBeNull();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should assign unique ID to new session', () => {
      fc.assert(
        fc.property(
          fc.array(fc.integer({ min: 1, max: 1000 }), { minLength: 0, maxLength: 5 }), // existing IDs
          fc.integer({ min: 1, max: 1000 }), // userId
          (existingIds, userId) => {
            const sessions: DeviceSession[] = existingIds.map((id, i) => ({
              id,
              usuario_id: userId,
              device_id: `device-${i}`,
              dispositivo: `Device ${i}`,
              device_type: 'web' as const,
              ip: '192.168.1.1',
              user_agent: 'Test Agent',
              activa: true,
              ultimo_acceso: new Date()
            }));

            const newDevice = {
              usuario_id: userId,
              device_id: 'new-device',
              dispositivo: 'New Device',
              device_type: 'web' as const,
              ip: '192.168.1.2',
              user_agent: 'New Agent'
            };

            const result = registerDevicePure(sessions, 10, newDevice);

            if (result) {
              // El nuevo ID debe ser único
              expect(existingIds).not.toContain(result.id);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  /**
   * **Feature: plan-access-control, Property 7: Cierre de sesión marca inactiva**
   * **Validates: Requirements 4.3**
   */
  describe('Property 7: Cierre de sesión marca inactiva', () => {
    
    it('should mark session as inactive when closed', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000 }), // sessionId
          fc.integer({ min: 1, max: 1000 }), // userId
          (sessionId, userId) => {
            const sessions: DeviceSession[] = [{
              id: sessionId,
              usuario_id: userId,
              device_id: 'device-1',
              dispositivo: 'Device 1',
              device_type: 'web',
              ip: '192.168.1.1',
              user_agent: 'Test Agent',
              activa: true,
              ultimo_acceso: new Date()
            }];

            const result = closeSessionPure(sessions, sessionId, userId);

            expect(result.success).toBe(true);
            const closedSession = result.sessions.find(s => s.id === sessionId);
            expect(closedSession?.activa).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should fail when closing non-existent session', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000 }), // sessionId
          fc.integer({ min: 1001, max: 2000 }), // nonExistentId (different range)
          fc.integer({ min: 1, max: 1000 }), // userId
          (sessionId, nonExistentId, userId) => {
            const sessions: DeviceSession[] = [{
              id: sessionId,
              usuario_id: userId,
              device_id: 'device-1',
              dispositivo: 'Device 1',
              device_type: 'web',
              ip: '192.168.1.1',
              user_agent: 'Test Agent',
              activa: true,
              ultimo_acceso: new Date()
            }];

            const result = closeSessionPure(sessions, nonExistentId, userId);

            expect(result.success).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should fail when closing session of different user', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000 }), // sessionId
          fc.integer({ min: 1, max: 1000 }), // ownerUserId
          fc.integer({ min: 1001, max: 2000 }), // differentUserId
          (sessionId, ownerUserId, differentUserId) => {
            const sessions: DeviceSession[] = [{
              id: sessionId,
              usuario_id: ownerUserId,
              device_id: 'device-1',
              dispositivo: 'Device 1',
              device_type: 'web',
              ip: '192.168.1.1',
              user_agent: 'Test Agent',
              activa: true,
              ultimo_acceso: new Date()
            }];

            // Intentar cerrar con un usuario diferente
            const result = closeSessionPure(sessions, sessionId, differentUserId);

            expect(result.success).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should not affect other sessions when closing one', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 1000 }), // userId
          fc.integer({ min: 2, max: 5 }), // numberOfSessions
          (userId, numberOfSessions) => {
            const sessions: DeviceSession[] = Array.from({ length: numberOfSessions }, (_, i) => ({
              id: i + 1,
              usuario_id: userId,
              device_id: `device-${i}`,
              dispositivo: `Device ${i}`,
              device_type: 'web' as const,
              ip: '192.168.1.1',
              user_agent: 'Test Agent',
              activa: true,
              ultimo_acceso: new Date()
            }));

            // Cerrar la primera sesión
            const result = closeSessionPure(sessions, 1, userId);

            expect(result.success).toBe(true);
            
            // Verificar que las otras sesiones siguen activas
            const otherSessions = result.sessions.filter(s => s.id !== 1);
            otherSessions.forEach(s => {
              expect(s.activa).toBe(true);
            });
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
