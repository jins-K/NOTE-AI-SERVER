import { Router, type Request, type Response } from 'express';
import { getDb } from '../db/db.ts';

const router = Router();

// 헬스 체크 엔드포인트
router.get('/health', async (req: Request, res: Response) => {
    try {
        const db = getDb();
        
        // 💡 DB 연결 테스트를 위한 간단한 쿼리 실행 (PostgreSQL 표준)
        // Kysely의 raw 메소드를 사용해 'SELECT 1' 쿼리를 실행하여 연결 상태를 확인합니다.
        await db.raw('SELECT 1').execute(); 
        
        // 모든 시스템이 정상일 때 200 OK 반환
        res.status(200).json({ 
            status: 'UP', 
            database: 'OK', 
            message: 'Service is operational.' 
        });
    } catch (e) {
        // DB 연결 실패 시 503 Service Unavailable 반환
        console.error("Health Check failed: Database connection error.", e.message);
        res.status(503).json({ 
            status: 'DOWN', 
            database: 'FAILED',
            message: 'Database connection failed.' 
        });
    }
});

export default router;