import { generateUUID, debounce, getDocumentType, type DebouncedFunction } from '../utils/utils'
import { toXFDF, fromXFDF, type XFDFCommentsState } from '../utils/xfdf'
import { PDFRenderer } from './PDFRenderer'
import { ImageRenderer } from './ImageRenderer'
import { AnnotationCanvas, type LineStyle } from './AnnotationCanvas'
import { ActivityLog } from './ActivityLog'
import { CommentManager } from './CommentManager'
import type {
  DocumentAnnotatorOptions,
  DocumentType,
  AnnotationTool,
  AnnotationMode,
  ActivityEntry,
  User,
} from '../types/index'

export type { LineStyle } from './AnnotationCanvas'

interface PageBaseDims {
  width:  number
  height: number
}

interface PdfDims {
  widthPts:  number
  heightPts: number
}

type Renderer = PDFRenderer | ImageRenderer

interface CachedPageElements {
  layers:  HTMLElement
  mediaEl: HTMLElement | null
}

interface HistorySnapshot {
  pages:           Array<{ pageIndex: number; jsonStr: string }>
  commentsJsonStr: string
  log:             ActivityEntry[]
}

const PDF_RENDER_CONCURRENCY = 3

export class DocumentAnnotator {
  /** Identity of the user authoring annotations and comments. */
  readonly user: User
  /** @deprecated use `user.id`. */
  readonly userId: string

  private _opts: DocumentAnnotatorOptions & Required<Omit<DocumentAnnotatorOptions, 'user' | 'userId' | 'onChange' | 'onScaleChange'>>
  private _renderer:        Renderer | null = null
  private _docType:         DocumentType | null = null
  private _docLabel         = ''
  private _baseDims:        PageBaseDims[] = []
  private _currentScale     = 1
  private _blobURL:         string | null = null
  private _mode:            AnnotationMode = 'edit'
  private _activePageIndex  = 0
  private _wheelHandler: ((event: WheelEvent) => void) | null = null
  private _scaleResolver: ((containerWidth: number) => number) | null = null
  private _resizeObserver: ResizeObserver | null = null
  private _resizeDebounced: DebouncedFunction<() => Promise<void>> | null = null
  private _zoomRenderDebounced: DebouncedFunction<(scale: number) => void> | null = null
  private _pageEls: CachedPageElements[] = []
  private _loadSeq = 0

  private _log:      ActivityLog
  private _canvas:   AnnotationCanvas
  private _comments: CommentManager

  // ── Undo / redo: structured snapshot stack ────────────────────────
  // Every annotation event (added / removed / modified) captures per-page
  // serialized Fabric JSON strings (shared by reference when clean) plus
  // comments and log state. Capped at HISTORY_MAX entries to bound memory.
  private _historyStack:   HistorySnapshot[] = []
  private _historyIndex                = -1
  private _suppressHistory             = false
  private static readonly HISTORY_MAX  = 50

  constructor(options: DocumentAnnotatorOptions = {}) {
    this._opts = {
      viewerPanelId:     'viewer-panel',
      pagesContainerId:  'pages-container',
      logContainerId:    'log-entries',
      emptyStateId:      'empty-state',
      loadingId:         'loading-overlay',
      viewportId:        'document-viewport',
      threadPanelId:     'comment-thread-panel',
      newCommentPopupId: 'new-comment-popup',
      displayScale:      1.5,
      ...options,
    }

    // Resolve the User identity:
    //  • explicit `user` wins.
    //  • else legacy `userId` (with display name = first 8 chars of the id).
    //  • else generate a fresh session id.
    this.user = this._resolveUser(options)
    this.userId = this.user.id

    this._log = new ActivityLog(this._opts.logContainerId)

    this._canvas = new AnnotationCanvas({
      user:    this.user,
      onEvent: (ev) => {
        this._log.addEvent(ev)
        // Capture a history snapshot for "real" annotation events (drew /
        // erased). `_suppressHistory` is set during undo/redo and during
        // load/restore, so those don't pollute the stack.
        if (ev.action === 'added' || ev.action === 'removed' || ev.action === 'modified') {
          this._snapshot()
        }
      },
      onCommentPlace: (pageIndex, bx, by, nativeEvent) => {
        this._comments.startPlacement(pageIndex, bx, by, nativeEvent)
      },
    })

    this._comments = new CommentManager({
      user:             this.user,
      pagesContainerId: this._opts.pagesContainerId,
      threadPanelId:    this._opts.threadPanelId,
      newPopupId:       this._opts.newCommentPopupId,
    })

    this._bindResize()
    this._bindZoom()
  }

