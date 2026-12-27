/** Motor compilado con `npm run web:motor`; Vite resuelve este nombre. */
declare module "wall-et-motor-web" {
  export class ExportedFile {
    readonly name: string;
    readonly bytes: Uint8Array<ArrayBuffer>;
  }
  export default function init(): Promise<unknown>;
  export function start(): Promise<void>;
  export function invoke(command: string, args: string): string;
  export function annual_summary_pdf(year: string): ExportedFile;
}
