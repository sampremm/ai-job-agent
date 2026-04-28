require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRoutes = require('./api/auth');
const apiRoutes = require('./api/routes');
require('./scheduler'); // Starts cron jobs in background

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Routes
app.use('/auth', authRoutes);
app.use('/api', apiRoutes);

// CatchAll
app.get('/', (req, res) => res.send('Job Agent API is running'));

app.listen(PORT, () => {
  console.log(`[Server] Listening on http://localhost:\${PORT}`);
});
