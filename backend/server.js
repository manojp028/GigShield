import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import contractRoutes from './routes/contractRoutes.js';
import deliverableRoutes from './routes/deliverableRoutes.js';
import errorHandler from './middleware/errorHandler.js';

// Load environmental variables
dotenv.config();

// Connect to Database
connectDB();

const app = express();

// Middlewares
app.use(express.json()); // Parses JSON payloads
app.use(cookieParser()); // Parses HttpOnly cookies for session/refresh tokens

// Configure CORS for React client (port 5173 is standard for Vite)
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true, // Mandated for reading/writing HttpOnly cookies cross-origin
  })
);

// Bind routers
app.use('/api/auth', authRoutes);
app.use('/api/contracts', contractRoutes);
app.use('/api/deliverables', deliverableRoutes);

// Default endpoint
app.get('/', (req, res) => {
  res.json({ message: 'GigShield API is running successfully.' });
});

// Global Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(
    `Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`
  );
});
