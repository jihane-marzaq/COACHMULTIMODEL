import FormData from 'form-data';
import fs from 'fs';
import fetch from 'node-fetch';
const FASTAPI_URL = process.env.FASTAPI_URL || 'https://repossess-putdown-desecrate.ngrok-free.dev';
export const analyzeVideoPosture = async (videoPath) => {
    const form = new FormData();
    form.append('file', fs.createReadStream(videoPath), {
        filename: 'recording.webm',
        contentType: 'video/webm',
    });
    const response = await fetch(`${FASTAPI_URL}/predict/video`, {
        method: 'POST',
        body: form,
        headers: {
            ...form.getHeaders(),
            'ngrok-skip-browser-warning': 'true',
        },
    });
    if (!response.ok) {
        const err = await response.text();
        throw new Error(`FastAPI error ${response.status}: ${err}`);
    }
    return response.json();
};
//# sourceMappingURL=videoAnalysis.js.map