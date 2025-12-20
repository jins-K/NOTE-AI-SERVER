import { Router, type Request, type Response } from 'express';
import { getDb } from '../db/db.ts';
import { randomUUID } from 'crypto';
import type { InsertNode } from '../db/types.ts';

const router = Router();
/**
 * 노트 생성
 */
router.post("/", async (req: Request, res: Response) => {
    const { content } = req.body;

    // 1. 보안 체크 및 타입 확정
    if (!req.userId) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    const db = getDb();
    const now = new Date();

    const newNote: InsertNode = {
        id: randomUUID(),
        user_id: req.userId,
        content: content,
        created_at: now,
        updated_at: now
    };

    try {
        const result = await db.insertInto('notes')
            .values(newNote)
            .returningAll()
            .executeTakeFirstOrThrow();

        return res.status(201).json(result);
    } catch (error) {
        console.error("Note 생성 실패:", error);
        return res.status(500).json({ message: "서버 에러" });
    }
});

/**
 * 노트 목록 페이징 조회
 */
router.get("/", async (req: Request, res: Response) => {

    if (!req.userId) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    // 쿼리 파라미티에서 페이징 정보
    const page = parseInt(req.query.page  as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const offset = (page - 1) * limit;
    
    const db = getDb();
    try {
        const notes = await db.selectFrom('notes')
            .selectAll()
            .where('user_id', '=', req.userId!)
            .orderBy('created_at', 'desc')
            .limit(limit)
            .offset(offset)
            .execute();
        const countResult =  await db.selectFrom('notes')
            .select(db.fn.count<number>('id').as('total'))
            .where('user_id', '=', req.userId)
            .executeTakeFirst();

        const totalCount = Number(countResult?.total || 0);
        const totalPages = Math.ceil(totalCount / limit);

        return res.json({
            notes,
            pagination: {
                page,
                limit,
                totalCount,
                totalPages
            }
        })
    } catch (error) {
        console.error("Note 목록 조회 실패: ", error);
        return res.status(500).json({ message: "노트 목록을 불러오는 중 오류가 발생했습니다." });
    }
});

export default router;