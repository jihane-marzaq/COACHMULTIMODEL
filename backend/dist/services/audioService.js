import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';
const GROQ_STT_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
export const analyzeAudio = async (audioFilePath) => {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
        throw new Error('GROQ_API_KEY is not configured');
    }
    try {
        const form = new FormData();
        form.append('model', 'whisper-large-v3');
        form.append('file', fs.createReadStream(audioFilePath));
        form.append('response_format', 'json');
        const sttResponse = await axios.post(GROQ_STT_URL, form, {
            headers: {
                ...form.getHeaders(),
                Authorization: `Bearer ${apiKey}`,
            },
            timeout: 10000,
        });
        const transcription = sttResponse.data.text;
        const chatResponse = await axios.post(GROQ_CHAT_URL, {
            model: 'llama-3.1-8b-instant',
            messages: [
                {
                    role: 'system',
                    content: "Tu es un coach d'entretien. Analyse la transcription audio et donne un conseil court avec 👉 Conseil et 👉 Exemple.",
                },
                {
                    role: 'user',
                    content: `Voici ce que le candidat a dit : "${transcription}". Analyse sa réponse et donne un conseil d'amélioration.`,
                },
            ],
            temperature: 0.6,
        }, {
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            timeout: 5000,
        });
        const analysis = chatResponse.data.choices?.[0]?.message?.content || 'Analyse impossible';
        return {
            transcription,
            analysis,
            source: 'cloud',
        };
    }
    catch (error) {
        console.error('[AudioService] Erreur:', error);
        throw new Error("L'analyse audio a échoué. Vérifiez votre connexion.");
    }
};
//# sourceMappingURL=audioService.js.map