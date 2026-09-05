import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import http from 'http';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import mongoose from 'mongoose';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import contractRoutes from './routes/contractRoutes.js';
import deliverableRoutes from './routes/deliverableRoutes.js';
import disputeRoutes from './routes/disputeRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import vaultRoutes from './routes/vaultRoutes.js';
import errorHandler from './middleware/errorHandler.js';
import { initSocket } from './services/socketService.js';

// Load environmental variables
dotenv.config();

// Connect to Database
connectDB();

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
initSocket(server);

// Production Security & Performance Middlewares
app.use(helmet()); // Security headers
app.use(compression()); // Compress response bodies

// Logging configuration
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // Limit each IP to 200 requests per window
  message: {
    success: false,
    error: 'Too many requests from this IP, please try again after 15 minutes.',
  },
});
app.use('/api', limiter);

app.use(express.json()); // Parses JSON payloads
app.use(cookieParser()); // Parses HttpOnly cookies for session/refresh tokens

// Configure CORS for React client
// CLIENT_URL can be a comma-separated list of origins, e.g.:
//   https://gig-shield-sable.vercel.app,http://localhost:5173
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, Postman)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error(`CORS: origin '${origin}' is not allowed`));
    },
    credentials: true, // Mandated for HttpOnly cookies cross-origin
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Bind routers
app.use('/api/auth', authRoutes);
app.use('/api/contracts', contractRoutes);
app.use('/api/deliverables', deliverableRoutes);
app.use('/api/disputes', disputeRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/vaults', vaultRoutes);

// Default endpoint
app.get('/', (req, res) => {
  res.json({ message: 'GigShield API is running successfully.' });
});

// Health check endpoint
app.get('/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'up' : 'down';
  if (dbStatus === 'up') {
    res.status(200).json({
      status: 'OK',
      timestamp: new Date(),
      services: {
        database: 'up',
        server: 'up'
      }
    });
  } else {
    res.status(500).json({
      status: 'ERROR',
      timestamp: new Date(),
      services: {
        database: dbStatus,
        server: 'up'
      }
    });
  }
});

// Global Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(
    `Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
  );
});

// Graceful shutdown handling
const shutdown = () => {
  console.log('Received shutdown signal. Closing server...');
  server.close(async () => {
    console.log('HTTP server closed.');
    try {
      await mongoose.connection.close();
      console.log('MongoDB connection closed.');
      process.exit(0);
    } catch (err) {
      console.error('Error closing MongoDB connection:', err);
      process.exit(1);
    }
  });
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

