// Ported from Lyrics Studio (src/transcribe, src/lib); keep the two in step.
/**
 * Offline lyric romanization: native script -> readable Hinglish / phonetic Latin.
 *
 * Indic scripts use the rule engine below (casual spelling); every other non-Latin
 * script (Cyrillic, Greek, Hangul, ...) goes through any-ascii.
 */
import anyAscii from "any-ascii";
import { CONSONANTS, HINDI_WORDS, MALAYALAM_CHILLU, MATRAS, NUKTA, SCRIPT_BASES, SCRIPT_CONSONANTS, VOWELS, } from "./romanizerTables.js";

const NORTH = new Set(["devanagari", "bengali", "gurmukhi", "gujarati"]); // drop the final "a"
const SOUTH = new Set(["tamil", "malayalam", "telugu", "kannada"]);
const INDIC_RUN = /[ऀ-ॣ०-ൿ‌‍]+/g;
const JOINERS = /[‌‍]/g;

const unit = (u) => ({
    cons: "", code: -1, vowel: "", inherent: false, matra: false, nasal: false,
    nasalM: false, visarga: false, double: false, virama: false, ...u,
});

export function scriptOf(char) {
    const cp = char.codePointAt(0);
    if (cp >= 0x0900 && cp <= 0x0d7f) {
        for (const [name, base] of Object.entries(SCRIPT_BASES)) {
            if (cp >= base && cp < base + 0x80)
                return name;
        }
    }
    return null;
}

function parse(word, script) {
    const base = SCRIPT_BASES[script];
    const table = { ...CONSONANTS, ...SCRIPT_CONSONANTS[script] };
    const inherent = script === "bengali" ? "o" : "a";
    const units = [];
    let doubleNext = false;
    for (const ch of word) {
        const off = ch.codePointAt(0) - base;
        const last = units[units.length - 1];
        if (script === "malayalam" && off in MALAYALAM_CHILLU) {
            units.push(unit({ cons: MALAYALAM_CHILLU[off] }));
        }
        else if (off in table && !(script === "malayalam" && off >= 0x58 && off <= 0x5f)) {
            units.push(unit({ cons: table[off], code: off, vowel: inherent, inherent: true, double: doubleNext }));
            doubleNext = false;
        }
        else if (off in VOWELS) {
            units.push(unit({ vowel: VOWELS[off] }));
        }
        else if (off in MATRAS && last) {
            Object.assign(last, { vowel: MATRAS[off], inherent: false, matra: true });
        }
        else if (off === 0x4d && last) {
            Object.assign(last, { vowel: "", inherent: false, virama: true });
        }
        else if (off === 0x3c && last) {
            if (script === "devanagari" || script === "gurmukhi") {
                last.cons = NUKTA[last.code] ?? last.cons;
            }
            else if (script === "bengali") {
                last.cons = { 0x21: "r", 0x22: "rh", 0x2f: "y" }[last.code] ?? last.cons;
            }
            else if (script === "odia") {
                last.cons = { 0x21: "r", 0x22: "rh" }[last.code] ?? last.cons;
            }
        }
        else if (off === 0x01 || off === 0x02 || (script === "gurmukhi" && off === 0x70)) {
            if (last) {
                last.nasal = true;
                last.nasalM = script === "malayalam" && off === 0x02;
            }
        }
        else if (off === 0x03 && last) {
            last.visarga = true;
        }
        else if (script === "gurmukhi" && off === 0x71) {
            doubleNext = true;
        }
        else if (off >= 0x66 && off <= 0x6f) {
            units.push(unit({ cons: String(off - 0x66) }));
        }
        // anything else (dandas, rare signs) is dropped
    }
    return units;
}

