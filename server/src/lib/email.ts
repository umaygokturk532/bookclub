import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM = "Highlight Club <onboarding@resend.dev>";

interface EmailOptions {
    to: string;
    subject: string;
    text: string;
    html: string;
}

export async function sendEmail({ to, subject, text, html }: EmailOptions) {
    const { error } = await resend.emails.send({ from: FROM, to, subject, text, html });

    if (error) {
        console.error("Failed to send email:", error);
    }
}