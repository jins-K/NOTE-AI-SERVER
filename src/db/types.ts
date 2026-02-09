import { Kysely , PostgresDialect, type Insertable , type Generated, type Selectable} from 'kysely';

// 공통컬럼 선언
export interface CommonColumns {
    id: Generated<string>; // UUID
    created_at: Generated<Date>;
    updated_at: Generated<Date | null>;
}
export interface User extends CommonColumns {
    email: string;
    password: string;
    is_verified: boolean;
}

export interface Feedback extends CommonColumns{ 
    user_id: string;
    question: string;
    answer: string;
}

export interface Note extends CommonColumns {
    user_id: string;
    content: string;
    title: string | null; // AI 생성 제목
    summary: string | null; // AI 생성 요약
    tags: string | null; // AI 생성 태그
    suggestion: string | null; // AI 생성 추가 제안
    embedding: string; // pgvector 임베딩 벡터 (Insert 시 "[0.1, 0.2...]" 형태의 문자열)
}

export interface Database {
    users: User;
    feedbacks: Feedback;
    notes: Note;
}

// CommonColumns 필드 Optional 처리
export type InsertUser = Insertable<User>;
export type SelectUser = Selectable<User>;
export type InsertNote = Insertable<Note>;
/* db생성 필드 제외하는 방법 , 테이블 추가시 코드 추가해야함
export type InsertUser = Omit<Insertable<Database['users']>, 'id'>;
export type InsertFeedback = Omit<Insertable<Database['feedbacks']>, 'id'>;
export type GeneratedInsert<T> = Omit<Insertable<T>, keyof CommonColumns>
*/

