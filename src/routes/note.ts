import { Router, type Request, type Response } from 'express';
import { getDb } from '../db/db.ts';
import { randomUUID } from 'crypto';
import type { InsertNote } from '../db/types.ts';
import { aiService } from '../services/ai.service.ts';
import { sql } from 'kysely';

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
    try {
        // 2. AI 분석 수행
        const [aiAnalysis, embeddingArray] = await Promise.all([
            aiService.analyzeNote(content),
            aiService.generateEmbedding(content)
        ]);
        const vectorString = `[${embeddingArray.join(', ')}]`; // pgvector에 맞는 문자열 포맷팅
        const db = getDb();
        const now = new Date();

        const newNote: InsertNote = {
            id: randomUUID(),
            user_id: req.userId,
            content: content,
            title: aiAnalysis?.title || null,
            summary: aiAnalysis?.summary || null,
            tags: aiAnalysis?.tags ? JSON.stringify(aiAnalysis.tags) : null,
            embedding: vectorString,
            suggestion: aiAnalysis?.suggestions || null,
            created_at: now,
            updated_at: now
        };

        const result = await db.insertInto('notes')
            .values(newNote)
            .returningAll()
            .executeTakeFirstOrThrow();

        return res.status(201).json(result);
    } catch (error) {
        console.error("Note 생성 실패", error);
        return res.status(500).json({ message: "노트 저장에 실패했습니다." });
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
            .orderBy('updated_at', 'desc')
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

/**
 * 노트 상세 조회
 */

router.get("/:id", async (req: Request, res: Response) => {
    const noteId = req.params.id;

    if (!req.userId) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    if (!noteId) {
        return res.status(400).json({ message: "Note ID is required" });
    }

    const db = getDb();
    try {
        const note = await db.selectFrom('notes')
            .selectAll()
            .where('id', '=', noteId)
            .where('user_id', '=', req.userId)
            .executeTakeFirst();

        if (!note) {
            return res.status(404).json({ message: "Note not found" });
        }
        
        return res.json(note);
    } catch (error) {
        console.error("Note 상세 조회 input : ", req.params);
        console.error("Note 상세 조회 실패: ", error);
        return res.status(500).json({ message: "서버 에러" });
    }
});

/**
 *  노트 수정
 */

router.put("/:id", async (req: Request, res: Response) => {
    const noteId = req.params.id;
    const { content } = req.body;

    if (!req.userId) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    if (!noteId) {
        return res.status(400).json({ message: "Note ID is required" });
    }

    // 2. AI 분석 수행
    const [aiAnalysis, embeddingArray] = await Promise.all([
        aiService.analyzeNote(content),
        aiService.generateEmbedding(content)
    ]);

    const vectorString = `[${embeddingArray.join(', ')}]`; // pgvector에 맞는 문자열 포맷팅

    const db = getDb();
    try {
        const updatedNote = await db.updateTable('notes')
            .set({
                content: content,
                title: aiAnalysis?.title || null,
                summary: aiAnalysis?.summary || null,
                tags: aiAnalysis?.tags ? JSON.stringify(aiAnalysis.tags) : null,
                embedding: vectorString,
                suggestion: aiAnalysis?.suggestions || null,
                updated_at: new Date()
            })
            .where('id', '=', noteId)
            .where('user_id', '=', req.userId)
            .returningAll()
            .executeTakeFirst();

        if (!updatedNote) {
            return res.status(404).json({ message: "Note not found or not authorized" });
        }

        return res.json(updatedNote);
    } catch (error) {
        console.error("Note 업데이트 실패: ", error);
        return res.status(500).json({ message: "서버 에러" });
    }
});

/**
 * 노트 삭제
 */ 

router.delete("/:id", async (req: Request, res: Response) => {
    const noteId = req.params.id;

    if (!req.userId) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    if (!noteId) {
        return res.status(400).json({ message: "Note ID is required" });
    }

    const db = getDb();
    try {
        const deleteResult = await db.deleteFrom('notes')
            .where('id', '=', noteId)
            .where('user_id', '=', req.userId)
            .executeTakeFirst();

        if (deleteResult.numDeletedRows === BigInt(0)) {
            return res.status(404).json({ message: "Note not found or not authorized" });
        }

        return res.status(204).send();
    } catch (error) {
        console.error("Note 삭제 실패: ", error);
        return res.status(500).json({ message: "서버 에러" });
    }
});

/**
 * 노트 검색
 */
router.get("/search", async (req, res) => {
    try {
        const { q } = req.query; // 검색어
        if (!q) return res.status(400).json({ message: "검색어를 입력하세요." });

        // 1. 검색어 임베딩 생성
        const queryVector = await aiService.generateEmbedding(q as string);
        const vectorString = `[${(queryVector).join(', ')}]`;

        // 2. 벡터 유사도 검색 (코사인 유사도 방식)
        const db = getDb();
        const results = await db.selectFrom('notes')
        .selectAll()
        .orderBy(sql`embedding <=> ${vectorString}::vector`)
        .limit(10)
        .execute();

        res.json(results);
    } catch (error) {
        console.error("노트 검색 실패:", error);
        res.status(500).json({ message: "서버 에러" });
    }
})

export default router;