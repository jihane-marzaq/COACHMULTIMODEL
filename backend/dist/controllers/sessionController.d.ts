import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
export declare const uploadSession: (req: AuthenticatedRequest, res: Response) => Promise<Response<any, Record<string, any>> | undefined>;
export declare const listSessions: (req: AuthenticatedRequest, res: Response) => Promise<void>;
export declare const getSession: (req: AuthenticatedRequest, res: Response) => Promise<void>;
export declare const removeSession: (req: AuthenticatedRequest, res: Response) => Promise<void>;
export declare const getStats: (req: AuthenticatedRequest, res: Response) => Promise<void>;
//# sourceMappingURL=sessionController.d.ts.map