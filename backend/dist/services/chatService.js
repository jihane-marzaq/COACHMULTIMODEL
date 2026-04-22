import axios from 'axios';
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'llama-3.1-8b-instant';
const classifyQuestionType = (message) => {
    const text = message.toLowerCase();
    if (text.includes('algo') || text.includes('algorithm') || text.includes('complexité') || text.includes('big o') || text.includes('code') || text.includes('technique') || text.includes('dsa')) {
        return 'technique';
    }
    if (text.includes('culture') || text.includes('valeur') || text.includes('fit') || text.includes('personnalité') || text.includes('soft skills')) {
        return 'fit';
    }
    if (text.includes('motivation') || text.includes('pourquoi ce poste') || text.includes('pourquoi cette entreprise') || text.includes('pourquoi tu') || text.includes('pourquoi voulez-vous')) {
        return 'motivation';
    }
    if (text.includes('stress') || text.includes('stressé') || text.includes('stresse') || text.includes('angoisse') || text.includes('anxiet')) {
        return 'stress';
    }
    return 'autre';
};
const buildPrompt = (message) => {
    const type = classifyQuestionType(message);
    const contexte = type === 'technique'
        ? 'Le candidat pose une question sur un entretien technique (algorithmes, code, system design, questions techniques).'
        : type === 'fit'
            ? 'Le candidat pose une question sur un entretien fit / culture d\'entreprise / soft skills.'
            : type === 'motivation'
                ? 'Le candidat pose une question sur ses motivations, le poste ou l\'entreprise.'
                : type === 'stress'
                    ? 'Le candidat pose une question sur la gestion du stress ou de l\'anxiété en entretien.'
                    : 'Le candidat pose une question générale liée à un entretien.';
    return `${contexte}
You are an expert interview coach.
The question can be in French or English, but you MUST ALWAYS answer in English.
Answer ONLY in the following format, with no text before or after:

👉 Advice: [Your concrete and very short advice in English]
👉 Example: [A ready-to-use English sentence adapted to this type of question]

Candidate question: ${message}
Answer:`;
};
export const getChatReply = async (message) => {
    if (!message.trim()) {
        return {
            reply: '👉 Conseil: Pose-moi une question sur ton entretien.\n👉 Exemple: Comment gérer le stress ?',
            source: 'fallback'
        };
    }
    try {
        const response = await axios.post(GROQ_URL, {
            model: MODEL,
            messages: [
                {
                    role: 'system',
                    content: 'Tu es un coach d\'entretien. Tu réponds strictement avec les emoji 👉 Conseil et 👉 Exemple.'
                },
                {
                    role: 'user',
                    content: buildPrompt(message)
                },
            ],
            temperature: 0.6,
            max_tokens: 250,
        }, {
            headers: {
                'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
                'Content-Type': 'application/json',
            },
            timeout: 10000, // 10 secondes max pour le cloud
        });
        const reply = response.data.choices[0]?.message?.content?.trim() || '';
        if (reply) {
            return {
                reply: reply,
                source: 'cloud'
            };
        }
        throw new Error('Réponse vide');
    }
    catch (error) {
        console.error('[ChatCloud] Erreur:', error);
        // Fallback ultra-rapide en cas de problème réseau
        return {
            reply: '👉 Conseil: Structure ta réponse en 3 points : situation, action, résultat.\n👉 Exemple: "J\'ai analysé le besoin, mis en place la solution, et réduit le temps de traitement de 20%."',
            source: 'fallback',
        };
    }
};
//# sourceMappingURL=chatService.js.map