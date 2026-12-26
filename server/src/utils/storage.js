import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { v2 as cloudinary } from 'cloudinary';

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export function isRemoteUrl(filePath) {
  return typeof filePath === 'string' && /^https?:\/\//i.test(filePath);
}

/**
 * Stores a multer-uploaded file permanently.
 * Uses Cloudinary when configured (free forever on Render), otherwise keeps the local disk file.
 * Returns { storedPath, fileSize, fileType }.
 */
export async function persistUploadedFile(file, folder = 'edupharma/documents', resourceType = 'auto') {
  if (!isCloudinaryConfigured()) {
    return {
      storedPath: file.path,
      fileSize: file.size,
      fileType: file.mimetype,
    };
  }

  configureCloudinary();

  const ext = path.extname(file.originalname || '').toLowerCase();
  const baseName = path.basename(file.originalname || 'file', ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 40);
  const publicId = `${baseName}_${Date.now()}${resourceType === 'raw' ? ext : ''}`;

  try {
    const result = await cloudinary.uploader.upload(file.path, {
      folder,
      public_id: publicId,
      resource_type: resourceType,
      use_filename: false,
      unique_filename: true,
    });

    // Clean up temporary local file after successful Cloudinary upload
    if (file.path && fs.existsSync(file.path)) {
      try { fs.unlinkSync(file.path); } catch {}
    }

    return {
      storedPath: result.secure_url,
      fileSize: result.bytes || file.size,
      fileType: file.mimetype,
    };
  } catch (err) {
    // Clean up temp file if upload fails
    if (file.path && fs.existsSync(file.path)) {
      try { fs.unlinkSync(file.path); } catch {}
    }
    throw err;
  }
}

/**
 * Deletes a stored file from either Cloudinary (if remote URL) or local disk.
 */
export async function deleteStoredFile(filePath) {
  if (!filePath) return;

  if (isRemoteUrl(filePath)) {
    if (!isCloudinaryConfigured()) return;
    configureCloudinary();
    try {
      // Extract Cloudinary resource_type and public_id from secure_url
      const match = filePath.match(/\/(image|video|raw)\/upload\/(?:v\d+\/)?(.+)$/);
      if (!match) return;
      const resourceType = match[1];
      let publicId = match[2];
      // For image/video, strip file extension from public_id; for raw, keep extension
      if (resourceType !== 'raw') {
        publicId = publicId.replace(/\.[^/.]+$/, '');
      }
      await cloudinary.uploader.destroy(decodeURIComponent(publicId), { resource_type: resourceType });
    } catch (err) {
      console.warn('Warning: failed to delete remote file from Cloudinary:', err.message);
    }
    return;
  }

  const abs = path.resolve(filePath);
  if (fs.existsSync(abs)) {
    try { fs.unlinkSync(abs); } catch {}
  }
}

/**
 * Streams a stored file (Cloudinary URL or local disk) to an Express response as an attachment.
 */
export async function streamStoredFile({ res, filePath, fileName, fileType }) {
  const extFromPath = isRemoteUrl(filePath)
    ? path.extname(new URL(filePath).pathname)
    : path.extname(filePath || '');
  let downloadName = fileName || 'file';
  if (extFromPath && !downloadName.toLowerCase().endsWith(extFromPath.toLowerCase())) {
    downloadName += extFromPath;
  }

  if (isRemoteUrl(filePath)) {
    const upstream = await fetch(filePath);
    if (!upstream.ok || !upstream.body) {
      return res.status(404).json({ message: 'File not found in cloud storage' });
    }
    res.setHeader('Content-Type', fileType || upstream.headers.get('content-type') || 'application/octet-stream');
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(downloadName)}"`);

    Readable.fromWeb(upstream.body).pipe(res);
    return;
  }

  const absolutePath = path.resolve(filePath);
  if (!fs.existsSync(absolutePath)) {
    return res.status(404).json({ message: 'File not found on server' });
  }

  const stat = fs.statSync(absolutePath);
  res.setHeader('Content-Type', fileType || 'application/octet-stream');
  res.setHeader('Content-Length', stat.size);
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(downloadName)}"`);
  fs.createReadStream(absolutePath).pipe(res);
}
