import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { createAuthMiddleware, APIError } from "better-auth/api";
import { prisma } from "./prisma.js";
import { getPasswordError } from "./password.js";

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
    },
    socialProviders: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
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