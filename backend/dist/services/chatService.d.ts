export interface ChatResult {
    reply: string;
    source: 'cloud' | 'fallback';
    meta?: {
        retries?: number;
    };
}
export declare const getChatReply: (message: string) => Promise<ChatResult>;
//# sourceMappingURL=chatService.d.ts.map