import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import { cosineSimilarity } from '../utils/vector.ts';
import { getDb } from '../db/db.ts';

dotenv.config();

// 1. 중앙 집중식 클라이언트 생성
const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY || "",
});

export const aiService = {
    /**
     * 1단계 : 메모 분석(제목, 요약, 태그 생성)
     */
    analyzeNote: async (content: string) => {
        try {
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash", 
                contents: `
                당신은 사용자의 메모를 보고 기본적으로 요약과 정리를 하며 분석하고 가치를 더해주는 지능형 비서입니다.
                질문이라고 판단되는 메모라면 충분한 답변을 해주고 직접 알아보라는 내용을 절대 전달하지마세요.
                
                [지침]
                1. 사용자가 작성한 내용을 바탕으로 핵심 'title', 'summary', 'tags'를 추출하세요.
                2. 메모에 대해 보충할 내용이나 메모에서 요청한 내용을 'suggestions' 필드에 반드시 3개 작성하세요.
                3. suggestions 의 내용에는 주요 키워드나 주제를 관통하는 간략한 단어들을 **표시를 해서 앞쪽에 배치하고 
                다음 **표시가 나오기 전까지 내용들 중에서 주요 키워드를 *표시로 감싸세요. 대신 키값에 해당하는 **표시로 감싼 단어는 *표시로 감싸지마세요. 중복이니까.
                4. 알아보세요라는 뉘앙스의 단어는 사용하지 말고 직접 조사해서 suggestions에 내용을 전달해주세요.
                5. 최종 응답을 주기전에 위 지침을 모두 지켰는지 검토하고 잘못됐다면 다시 수정하세요.
                
                메모 내용: "${content}"
                `,
                config: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: "object",
                        properties: {
                            title: { type: "string" },
                            summary: { type: "string" },
                            tags: { type: "array", items: { type: "string" } },
                            suggestions: { type: "string" }
                        },
                        required: ["title", "summary", "tags", "suggestions"]
                    }
                }
            });

            const resultText = response.text;
            return JSON.parse(resultText ?? '{}');
        } catch (error) {
            console.error("Gemini 분석 실패:", error);
            throw error;
        }
    },

    /**
     * 2. 임베딩 생성 (벡터 데이터)
     */
    generateEmbedding: async (content: string) => {
        try {
            const result = await ai.models.embedContent({
                model: "gemini-embedding-001",
                contents: [content]
            });

            if (result.embeddings && result.embeddings[0]?.values) {
                return result.embeddings[0].values;
            }
            return new Array(768).fill(0);
        } catch (error) {
            console.error("Gemini 임베딩 생성 실패:", error);
            throw error;
        }
    },

    /**
     * 3. RAG 기반 채팅 (메모 내용을 바탕으로 대화)
     */
    chatWithNotes: async (query: string, context: string) => {
        try {

            // AI가 메모 내용을 '신뢰할 수 있는 유일한 출처'로 인식하도록 시스템 프롬프트를 구성합니다.
            const systemInstruction = `
                당신은 사용자의 메모를 분석하는 개인 비서입니다.
                제공된 [메모 컨텍스트]를 바탕으로 사용자의 [질문]에 답변하세요.
                
                지침:
                1. 제공된 메모 내용에 없는 정보는 추측해서 답변하지 마세요.
                2. 답변은 친절하고 정중하게 하세요.
                3. 관련 메모가 여러 개라면 요약해서 비교해 주세요.
                4. 만약 메모 내용 중에 답변할 근거가 없다면 "관련된 메모를 찾을 수 없습니다"라고 정직하게 말하세요.
                5. 응답은 반드시 문장단위를 끊고 빈간격이 있도록 개행처리를 해주세요.
                6. 문단이 구분되면 숫자로 된 목록 형식으로 답변하세요.
            `;

            const response = await ai.models.generateContent({
                model: "gemini-2.0-flash",
                contents: `${systemInstruction} \n[참고 메모]: ${context} \n[질문]: ${query}`
            });

            return response.text;
        } catch (error) {
            console.error("Gemini 채팅 실패:", error);
            return "메모를 분석하는 중 오류가 발생했습니다.";
        }
    },

    /**
     * 4. 검색 결과 요약 (실시간 인사이트)
     */
    generateSearchInsight: async (context: string) => {
        try {
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: `다음 검색된 메모 리스트를 보고 의도와 요약을 한 문장으로 설명하세요: ${context}`
            });

            return response.text;
        } catch (error) {
            console.error("Gemini 인사이트 생성 실패:", error);
            return "검색 결과를 요약할 수 없습니다.";
        }
    },

    /**
     * RAG 고도화: 질문과 관련된 메모만 추출하여 대화
     */
    chatWithNotesAdvanced: async (query: string, userId: string) => {
        const db = getDb();
        try {
            // DB에서 해당 유저의 모든 메모를 가져옵니다. (컨텍스트 구성용)
            const allNotes = await db.selectFrom('notes').where('user_id', '=', userId).selectAll().execute();

            // 1. 사용자의 질문을 벡터로 변환
            const queryVector = await aiService.generateEmbedding(query);

            // 2. 모든 메모와 유사도 비교 (메모에 embedding 값이 저장되어 있다고 가정)
            const rankedNotes = allNotes
                .map(note => ({
                    ...note,
                    similarity: cosineSimilarity(queryVector, JSON.parse(note.embedding))
                }))
                .sort((a, b) => b.similarity - a.similarity) // 유사도 높은 순 정렬
                .slice(0, 3); // 상위 3개만 추출

            // 3. 추출된 메모로 컨텍스트 생성
            const context = rankedNotes
                .map(n => `[제목: ${n.title}]\n내용: ${n.content}`)
                .join('\n\n');

            // 4. Gemini에게 질문 (이제 훨씬 적은 양의, 정확한 데이터만 전달됨)
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: `
                    당신은 사용자의 메모를 기반으로 답하는 비서입니다. 
                    다음은 질문과 가장 관련성이 높은 메모들입니다:
                    
                    ${context}
                    
                    위 내용을 바탕으로 질문에 답하세요: "${query}"
                `
            });

            return response.text;
        } catch (error) {
            console.error("Advanced Chat Error:", error);
            return "데이터 분석 중 오류가 발생했습니다.";
        }
    },
};