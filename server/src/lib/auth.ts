import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { createAuthMiddleware, APIError } from "better-auth/api";
import { prisma } from "./prisma.js";
import { getPasswordError } from "./password.js";

// Every route where a NEW password is chosen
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
    hooks: {
        before: createAuthMiddleware(async (ctx) => {
            if (!passwordRoutes.includes(ctx.path)) return;

            // Sign-up sends "password"; reset/change send "newPassword"
            const password = ctx.body?.password ?? ctx.body?.newPassword;
            if (typeof password !== "string") return;

            const error = getPasswordError(password);
            if (error) {
                throw new APIError("BAD_REQUEST", { message: error });
            }
        }),
    },
});