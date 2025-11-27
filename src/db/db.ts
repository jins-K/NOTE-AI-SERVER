import { Kysely , PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config();

export interface Database {
    users: {
        id: string;
        email: string;
        password: string;
        created_at: string;
    };

    feedbacks: {
        id: string;
        user_id: string;
        question: string;
        answer: string;
        created_at: string;
    };
}

export const db = new Kysely<Database>({
    dialect: new PostgresDialect({
        pool: new Pool({
        host: 'localhost',
        database: 'ai_note',
        user: 'postgres',
        password: 'password',
        }),
    }),
});