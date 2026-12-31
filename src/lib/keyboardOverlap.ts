/**
 * How much of a full-screen window the keyboard covers: 0 when the phone already shrank the window for it.
 * Both are from the top of the screen. Do not add the safe area here, as some phones count the keyboard in it.
 */
export const keyboardOverlap = (windowHeight: number, keyboardTop: number): number =>
  Math.max(0, windowHeight - keyboardTop);
