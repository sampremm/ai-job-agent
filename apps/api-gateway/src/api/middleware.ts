const jwt    = require('jsonwebtoken');
const { identityDb } = require('../db/client');

async function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization header missing or malformed' });
  }

  const token = header.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Bearer token is empty' });
  }

  if (!process.env.JWT_SECRET) {
    console.error('[Auth] JWT_SECRET is not set — all auth will fail');
    return res.status(500).json({ error: 'Server misconfiguration' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload.userId || typeof payload.userId !== 'number') {
      return res.status(401).json({ error: 'Invalid token payload' });
    }

    const user = await identityDb.user.findUnique({
      where:  { id: payload.userId },
      select: { id: true, email: true, name: true, skills: true,
                targetRoles: true, location: true, geminiKeyEnc: true, isActive: true },
    });

    if (!user)          return res.status(401).json({ error: 'User not found' });
    if (!user.isActive) return res.status(403).json({ error: 'Account is deactivated' });

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired — please log in again' });
    }
    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token' });
    }
    // DB errors etc — pass to global handler
    next(err);
  }
}

module.exports = { requireAuth };
export {};
