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
    // sameSite : strict (요청 사이트와 접속 사이트 일치, 외부링크를 통한 현재사이트 접속 불가)
    // lax (최상위 탐색을 위한 안전한 HTTP method(GET) 에 한해서 쿠키전송 허용, 외부링크 통한 접속 가능) 
    // 최상위 탐색이란 브라우저의 주소창에 표시되는 URL 자체를 변경하는 경우
    // none (항상 쿠키를 전송)
    // strict는 보안이 중요한 민감한 단기 작업에 사용(비밀번호 변경)
    // csrf 토큰 (추가 토큰) , 요청 본문이나 헤더에 추가해서 두번 검증하는것.
    /* 별도의 추가 쿠키를 strict로 발급하고
    res.cookie('StrictGuard', 'allowed', {
        httpOnly: true,
        secure: true,
        sameSite: 'strict', // 👈 Strict 적용!
        maxAge: 5 * 60 * 1000 // 5분만 유효
    });
    */
}

// ------------------------------------------------
// 1. 회원가입 (Register)
// ------------------------------------------------
router.post('/members', async (req, res) => {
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
        .values(newUser)
        .returning(['id', 'email'])
        .executeTakeFirstOrThrow();

    return res.status(201).json({ 
        id: insertedUser.id,
        email: insertedUser.email,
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

// RESTful API에서 URL경로는 Collection, 리소스의 집합을 나타내는 복수명사로 한다 (members)

// insert , with columns
// const insertedUser = await db.insertInto('users')
//     .columns(['email', 'password', 'is_verified'])
//     .values(newUser)
//     .returning('id')
//     .executeTakeFirstOrThrow();
// columns 없이할때는 그대로 제외하면됨
//  INSERT INTO "users" ("email", "password") VALUES ('test@a.com', 'hash') RETURNING "id", "email";    