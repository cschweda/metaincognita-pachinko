/** Woodblock inks for what Phaser draws. The page uses the same ones in style.css. */
export const INK = 0x141c28;
export const PAPER = 0xeadfc6;
export const VERMILION = 0xc4492f;
export const OCHRE = 0xd9a441;
export const MOSS = 0x8aa86a;
export const MIST = 0x8ba0a6;
export const LACQUER = 0x1c1512;

export const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
