import { randomInt } from "node:crypto";

// No 0, O, 1, I or L, because they are easy to mix up
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;

export function createInviteCode() {
    let code = "";
    for (let i = 0; i < CODE_LENGTH; i++) {
        code += LETTERS[randomInt(LETTERS.length)];
    }
    return code;
}

// So "nhmj hh4h" and "NHMJ-HH4H" work too
export function cleanInviteCode(code: string) {
    return code.replace(/[\s-]/g, "").toUpperCase();
}