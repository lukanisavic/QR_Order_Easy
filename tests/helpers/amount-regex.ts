// F168 (AS-190): zahtjev za plaćanje ne smije prikazati nikakav iznos: ni sa decimalama ("12,50"),
// ni cijeli broj uz valutu ("350 KM", "350KM", "350 EUR", "€350"). Broj stola ("Sto 7") nije iznos.
const WORD = "(?:eur|euro|eura|evra|km|bam|rsd|din|dinara|kn)(?![a-zčćšđž])";
export const AMOUNT_RE = new RegExp(`\\d+[.,]\\d{2}|\\d+\\s*(?:€|${WORD})|(?:€|(?<![a-zčćšđž])(?:eur|km|bam))\\s*\\d+`, "i");
