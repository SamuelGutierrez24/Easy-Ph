const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const authRoutes = require('./routes/auth.routes');
const assemblyRoutes = require('./routes/assembly.routes');
const proposalRoutes = require('./routes/proposal.routes');
const attendeeRoutes = require('./routes/attendee.routes');
const voteRoutes = require('./routes/vote.routes');
const reportRoutes = require('./routes/report.routes');
const { errorHandler } = require('./middleware/errorHandler');

const app = express();

// Security
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
});
app.use(limiter);

// Body parsing
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/assemblies', assemblyRoutes);
app.use('/api/proposals', proposalRoutes);
app.use('/api/attendees', attendeeRoutes);
app.use('/api/votes', voteRoutes);
app.use('/api/reports', reportRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handler
app.use(errorHandler);

module.exports = app;