  /** Internal: pick the right User from `options`, falling back as documented. */
  private _resolveUser(options: DocumentAnnotatorOptions): User {
    if (options.user) return options.user
    const id = options.userId || generateUUID()
    return { id, displayName: id.slice(0, 8) }
  }

  // ── Public API ────────────────────────────────────────────────────

  async loadFile(file: File): Promise<void> {
    const type = getDocumentType(file.name) ?? getDocumentType(file.type)
    if (!type) throw new Error(`Unsupported file: ${file.name}`)
    if (this._blobURL) URL.revokeObjectURL(this._blobURL)
    this._blobURL = URL.createObjectURL(file)
    await this._load(this._blobURL, type, file.name)
  }

  async loadURL(url: string, type: DocumentType, label = url): Promise<void> {
    await this._load(url, type, label)
  }

  setMode(mode: AnnotationMode): void {
    this._mode = mode
    this._canvas.setMode(mode)
    const pinsInteractive = mode === 'view' || this._canvas.currentTool === 'comment'
    this._comments.setInteractive(pinsInteractive)
    const toolbar = document.getElementById('toolbar-panel')
    if (toolbar) toolbar.classList.toggle('view-mode', mode === 'view')
  }

  getMode(): AnnotationMode { return this._mode }

  setTool(tool: AnnotationTool): void {
    if (this._mode === 'view') return
    this._canvas.setTool(tool)
    this._comments.setInteractive(tool === 'comment')
  }

  setColor(color: string): void       { this._canvas.setColor(color) }
  setStrokeWidth(width: number): void { this._canvas.setStrokeWidth(width) }

  /** Hex fill colour for new fillable shapes. */
  setFillColor(color: string): void   { this._canvas.setFillColor(color) }

  /** Fill opacity 0–1 for new fillable shapes (`0` = transparent fill). */
  setFillOpacity(opacity: number): void { this._canvas.setFillOpacity(opacity) }

  /** Stroke dash pattern for new strokable shapes (`[]` = solid). */
  setDashArray(arr: number[]): void   { this._canvas.setDashArray(arr) }

  /**
   * Line rendering style for new shapes/lines/polygons.
   *  - `'solid'` (default) — regular straight stroke, optionally dashed.
   *  - `'arc'`             — cloud-border with outward-bulging arcs.
   */
  setLineStyle(style: LineStyle): void { this._canvas.setLineStyle(style) }

  // ── Read-back getters (consumers use these to mirror state) ───────
  getColor():       string    { return this._canvas.strokeColor }
  getStrokeWidth(): number    { return this._canvas.strokeWidth }
  getFillColor():   string    { return this._canvas.fillColor }
  getFillOpacity(): number    { return this._canvas.fillOpacity }
  getDashArray():   number[]  { return [...this._canvas.dashArray] }
  getLineStyle():   LineStyle { return this._canvas.lineStyle }

  clearLog(): void                    { this._log.clear() }

  /** Current page scale (display pixels per base unit). */
  getScale(): number { return this._currentScale }

  /** Base (unscaled) size of a page, or `null` when no document is loaded. */
  getPageSize(pageIndex = 0): { width: number; height: number } | null {
    const dims = this._baseDims[pageIndex]
    return dims ? { ...dims } : null
  }

  /** Apply an explicit page scale to every page, canvas and comment pin. */
  async setScale(scale: number): Promise<void> {
    if (!Number.isFinite(scale) || scale <= 0 || !this._baseDims.length) return
    await this._resizePages(scale)
  }

  /**
   * Override how the scale is computed when the viewer panel resizes
   * (e.g. fit-to-page × user zoom). Pass `null` to restore the default
   * fit-to-width behaviour.
   */
  setScaleResolver(resolver: ((containerWidth: number) => number) | null): void {
    this._scaleResolver = resolver
  }

  eraseAll(): void {
    if (this._mode === 'view') return
    this._canvas.eraseAll()
  }

  insertImage(file: File): void {
    if (this._mode === 'view') return
    this._canvas.insertImage(file, this._activePageIndex)
  }

  insertImageAt(file: File, pageIndex: number, x: number, y: number): void {
    if (this._mode === 'view') return
    this._activePageIndex = pageIndex
    this._canvas.insertImageAt(file, pageIndex, x, y)
  }

