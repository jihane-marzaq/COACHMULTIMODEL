import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import {
  createSession,
  getUserSessions,
  getSessionById,
  deleteSession,
  getSessionStats,
  createParentSession,
  addSubSession,
  retrySessionPresentationAnalysis,
} from '../services/sessionService';
import Session from '../models/Session';
import fs from 'fs/promises';
import path from 'path';
import { analyzeVideoPosture } from '../analysis/videoAnalysis';

const DEFAULT_POSTURE_TIMEOUT_MS = Number(process.env.POSTURE_ANALYSIS_TIMEOUT_MS || 90000);
const MAX_POSTURE_TIMEOUT_MS = Number(process.env.POSTURE_ANALYSIS_MAX_TIMEOUT_MS || 180000);

const withTimeout = async <T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> => {
  let timeoutHandle: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timeoutHandle = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  }
};

const computePostureTimeout = (fileSize = 0): number => {
  // Add 10s per 5MB to avoid timeout on larger videos.
  const sizeBonusMs = Math.ceil(fileSize / (5 * 1024 * 1024)) * 10000;
  return Math.min(DEFAULT_POSTURE_TIMEOUT_MS + sizeBonusMs, MAX_POSTURE_TIMEOUT_MS);
};

export const uploadSession = async (req: AuthenticatedRequest, res: Response) => {
  try {
    console.log('Upload request received');
    console.log('Body:', req.body);
    console.log('File:', req.file);
    console.log('User ID:', req.userId);

    const { title, description, mediaType, duration, parentSessionId } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ message: 'Missing required field: file' });
    }

    if (!mediaType) {
      return res.status(400).json({ message: 'Missing required field: mediaType' });
    }

    if (!['audio', 'video'].includes(mediaType)) {
      return res.status(400).json({ message: 'Invalid media type' });
    }

    // Analyse posture si c'est une vidéo
    let postureAnalysis = null;
    if (mediaType === 'video') {
      try {
        console.log('Analyse posture en cours...');
        const uploadsDir = path.join(process.cwd(), 'uploads');
        const videoPath = path.join(uploadsDir, file.filename);
        const postureTimeout = computePostureTimeout(file.size);
        console.log(`Posture timeout configuré à ${postureTimeout}ms (size=${file.size} bytes)`);
        const result = await withTimeout(
          analyzeVideoPosture(videoPath),
          postureTimeout,
          'Video posture analysis'
        );
        postureAnalysis = {
          postureScore: result.avg_posture_score,
          dominantPosture: result.dominant_label,
          confidence: Math.round(result.avg_confidence * 100),
          feedback: result.feedback,
          framesAnalyzed: result.frames_analyzed,
          probabilities: result.avg_probabilities,
        };
        console.log('Posture analysée:', postureAnalysis);
      } catch (err) {
        console.error('Erreur analyse posture (non bloquant):', err);
        postureAnalysis = null;
      }
    }

    // Create session (as subsession if parentSessionId is provided)
    const session = await createSession(
      req.userId || '',
      title || `${mediaType} Interview`,
      description || '',
      mediaType,
      file.filename,
      parseInt(duration) || 0,
      parentSessionId || undefined,
      postureAnalysis
    );

    // Add subsession to parent if parentSessionId provided
    if (parentSessionId) {
      try {
        await addSubSession(parentSessionId, session._id as string, req.userId || '');
        console.log(`Subsession ${session._id} added to parent ${parentSessionId}`);
      } catch (err: any) {
        console.error('Error adding subsession to parent:', err);
        // Don't fail the request, just log it
      }
    }

    console.log('Session created successfully:', session._id);
    res.status(201).json({ 
      success: true,
      data: session,
      postureAnalysis,   // ← envoyé au frontend
    });
  } catch (error: any) {
    console.error('Upload error:', error);
    res.status(500).json({ message: error.message || 'Failed to upload session' });
  }
};

export const listSessions = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const sessions = await getUserSessions(req.userId || '');
    res.status(200).json({ 
      success: true,
      data: sessions 
    });
  } catch (error: any) {
    res.status(400).json({ message: error.message });
  }
};

export const getSession = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { sessionId } = req.params;
    const session = await getSessionById(sessionId, req.userId || '');
    res.status(200).json({ 
      success: true,
      data: session 
    });
  } catch (error: any) {
    res.status(404).json({ message: error.message });
  }
};

export const removeSession = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { sessionId } = req.params;
    const session = await deleteSession(sessionId, req.userId || '');

    // If this is a parent session, also delete its subsessions
    if (session?.isParent && session?.subSessions && session.subSessions.length > 0) {
      try {
        // Delete all subsessions
        for (const subSessionId of session.subSessions) {
          await deleteSession(subSessionId, req.userId || '');
          // Also delete the media file for each subsession
          const subSession = await Session.findById(subSessionId);
          if (subSession?.mediaPath) {
            const uploadsDir = path.join(process.cwd(), 'uploads');
            const filePath = path.join(uploadsDir, subSession.mediaPath as string);
            try {
              await fs.unlink(filePath);
            } catch {
              // File might already be deleted
            }
          }
        }
      } catch (err) {
        console.error('Error deleting subsessions:', err);
        // Don't fail the request, just log it
      }
    }

    if (session?.mediaPath) {
      const uploadsDir = path.join(process.cwd(), 'uploads');
      const filePath = path.join(uploadsDir, session.mediaPath as string);
      try {
        await fs.unlink(filePath);
      } catch {
        // File might already be deleted
      }
    }

    res.status(200).json({ 
      success: true,
      message: 'Session deleted successfully' 
    });
  } catch (error: any) {
    res.status(404).json({ message: error.message });
  }
};

export const getStats = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const stats = await getSessionStats(req.userId || '');
    res.status(200).json({ 
      success: true,
      data: stats 
    });
  } catch (error: any) {
    res.status(400).json({ message: error.message });
  }
};

export const createSession_ParentOnly = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { title, description, mediaType } = req.body;

    if (!mediaType || !['audio', 'video'].includes(mediaType)) {
      return res.status(400).json({ message: 'Invalid or missing media type' });
    }

    const session = await createParentSession(
      req.userId || '',
      title || `${mediaType} Interview Session`,
      description || '',
      mediaType
    );

    console.log('Parent session created successfully:', session._id);
    res.status(201).json({ 
      success: true,
      data: session,
    });
  } catch (error: any) {
    console.error('Error creating parent session:', error);
    res.status(500).json({ message: error.message || 'Failed to create parent session' });
  }
};

export const retryPresentationAnalysis = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { sessionId } = req.params;
    const session = await retrySessionPresentationAnalysis(sessionId, req.userId || '');

    res.status(200).json({
      success: true,
      data: session,
    });
  } catch (error: any) {
    const message = error instanceof Error ? error.message : 'Failed to retry presentation analysis';
    res.status(400).json({ success: false, message });
  }
};

