/** Not blank, and without the NUL characters that PostgreSQL does not take. */
export const NOT_BLANK_PATTERN = /^[^\0]*[^\s\0][^\0]*$/;
