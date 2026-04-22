import { registerUser, loginUser, getUserById } from '../services/authService';
export const signup = async (req, res) => {
    try {
        const { username, email, password, fullName } = req.body;
        if (!username || !email || !password || !fullName) {
            return res.status(400).json({ message: 'Missing required fields' });
        }
        const result = await registerUser(username, email, password, fullName);
        res.status(201).json(result);
    }
    catch (error) {
        res.status(400).json({ message: error.message });
    }
};
export const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }
        const result = await loginUser(email, password);
        res.status(200).json(result);
    }
    catch (error) {
        res.status(401).json({ message: error.message });
    }
};
export const getProfile = async (req, res) => {
    try {
        const user = await getUserById(req.userId || '');
        res.status(200).json({
            id: user._id,
            username: user.username,
            email: user.email,
            fullName: user.fullName,
        });
    }
    catch (error) {
        res.status(404).json({ message: error.message });
    }
};
//# sourceMappingURL=authController.js.map