import User from '../models/User';
import { generateToken } from '../utils/jwt';
export const registerUser = async (username, email, password, fullName) => {
    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedFullName = fullName.trim();
    const existingUser = await User.findOne({
        $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
    });
    if (existingUser) {
        throw new Error('User already exists');
    }
    const user = new User({
        username: normalizedUsername,
        email: normalizedEmail,
        password: password.trim(),
        fullName: normalizedFullName,
    });
    await user.save();
    const token = generateToken({
        userId: user._id?.toString() || '',
        username: user.username,
    });
    return {
        token,
        user: {
            id: user._id?.toString(),
            username: user.username,
            email: user.email,
            fullName: user.fullName,
        },
    };
};
export const loginUser = async (email, password) => {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPassword = password.trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
        throw new Error('Invalid credentials');
    }
    const isPasswordMatch = await user.comparePassword(normalizedPassword);
    if (!isPasswordMatch) {
        throw new Error('Invalid credentials');
    }
    const token = generateToken({
        userId: user._id?.toString() || '',
        username: user.username,
    });
    return {
        token,
        user: {
            id: user._id?.toString(),
            username: user.username,
            email: user.email,
            fullName: user.fullName,
        },
    };
};
export const getUserById = async (userId) => {
    const user = await User.findById(userId);
    if (!user) {
        throw new Error('User not found');
    }
    return user;
};
//# sourceMappingURL=authService.js.map