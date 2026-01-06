export const cosineSimilarity = (vecA: number[], vecB: number[]): number => {
    // 1. 데이터 존재 유무 및 길이 일치 확인
    if (!vecA || !vecB || vecA.length !== vecB.length) {
        console.warn("Vector dimensions do not match or are missing.");
        return 0; 
    }
    if (vecA === undefined || vecA.length === 0) {
        return 0;
    }
    if (vecB === undefined || vecB.length === 0) {
        return 0;
    }
    const dotProduct = vecA.reduce((sum, a, i) => {
        if (vecB[i] === undefined) {
            console.warn(`Vector B is missing value at index ${i}.`);
            return sum;
        }
        return sum + a * vecB[i];
    }, 0);

    const magA = Math.sqrt(vecA.reduce((sum, a) => sum + a * a, 0));
    const magB = Math.sqrt(vecB.reduce((sum, b) => sum + b * b, 0));
    
    if (magA === 0 || magB === 0) return 0;
    return dotProduct / (magA * magB);
};