import jwt, { SignOptions, Secret, SignCallback } from 'jsonwebtoken';

export interface TokenPayload {
  userId: string;
  username: string;
}

export const generateToken = (payload: TokenPayload): string => {
  const secret = (process.env.JWT_SECRET || 'your_secret') as Secret;
  const expiresIn: string | number = 
    process.env.JWT_EXPIRE === '7d' ? '7d' : 
    (parseInt(process.env.JWT_EXPIRE || '604800') || '7d');
  
  const options = { expiresIn } as SignOptions;
  return jwt.sign(payload, secret, options);
};

export const verifyToken = (token: string): TokenPayload => {
  const secret = (process.env.JWT_SECRET || 'your_secret') as Secret;
  return jwt.verify(token, secret) as TokenPayload;
};

export const decodeToken = (token: string): TokenPayload | null => {
  try {
    const decoded = jwt.decode(token) as TokenPayload;
    return decoded;
  } catch {
    return null;
  }
};
