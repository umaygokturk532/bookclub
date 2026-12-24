import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { createAuthMiddleware, APIError } from "better-auth/api";
import { prisma } from "./prisma.js";
import { getPasswordError } from "./password.js";
import { waitUntil } from "@vercel/functions";
import { sendEmail } from "./email.js";

const passwordRoutes = ["/sign-up/email", "/reset-password", "/change-password"];

export const auth = betterAuth({
    database: prismaAdapter(prisma, {
        provider: "postgresql",
    }),
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    trustedOrigins: [process.env.CLIENT_URL!],
    emailAndPassword: {
        enabled: true,
        minPasswordLength: 8,
        revokeSessionsOnPasswordReset: true,
        sendResetPassword: async ({ user, url }) => {
            waitUntil(
                sendEmail({
                    to: user.email,
                    subject: "Reset your Highlight Club password",
                    text: `Someone asked to reset your Highlight Club password. If it was you, open this link within 1 hour: ${url}\n\nIf it wasn't you, you can ignore this email.`,
                    html: `
            <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
              <h2>Reset your password</h2>
              <p>Someone asked to reset your Highlight Club password. If it was you, click the button below. The link works for 1 hour.</p>
              <p>
                <a href="${url}" style="display: inline-block; padding: 12px 20px; background: #8b6b47; color: #ffffff; text-decoration: none; border-radius: 6px;">
                  Reset password
                </a>
              </p>
              <p style="color: #777; font-size: 13px;">If it wasn't you, you can ignore this email. Your password won't change.</p>
            </div>
          `,
                })
            );
        },
    },
    socialProviders: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            prompt: "select_account",
        },
    },
    account: {
        accountLinking: {
            enabled: true,
            trustedProviders: ["google"],
        },
    },
    hooks: {
        before: createAuthMiddleware(async (ctx) => {
            if (!passwordRoutes.includes(ctx.path)) return;

            const password = ctx.body?.password ?? ctx.body?.newPassword;
            if (typeof password !== "string") return;

            const error = getPasswordError(password);
            if (error) {
                throw new APIError("BAD_REQUEST", { message: error });
            }
        }),
    },
});