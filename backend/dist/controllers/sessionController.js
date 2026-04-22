import { createSession, getUserSessions, getSessionById, deleteSession, getSessionStats, } from '../services/sessionService';
import fs from 'fs/promises';
import path from 'path';
export const uploadSession = async (req, res) => {
    try {
        console.log('Upload request received');
        console.log('Body:', req.body);
        console.log('File:', req.file);
        console.log('User ID:', req.userId);
        const { title, description, mediaType, duration } = req.body;
        const file = req.file;
        if (!file) {
            console.error('No file provided');
            return res.status(400).json({ message: 'Missing required field: file' });
        }
        if (!mediaType) {
            console.error('No mediaType provided');
            return res.status(400).json({ message: 'Missing required field: mediaType' });
        }
        if (!['audio', 'video'].includes(mediaType)) {
            return res.status(400).json({ message: 'Invalid media type' });
        }
        console.log('Creating session...');
        const session = await createSession(req.userId || '', title || `${mediaType} Interview`, description || '', mediaType, file.filename, parseInt(duration) || 0);
        console.log('Session created successfully:', session._id);
        res.status(201).json({
            success: true,
            data: session
        });
    }
    catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ message: error.message || 'Failed to upload session' });
    }
};
export const listSessions = async (req, res) => {
    try {
        const sessions = await getUserSessions(req.userId || '');
        res.status(200).json({
            success: true,
            data: sessions
        });
    }
    catch (error) {
        res.status(400).json({ message: error.message });
    }
};
export const getSession = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const session = await getSessionById(sessionId, req.userId || '');
        res.status(200).json({
            success: true,
            data: session
        });
    }
    catch (error) {
        res.status(404).json({ message: error.message });
    }
};
export const removeSession = async (req, res) => {
    try {
        const { sessionId } = req.params;
        const session = await deleteSession(sessionId, req.userId || '');
        // Remove file
        if (session?.mediaPath) {
            const uploadsDir = path.join(process.cwd(), 'uploads');
            const filePath = path.join(uploadsDir, session.mediaPath);
            try {
                await fs.unlink(filePath);
            }
            catch {
                // File might already be deleted
            }
        }
        res.status(200).json({
            success: true,
            message: 'Session deleted successfully'
        });
    }
    catch (error) {
        res.status(404).json({ message: error.message });
    }
};
export const getStats = async (req, res) => {
    try {
        const stats = await getSessionStats(req.userId || '');
        res.status(200).json({
            success: true,
            data: stats
        });
    }
    catch (error) {
        res.status(400).json({ message: error.message });
    }
};
//# sourceMappingURL=sessionController.js.map