/**
 * Two-Factor Authentication Controller
 * 
 * Maneja la configuración y verificación de 2FA usando TOTP
 * Compatible con Google Authenticator, Authy, Microsoft Authenticator
 */

import { Request, Response } from 'express';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import crypto from 'crypto';
import { Usuario } from '@models/index.js';
import { AuthRequest } from '@middlewares/auth.js';

// Nombre de la aplicación para mostrar en el autenticador
const APP_NAME = 'Moriartify';

// Generar códigos de respaldo aleatorios
function generateBackupCodes(count: number = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    // Generar código de 8 caracteres alfanuméricos
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    codes.push(code);
  }
  return codes;
}

export class TwoFactorController {
  /**
   * Generar secreto 2FA y código QR para configuración inicial
   * POST /api/2fa/setup
   */
  static async setup(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ 
          success: false, 
          message: 'No autorizado' 
        });
      }

      const user = await Usuario.findByPk(userId);
      
      if (!user) {
        return res.status(404).json({ 
          success: false, 
          message: 'Usuario no encontrado' 
        });
      }

      // Generar nuevo secreto TOTP
      const secret = speakeasy.generateSecret({
        name: `${APP_NAME}:${user.correo}`,
        issuer: APP_NAME,
        length: 32
      });

      // Generar código QR como data URL
      const qrCodeDataUrl = await QRCode.toDataURL(secret.otpauth_url || '');

      // Guardar el secreto temporalmente (sin activar 2FA aún)
      // El secreto se guardará permanentemente cuando el usuario verifique el código
      await user.update({ 
        two_factor_secret: secret.base32 
      });

      res.json({
        success: true,
        data: {
          secret: secret.base32,
          qrCode: qrCodeDataUrl,
          manualEntry: secret.base32 // Para entrada manual si no puede escanear QR
        }
      });
    } catch (error) {
      console.error('[2FA] Error en setup:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Error al configurar 2FA' 
      });
    }
  }

  /**
   * Verificar código y activar 2FA
   * POST /api/2fa/verify-setup
   */
  static async verifySetup(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { code } = req.body;
      
      if (!userId) {
        return res.status(401).json({ 
          success: false, 
          message: 'No autorizado' 
        });
      }

      if (!code) {
        return res.status(400).json({ 
          success: false, 
          message: 'Código requerido' 
        });
      }

      const user = await Usuario.findByPk(userId);
      
      if (!user || !user.two_factor_secret) {
        return res.status(400).json({ 
          success: false, 
          message: 'Primero debes iniciar la configuración de 2FA' 
        });
      }

      // Verificar el código TOTP
      const verified = speakeasy.totp.verify({
        secret: user.two_factor_secret,
        encoding: 'base32',
        token: code,
        window: 2 // Permitir 2 intervalos de tolerancia (60 segundos)
      });

      if (!verified) {
        return res.status(400).json({ 
          success: false, 
          message: 'Código inválido. Verifica que el código sea correcto.' 
        });
      }

      // Generar códigos de respaldo
      const backupCodes = generateBackupCodes(8);

      // Activar 2FA
      await user.update({
        two_factor_enabled: true,
        two_factor_backup_codes: JSON.stringify(backupCodes)
      });

      console.log(`[2FA] Activado para usuario ${user.id} (${user.correo})`);

      res.json({
        success: true,
        message: '2FA activado exitosamente',
        data: {
          backupCodes // Mostrar códigos de respaldo una sola vez
        }
      });
    } catch (error) {
      console.error('[2FA] Error en verifySetup:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Error al verificar código' 
      });
    }
  }

  /**
   * Verificar código 2FA durante el login
   * POST /api/2fa/verify
   */
  static async verify(req: Request, res: Response) {
    try {
      const { userId, code } = req.body;
      
      if (!userId || !code) {
        return res.status(400).json({ 
          success: false, 
          message: 'Usuario y código requeridos' 
        });
      }

      const user = await Usuario.findByPk(userId);
      
      if (!user) {
        return res.status(404).json({ 
          success: false, 
          message: 'Usuario no encontrado' 
        });
      }

      if (!user.two_factor_enabled || !user.two_factor_secret) {
        return res.status(400).json({ 
          success: false, 
          message: '2FA no está habilitado para este usuario' 
        });
      }

      // Primero intentar verificar como código TOTP
      let verified = speakeasy.totp.verify({
        secret: user.two_factor_secret,
        encoding: 'base32',
        token: code,
        window: 2
      });

      // Si no es válido como TOTP, verificar si es un código de respaldo
      if (!verified && user.two_factor_backup_codes) {
        const backupCodes: string[] = JSON.parse(user.two_factor_backup_codes);
        const codeIndex = backupCodes.indexOf(code.toUpperCase());
        
        if (codeIndex !== -1) {
          // Código de respaldo válido - eliminarlo (un solo uso)
          backupCodes.splice(codeIndex, 1);
          await user.update({
            two_factor_backup_codes: JSON.stringify(backupCodes)
          });
          verified = true;
          console.log(`[2FA] Código de respaldo usado por usuario ${user.id}`);
        }
      }

      if (!verified) {
        return res.status(400).json({ 
          success: false, 
          message: 'Código inválido' 
        });
      }

      res.json({
        success: true,
        message: 'Código verificado correctamente'
      });
    } catch (error) {
      console.error('[2FA] Error en verify:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Error al verificar código' 
      });
    }
  }

  /**
   * Desactivar 2FA
   * POST /api/2fa/disable
   */
  static async disable(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { code } = req.body;
      
      if (!userId) {
        return res.status(401).json({ 
          success: false, 
          message: 'No autorizado' 
        });
      }

      if (!code) {
        return res.status(400).json({ 
          success: false, 
          message: 'Código requerido para desactivar 2FA' 
        });
      }

      const user = await Usuario.findByPk(userId);
      
      if (!user) {
        return res.status(404).json({ 
          success: false, 
          message: 'Usuario no encontrado' 
        });
      }

      if (!user.two_factor_enabled || !user.two_factor_secret) {
        return res.status(400).json({ 
          success: false, 
          message: '2FA no está habilitado' 
        });
      }

      // Verificar código antes de desactivar
      const verified = speakeasy.totp.verify({
        secret: user.two_factor_secret,
        encoding: 'base32',
        token: code,
        window: 2
      });

      if (!verified) {
        return res.status(400).json({ 
          success: false, 
          message: 'Código inválido. No se puede desactivar 2FA.' 
        });
      }

      // Desactivar 2FA
      await user.update({
        two_factor_enabled: false,
        two_factor_secret: null,
        two_factor_backup_codes: null
      });

      console.log(`[2FA] Desactivado para usuario ${user.id} (${user.correo})`);

      res.json({
        success: true,
        message: '2FA desactivado exitosamente'
      });
    } catch (error) {
      console.error('[2FA] Error en disable:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Error al desactivar 2FA' 
      });
    }
  }

  /**
   * Obtener estado de 2FA del usuario
   * GET /api/2fa/status
   */
  static async getStatus(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ 
          success: false, 
          message: 'No autorizado' 
        });
      }

      const user = await Usuario.findByPk(userId, {
        attributes: ['id', 'two_factor_enabled', 'two_factor_backup_codes']
      });
      
      if (!user) {
        return res.status(404).json({ 
          success: false, 
          message: 'Usuario no encontrado' 
        });
      }

      // Contar códigos de respaldo restantes
      let backupCodesRemaining = 0;
      if (user.two_factor_backup_codes) {
        try {
          const codes = JSON.parse(user.two_factor_backup_codes);
          backupCodesRemaining = codes.length;
        } catch {}
      }

      res.json({
        success: true,
        data: {
          enabled: user.two_factor_enabled || false,
          backupCodesRemaining
        }
      });
    } catch (error) {
      console.error('[2FA] Error en getStatus:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Error al obtener estado de 2FA' 
      });
    }
  }

  /**
   * Regenerar códigos de respaldo
   * POST /api/2fa/regenerate-backup-codes
   */
  static async regenerateBackupCodes(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const { code } = req.body;
      
      if (!userId) {
        return res.status(401).json({ 
          success: false, 
          message: 'No autorizado' 
        });
      }

      if (!code) {
        return res.status(400).json({ 
          success: false, 
          message: 'Código requerido' 
        });
      }

      const user = await Usuario.findByPk(userId);
      
      if (!user || !user.two_factor_enabled || !user.two_factor_secret) {
        return res.status(400).json({ 
          success: false, 
          message: '2FA no está habilitado' 
        });
      }

      // Verificar código
      const verified = speakeasy.totp.verify({
        secret: user.two_factor_secret,
        encoding: 'base32',
        token: code,
        window: 2
      });

      if (!verified) {
        return res.status(400).json({ 
          success: false, 
          message: 'Código inválido' 
        });
      }

      // Generar nuevos códigos de respaldo
      const newBackupCodes = generateBackupCodes(8);
      
      await user.update({
        two_factor_backup_codes: JSON.stringify(newBackupCodes)
      });

      console.log(`[2FA] Códigos de respaldo regenerados para usuario ${user.id}`);

      res.json({
        success: true,
        message: 'Códigos de respaldo regenerados',
        data: {
          backupCodes: newBackupCodes
        }
      });
    } catch (error) {
      console.error('[2FA] Error en regenerateBackupCodes:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Error al regenerar códigos' 
      });
    }
  }
}

export default TwoFactorController;
