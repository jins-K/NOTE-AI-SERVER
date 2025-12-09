// src/routes/auth.ts (HttpOnly Cookie 기반 최종 버전)

import { Router } from 'express';
import { getDb } from '../db/db.ts';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import type { NextFunction, Request, Response } from "express";
import type { InsertUser, User } from '../db/types.ts'; // 💡 User 타입 import 추가
import { randomUUID } from 'crypto';
import { sendVerificationEmail } from '../services/emailService.ts'; // 사용하지 않더라도 import는 유지

const router = Router();

// ------------------------------------------------
// 🔑 타입 확장: Request 객체에 userId를 추가하기 위함
// ------------------------------------------------
// ExpressRequest 타입에 decoded JWT의 payload를 추가
interface AuthRequest extends Request {
    userId?: string; 
    // user?: Omit<User, 'password'>; // 필요하다면 User 정보도 저장 가능
}


// ------------------------------------------------
// 🛡️ 인증 미들웨어 (HttpOnly Cookie에서 JWT 추출 및 검증)
// ------------------------------------------------
const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction) => {
    // 💡 [주의] req.cookies를 사용하려면 서버 메인 파일에 'cookie-parser' 미들웨어 등록 필수
    const token = req.cookies.authToken; 

    if (!token) {
        return res.status(401).json({ message: 'Authentication required: No token provided' });
    }

    // 토큰 검증
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as { userId: string };
        req.userId = decoded.userId; 
        next();
    } catch (err) {
        // 토큰이 유효하지 않거나 만료된 경우
        return res.status(401).json({ message: 'Authentication required: Invalid or expired token' });
    }
};


// ------------------------------------------------
// 🔑 공통 쿠키 설정 함수
// ------------------------------------------------
const setAuthCookie = (res: Response, token: string) => {
    res.cookie('authToken', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000
    });
}

// ------------------------------------------------
// 1. 회원가입 (Register)
// ------------------------------------------------
router.post('/register', async (req, res) => {
    const { email, password } = req.body;
    const db = getDb();
    // ... (중복 체크, 해싱, DB 삽입 로직 생략) ...
    const exists = await db.selectFrom('users').select('id').where('email', '=', email).executeTakeFirst();
    if (exists) {
        return res.status(409).json({ message: 'Email already exists'});
    }
    const newId = randomUUID();
    const now = new Date();
    const hash = await bcrypt.hash(password, 10);
    const newUser: InsertUser = { 
        id: newId,
        email, 
        password: hash, 
        is_verified: false, 
        created_at: now, 
        updated_at: now 
    }

    const insertedUser = await db.insertInto('users')
        .columns(['email', 'password', 'is_verified'])
        .values(newUser)
        .returning('id')
        .executeTakeFirstOrThrow();
    
    const token = jwt.sign(
        { userId: insertedUser.id }, 
        process.env.JWT_SECRET || 'secret', 
        { expiresIn : '7d'}
    );

    setAuthCookie(res, token); 

    return res.status(201).json({ 
        message: "회원가입이 성공적으로 완료되었습니다.",
    });
});

// ------------------------------------------------
// 2. 로그인 (Login)
// ------------------------------------------------
router.post('/login', async (req, res) => {
    const { email, password } = req.body;
    const db = getDb();
    // ... (사용자 조회 및 비밀번호 비교 로직 생략) ...
    const user = await db.selectFrom('users').selectAll().where('email', '=', email).executeTakeFirst();

    if (!user) {
        return res.status(401).json({ message: 'Invalid email or password' });
    }
    
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
        return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = jwt.sign(
        { userId: user.id }, 
        process.env.JWT_SECRET || 'secret', 
        { expiresIn : '7d'}
    );
    
    setAuthCookie(res, token); 

    res.json({ message: "로그인 성공" });
});


// ------------------------------------------------
// 3. 인증 상태 확인 및 사용자 정보 반환 (/auth/me)
// ------------------------------------------------
// 💡 [추가] 클라이언트의 useAuth.ts에서 호출하는 엔드포인트
router.get('/me', authenticateToken, async (req: AuthRequest, res: Response) => {
    
    const userId = req.userId; // 미들웨어에서 검증된 ID
    const db = getDb();
    // DB에서 사용자 정보 조회 (비밀번호 제외)
    const user = await db.selectFrom('users')
        .select(['id', 'email', 'created_at', 'is_verified']) 
        .where('id', '=', userId!) 
        .executeTakeFirst();
    
    if (user) {
        // 프론트엔드가 사용할 사용자 정보 반환 (200 OK)
        return res.json({ 
            id : user.id,
            email : user.email,
         });
    } else {
        // 토큰은 유효했으나 DB에서 사용자가 삭제된 경우
        return res.status(404).json({ message: 'User not found' });
    }
});


// ------------------------------------------------
// 4. 로그아웃 (Logout)
// ------------------------------------------------
router.post('/logout', (req, res) => {
    res.cookie('authToken', '', {
        httpOnly: true,
        expires: new Date(0), 
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
    });
    
    res.status(200).json({ message: '로그아웃 되었습니다.' });
});

export default router;