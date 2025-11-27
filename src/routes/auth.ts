import { Router } from 'express';
import { db } from '../db/db.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import type { NextFunction, Request, Response } from "express";

const router = Router();

router.post('/register', async (req, res) => {
    const { email, password } = req.body;
    const exists = await db.selectFrom('users').select('id').where('email', '=', email).executeTakeFirst();
    if (exists) {
        return res.status(400).json({ message: 'Email already exists'});
    }

    const hash = await bcrypt.hash(password, 10);
    const id = require('crypto').randomUUID();
    await db.insertInto('users').values({
        id, email, password: hash, created_at: new Date().toISOString()
    }).execute();

    res.json({ ok: true});
});

router.post('/login', async (req , res) => {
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