  save(): string {
    this._canvas.commitTextEdits()
    const canvasPages = this._canvas.toJSONWithStrings()

    const pages = canvasPages.map(({ pageIndex, canvasJSON, canvasJSONString }) => {
      const dims = this._getPdfDims(pageIndex)
      return {
        pageIndex,
        pageHPts: dims.heightPts,
        canvasJSON,
        ...(canvasJSONString !== undefined ? { canvasJSONString } : {}),
      }
    })

    return toXFDF({
      docId:    this._docLabel,
      pages,
      comments: this._comments.toJSON(),
      log:      this._log.getEvents(),
    })
  }

  async restore(xfdfString: string): Promise<void> {
    this._suppressHistory = true
    try {
      const data = fromXFDF(xfdfString)
      await this._canvas.loadFromData(data.pages ?? [])
      this._log.repopulate(data.log ?? [])
      if (data.comments) {
        this._comments.fromJSON(data.comments, this._currentScale)
      }
    } finally {
      this._suppressHistory = false
    }
    this._emitChange()
  }

  // ── Undo / redo public API ────────────────────────────────────────

  /** True if there's an earlier state to revert to. */
  canUndo(): boolean { return this._historyIndex > 0 }

  /** True if there's a future state to re-apply. */
  canRedo(): boolean { return this._historyIndex < this._historyStack.length - 1 }

  /** Revert the canvas to the previous snapshot. No-op if `canUndo()` is false. */
  async undo(): Promise<void> {
    if (!this.canUndo()) return
    this._historyIndex--
    await this._restoreSnapshot(this._historyStack[this._historyIndex])
    this._emitChange()
  }

  /** Re-apply the next snapshot in the redo branch. No-op if `canRedo()` is false. */
  async redo(): Promise<void> {
    if (!this.canRedo()) return
    this._historyIndex++
    await this._restoreSnapshot(this._historyStack[this._historyIndex])
    this._emitChange()
  }

  private async _restoreSnapshot(snap: HistorySnapshot): Promise<void> {
    this._suppressHistory = true
    try {
      await this._canvas.loadFromSnapshots(snap.pages)

      const curLog = this._log.getEvents()
      const logUnchanged =
        curLog.length === snap.log.length &&
        (curLog.length === 0 || curLog[curLog.length - 1] === snap.log[snap.log.length - 1])
      if (!logUnchanged) {
        this._log.repopulate(snap.log)
      }

      if (JSON.stringify(this._comments.toJSON()) !== snap.commentsJsonStr) {
        const comments = JSON.parse(snap.commentsJsonStr) as XFDFCommentsState
        this._comments.fromJSON(comments, this._currentScale)
      }
    } finally {
      this._suppressHistory = false
    }
  }

  /**
   * Reset history with the current state as the new baseline. Called after
   * every load to drop snapshots from the previous document.
   */
  private _resetHistory(): void {
    this._historyStack = []
    this._historyIndex = -1
    this._snapshot()
  }

  /** Capture the current document state and append it to the history stack. */
  private _snapshot(): void {
    if (this._suppressHistory) return
    let snap: HistorySnapshot
    try {
      this._canvas.commitTextEdits()
      snap = {
        pages:           this._canvas.getPageSnapshots(),
        commentsJsonStr: JSON.stringify(this._comments.toJSON()),
        log:             this._log.getEvents(),
      }
    } catch { return }
    // Truncate any redo branch — a new edit invalidates the redo future.
    this._historyStack = this._historyStack.slice(0, this._historyIndex + 1)
    this._historyStack.push(snap)
    if (this._historyStack.length > DocumentAnnotator.HISTORY_MAX) {
      this._historyStack = this._historyStack.slice(-DocumentAnnotator.HISTORY_MAX)
    }
    this._historyIndex = this._historyStack.length - 1
    this._emitChange()
  }

  /**
   * Push a notification to consumers that the history stack changed.
   * Errors thrown by the listener are caught so they never derail the
   * library's own state machine.
   */
  private _emitChange(): void {
    const handler = this._opts.onChange
    if (!handler) return
    try { handler() } catch (err) { console.error('[DocumentAnnotator] onChange threw:', err) }
  }

  destroy(): void {
    this._loadSeq++
    this._resizeDebounced?.cancel()
    this._zoomRenderDebounced?.cancel()
    this._resizeObserver?.disconnect()
    this._resizeObserver = null
    this._resizeDebounced = null
    this._zoomRenderDebounced = null

    const viewport = document.getElementById(this._opts.viewportId)
    if (viewport && this._wheelHandler) viewport.removeEventListener('wheel', this._wheelHandler)
    this._wheelHandler = null
    this._canvas.destroy()
    if (this._renderer) this._renderer.destroy()
    if (this._blobURL)  URL.revokeObjectURL(this._blobURL)
    this._comments.destroy()
    this._pageEls = []
  }

