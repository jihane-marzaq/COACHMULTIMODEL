import jwt from 'jsonwebtoken';
export const generateToken = (payload) => {
    const secret = (process.env.JWT_SECRET || 'your_secret');
    const expiresIn = process.env.JWT_EXPIRE === '7d' ? '7d' :
        (parseInt(process.env.JWT_EXPIRE || '604800') || '7d');
    const options = { expiresIn };
    return jwt.sign(payload, secret, options);
};
export const verifyToken = (token) => {
    const secret = (process.env.JWT_SECRET || 'your_secret');
    return jwt.verify(token, secret);
};
export const decodeToken = (token) => {
    try {
        const decoded = jwt.decode(token);
        return decoded;
    }
    catch {
        return null;
    }
};
//# sourceMappingURL=jwt.js.map