/** Remove unpronounced "a" sounds: करना is "karna", not "karana". */
function deleteSchwas(units, script) {
    const n = units.length;
    if (n < 2)
        return;
    const last = units[n - 1];
    if (last.inherent && !last.nasal && !last.visarga) {
        const inCluster = units[n - 2].virama;
        if (!(inCluster && ["y", "r", "v"].includes(last.cons)))
            last.vowel = "";
    }
    if (script === "bengali")
        return;
    // In long plurals (धड़कनें) the letter before the suffix keeps its vowel.
    const protectedAt = n >= 4 && last.nasal && (last.vowel === "e" || last.vowel === "o") ? n - 2 : -1;
    for (let i = n - 2; i > 0; i--) {
        const u = units[i], prev = units[i - 1], next = units[i + 1];
        if (i !== protectedAt && u.inherent && u.vowel && !u.nasal && !u.visarga &&
            prev.vowel && !prev.nasal && next.cons && next.vowel)
            u.vowel = "";
    }
}

/** Tamil writes one letter for several sounds; pick the sound from context. */
function tamilContext(units) {
    const nasals = new Set([0x19, 0x1e, 0x23, 0x28, 0x29, 0x2e]);
    units.forEach((u, i) => {
        const prev = units[i - 1];
        const next = units[i + 1];
        const afterNasal = !!(prev && prev.virama && nasals.has(prev.code));
        const afterVowel = !!(prev && prev.vowel);
        const doubled = !!(prev && prev.virama && prev.code === u.code);
        if (u.code === 0x15 && !doubled && (afterNasal || (afterVowel && u.vowel))) {
            u.cons = "g";
        }
        else if (u.code === 0x1a && !doubled) {
            if (prev && prev.virama && prev.code === 0x1e) {
                u.cons = "j";
                prev.cons = "n";
            }
            else if (!(next && u.virama && next.code === u.code)) {
                u.cons = "s";
            }
        }
        else if (u.code === 0x1f && !doubled && !(u.virama && next && next.code === 0x1f)) {
            if (afterNasal || afterVowel)
                u.cons = "d";
        }
        else if (u.code === 0x24 && afterNasal) {
            u.cons = "dh";
        }
        else if (u.code === 0x2a && afterNasal) {
            u.cons = "b";
        }
        else if (u.code === 0x31) {
            if (prev && prev.virama && prev.code === 0x31) {
                prev.cons = "t";
                u.cons = "r";
            }
            else if (prev && prev.virama && prev.code === 0x29) {
                u.cons = "dr";
            }
        }
    });
}

function malayalamContext(units) {
    units.forEach((u, i) => {
        const prev = units[i - 1];
        const joined = !!(prev && prev.virama);
        if (u.code === 0x31 && joined && prev.code === 0x31) {
            prev.cons = u.cons = "t"; // റ്റ -> tt
        }
        else if (u.code === 0x31 && joined && prev.code === 0x28) {
            u.cons = "t"; // ന്റ -> nt
        }
        else if (u.code === 0x1f && prev) {
            if (prev.virama && prev.code === 0x23)
                u.cons = "d"; // ണ്ട -> nd
            else if (prev.vowel && (!u.virama || i === units.length - 1))
                u.cons = "d"; // വീട് -> veedu
        }
        else if (u.code === 0x1e && joined && prev.code === 0x1e) {
            prev.cons = "";
            u.cons = "nj";
        }
        else if (u.code === 0x19 && joined && prev.code === 0x19) {
            prev.cons = "";
            u.cons = "ng";
        }
        else if (joined && prev.code === 0x19 && u.code === 0x15) {
            prev.cons = "n";
        }
        else if (joined && prev.code === 0x1e && u.code === 0x1a) {
            prev.cons = "n";
        }
    });
    const last = units[units.length - 1];
    if (last?.virama)
        last.vowel = "u"; // അത് -> athu
}

