import multer from 'multer';
import path from 'path';
import crypto from 'crypto';

// Define allowed mime types
const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'application/pdf',
  'application/zip',
  'application/x-zip-compressed',
  'text/plain',
];

// Configure local storage engine
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/deliverables');
  },
  filename: (req, file, cb) => {
    // Sanitize filename: use UUID to prevent Directory Traversal or overwriting
    const fileExt = path.extname(file.originalname).toLowerCase();
    const randomName = crypto.randomUUID();
    cb(null, `deliverable-${Date.now()}-${randomName}${fileExt}`);
  },
});

// File filter for security
const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`File type '${file.mimetype}' is not allowed. Only JPEG, PNG, PDF, ZIP, and TXT are supported.`), false);
  }
};

// Define limits (10MB max size)
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

export default upload;
