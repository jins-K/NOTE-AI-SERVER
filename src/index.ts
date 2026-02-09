import cors from 'cors';
import dotenv from 'dotenv';
import 'express-async-errors';
import express, { type Request, type Response, type NextFunction } from 'express';
import authRoutes from './routes/auth.ts';
import feedbackRoutes from './routes/feedback.ts';
import aiRoutes from './routes/ai.ts';
import noteRoutes from './routes/note.ts'
import demoRoutes from './routes/demo.ts';
import cookieParser from 'cookie-parser'; // 💡 1. cookie-parser import
import { auth } from './middlewares/authMiddlewares.ts';
import { getDb } from './db/db.ts';

dotenv.config();
getDb();

// 공통 미들웨어 영역
const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser()); // 2. cookie-parser 미들웨어 등록

app.use('/demo', demoRoutes);
// 1) 비인증 구역
app.use('/auth', authRoutes);
// 2) 인증 구역 시작(여기부터는 모든 요청 인증 필요)
app.use(auth);

// 3) 인증 필요한 라우트들
app.use('/note', noteRoutes);
app.use('/feedback', feedbackRoutes);
app.use('/ai', aiRoutes);
// app.use('/dashboard', dashboardRoutes);
// app.use('/user', userRoutes);

// 3. 🛡️ 중앙 집중식 에러 핸들러 미들웨어
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    
    // 기본 상태 코드와 메시지
    let statusCode = 500;
    let message = '서버에서 예상치 못한 오류가 발생했습니다.';
    
    // Kysely/PostgreSQL 고유 제약 조건 위반 (DB 오류 분류)
    if (err.code === '23505') { 
        statusCode = 409;
        message = '이미 존재하는 정보(예: 이메일)입니다.';
    }
    
    // 사용자 정의 HttpError 등이 있다면 여기서 처리 가능
    // if (err instanceof HttpError) {
    //     statusCode = err.status;
    //     message = err.message;
    // }

    // 🚨 500 오류 및 알 수 없는 오류는 서버 콘솔에 상세 로깅
    if (statusCode === 500) {
        console.error("--- 🚨 500 Internal Server Error ---");
        console.error(`요청 URL: ${req.originalUrl}`);
        console.error(err); // 상세 에러 객체 (스택 트레이스 포함)
        console.error("-----------------------------------");
    } else {
        // 클라이언트 오류(4xx)는 경고 수준으로만 로깅
        console.warn(`--- ⚠️ Client Error (${statusCode}) ---`);
        console.warn(`요청 URL: ${req.originalUrl}, 메시지: ${message}`);
    }

    // 클라이언트에게는 분류된 상태 코드와 메시지만 전달
    return res.status(statusCode).json({ message });
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`Server running ${port}`));
