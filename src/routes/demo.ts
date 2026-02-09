import { Router } from 'express';
import { demoLimiter } from '../middlewares/demoLimiter.ts';
import { aiService } from '../services/ai.service.ts';

const router = Router();

// 💡 모든 데모 요청에 1분 2회 제한 적용
router.use(demoLimiter);

router.post("/", async (req, res) => {
    const { content } = req.body;

    // 2. AI 분석 수행
    const [aiAnalysis, embeddingArray] = await Promise.all([
        aiService.analyzeNote(content),
        aiService.generateEmbedding(content)
    ]);

    // content: content,
    // title: aiAnalysis?.title || null,
    // summary: aiAnalysis?.summary || null,
    // tags: aiAnalysis?.tags ? aiAnalysis.tags : null,
    // suggestion: aiAnalysis?.suggestions || null,

    try {
        const aiAnalysis = await aiService.analyzeNote(content);
        return res.status(200).json({ 
            id: 'demo', 
            content: content,
            title: aiAnalysis?.title || '',
            summary: aiAnalysis?.summary || '',
            tags: aiAnalysis?.tags || [],
            suggestion: aiAnalysis?.suggestions || ''
        });
    } catch (error) {
        return res.status(500).json({ message: "AI 서비스 오류" });
    }
});

export default router;