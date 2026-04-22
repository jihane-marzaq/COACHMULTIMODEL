import { type IUser } from '../models/User';
interface UserResponse {
    id: string | undefined;
    username: string;
    email: string;
    fullName: string;
}
interface AuthResponse {
    token: string;
    user: UserResponse;
}
export declare const registerUser: (username: string, email: string, password: string, fullName: string) => Promise<AuthResponse>;
export declare const loginUser: (email: string, password: string) => Promise<AuthResponse>;
export declare const getUserById: (userId: string) => Promise<IUser>;
export {};
//# sourceMappingURL=authService.d.ts.map