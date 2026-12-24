// Ported from Lyrics Studio (src/transcribe, src/lib); keep the two in step.
// The Indic Unicode blocks share one layout, so a letter can be identified by its
// offset from the start of its block.
export const SCRIPT_BASES = { devanagari: 2304, bengali: 2432, gurmukhi: 2560, gujarati: 2688, odia: 2816, tamil: 2944, telugu: 3072, kannada: 3200, malayalam: 3328 };
export const CONSONANTS = { 0x15: "k", 0x16: "kh", 0x17: "g", 0x18: "gh", 0x19: "ng", 0x1A: "ch", 0x1B: "chh", 0x1C: "j", 0x1D: "jh", 0x1E: "n", 0x1F: "t", 0x20: "th", 0x21: "d", 0x22: "dh", 0x23: "n", 0x24: "t", 0x25: "th", 0x26: "d", 0x27: "dh", 0x28: "n", 0x29: "n", 0x2A: "p", 0x2B: "ph", 0x2C: "b", 0x2D: "bh", 0x2E: "m", 0x2F: "y", 0x30: "r", 0x31: "r", 0x32: "l", 0x33: "l", 0x34: "zh", 0x35: "v", 0x36: "sh", 0x37: "sh", 0x38: "s", 0x39: "h", 0x58: "q", 0x59: "kh", 0x5A: "g", 0x5B: "z", 0x5C: "d", 0x5D: "dh", 0x5E: "f", 0x5F: "y" };
export const SCRIPT_CONSONANTS = {
    bengali: { 0x2F: "j", 0x35: "b", 0x5C: "r", 0x5D: "rh", 0x4E: "t", 0x70: "r", 0x71: "w" },
    gurmukhi: { 0x59: "kh", 0x5A: "g", 0x5B: "z", 0x5C: "r", 0x5E: "f", 0x35: "v" },
    odia: { 0x5C: "r", 0x5D: "rh", 0x5F: "y", 0x71: "w" },
    malayalam: { 0x1E: "nj", 0x24: "th", 0x25: "th", 0x26: "d", 0x27: "dh" },
    tamil: { 0x1E: "nj", 0x24: "th" },
    telugu: { 0x58: "ts", 0x59: "dz", 0x5A: "r" },
    kannada: { 0x5E: "l" },
};
export const NUKTA = { 0x15: "q", 0x16: "kh", 0x17: "g", 0x1C: "z", 0x21: "d", 0x22: "dh", 0x2B: "f", 0x2F: "y", 0x38: "s", 0x32: "l" };
// "A", "I", "U" mark long vowels whose spelling depends on their position.
export const VOWELS = { 0x05: "a", 0x06: "A", 0x07: "i", 0x08: "I", 0x09: "u", 0x0A: "U", 0x0B: "ri", 0x0C: "li", 0x0D: "e", 0x0E: "e", 0x0F: "e", 0x10: "ai", 0x11: "o", 0x12: "o", 0x13: "o", 0x14: "au", 0x60: "ri", 0x61: "li" };
export const MATRAS = { 0x3E: "A", 0x3F: "i", 0x40: "I", 0x41: "u", 0x42: "U", 0x43: "ri", 0x44: "ri", 0x45: "e", 0x46: "e", 0x47: "e", 0x48: "ai", 0x49: "o", 0x4A: "o", 0x4B: "o", 0x4C: "au", 0x57: "au", 0x62: "li", 0x63: "li" };
export const MALAYALAM_CHILLU = { 0x7A: "n", 0x7B: "n", 0x7C: "r", 0x7D: "l", 0x7E: "l", 0x7F: "k", 0x54: "m", 0x55: "y", 0x56: "zh", 0x4E: "r" };
// Common Hindi words whose everyday spelling differs from the letter-by-letter one.
export const HINDI_WORDS = new Map([
    ["में", "mein"],
    ["मे", "mein"],
    ["नहीं", "nahi"],
    ["नही", "nahi"],
    ["वो", "wo"],
    ["वह", "woh"],
    ["ये", "ye"],
    ["यह", "yeh"],
    ["क्यों", "kyun"],
    ["क्यूँ", "kyun"],
    ["क्यूं", "kyun"],
    ["यूँ", "yun"],
    ["यूं", "yun"],
    ["वहाँ", "wahan"],
    ["वहां", "wahan"],
    ["यहाँ", "yahan"],
    ["यहां", "yahan"],
    ["जहाँ", "jahan"],
    ["जहां", "jahan"],
    ["कहाँ", "kahan"],
    ["कहां", "kahan"],
    ["हम", "hum"],
    ["हमें", "humein"],
    ["हमारा", "humara"],
    ["हमारी", "humari"],
    ["हमसफ़र", "humsafar"],
    ["हमसफर", "humsafar"],
    ["तुम्हें", "tumhein"],
    ["दीवाना", "deewana"],
    ["दीवानी", "deewani"],
    ["दीवाने", "deewane"],
    ["हवा", "hawa"],
    ["हवाएँ", "hawayein"],
    ["हवाएं", "hawayein"],
    ["वक़्त", "waqt"],
    ["वक्त", "waqt"],
    ["वाला", "wala"],
    ["वाली", "wali"],
    ["वाले", "wale"],
    ["ख़्वाब", "khwaab"],
    ["ख्वाब", "khwaab"],
    ["ज़्यादा", "zyada"],
    ["ज्यादा", "zyada"],
    ["ख़ुदा", "khuda"],
    ["खुदा", "khuda"],
    ["ॐ", "om"],
    ["केसरिया", "kesariya"],
].map(([k, v]) => [k.normalize("NFC"), v]));
