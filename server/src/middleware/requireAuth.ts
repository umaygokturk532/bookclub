import type { Request, Response, NextFunction } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "../lib/auth.js";

type AuthSession = typeof auth.$Infer.Session;

// Teach TypeScript that req.user and req.authSession exist
declare global {
    namespace Express {
        interface Request {
            user?: AuthSession["user"];
            authSession?: AuthSession["session"];
        }
    }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
    const session = await auth.api.getSession({
        headers: fromNodeHeaders(req.headers),
    });

    if (!session) {
        res.status(401).json({ error: "Not logged in" });
        return;
    }

    req.user = session.user;
    req.authSession = session.session;
    next();
}