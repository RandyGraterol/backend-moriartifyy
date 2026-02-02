import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import speakeasy from 'speakeasy';

// Mock del modelo Usuario usado por el controlador (usar alias del proyecto)
jest.unstable_mockModule('@models/index.js', () => {
  const mockUsuario = {
    findByPk: jest.fn(),
  };
  return { Usuario: mockUsuario } as any;
});

// Helper para crear res mock
function createMockRes() {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('TwoFactorController', () => {
  let TwoFactorController: any;
  beforeAll(async () => {
    // Importar el controlador después de definir los mocks
    const mod = await import('../../controllers/twoFactor.controller');
    TwoFactorController = mod.default;
  });
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('verify: acepta código TOTP válido', async () => {
    const secret = speakeasy.generateSecret({ length: 32 });
    const token = speakeasy.totp({ secret: secret.base32, encoding: 'base32' });

    const mockUser: any = {
      id: 1,
      correo: 'test@example.com',
      two_factor_enabled: true,
      two_factor_secret: secret.base32,
      two_factor_backup_codes: JSON.stringify(['BACKUP1', 'BACKUP2']),
      update: jest.fn(async () => {}),
    };

    const { Usuario } = await import('@models/index.js');
    (Usuario as any).findByPk.mockResolvedValue(mockUser);

    const req: any = { body: { userId: 1, code: token } };
    const res = createMockRes();

    await TwoFactorController.verify(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true })
    );
  });

  it('verify: consume código de respaldo y lo elimina', async () => {
    const secret = speakeasy.generateSecret({ length: 32 });
    const backupCode = 'ABCD1234';

    const mockUser: any = {
      id: 2,
      correo: 'user2@example.com',
      two_factor_enabled: true,
      two_factor_secret: secret.base32,
      two_factor_backup_codes: JSON.stringify([backupCode]),
      update: jest.fn(async (payload: any) => {
        // Verifica que el código de respaldo se elimina
        const updatedCodes = JSON.parse(payload.two_factor_backup_codes);
        expect(updatedCodes.includes(backupCode)).toBe(false);
      }),
    };

    const { Usuario } = await import('@models/index.js');
    (Usuario as any).findByPk.mockResolvedValue(mockUser);

    const req: any = { body: { userId: 2, code: backupCode } };
    const res = createMockRes();

    await TwoFactorController.verify(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: true })
    );
    expect(mockUser.update).toHaveBeenCalled();
  });

  it('setup y verify-setup: activa 2FA y genera códigos de respaldo', async () => {
    const mockUser: any = {
      id: 3,
      correo: 'user3@example.com',
      two_factor_enabled: false,
      two_factor_secret: null,
      two_factor_backup_codes: null,
      update: jest.fn(async (payload: any) => {
        // Permitir cualquier actualización
        Object.assign(mockUser, payload);
      }),
    };

    const { Usuario } = await import('@models/index.js');
    (Usuario as any).findByPk.mockResolvedValue(mockUser);

    // setup
    const setupReq: any = { user: { id: 3 } };
    const setupRes = createMockRes();
    await TwoFactorController.setup(setupReq, setupRes);

    // extraer secreto de la respuesta
    const setupPayload = (setupRes.json.mock.calls[0][0] as any);
    expect(setupPayload.success).toBe(true);
    const secret = setupPayload.data.secret as string;
    expect(typeof secret).toBe('string');

    // verify-setup
    const token = speakeasy.totp({ secret, encoding: 'base32' });
    const verifyReq: any = { user: { id: 3 }, body: { code: token } };
    const verifyRes = createMockRes();
    await TwoFactorController.verifySetup(verifyReq, verifyRes);

    const verifyPayload = (verifyRes.json.mock.calls[0][0] as any);
    expect(verifyPayload.success).toBe(true);
    expect(verifyPayload.data.backupCodes).toBeDefined();
    expect(Array.isArray(verifyPayload.data.backupCodes)).toBe(true);
  });
});
