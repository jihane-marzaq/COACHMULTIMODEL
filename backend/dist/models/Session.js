import mongoose from 'mongoose';
const analysisResultSchema = new mongoose.Schema({
    overallScore: {
        type: Number,
        required: true,
        min: 0,
        max: 10,
    },
    voiceScore: {
        type: Number,
        required: true,
        min: 0,
        max: 10,
    },
    videoScore: {
        type: Number,
        min: 0,
        max: 10,
    },
    speakingPace: {
        type: String,
        enum: ['slow', 'normal', 'fast'],
        required: true,
    },
    hesitations: {
        type: Number,
        required: true,
        default: 0,
    },
    eyeContact: {
        type: String,
        enum: ['poor', 'average', 'good', 'excellent'],
    },
    confidence: {
        type: Number,
        required: true,
        min: 0,
        max: 100,
    },
    feedback: [String],
}, { _id: false });
const sessionSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
        index: true,
    },
    title: {
        type: String,
        required: true,
    },
    description: {
        type: String,
        default: '',
    },
    mediaType: {
        type: String,
        enum: ['audio', 'video'],
        required: true,
    },
    mediaPath: {
        type: String,
        required: true,
    },
    mediaUrl: {
        type: String,
    },
    duration: {
        type: Number,
        required: true,
        default: 0,
    },
    analysisResult: {
        type: analysisResultSchema,
        required: true,
    },
    status: {
        type: String,
        enum: ['processing', 'completed', 'failed'],
        default: 'completed',
    },
}, {
    timestamps: true,
});
export default mongoose.model('Session', sessionSchema);
//# sourceMappingURL=Session.js.map