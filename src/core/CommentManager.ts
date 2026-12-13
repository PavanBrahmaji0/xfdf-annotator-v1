import { generateUUID, formatTime, escapeHTML } from '../utils/utils'
import type { XFDFCommentData, XFDFCommentMessage, XFDFCommentsState } from '../utils/xfdf'
import type { User } from '../types/index'

interface CommentManagerOptions {
  user:             User
  pagesContainerId: string
  threadPanelId:    string
  newPopupId:       string
}

export class CommentManager {
  private _user:             User
  private _pagesContainerId: string
  private _pagesContainer:   HTMLElement | null = null
  private _comments:         Map<string, XFDFCommentData>
  private _pinEls:           Map<string, HTMLElement>
  private _counter:          number
  private _scale:            number
  private _activeId:         string | null
  private _pendingPlacement: { pageIndex: number; baseX: number; baseY: number } | null
  private _panel: HTMLElement | null
  private _popup: HTMLElement | null
  private _unbindFns:        Array<() => void> = []

  constructor({ user, pagesContainerId, threadPanelId, newPopupId }: CommentManagerOptions) {
    this._user             = user
    this._pagesContainerId = pagesContainerId
    this._pagesContainer   = document.getElementById(pagesContainerId)
    this._comments         = new Map()
    this._pinEls           = new Map()
    this._counter          = 0
    this._scale            = 1
    this._activeId         = null
    this._pendingPlacement = null
    this._panel = document.getElementById(threadPanelId)
    this._popup = document.getElementById(newPopupId)
    this._bindPanelEvents()
    this._bindPopupEvents()
  }

  // ── Public API ────────────────────────────────────────────────────

  startPlacement(pageIndex: number, baseX: number, baseY: number, nativeEvent: MouseEvent): void {
    this._closeThreadSilent()
    this._pendingPlacement = { pageIndex, baseX, baseY }
    this._showPopup(nativeEvent.clientX, nativeEvent.clientY)
  }

  repositionAll(scale: number): void {
    this._scale = scale
    this._comments.forEach((c, id) => {
      const pin = this._pinEls.get(id)
      if (pin) this._positionPin(pin, c)
    })
    if (this._activeId) this._repositionOpenPanel()
  }

  setInteractive(interactive: boolean): void {
    this._pinEls.forEach((pin) => {
      pin.style.pointerEvents = interactive ? 'all' : 'none'
    })
  }

  openThread(commentId: string): void {
    const c = this._comments.get(commentId)
    if (!c) return
    if (this._activeId && this._activeId !== commentId) {
      this._pinEls.get(this._activeId)?.classList.remove('active')
    }
    this._activeId = commentId
    this._pinEls.get(commentId)?.classList.add('active')
    this._renderThread(c)
    if (this._panel) this._panel.style.display = 'flex'
    this._repositionOpenPanel()
  }

  closeThread(): void { this._closeThreadSilent() }

  rebuildPins(scale: number): void {
    this._scale = scale
    this._pinEls.forEach((el) => el.remove())
    this._pinEls.clear()
    this._comments.forEach((c) => this._createPin(c))
  }

  clearAll(): void {
    this._pinEls.forEach((el) => el.remove())
    this._pinEls.clear()
    this._comments.clear()
    this._counter  = 0
    this._activeId = null
    this._closeThreadSilent()
    this._hidePopup()
  }

  destroy(): void {
    for (const unbind of this._unbindFns) unbind()
    this._unbindFns = []
    this.clearAll()
    this._pagesContainer = null
  }

  private _listen(el: EventTarget | null | undefined, type: string, handler: EventListener): void {
    if (!el) return
    el.addEventListener(type, handler)
    this._unbindFns.push(() => el.removeEventListener(type, handler))
  }

  // ── Serialization ─────────────────────────────────────────────────

  toJSON(): XFDFCommentsState {
    return {
      counter:  this._counter,
      comments: Array.from(this._comments.values()),
    }
  }

  fromJSON(data: XFDFCommentsState, scale: number): void {
    this.clearAll()
    this._scale   = scale
    this._counter = data.counter ?? 0;
    (data.comments ?? []).forEach((c) => {
      this._comments.set(c.id ?? '', c)
      this._createPin(c)
    })
  }

  // ── Private: close ────────────────────────────────────────────────

