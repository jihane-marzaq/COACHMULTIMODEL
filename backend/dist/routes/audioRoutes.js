import { Router } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { analyzeAudio } from '../services/audioService';
const router = Router();
const upload = multer({
    dest: path.join(process.cwd(), 'uploads'),
    limits: { fileSize: 50 * 1024 * 1024 },
});
router.post('/analyze', upload.single('audio'), async (req, res) => {
    if (!req.file) {
        return res
            .status(400)
            .json({ success: false, message: 'Aucun fichier audio reçu' });
    }
    const filePath = req.file.path;
    try {
        const result = await analyzeAudio(filePath);
        fs.unlinkSync(filePath);
        return res.status(200).json({
            success: true,
            data: result,
        });
    }
    catch (error) {
        const message = error instanceof Error
            ? error.message
            : "L'analyse audio a échoué. Vérifiez votre connexion.";
        try {
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }
        catch {
        }
        return res.status(500).json({
            success: false,
            message,
        });
    }
});
export default router;
//# sourceMappingURL=audioRoutes.js.map