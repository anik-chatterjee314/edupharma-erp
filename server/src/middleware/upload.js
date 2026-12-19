import multer from 'multer';
import path from 'path';
import { randomUUID } from 'crypto';
import config from '../config/env.js';
import fs from 'fs';

const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};

const createStorage = (subDir) => {
  const uploadPath = path.join(config.uploadDir, subDir);
  ensureDir(uploadPath);

  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadPath),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `${randomUUID()}${ext}`);
    }
  });
};

const fileFilter = (req, file, cb) => {
  // Allow common documents, images, archives, text files
  const allowedExtensions = [
    '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg',
    '.pdf',
    '.doc', '.docx',
    '.xls', '.xlsx',
    '.ppt', '.pptx',
    '.txt', '.csv',
    '.zip', '.rar', '.7z'
  ];
  
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedExtensions.includes(ext) || file.mimetype.startsWith('image/') || file.mimetype.startsWith('application/')) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype || ext} is not allowed. Supported formats: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, JPG, PNG, TXT, CSV, ZIP.`), false);
  }
};

export const uploadDocument = multer({
  storage: createStorage('documents'),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
  fileFilter
}).single('file');

export const uploadMaterial = multer({
  storage: createStorage('materials'),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter
}).single('file');

export const uploadPhoto = multer({
  storage: createStorage('photos'),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB for photos
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed for profile photos'), false);
  }
}).single('photo');