  private _closeThreadSilent(): void {
    if (this._activeId) {
      this._pinEls.get(this._activeId)?.classList.remove('active')
    }
    this._activeId = null
    if (this._panel) this._panel.style.display = 'none'
  }

  // ── Private: pin DOM ──────────────────────────────────────────────

  private _createPin(comment: XFDFCommentData): void {
    const container = this._getPageLayersEl(comment.pageIndex)
    if (!container) return

    const pin             = document.createElement('div')
    pin.className         = 'comment-pin'
    pin.dataset['commentId'] = comment.id ?? ''
    pin.title = `#${comment.number} — ${comment.messages[0]?.text?.slice(0, 60) ?? ''}`
    pin.innerHTML = `
      <div class="comment-pin-badge">${comment.number}</div>
      <div class="comment-pin-tip"></div>
    `
    pin.addEventListener('click', (e) => {
      e.stopPropagation()
      if (this._activeId === comment.id) {
        this._closeThreadSilent()
      } else {
        this.openThread(comment.id ?? '')
      }
    })
    container.appendChild(pin)
    this._pinEls.set(comment.id ?? '', pin)
    this._positionPin(pin, comment)
  }

  private _positionPin(pinEl: HTMLElement, comment: XFDFCommentData): void {
    pinEl.style.left = Math.round(comment.baseX * this._scale) + 'px'
    pinEl.style.top  = Math.round(comment.baseY * this._scale) + 'px'
  }

  private _getPageLayersEl(pageIndex: number): Element | null {
    if (!this._pagesContainer || !this._pagesContainer.isConnected) {
      this._pagesContainer = document.getElementById(this._pagesContainerId)
    }
    return this._pagesContainer?.querySelector(`[data-page-index="${pageIndex}"] .page-layers`) ?? null
  }

  // ── Private: thread panel ─────────────────────────────────────────

  private _renderThread(comment: XFDFCommentData): void {
    if (!this._panel) return
    const numEl = this._panel.querySelector('.ctp-pin-num')
    const msgEl = this._panel.querySelector('.ctp-messages')
    if (numEl) numEl.textContent = `#${comment.number}`
    if (!msgEl) return

    msgEl.innerHTML = comment.messages.map((m: XFDFCommentMessage) => `
      <div class="ctp-message">
        <div class="ctp-msg-header">
          <span class="ctp-msg-user" title="${escapeHTML(m.userId ?? '')}">${escapeHTML(this._renderUser(m.userId, m.userName))}</span>
          <span class="ctp-msg-time">${formatTime(m.timestamp)}</span>
        </div>
        <div class="ctp-msg-text">${escapeHTML(m.text ?? '')}</div>
      </div>
    `).join('')

    msgEl.scrollTop = (msgEl as HTMLElement).scrollHeight
  }

  private _repositionOpenPanel(): void {
    if (!this._activeId) return
    const c = this._comments.get(this._activeId)
    if (!c) return
    const { x, y } = this._pinTipClientPos(c.pageIndex, c.baseX, c.baseY)
    if (this._panel) this._positionFloating(this._panel, x, y, 308, 400)
  }

  private _pinTipClientPos(pageIndex: number, baseX: number, baseY: number): { x: number; y: number } {
    const layersEl = this._getPageLayersEl(pageIndex)
    if (!layersEl) return { x: 0, y: 0 }
    const rect = layersEl.getBoundingClientRect()
    return {
      x: rect.left + Math.round(baseX * this._scale),
      y: rect.top  + Math.round(baseY * this._scale),
    }
  }

  private _clampFloating(el: HTMLElement, left: number, top: number, elW: number, elH: number, flipLeft: number): void {
    const MARGIN = 12
    if (left + elW > window.innerWidth - MARGIN) left = flipLeft
    if (top  + elH > window.innerHeight - MARGIN) top  = window.innerHeight - elH - MARGIN
    if (top  < MARGIN) top  = MARGIN
    if (left < MARGIN) left = MARGIN

    el.style.left = Math.round(left) + 'px'
    el.style.top  = Math.round(top)  + 'px'
  }

  private _positionFloating(el: HTMLElement, tipX: number, tipY: number, elW: number, elH: number): void {
    const PIN_HALF = 13
    const GAP      = 10
    this._clampFloating(
      el,
      tipX + PIN_HALF + GAP,
      tipY - elH / 2 - PIN_HALF,
      elW,
      elH,
      tipX - PIN_HALF - GAP - elW
    )
  }

