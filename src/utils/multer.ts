// middlewares/upload.ts
import multer, { StorageEngine, DiskStorageOptions } from 'multer';
import path from 'path';
import fs from 'fs';
import { Request } from 'express';
import { fileURLToPath } from 'url';

// Obtener __dirname en ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Determinar el directorio de uploads basado en el entorno
// En desarrollo: src/public/uploads
// En producción (dist): dist/public/uploads
// Usamos path relativo al archivo actual para que funcione en ambos casos
const uploadDir = path.join(__dirname, '..', 'public', 'uploads');

// Asegurarse de que el directorio exista
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Definir tipos para los callbacks de multer
type DestinationCallback = (error: Error | null, destination: string) => void;
type FileNameCallback = (error: Error | null, filename: string) => void;

// Configuración de almacenamiento con tipos
const storage: StorageEngine = multer.diskStorage({
  destination: (req: Request, file: Express.Multer.File, cb: DestinationCallback) => {
    cb(null, uploadDir);
  },
  filename: (req: Request, file: Express.Multer.File, cb: FileNameCallback) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

// Configuración de multer
const upload = multer({ 
  storage: storage 
});

export default upload;