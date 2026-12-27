const crypto = require("crypto");
const { promisify } = require("util");

const scrypt = promisify(crypto.scrypt);
const MIN_ANSWER_LENGTH = 4;
const MAX_QUESTION_LENGTH = 140;

// "11-01-2025" and "11 01 2025" are the same answer, and so are "Lily!" and "lily".
function normalizeAnswer(value) {
  return String(value || "")
    .slice(0, 200)
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

async function hashAnswer(answer, salt) {
  return (await scrypt(normalizeAnswer(answer), salt, 32)).toString("hex");
}

// Returns the gate to store, or throws a message for the admin. An empty answer
// keeps the stored one, so the question can be reworded on its own.
async function createGate(input, currentGate) {
  const question = String(input?.question || "").trim();
  if (!question) throw new Error("Tulis dulu pertanyaannya.");
  if (question.length > MAX_QUESTION_LENGTH) throw new Error(`Pertanyaan maksimal ${MAX_QUESTION_LENGTH} karakter.`);

  const answer = normalizeAnswer(input?.answer);
  if (!answer && currentGate && !String(input?.answer || "").trim()) return { ...currentGate, question };
  if (answer.length < MIN_ANSWER_LENGTH) {
    throw new Error(`Jawaban minimal ${MIN_ANSWER_LENGTH} huruf atau angka, supaya tidak gampang ditebak.`);
  }

  const salt = crypto.randomBytes(16).toString("hex");
  return {
    // Guests are let in for this id, so a new answer asks everyone again.
    id: crypto.randomBytes(8).toString("hex"),
    question,
    salt,
    answerHash: await hashAnswer(answer, salt)
  };
}

async function isRightAnswer(gate, answer) {
  const received = Buffer.from(await hashAnswer(answer, gate.salt));
  const expected = Buffer.from(gate.answerHash);
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

// Counts tries per key in memory. A try is counted before it is checked, so
// guesses sent all at once cannot slip past the limit.
function createThrottle({ limit, windowMs, maxKeys = 5000 }) {
  const tries = new Map();

  return {
    // Returns how many milliseconds to wait, or 0 when the try may go ahead.
    take(key, now = Date.now()) {
      let entry = tries.get(key);
      if (!entry || entry.resetAt <= now) {
        entry = { count: 0, resetAt: now + windowMs };
        tries.delete(key);
        tries.set(key, entry);
        if (tries.size > maxKeys) tries.delete(tries.keys().next().value);
      }
      if (entry.count >= limit) return entry.resetAt - now;
      entry.count += 1;
      return 0;
    },
    forgive(key) {
      const entry = tries.get(key);
      if (entry) entry.count = Math.max(0, entry.count - 1);
    },
    clear(key) {
      tries.delete(key);
    }
  };
}

module.exports = { createGate, createThrottle, isRightAnswer, normalizeAnswer };
