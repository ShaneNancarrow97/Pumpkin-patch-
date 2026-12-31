// Whole pounds, as every menu shows them. It stands alone so that a module with no pictures in it can say a price too.
export const money = (n) => "£" + Math.floor(n).toLocaleString("en-GB");
