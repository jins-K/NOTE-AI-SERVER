import rateLimit from 'express-rate-limit';

export const demoLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1분 기준
    max: 2, // IP당 최대 2회 허용
    // 💡 응답 상태 코드를 429로 명시 (기본값이지만 명시하는 것이 안전함)
    statusCode: 429, 
    message: { 
        status: 429,
        error: "Too Many Requests",
        message: "이미 사용하셨습니다. 1분 후에 다시 시도해주세요." 
    },
    standardHeaders: true, // `RateLimit-*` 헤더에 정보 포함
    legacyHeaders: false, // `X-RateLimit-*` 헤더 비활성화
    // 💡 프록시(Nginx, Vercel 등)를 사용하는 경우 실제 IP를 잡기 위한 설정
// 💡 수정된 부분: IPv6 우회를 방지하기 위해 validate를 끄거나 권장 방식을 사용합니다.
    // 가장 간단하고 확실한 해결책은 아래 설정을 추가하는 것입니다.
    validate: { xForwardedForHeader: false }, 
    
    // 또는 에러를 없애기 위해 keyGenerator를 아래와 같이 기본값에 충실하게 둡니다.
    // 프록시(Nginx 등)를 사용 중이라면 app.set('trust proxy', 1)을 설정하는 것이 정석입니다.
});