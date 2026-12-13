import type { DocumentType } from '../types/index'

export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

export type DebouncedFunction<T extends (...args: never[]) => unknown> =
  ((...args: Parameters<T>) => void) & { cancel: () => void }

export function debounce<T extends (...args: never[]) => unknown>(fn: T, delay: number): DebouncedFunction<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const debounced = ((...args: Parameters<T>) => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      timer = undefined
      fn(...args)
    }, delay)
  }) as DebouncedFunction<T>
  debounced.cancel = () => {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
  }
  return debounced
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/** Fast pure-string HTML/attribute escaping without DOM node allocation. */
export function escapeHTML(str: string): string {
  return str.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch])
}

export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString()
}

export function getDocumentType(nameOrMime: string): DocumentType | null {
  if (!nameOrMime) return null
  const s = nameOrMime.toLowerCase()
  if (s.includes('pdf') || s.endsWith('.pdf')) return 'pdf'
  if (s.match(/\.(png|jpg|jpeg|gif|webp|svg|bmp)$/) || s.startsWith('image/')) return 'image'
  return null
}

export function toPdfDate(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number, w = 2): string => String(n).padStart(w, '0')
  return (
    `D:${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}` +
    `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
  )
}

export function fromPdfDate(str: string | null | undefined): number {
  if (!str) return Date.now()
  const m = str.match(/^D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/)
  if (m) {
    return new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`).getTime()
  }
  return new Date(str).getTime() || Date.now()
}
