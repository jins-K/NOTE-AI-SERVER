// src/routes/auth.ts (수정된 최종 버전)

import { Router } from 'express';
import { db } from '../db/db.ts';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
// randomUUID는 Kysely에서 id 필드를 Generated<string>으로 처리하면 필요 없습니다.
// import { randomUUID } from 'crypto'; 
import type { NextFunction, Request, Response } from "express";
import type { InsertUser } from '../db/types.ts';
import { sendVerificationEmail } from '../services/emailService.ts';

const router = Router();

router.post('/register', async (req, res) => {
    const { email, password } = req.body;
    
    // 1. 중복 체크
    const exists = await db.selectFrom('users').select('id').where('email', '=', email).executeTakeFirst();
    if (exists) {
        // 409 Conflict는 여기서 직접 반환
        return res.status(409).json({ message: 'Email already exists'});
    }

    const hash = await bcrypt.hash(password, 10);
    const newUser: InsertUser = {
        email: email,
        password: hash,
        is_verified: false,
    }

    // 💡 [수정] try...catch 블록 제거. 오류 발생 시 중앙 핸들러로 throw 됩니다.
    const insertedUser = await db.insertInto('users')
        // 🔑 [필수] 컬럼 순서 오류 방지 및 자동 생성 필드 생략
        .columns(['email', 'password', 'is_verified'])
        .values(newUser)
        .returning('id') // 삽입된 ID를 반환 받습니다.
        .executeTakeFirstOrThrow();
ㅁ
    //     // 🚨 [추가] 이메일 발송 로직
    // if (insertedUser?.id) {
    //     // DB에서 반환받은 ID를 사용하여 인증 메일 발송
    //     await sendVerificationEmail(email, insertedUser.id); 
    // }
        
    // 💡 [개선] 회원가입 성공 시 토큰 발급 (자동 로그인 처리)
    const token = jwt.sign(
        { userId: insertedUser.id }, 
        process.env.JWT_SECRET || 'secret', 
        { expiresIn : '7d'}
    );

    // 201 Created 응답
    return res.status(201).json({ 
        message: "회원가입이 성공적으로 완료되었습니다.",
        token: token 
    });
    
    // catch 블록이 없어도 됩니다.
});

// login 라우터는 그대로 유지 (이미 try...catch가 없음)
router.post('/login', async (req , res) => {
    // ... (기존 로그인 로직)
    const { email, password } = req.body;
    const user = await db.selectFrom('users').selectAll().where('email', '=', email).executeTakeFirst();
    if (!user) {
        return res.status(401).json({ message: 'Invalid email or password' });
    }
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
        return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET || 'secret', { expiresIn : '7d'});
    res.json({ token });
});


export default router;