  private _bindPanelEvents(): void {
    if (!this._panel) return

    this._listen(this._panel.querySelector('.ctp-close'), 'click', (e) => {
      e.stopPropagation()
      this._closeThreadSilent()
    })

    const input = this._panel.querySelector('.ctp-reply-input') as HTMLInputElement | null
    const btn   = this._panel.querySelector('.ctp-reply-btn')

    const submit = () => {
      const text = input?.value?.trim()
      if (!text || !this._activeId) return
      const comment = this._comments.get(this._activeId)
      if (!comment) return
      comment.messages.push({
        id:        generateUUID(),
        userId:    this._user.id,
        userName:  this._user.displayName,
        text,
        timestamp: Date.now(),
      })
      if (input) input.value = ''
      this._renderThread(comment)
      const pin = this._pinEls.get(this._activeId)
      if (pin) pin.title = `#${comment.number} — ${comment.messages[0]?.text?.slice(0, 60) ?? ''}`
    }

    this._listen(btn, 'click', (e) => { e.stopPropagation(); submit() })
    this._listen(input, 'keydown', (e: Event) => {
      const ke = e as KeyboardEvent
      if (ke.key === 'Enter' && !ke.shiftKey) { ke.preventDefault(); submit() }
    })
    this._listen(this._panel, 'click', (e) => e.stopPropagation())
  }

  // ── Private: new-comment popup ────────────────────────────────────

  private _showPopup(cursorX: number, cursorY: number): void {
    if (!this._popup) return
    const PW = 288, PH = 140, GAP = 14
    this._clampFloating(this._popup, cursorX + GAP, cursorY - PH / 2, PW, PH, cursorX - PW - GAP)
    this._popup.style.display = 'flex'

    const ta = this._popup.querySelector('textarea') as HTMLTextAreaElement | null
    if (ta) { ta.value = ''; ta.focus() }
  }

  private _hidePopup(): void {
    if (this._popup) this._popup.style.display = 'none'
    this._pendingPlacement = null
  }

  private _bindPopupEvents(): void {
    if (!this._popup) return

    const ta        = this._popup.querySelector('textarea') as HTMLTextAreaElement | null
    const postBtn   = this._popup.querySelector('#btn-post-comment')
    const cancelBtn = this._popup.querySelector('#btn-cancel-comment')

    const submit = () => {
      const text = ta?.value?.trim()
      if (!text || !this._pendingPlacement) { this._hidePopup(); return }
      this._submitComment(text)
    }

    this._listen(postBtn, 'click',   (e) => { e.stopPropagation(); submit() })
    this._listen(cancelBtn, 'click', (e) => { e.stopPropagation(); this._hidePopup() })

    this._listen(ta, 'keydown', (e: Event) => {
      const ke = e as KeyboardEvent
      if (ke.key === 'Enter' && !ke.shiftKey) { ke.preventDefault(); submit() }
      if (ke.key === 'Escape') this._hidePopup()
    })
    this._listen(this._popup, 'click', (e) => e.stopPropagation())
  }

  private _submitComment(text: string): void {
    if (!this._pendingPlacement) return
    const { pageIndex, baseX, baseY } = this._pendingPlacement
    this._counter++
    const comment: XFDFCommentData = {
      id:       generateUUID(),
      pageIndex, baseX, baseY,
      number:   this._counter,
      resolved: false,
      messages: [{
        id:        generateUUID(),
        userId:    this._user.id,
        userName:  this._user.displayName,
        text,
        timestamp: Date.now(),
      }],
    }
    this._comments.set(comment.id ?? '', comment)
    this._createPin(comment)
    this._hidePopup()
    this.openThread(comment.id ?? '')
  }

  // ── Private: helpers ──────────────────────────────────────────────

  private _shortId(id: string | null): string {
    return id ? id.slice(0, 8) + '…' : '?'
  }

  /**
   * Pick the best human-readable label for a comment author. Persisted
   * `userName` wins; otherwise we fall back to a truncated id so legacy
   * XFDF (saved before userName was added) still renders.
   */
  private _renderUser(id: string | null, name?: string | null | undefined): string {
    if (name && name.trim()) return name
    return this._shortId(id)
  }
}
