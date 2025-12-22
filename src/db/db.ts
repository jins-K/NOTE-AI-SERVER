import { Kysely , PostgresDialect, type Insertable , CamelCasePlugin } from 'kysely';
import { Pool } from 'pg';
import type { Database } from './types.ts';

// 1. DB 인스턴스를 즉시 생성하지 않고, 변수만 null로 선언합니다.
let dbInstance: Kysely<Database> | null = null;

/**
 * DB 인스턴스를 초기화하거나 이미 생성된 인스턴스를 반환합니다.
 * 이 함수는 index.ts에서 dotenv.config()가 실행된 후 호출되어야 합니다.
 */
export function getDb(): Kysely<Database> {
    // 💡 이미 인스턴스가 생성되었다면 (첫 호출 이후), 즉시 반환하여 재사용합니다.
    if (dbInstance) {
        return dbInstance;
    }
    
    // 2. 이 시점에서 process.env에 값이 있다고 가정하고 변수들을 읽습니다.
    const dbHost = process.env.DATABASE_HOST || 'localhost';
    const dbName = process.env.DATABASE_NAME;
    const dbUser = process.env.DATABASE_USER;
    const dbPassword = process.env.DATABASE_PASSWORD; // 빈 문자열 기본값 제거
    const dbPort = process.env.DATABASE_PORT ? parseInt(process.env.DATABASE_PORT) : 5432;
    
    // 🚨 환경 변수 누락 시 명시적 오류 발생 (undefined 방지)
    if (!dbPassword || !dbName || !dbUser) {
        throw new Error("❌ DB 환경 변수(PASSWORD, NAME, USER)가 설정되지 않았습니다. .env 파일 로드와 변수명을 확인하세요.");
    }

    // 3. 환경 변수 로드가 보장된 시점에 Kysely 인스턴스 생성 및 할당
    dbInstance = new Kysely<Database>({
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
        plugins: [new CamelCasePlugin()],
    });

    return dbInstance;
}
