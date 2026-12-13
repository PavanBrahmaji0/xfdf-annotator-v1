import { formatTime, escapeHTML } from '../utils/utils'
import type { ActivityEntry } from '../types/index'

const TOOL_LABELS: Record<string, string> = {
  freehand: 'Freehand',
  rectangle: 'Rectangle',
  circle: 'Ellipse',
  line: 'Line',
  arrow: 'Arrow',
  polygon: 'Polygon',
  text: 'Text',
  comment: 'Comment',
  image: 'Image',
  eraser: 'Eraser',
  'erase-all': 'Erase All',
}

export class ActivityLog {
  private _container: HTMLElement | null
  private _events: ActivityEntry[] = []

  constructor(containerId: string) {
    this._container = document.getElementById(containerId)
  }

  addEvent(eventData: ActivityEntry): void {
    this._events.push(eventData)
    this._removeEmptyPlaceholder()
    this._prependEntry(eventData)
  }

  clear(): void {
    this._events = []
    if (this._container) this._container.innerHTML = '<div class="log-empty">No activity yet</div>'
  }

  repopulate(events: ActivityEntry[]): void {
    if (!events || events.length === 0) {
      this.clear()
      return
    }
    this._events = [...events]
    if (!this._container) return
    const frag = document.createDocumentFragment()
    for (let i = events.length - 1; i >= 0; i--) {
      frag.appendChild(this._createEntryElement(events[i]))
    }
    this._container.replaceChildren(frag)
  }

  getEvents(): ActivityEntry[] { return [...this._events] }

  private _removeEmptyPlaceholder(): void {
    this._container?.querySelector('.log-empty')?.remove()
  }

  private _prependEntry(ev: ActivityEntry): void {
    if (!this._container) return
    this._container.prepend(this._createEntryElement(ev))
  }

  private _createEntryElement(ev: ActivityEntry): HTMLElement {
    const entry = document.createElement('div')
    entry.className = `log-entry action-${ev.action}`
    entry.dataset['objectId'] = ev.objectId ?? ''

    // Prefer the persisted display name; fall back to a truncated user id
    // for legacy entries (saved before userName became part of the schema).
    const userLabel = (ev.userName && ev.userName.trim())
      ? ev.userName
      : (ev.userId ? ev.userId.slice(0, 8) + '…' : '????????')
    const pageLabel = ev.pageIndex !== undefined ? `Page ${ev.pageIndex + 1}` : ''
    const icon = ev.action === 'added' ? '＋' : '−'
    const actionLabel = ev.tool === 'eraser' || ev.tool === 'erase-all' ? 'erased' : ev.action

    entry.innerHTML = `
      <div class="log-entry-header">
        <span class="log-badge ${ev.action}">${icon} ${actionLabel}</span>
        <span class="log-time">${formatTime(ev.timestamp)}</span>
      </div>
      <div class="log-detail">
        <span class="log-tool-name">${TOOL_LABELS[ev.tool] ?? ev.tool ?? 'Object'}</span>
        <span class="log-page">${pageLabel}</span>
      </div>
      ${ev.text ? `<div class="log-text" style="margin:2px 0;font-style:italic;word-break:break-word;">“${escapeHTML(ev.text)}”</div>` : ''}
      <div class="log-user" title="User ID: ${escapeHTML(ev.userId ?? '')}">${escapeHTML(userLabel)}</div>
    `
    return entry
  }
}