  // ── Private: load ─────────────────────────────────────────────────

  private async _load(url: string, type: DocumentType, label: string): Promise<void> {
    const loadId = ++this._loadSeq
    this._resizeDebounced?.cancel()
    this._zoomRenderDebounced?.cancel()
    this._showLoading(true)
    try {
      this._canvas.destroy()
      if (this._renderer) this._renderer.destroy()
      this._comments.clearAll()
      this._baseDims  = []
      this._pageEls   = []
      this._docType   = type
      this._docLabel  = label

      const containerW = this._viewerWidth()

      if (type === 'pdf') {
        const pdfRenderer  = new PDFRenderer()
        this._renderer     = pdfRenderer
        const pageCount    = await pdfRenderer.load(url)
        if (this._loadSeq !== loadId) return
        this._currentScale = pdfRenderer.getScale(containerW)
        for (let i = 0; i < pageCount; i++) {
          const vp = pdfRenderer.getBaseViewport(i)
          this._baseDims.push({ width: vp.width, height: vp.height })
        }
      } else {
        const imgRenderer  = new ImageRenderer()
        this._renderer     = imgRenderer
        const dims         = await imgRenderer.load(url)
        if (this._loadSeq !== loadId) return
        this._currentScale = imgRenderer.getScale(containerW)
        this._baseDims.push({ width: dims.width, height: dims.height })
      }

      await this._buildDOM(label, loadId)
      if (this._loadSeq !== loadId) return
      this._resetHistory()
    } catch (err) {
      if (this._loadSeq === loadId) this._showLoading(false)
      throw err
    }
  }

  private async _buildDOM(label: string, loadId: number): Promise<void> {
    const pagesEl = document.getElementById(this._opts.pagesContainerId)
    if (!pagesEl) return
    pagesEl.innerHTML = ''
    this._pageEls = []

    const multiPage = this._docType === 'pdf' && this._baseDims.length > 1
    const scale     = this._currentScale

    const pdfCanvases: Array<{ pageIndex: number; canvasEl: HTMLCanvasElement }> = []
    const frag = document.createDocumentFragment()

    for (let i = 0; i < this._baseDims.length; i++) {
      const { width: bW, height: bH } = this._baseDims[i]
      const physW = Math.round(bW * scale)
      const physH = Math.round(bH * scale)

      const { wrapper, layers, mediaEl, annotCanvas } = this._createPageWrapper(i, physW, physH, multiPage)
      frag.appendChild(wrapper)
      this._pageEls.push({ layers, mediaEl })

      if (this._docType === 'pdf' && mediaEl instanceof HTMLCanvasElement) {
        pdfCanvases.push({ pageIndex: i, canvasEl: mediaEl })
      }

      this._canvas.createCanvas(annotCanvas, bW, bH, i, scale)

      layers.addEventListener(
        'mousedown', () => { this._activePageIndex = i }, true
      )
    }

    pagesEl.appendChild(frag)

    if (pdfCanvases.length > 0 && this._renderer instanceof PDFRenderer) {
      await this._renderer.renderPage(pdfCanvases[0].pageIndex, pdfCanvases[0].canvasEl, scale)
      if (this._loadSeq !== loadId) return

      this._showLoading(false)
      this._showEmpty(false)
      this._showViewport(true)

      if (pdfCanvases.length > 1) {
        this._renderPdfPages(pdfCanvases.slice(1), scale, loadId).catch(console.error)
      }
    } else {
      this._showLoading(false)
      this._showEmpty(false)
      this._showViewport(true)
    }

    this._canvas.setMode(this._mode)
    this._comments.repositionAll(scale)

    const filename = label.split(/[/\\]/).pop()?.replace(/\?.*$/, '') ?? label
    const titleEl  = document.getElementById('doc-title')
    if (titleEl) titleEl.textContent = filename

    const metaEl = document.getElementById('doc-meta')
    if (metaEl) {
      metaEl.textContent = this._docType === 'pdf'
        ? `${this._baseDims.length} page${this._baseDims.length !== 1 ? 's' : ''} · XFDF`
        : `${this._baseDims[0].width} × ${this._baseDims[0].height} px · XFDF`
    }

    const saveBtn = document.getElementById('btn-save') as HTMLButtonElement | null
    if (saveBtn) saveBtn.disabled = false
  }

