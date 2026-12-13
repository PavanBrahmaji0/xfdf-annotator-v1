import type { DocumentType } from '../types/index';
export declare function generateUUID(): string;
export type DebouncedFunction<T extends (...args: never[]) => unknown> = ((...args: Parameters<T>) => void) & {
    cancel: () => void;
};
export declare function debounce<T extends (...args: never[]) => unknown>(fn: T, delay: number): DebouncedFunction<T>;
/** Fast pure-string HTML/attribute escaping without DOM node allocation. */
export declare function escapeHTML(str: string): string;
export declare function formatTime(ts: number): string;
export declare function getDocumentType(nameOrMime: string): DocumentType | null;
export declare function toPdfDate(ts: number): string;
export declare function fromPdfDate(str: string | null | undefined): number;
