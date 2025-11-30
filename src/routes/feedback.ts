import { Router } from 'express';
import { db } from '../db/db.ts';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import type { NextFunction, Request, Response } from "express";

dotenv.config();

const router = Router();

interface FeedbackParams {
  id: string;
}

router.post('/', async (req , res) => {
    const { note } = req.body;
    const userId = (req as any).userId || null;
    const id = require('crypto').randomUUID();
    const created_at = new Date().toISOString();

    // await db.insertInto('feedbacks').values({
    //     id, user_id: userId, question: note, answer: '', created_at,
    // }).execute();

    // const aiAnswer = `Mock feedback for : ${note.slice(0,200)}`;

    // await db.updateTable('feedbacks').set({ answer: aiAnswer, }).where('id', '=', id).execute();

    res.json({ id, feedback: "aiAnswer" });
})

router.get('/:id', async (req: Request<FeedbackParams>, res: Response) => {
  const { id } = req.params; // 이제 id는 string 타입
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