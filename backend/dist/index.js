import path from 'path';
import dotenv from 'dotenv';
// Load .env file - since npm run dev is executed from backend/, process.cwd() is already backend dir
const envPath = path.join(process.cwd(), '.env');
console.log('[DOTENV] Loading from:', envPath);
const dotenvResult = dotenv.config({ path: envPath });
console.log('[DOTENV] Result:', dotenvResult.error ? `ERROR: ${dotenvResult.error.message}` : `SUCCESS - ${Object.keys(dotenvResult.parsed || {}).length} vars loaded`);
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import authRoutes from './routes/authRoutes';
import sessionRoutes from './routes/sessionRoutes';
import chatRoutes from './routes/chatRoutes';
import audioRoutes from './routes/audioRoutes';
const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/interview-prep';
mongoose.set('bufferCommands', false);
// Middleware
app.use(cors());
app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(process.cwd(), 'uploads')));
app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/audio', audioRoutes);
// Health check
app.get('/api/health', (req, res) => {
    const isMongoReady = mongoose.connection.readyState === 1;
    res.status(isMongoReady ? 200 : 503).json({
        status: isMongoReady ? 'OK' : 'DEGRADED',
        message: isMongoReady ? 'Server is running' : 'MongoDB not connected',
        mongoReady: isMongoReady,
    });
});
const startServer = async () => {
    try {
        await mongoose.connect(MONGODB_URI, {
            serverSelectionTimeoutMS: 5000,
        });
        console.log('Connected to MongoDB');
        app.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
        });
    }
    catch (error) {
        console.error('MongoDB connection error:', error);
        process.exit(1);
    }
};
void startServer();
export default app;
//# sourceMappingURL=index.js.map