  private _createPageWrapper(
    pageIndex: number,
    physW:     number,
    physH:     number,
    showLabel: boolean
  ): {
    wrapper:     HTMLElement
    layers:      HTMLElement
    mediaEl:     HTMLElement
    annotCanvas: HTMLCanvasElement
  } {
    const wrapper = document.createElement('div')
    wrapper.className = 'page-wrapper'
    wrapper.dataset['pageIndex'] = String(pageIndex)

    if (showLabel) {
      const lbl = document.createElement('div')
      lbl.className   = 'page-number-label'
      lbl.textContent = `Page ${pageIndex + 1}`
      wrapper.appendChild(lbl)
    }

    const layers = document.createElement('div')
    layers.className   = 'page-layers'
    layers.style.cssText = `width:${physW}px;height:${physH}px;overflow:visible;`

    let mediaEl: HTMLElement
    if (this._docType === 'pdf') {
      const pdfCanvas = document.createElement('canvas')
      pdfCanvas.className = 'pdf-layer'
      layers.appendChild(pdfCanvas)
      mediaEl = pdfCanvas
    } else {
      const imgRenderer = this._renderer as ImageRenderer
      const img = document.createElement('img')
      img.className   = 'image-layer'
      img.src         = imgRenderer.url ?? ''
      img.style.cssText = `width:${physW}px;height:${physH}px;`
      img.draggable   = false
      layers.appendChild(img)
      mediaEl = img
    }

    const annotCanvas = document.createElement('canvas')
    annotCanvas.className = 'annotation-layer'
    layers.appendChild(annotCanvas)

    wrapper.appendChild(layers)
    return { wrapper, layers, mediaEl, annotCanvas }
  }

  // ── Private: PDF dims for XFDF ────────────────────────────────────

  private _getPdfDims(pageIndex: number): PdfDims {
    if (this._renderer && typeof (this._renderer as PDFRenderer).getPdfDims === 'function') {
      return (this._renderer as PDFRenderer).getPdfDims(pageIndex)
    }
    const bd = this._baseDims[pageIndex] ?? { width: 612, height: 792 }
    return { widthPts: bd.width, heightPts: bd.height }
  }

  // ── Private: resize ───────────────────────────────────────────────

  private _bindResize(): void {
    const panel = document.getElementById(this._opts.viewerPanelId)
    if (!panel || typeof ResizeObserver === 'undefined') return

    const onResize = debounce(async () => {
      if (!this._renderer || !this._baseDims.length) return
      const containerW = this._viewerWidth()
      const newScale   = this._scaleResolver?.(containerW) ?? this._renderer.getScale(containerW)
      if (Math.abs(newScale - this._currentScale) < 0.01) return
      await this._resizePages(newScale)
    }, 250)

    this._resizeDebounced = onResize
    this._resizeObserver  = new ResizeObserver(onResize)
    this._resizeObserver.observe(panel)
  }

  private _bindZoom(): void {
    const viewport = document.getElementById(this._opts.viewportId)
    if (!viewport) return

    this._wheelHandler = (event: WheelEvent): void => {
      if (!event.ctrlKey || !this._renderer || !this._baseDims.length) return
      event.preventDefault()
      this._zoomAt(event, viewport)
    }
    viewport.addEventListener('wheel', this._wheelHandler, { passive: false })
  }

  private _zoomAt(event: WheelEvent, viewport: HTMLElement): void {
    const pagesEl = document.getElementById(this._opts.pagesContainerId)
    const pageLayers = document.elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('.page-layers')
    if (!pagesEl || !pageLayers || !pagesEl.contains(pageLayers)) return

    const oldScale = this._currentScale
    const newScale = Math.max(0.25, Math.min(4, oldScale * Math.exp(-event.deltaY * 0.001)))
    if (newScale === oldScale) return

    const layersRect = pageLayers.getBoundingClientRect()
    const localX = (event.clientX - layersRect.left) / oldScale
    const localY = (event.clientY - layersRect.top) / oldScale

    void this._resizePages(newScale, true)

    const newLayersRect = pageLayers.getBoundingClientRect()
    viewport.scrollLeft += newLayersRect.left + localX * newScale - event.clientX
    viewport.scrollTop += newLayersRect.top + localY * newScale - event.clientY
    try { this._opts.onScaleChange?.(newScale) } catch (err) {
      console.error('[DocumentAnnotator] onScaleChange threw:', err)
    }
  }

