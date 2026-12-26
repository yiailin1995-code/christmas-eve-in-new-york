/* L('中文', 'English'): both languages stay side by side in the code. The choice is made in lang-boot.js. */
export const EN = !!globalThis.EN, L = (zh, en) => (EN ? en : zh);
export const AND = L('、', ', '); // between names
