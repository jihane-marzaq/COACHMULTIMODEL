import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
  uploadSession,
  listSessions,
  getSession,
  removeSession,
  getStats,
  createSession_ParentOnly,
  retryPresentationAnalysis,
} from '../controllers/sessionController';
import { authenticate } from '../middleware/auth';

const router = Router();

// Configure multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(process.cwd(), 'uploads'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB
  fileFilter: (req, file, cb) => {
    const allowed = ['audio/mpeg', 'audio/wav', 'audio/webm', 'video/mp4', 'video/webm', 'video/quicktime'];
    console.log(`File received - mimetype: ${file.mimetype}`);
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type: ${file.mimetype}. Allowed types: ${allowed.join(', ')}`));
    }
  },
});

router.post('/upload', authenticate, upload.single('media'), uploadSession);
router.post('/create-parent', authenticate, createSession_ParentOnly);
router.post('/:sessionId/presentation-analysis/retry', authenticate, retryPresentationAnalysis);
router.get('/', authenticate, listSessions);
router.get('/stats', authenticate, getStats);
router.get('/:sessionId', authenticate, getSession);
router.delete('/:sessionId', authenticate, removeSession);

export default router;
