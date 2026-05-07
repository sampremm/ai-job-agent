const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { identityDb } = require('../db/client');

// ──────────────────────────────────────────────────────────────────────────────
// Validators
// ──────────────────────────────────────────────────────────────────────────────
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(email) {
  return typeof email === 'string' && EMAIL_RE.test(email) && email.length <= 254;
}

function validatePassword(password) {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128;
}

// ──────────────────────────────────────────────────────────────────────────────
// Register
// ──────────────────────────────────────────────────────────────────────────────
async function register(req, res, next) {
  try {
    const { email, password, name } = req.body;

    if (!validateEmail(email)) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    if (!validatePassword(password)) {
      return res.status(400).json({ error: 'Password must be 8–128 characters' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await identityDb.user.create({
      data:   { email: email.toLowerCase().trim(), passwordHash, name: name?.slice(0, 100) },
      select: { id: true, email: true, name: true },
    });

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Email is already registered' });
    }
    next(err);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Login
// ──────────────────────────────────────────────────────────────────────────────
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!validateEmail(email) || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await identityDb.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    // Use consistent timing to prevent user enumeration
    const dummyHash = '$2a$12$dummyhashfornonexistentuserprotection00000000000000';
    const hash = user ? user.passwordHash : dummyHash;
    const valid = await bcrypt.compare(password, hash);

    if (!user || !valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account deactivated' });
    }

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login };
export {};
