declare module 'solar-calculator' {
  export function century(date: Date): number;
  export function declination(centuries: number): number;
  export function equationOfTime(centuries: number): number;
}
