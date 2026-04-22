import mongoose from 'mongoose';
export interface IUser {
    _id?: string;
    username: string;
    email: string;
    password: string;
    fullName: string;
    avatar?: string;
    createdAt?: Date;
    updatedAt?: Date;
    comparePassword(password: string): Promise<boolean>;
}
declare const _default: mongoose.Model<IUser, {}, {}, {}, mongoose.Document<unknown, {}, IUser> & IUser & Required<{
    _id: string;
}>, any>;
export default _default;
//# sourceMappingURL=User.d.ts.map