function render(units, script) {
    const word = units.map((u, i) => {
        const final = i === units.length - 1;
        const next = units[i + 1];
        const shortAtEnd = final && (u.matra || units.length > 1);
        let v = u.vowel;
        if (v === "A") {
            if (script === "bengali")
                v = "a";
            else
                v = shortAtEnd && !u.nasal ? "a" : "aa";
        }
        else if (v === "I") {
            v = script === "bengali" || shortAtEnd ? "i" : "ee";
            if (SOUTH.has(script) && units.length === 1)
                v = "ee";
        }
        else if (v === "U") {
            v = script === "bengali" || (shortAtEnd && !u.nasal) ? "u" : "oo";
        }
        const cons = u.double && u.cons ? u.cons[0] + u.cons : u.cons;
        let piece = cons + v;
        if (u.nasal) {
            if (u.nasalM || (next && ["p", "b", "m"].includes(next.cons.slice(0, 1))) ||
                (final && (script === "telugu" || script === "kannada"))) {
                piece += "m";
            }
            else if (script === "devanagari" && final && u.vowel === "e") {
                piece = cons + "ein";
            }
            else {
                piece += "n";
            }
        }
        return u.visarga ? piece + "h" : piece;
    }).join("");

    let out = word.replaceAll("chchh", "chh").replaceAll("cchh", "chh").replaceAll("chch", "cch");
    if (script === "gurmukhi") {
        out = out.replaceAll("cch", "ch");
    }
    else if (NORTH.has(script)) {
        out = out.replaceAll("cch", "chh").replaceAll("jn", "gy");
    }
    else {
        out = out.replaceAll("thth", "tth");
        if (script === "tamil" || script === "malayalam")
            out = out.replaceAll("cch", "ch");
    }
    return out;
}

function romanizeIndicWord(input) {
    const script = [...input].map(scriptOf).find((s) => s !== null);
    if (!script)
        return input.replace(JOINERS, "");
    let word = input;
    if (script === "malayalam") { // old-style chillu = consonant + virama + ZWJ
        for (const [old, chillu] of [["ണ", "ൺ"], ["ന", "ൻ"], ["ര", "ർ"], ["ല", "ൽ"], ["ള", "ൾ"]]) {
            word = word.replaceAll(`${old}്‍`, chillu);
        }
    }
    word = word.replace(JOINERS, "");
    if (script === "devanagari" && HINDI_WORDS.has(word))
        return HINDI_WORDS.get(word);
    const units = parse(word, script);
    if (NORTH.has(script))
        deleteSchwas(units, script);
    else if (script === "tamil")
        tamilContext(units);
    else if (script === "malayalam")
        malayalamContext(units);
    return render(units, script);
}

function isLatinOrNeutral(ch) {
    const cp = ch.codePointAt(0);
    return cp < 0x0250 || (cp >= 0x1e00 && cp <= 0x1eff) || (cp >= 0x2000 && cp <= 0x206f);
}

const hasForeign = (text) => [...text].some((c) => !isLatinOrNeutral(c));

/** Romanize one character from a non-Indic script; symbols and emoji are dropped. */
function convertOther(ch) {
    if (/\p{S}/u.test(ch))
        return "";
    const cp = ch.codePointAt(0);
    if (cp >= 0xac00 && cp <= 0xd7a3)
        return anyAscii(ch).toLowerCase(); // Hangul syllable
    if (cp >= 0x3400 && cp <= 0x9fff)
        return ` ${anyAscii(ch).toLowerCase()} `; // Han -> spaced pinyin
    return anyAscii(ch);
}

/** Romanize one line. Latin text is kept as it is. */
export function romanize(input) {
    let text = (input ?? "").normalize("NFC").replace(/[।॥]/g, " ");
    const hadNative = hasForeign(text);
    text = text.replace(INDIC_RUN, (word) => {
        const result = romanizeIndicWord(word);
        const incomplete = [...result].some((c) => scriptOf(c)) || (!result && word.replace(JOINERS, ""));
        return incomplete ? anyAscii(word) : result; // never lose an odd word
    });
    if (hasForeign(text)) {
        text = [...text].map((c) => (isLatinOrNeutral(c) ? c : convertOther(c))).join("");
    }
    text = text.replace(/\s+/g, " ").trim();
    return hadNative && text ? text[0].toUpperCase() + text.slice(1) : text;
}
