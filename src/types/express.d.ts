import { Request } from 'express';

declare global {
    namespace Express {
        interface Request {
            userId?: string;
        }
    }
}

// d.ts (Declaration file)