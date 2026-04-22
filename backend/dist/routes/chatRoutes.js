import { Router } from 'express';
import { getChatReply } from '../services/chatService';
const router = Router();
router.post('/', async (req, res) => {
    const startTime = Date.now();
    try {
        const { message } = req.body;
        // Validation stricte
        if (!message || typeof message !== 'string' || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Le champ message est requis et doit être une chaîne non vide.',
                data: null,
            });
        }
        if (message.length > 500) {
            return res.status(400).json({
                success: false,
                message: 'Le message ne doit pas dépasser 500 caractères.',
                data: null,
            });
        }
        const result = await getChatReply(message);
        const duration = Date.now() - startTime;
        // Log performance en dev
        if (process.env.NODE_ENV === 'development') {
            console.log(`[Chat] ${result.source} | ${duration}ms | ${result.meta?.retries || 0} retries`);
        }
        return res.status(200).json({
            success: true,
            data: {
                reply: result.reply,
                source: result.source,
            },
            meta: process.env.NODE_ENV === 'development' ? {
                durationMs: duration,
                model: process.env.OLLAMA_MODEL,
                retries: result.meta?.retries,
            } : undefined,
        });
    }
    catch (error) {
        console.error('[Chat Route] Erreur:', error);
        return res.status(500).json({
            success: false,
            message: 'Service temporairement indisponible. Réessayez dans quelques instants.',
            data: {
                reply: '👉 Conseil: Le service est momentanément indisponible.\n👉 Exemple: Réessaie dans quelques secondes.',
                source: 'fallback',
            },
        });
    }
});
export default router;
//# sourceMappingURL=chatRoutes.js.map