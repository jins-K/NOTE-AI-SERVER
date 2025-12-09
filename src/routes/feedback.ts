// /src/routes/feedbacks.ts

import { Router } from 'express';
import { getDb } from '../db/db.ts'; // 데이터베이스 인스턴스 가져오기
import type { Request, Response } from "express";
import { randomUUID } from 'crypto';

const router = Router();

// 💡 [참고] userId가 req.body가 아닌 미들웨어를 통해 req 객체에 추가된다고 가정합니다.

/**
 * POST /api/feedbacks
 * 새로운 사용자 메모(note)를 저장하고 AI 통찰(answer)을 생성하여 반환합니다.
 */
router.post('/', async (req: Request, res: Response) => {
    // 1. 요청 데이터 및 DB 연결
    const { note } = req.body;
    // req.userId는 미들웨어(예: JWT 인증)에서 설정된 속성입니다.
    const userId = (req as any).userId || 'guest_user'; 
    
    // 유효성 검사
    if (!note || typeof note !== 'string' || note.trim().length === 0) {
        return res.status(400).json({ message: '메모(note) 내용이 필요합니다.' });
    }

    const db = getDb();
    const now = new Date();
    const newId = randomUUID();

    try {
        // 2. 메모 내용 (question)을 DB에 먼저 저장 (answer는 빈 값)
        await db.insertInto('feedbacks').values({
            id: newId, 
            user_id: userId, 
            question: note.trim(), // 질문 저장
            answer: '', 
            created_at: now,
            updated_at: now,
        }).execute();
        
        // 3. ⭐️ AI 통찰 생성 시뮬레이션 ⭐️
        // 실제 프로젝트에서는 여기서 외부 AI API (OpenAI, Gemini 등)를 호출합니다.
        // 현재는 메모 내용을 요약하는 목업 응답을 사용합니다.
        const aiAnswer = `✨ AI 통찰: 이 메모는 "${note.trim().substring(0, 50)}..."에 대한 깊은 사색을 담고 있습니다. 주요 핵심은 간결하게 정리되어야 할 필요성을 보여줍니다.`;
        
        // 4. 생성된 AI 통찰(answer)로 DB 업데이트
        await db.updateTable('feedbacks').set({ answer: aiAnswer, }).where('id', '=', id).execute();

        // 5. 클라이언트에게 최종 데이터 반환
        res.status(201).json({ 
            newId, 
            question: note.trim(), 
            answer: aiAnswer, 
            created_at: now, 
            user_id: userId 
        });

    } catch (error) {
        console.error('메모 저장 및 AI 응답 처리 오류:', error);
        res.status(500).json({ message: '서버 오류로 메모를 생성할 수 없습니다.' });
    }
});

// GET /api/feedbacks/:id (기존 코드 유지)
router.get('/:id', async (req: Request<{ id: string }>, res: Response) => {
  const { id } = req.params; 
  const db = getDb();
  
  const row = await db
    .selectFrom('feedbacks')
    .selectAll()
    .where('id', '=', id)
    .executeTakeFirst();

  if (!row) {
    return res.status(404).json({ message: 'Not Found' });
  }

  res.json(row);
});

export default router;