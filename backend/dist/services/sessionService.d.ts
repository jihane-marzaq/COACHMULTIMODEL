import { type ISession } from '../models/Session';
interface StatsResponse {
    totalSessions: number;
    averageScore: string | number;
    bestScore: number;
    recentSessions: ISession[];
}
export declare const createSession: (userId: string, title: string, description: string, mediaType: "audio" | "video", mediaPath: string, duration: number) => Promise<ISession>;
export declare const getUserSessions: (userId: string) => Promise<ISession[]>;
export declare const getSessionById: (sessionId: string, userId: string) => Promise<ISession>;
export declare const deleteSession: (sessionId: string, userId: string) => Promise<ISession | null>;
export declare const getSessionStats: (userId: string) => Promise<StatsResponse>;
export {};
//# sourceMappingURL=sessionService.d.ts.map