export interface User {
    id: string;
    email: string;
    password: string;
    created_at: string;
}

export interface Feedback {
    id: string;
    user_id: string;
    question: string;
    answer: string | null;
    created_at: string;
}

export interface Database {
    users: User;
    feddbacks: Feedback;
}
