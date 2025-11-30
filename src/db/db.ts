import { Kysely , PostgresDialect, type Insertable } from 'kysely';
import { Pool } from 'pg';
import dotenv from 'dotenv';
import type { Database } from './types';

dotenv.config();

const dbHost = process.env.DATABASE_HOST || 'localhost';
const dbName = process.env.DATABASE_NAME;
const dbUser = process.env.DATABASE_USER;
const dbPassword = process.env.DATABASE_PASSWORD;
const dbPort = process.env.DATABASE_PORT ? parseInt(process.env.DATABASE_PORT) : 5432;

export const db = new Kysely<Database>({
    dialect: new PostgresDialect({
        pool: new Pool({
            host: dbHost,
            database: dbName,
            user: dbUser,
            password: dbPassword,
            port: dbPort,
        }),
    }),
    log: ['query'],
});