import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import authRoutes from './routes/auth.js';
import feedbackRoutes from './routes/feedback.js';
import { auth } from './middlewares/authMiddlewares.js';

dotenv.config();

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

// 1) 인증 불필요한 라우트
app.use('/auth', authRoutes);

// 2) 여기부터는 모든 요청 인증 필요
app.use(auth);

// 3) 인증 필요한 라우트들
app.use('/feedback', feedbackRoutes);
// app.use('/dashboard', dashboardRoutes);
// app.use('/user', userRoutes);

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Server running ${port}`));