  private async _resizePages(newScale: number, deferPdfRender = false): Promise<void> {
    this._currentScale = newScale
    if (!this._pageEls.length) return

    const pdfJobs: Array<{ pageIndex: number; canvasEl: HTMLCanvasElement }> = []
    for (let i = 0; i < this._baseDims.length; i++) {
      const pageEl = this._pageEls[i]
      if (!pageEl) continue
      const { width, height } = this._baseDims[i]
      const physW = `${Math.round(width * newScale)}px`
      const physH = `${Math.round(height * newScale)}px`

      pageEl.layers.style.width  = physW
      pageEl.layers.style.height = physH

      if (this._docType === 'pdf') {
        if (pageEl.mediaEl instanceof HTMLCanvasElement) {
          if (deferPdfRender) {
            pageEl.mediaEl.style.width  = physW
            pageEl.mediaEl.style.height = physH
          } else {
            pdfJobs.push({ pageIndex: i, canvasEl: pageEl.mediaEl })
          }
        }
      } else if (pageEl.mediaEl) {
        pageEl.mediaEl.style.width  = physW
        pageEl.mediaEl.style.height = physH
      }

      this._canvas.resize(i, newScale)
    }

    this._comments.repositionAll(newScale)
    if (this._docType !== 'pdf' || !(this._renderer instanceof PDFRenderer)) return

    if (deferPdfRender) {
      if (!this._zoomRenderDebounced) {
        this._zoomRenderDebounced = debounce((scale: number) => {
          if (this._currentScale !== scale || !(this._renderer instanceof PDFRenderer)) return
          const jobs: Array<{ pageIndex: number; canvasEl: HTMLCanvasElement }> = []
          for (let i = 0; i < this._pageEls.length; i++) {
            const mediaEl = this._pageEls[i]?.mediaEl
            if (mediaEl instanceof HTMLCanvasElement) jobs.push({ pageIndex: i, canvasEl: mediaEl })
          }
          void this._renderPdfPages(jobs, scale, this._loadSeq).catch((err: unknown) => {
            console.error('[DocumentAnnotator] Failed to render zoomed PDF pages:', err)
          })
        }, 120)
      }
      this._zoomRenderDebounced(newScale)
      return
    }

    this._zoomRenderDebounced?.cancel()
    await this._renderPdfPages(pdfJobs, newScale, this._loadSeq)
  }

  /**
   * Render PDF pages with bounded concurrency, prioritising pages closest
   * to the current viewport scroll position so visible pages sharpen first.
   */
  private async _renderPdfPages(
    jobs: Array<{ pageIndex: number; canvasEl: HTMLCanvasElement }>,
    scale: number,
    loadId: number
  ): Promise<void> {
    const renderer = this._renderer
    if (!(renderer instanceof PDFRenderer) || jobs.length === 0) return

    let ordered = jobs
    const viewport = document.getElementById(this._opts.viewportId)
    if (viewport && jobs.length > 1) {
      const center = viewport.scrollTop + viewport.clientHeight / 2
      ordered = [...jobs]
        .map((job) => {
          const layers = this._pageEls[job.pageIndex]?.layers
          const midY = layers ? layers.offsetTop + layers.offsetHeight / 2 : 0
          return { job, dist: Math.abs(midY - center) }
        })
        .sort((a, b) => a.dist - b.dist)
        .map((entry) => entry.job)
    }

    let cursor = 0
    const workerCount = Math.min(PDF_RENDER_CONCURRENCY, ordered.length)
    const workers = Array.from({ length: workerCount }, async () => {
      while (cursor < ordered.length) {
        if (this._loadSeq !== loadId || this._currentScale !== scale) return
        const { pageIndex, canvasEl } = ordered[cursor++]
        await renderer.renderPage(pageIndex, canvasEl, scale)
      }
    })
    await Promise.all(workers)
  }

  // ── Private: UI helpers ───────────────────────────────────────────

  private _viewerWidth(): number {
    const panel = document.getElementById(this._opts.viewerPanelId)
    return panel ? panel.clientWidth : window.innerWidth
  }

  private _showEmpty(s: boolean): void {
    const el = document.getElementById(this._opts.emptyStateId)
    if (el) el.style.display = s ? 'flex' : 'none'
  }

  private _showViewport(s: boolean): void {
    const el = document.getElementById(this._opts.viewportId)
    if (el) el.style.display = s ? 'flex' : 'none'
  }

  private _showLoading(s: boolean): void {
    const el = document.getElementById(this._opts.loadingId)
    if (el) el.style.display = s ? 'flex' : 'none'
  }
}
