/** ¥12,345 */
export const yen = (n: number): string => `¥${Math.round(Math.abs(n)).toLocaleString('en-US')}`;

/** The sign in front: −¥53, +¥1,200, ¥0. */
export const signedYen = (n: number): string => {
  const whole = Math.round(n);
  return `${whole < 0 ? '−' : whole > 0 ? '+' : ''}${yen(whole)}`;
};
