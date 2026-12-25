/** Oblik koda stola (22 znaka base62). Odvojeno od generatora da ga proxy i i18n uvoze bez ostatka. */
export const TABLE_TOKEN_LENGTH = 22;
export const TABLE_TOKEN_RE = /^[0-9A-Za-z]{22}$/;
