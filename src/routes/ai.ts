import { Router, type Request, type Response } from 'express';
import { aiService } from '../services/ai.service.ts';
const router = Router();

/**
 * [POST] /api/ai/chat
 * 메모 컨텍스트를 기반으로 AI와 대화
 */
router.post('/chat', async (req: Request, res: Response) => {
    try {
        const { query } = req.body;
        // 이제 서버가 알아서 '관련 있는 것'만 골라서 답변합니다.
        const answer = await aiService.chatWithNotesAdvanced(query, req.userId!);
        res.json({ answer });
    } catch (error) {
        console.error('AI Chat Error:', error);
        res.status(500).json({ error: '서버 에러가 발생했습니다.' });
    }
});

/**
 * [POST] /api/ai/insight
 * 검색 결과에 대한 실시간 한 줄 요약
 */
router.post('/insight', async (req: Request, res: Response) => {
    try {
        const { context } = req.body;

        if (!context) {
            return res.status(400).json({ error: '분석할 데이터가 필요합니다.' });
        }

        const insight = await aiService.generateSearchInsight(context);
        res.json({ insight });
    } catch (error) {
        console.error('AI Insight Error:', error);
        res.status(500).json({ error: '서버 에러가 발생했습니다.' });
    }
});

export default router;