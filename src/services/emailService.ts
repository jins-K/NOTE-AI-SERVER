import nodemailer from  'nodemailer';
import jwt from 'jsonwebtoken';

const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.ethereal.email',
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    }
});

/**
 * 이메일 인증 링크를 생성하고 발송합니다.
 * @param email - 수신자 이메일 주소
 * @param userId - 사용자 ID (인증 토큰 생성에 사용)
 */
export async function sendVerificationEmail(email: string, userId: string) {
    const SECRET = process.env.JWT_SECRET || 'secret';

    // 1.인증 토큰 생성 (유효시간 1시간)
    const verificationToken = jwt.sign({userId, type: 'email verification'}, 
        SECRET, {expiresIn: '1h'}
    );

    // 2.인증 링크 생성(클라이언트의 인증 엔드포인트)
    const verificationLink = `${process.env.SERVER_URL}/auth/verify?token=${verificationToken}`;

    const mailOptions = {
        from: `"${process.env.EMAIL_SENDER_NAME || 'AI Note Service'}" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: '[AI NOTE] 회원가입 이메일 주소를 인증해주세요.',
        html: `
            <h2>환영합니다! 회원가입을 완료하려면 아래 링크를 클릭해주세요.</h2>
            <p>이메일 주소를 확인하려면 다음 링크를 클릭하세요:</p>
            <a href="${verificationLink}">이메일 인증하기</a>
            <p>이 링크는 1시간 동안 유효합니다.</p>
        `,
    }

    try {
        await transporter.sendMail(mailOptions);
        console.log(`Verification email sent to: ${email}`);
    } catch(error) {
        console.error('Error sending verification email:', error);
    }
}