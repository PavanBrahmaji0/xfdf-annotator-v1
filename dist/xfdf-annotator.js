import * as e from "pdfjs-dist";
import { Canvas as t, Circle as n, Ellipse as r, FabricImage as i, IText as a, Line as o, Path as s, PencilBrush as c, Point as l, Polygon as u, Rect as d } from "fabric";
//#region src/utils/utils.ts
function f() {
	return typeof crypto < "u" && crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (e) => {
		let t = Math.random() * 16 | 0;
		return (e === "x" ? t : t & 3 | 8).toString(16);
	});
}
function p(e, t) {
	let n, r = ((...r) => {
		clearTimeout(n), n = setTimeout(() => {
			n = void 0, e(...r);
		}, t);
	});
	return r.cancel = () => {
		n !== void 0 && (clearTimeout(n), n = void 0);
	}, r;
}
var m = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	"\"": "&quot;",
	"'": "&#39;"
};
function h(e) {
	return e.replace(/[&<>"']/g, (e) => m[e]);
}
function g(e) {
	return new Date(e).toLocaleTimeString();
}
function _(e) {
	if (!e) return null;
	let t = e.toLowerCase();
	return t.includes("pdf") || t.endsWith(".pdf") ? "pdf" : t.match(/\.(png|jpg|jpeg|gif|webp|svg|bmp)$/) || t.startsWith("image/") ? "image" : null;
}
function v(e) {
	let t = new Date(e), n = (e, t = 2) => String(e).padStart(t, "0");
	return `D:${t.getFullYear()}${n(t.getMonth() + 1)}${n(t.getDate())}${n(t.getHours())}${n(t.getMinutes())}${n(t.getSeconds())}`;
}
function y(e) {
	if (!e) return Date.now();
	let t = e.match(/^D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/);
	return t ? (/* @__PURE__ */ new Date(`${t[1]}-${t[2]}-${t[3]}T${t[4]}:${t[5]}:${t[6]}`)).getTime() : new Date(e).getTime() || Date.now();
}
//#endregion
//#region src/utils/xfdf.ts
var b = "http://ns.adobe.com/xfdf/", x = "http://xfdf-annotator.example.com/ext/1.0", S = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	"\"": "&quot;"
};
function C(e) {
	return String(e ?? "").replace(/[&<>"]/g, (e) => S[e]);
}
function w(e) {
	return `<![CDATA[${e.includes("]]>") ? e.replace(/]]>/g, "]]]]><![CDATA[>") : e}]]>`;
}
function T(e) {
	return Math.round(e * 100) / 100;
}
function E(e, t) {
	return t - e;
}
function D(e, t, n, r, i) {
	let a = Math.min(e, n), o = Math.max(e, n), s = Math.min(t, r), c = Math.max(t, r);
	return `${T(a)},${T(E(c, i))},${T(o)},${T(E(s, i))}`;
}
function O(e, t, n) {
	return `${T(e)},${T(E(t, n))}`;
}
function k(e, t) {
	let n = C(e.stroke ?? "#000000"), r = T(e.strokeWidth ?? 1), i = v(e.timestamp ?? Date.now()), a = ` page="${t}" name="${C(e.objectId ?? "")}" date="${i}" color="${n}" width="${r}"`;
	return e.opacity != null && e.opacity < 1 && (a += ` opacity="${T(e.opacity)}"`), a;
}
function A(e, t) {
	if (!e.path) return "";
	let n = [];
	for (let r of e.path) switch (r[0]) {
		case "M":
		case "L":
			n.push(O(r[1], r[2], t));
			break;
		case "Q":
			n.push(O(r[3], r[4], t));
			break;
		case "C": n.push(O(r[5], r[6], t));
	}
	return n.join(";");
}
function j(e) {
	let t = e.left ?? 0, n = e.top ?? 0, r = e.width ?? 0, i = e.height ?? 0;
	return {
		x1: t,
		y1: n,
		x2: t + r,
		y2: n + i
	};
}
function M(e, t, n) {
	let r = k(e, t);
	switch (e.tool) {
		case "freehand": {
			let t = A(e, n);
			if (!t) return "";
			let i = j(e);
			return `<ink${r} rect="${D(i.x1, i.y1, i.x2, i.y2, n)}"><gesture>${C(t)}</gesture></ink>`;
		}
		case "rectangle": {
			let t = e.left ?? 0, i = e.top ?? 0, a = e.width ?? 0, o = e.height ?? 0;
			return `<square${r} rect="${D(t, i, t + a, i + o, n)}"/>`;
		}
		case "circle": {
			let t = e.left ?? 0, i = e.top ?? 0;
			return `<circle${r} rect="${D(t, i, t + (e.rx ?? 0) * 2, i + (e.ry ?? 0) * 2, n)}"/>`;
		}
		case "line": {
			let t = (e.left ?? 0) + (e.x1 ?? 0), i = (e.top ?? 0) + (e.y1 ?? 0), a = (e.left ?? 0) + (e.x2 ?? 0), o = (e.top ?? 0) + (e.y2 ?? 0);
			return `<line${r} rect="${D(t, i, a, o, n)}" l1="${O(t, i, n)}" l2="${O(a, o, n)}"/>`;
		}
		case "arrow": {
			let t = j(e), i = A(e, n);
			return `<polyline${r} rect="${D(t.x1, t.y1, t.x2, t.y2, n)}" vertices="${C(i)}"><lineending>None;OpenArrow</lineending></polyline>`;
		}
		case "polygon": {
			if (!e.points?.length) return "";
			let t = e.left ?? 0, i = e.top ?? 0, a = Infinity, o = Infinity, s = -Infinity, c = -Infinity, l = [];
			for (let r of e.points) {
				let e = r.x + t, u = r.y + i;
				e < a && (a = e), e > s && (s = e), u < o && (o = u), u > c && (c = u), l.push(O(e, u, n));
			}
			return `<polygon${r} rect="${D(a, o, s, c, n)}" vertices="${l.join(";")}"/>`;
		}
		case "text": {
			let t = e.fontSize ?? 14, i = (e.width ?? 100) + 20, a = (e.height ?? t * 1.4) + 10, o = e.left ?? 0, s = e.top ?? 0;
			return `<freetext${r} rect="${D(o, s, o + i, s + a, n)}"><contents>${C(e.text ?? "")}</contents><defaultappearance>/Helvetica ${t} Tf</defaultappearance></freetext>`;
		}
		default: return "";
	}
}
function N({ docId: e, pages: t, comments: n, log: r }) {
	let i = [];
	i.push("<?xml version=\"1.0\" encoding=\"UTF-8\"?>"), i.push(`<xfdf xmlns="${b}" xmlns:ext="${x}" xml:space="preserve">`), i.push(`<f href="${C(e ?? "")}"/>`), i.push("<annots>");
	for (let { pageIndex: e, pageHPts: n, canvasJSON: r } of t) if (r?.objects) for (let t of r.objects) {
		let r = M(t, e, n);
		r && i.push(r);
	}
	i.push("</annots>"), i.push("<ext:canvas-data>");
	for (let { pageIndex: e, canvasJSON: n, canvasJSONString: r } of t) {
		if (!n && r === void 0) continue;
		let t = r ?? JSON.stringify(n);
		i.push(`<ext:page index="${e}">${w(t)}</ext:page>`);
	}
	if (i.push("</ext:canvas-data>"), n) {
		i.push(`<ext:comments counter="${n.counter ?? 0}">`);
		for (let e of n.comments ?? []) {
			i.push(`<ext:comment id="${C(e.id)}" page="${e.pageIndex}" baseX="${T(e.baseX)}" baseY="${T(e.baseY)}" number="${e.number}" resolved="${+!!e.resolved}">`);
			for (let t of e.messages) {
				let e = t.userName ? ` userName="${C(t.userName)}"` : "";
				i.push(`<ext:message id="${C(t.id)}" userId="${C(t.userId)}"${e} timestamp="${v(t.timestamp)}">${C(t.text)}</ext:message>`);
			}
			i.push("</ext:comment>");
		}
		i.push("</ext:comments>");
	}
	return r?.length && i.push(`<ext:log>${w(JSON.stringify(r))}</ext:log>`), i.push("</xfdf>"), i.join("\n");
}
function P(e) {
	let t = new DOMParser().parseFromString(e, "application/xml"), n = t.querySelector("parsererror");
	if (n) throw Error("XFDF parse error: " + (n.textContent ?? "").slice(0, 200));
	let r = {
		pages: [],
		comments: null,
		log: []
	}, i = t.getElementsByTagNameNS(x, "canvas-data")[0];
	if (i) {
		let e = i.getElementsByTagNameNS(x, "page");
		for (let t of e) {
			let e = parseInt(t.getAttribute("index") ?? "0", 10);
			try {
				r.pages.push({
					pageIndex: e,
					canvasJSON: JSON.parse(t.textContent ?? "")
				});
			} catch {}
		}
	}
	let a = t.getElementsByTagNameNS(x, "comments")[0];
	if (a) {
		let e = parseInt(a.getAttribute("counter") ?? "0", 10), t = [];
		for (let e of a.getElementsByTagNameNS(x, "comment")) {
			let n = [];
			for (let t of e.getElementsByTagNameNS(x, "message")) n.push({
				id: t.getAttribute("id"),
				userId: t.getAttribute("userId"),
				userName: t.getAttribute("userName"),
				text: t.textContent,
				timestamp: y(t.getAttribute("timestamp"))
			});
			t.push({
				id: e.getAttribute("id"),
				pageIndex: parseInt(e.getAttribute("page") ?? "0", 10),
				baseX: parseFloat(e.getAttribute("baseX") ?? "0"),
				baseY: parseFloat(e.getAttribute("baseY") ?? "0"),
				number: parseInt(e.getAttribute("number") ?? "0", 10),
				resolved: e.getAttribute("resolved") === "1",
				messages: n
			});
		}
		r.comments = {
			counter: e,
			comments: t
		};
	}
	let o = t.getElementsByTagNameNS(x, "log")[0];
	if (o) try {
		r.log = JSON.parse(o.textContent ?? "");
	} catch {}
	return r.pages.length === 0 && (r.pages = F(t)), r;
}
function F(e) {
	let t = e.getElementsByTagNameNS(b, "annots")[0];
	if (!t) return [];
	let n = Object.create(null);
	function r(e) {
		return n[e] || (n[e] = {
			version: "5.3.0",
			objects: []
		}), n[e];
	}
	function i(e) {
		return {
			stroke: e.getAttribute("color") ?? "#e74c3c",
			strokeWidth: parseFloat(e.getAttribute("width") ?? "2"),
			objectId: e.getAttribute("name") ?? "",
			timestamp: y(e.getAttribute("date"))
		};
	}
	function a(e) {
		if (!e) return null;
		let [t, n, r, i] = e.split(",").map(Number);
		return {
			left: t,
			bottom: n,
			right: r,
			top: i
		};
	}
	function o(e) {
		let t = e.top + 50;
		return {
			x: e.left,
			y: t - e.top,
			w: e.right - e.left,
			h: e.top - e.bottom,
			estH: t
		};
	}
	for (let e of t.children) {
		let t = e.localName, n = parseInt(e.getAttribute("page") ?? "0", 10), s = i(e), c = a(e.getAttribute("rect"));
		if (!c) continue;
		let l = o(c), u = r(n);
		switch (t) {
			case "square":
				u.objects.push({
					...s,
					tool: "rectangle",
					left: l.x,
					top: l.y,
					width: l.w,
					height: l.h
				});
				break;
			case "circle":
				u.objects.push({
					...s,
					tool: "circle",
					left: l.x,
					top: l.y,
					rx: l.w / 2,
					ry: l.h / 2
				});
				break;
			case "line": {
				let t = (e) => {
					if (!e) return null;
					let t = e.indexOf(",");
					if (t === -1) return null;
					let n = Number(e.slice(0, t)), r = Number(e.slice(t + 1));
					return Number.isFinite(n) && Number.isFinite(r) ? [n, r] : null;
				}, n = t(e.getAttribute("l1")), r = t(e.getAttribute("l2"));
				n && r && u.objects.push({
					...s,
					tool: "line",
					x1: n[0],
					y1: l.estH - n[1],
					x2: r[0],
					y2: l.estH - r[1],
					left: 0,
					top: 0
				});
				break;
			}
			case "freetext": {
				let t = e.getElementsByTagNameNS(b, "contents")[0];
				u.objects.push({
					...s,
					tool: "text",
					left: l.x,
					top: l.y,
					text: t?.textContent ?? "",
					fontSize: 14
				});
				break;
			}
			case "ink": {
				let t = e.getElementsByTagNameNS(b, "gesture")[0];
				if (!t) break;
				let n = I(t.textContent ?? "", l.estH);
				if (n.length < 2) break;
				u.objects.push({
					...s,
					tool: "freehand",
					left: 0,
					top: 0,
					path: n.map((e, t) => t === 0 ? [
						"M",
						e.x,
						e.y
					] : [
						"L",
						e.x,
						e.y
					])
				});
				break;
			}
			case "polygon": {
				let t = e.getAttribute("vertices");
				if (!t) break;
				let n = I(t, l.estH);
				n.length >= 3 && u.objects.push({
					...s,
					tool: "polygon",
					points: n,
					left: 0,
					top: 0
				});
				break;
			}
		}
	}
	return Object.entries(n).map(([e, t]) => ({
		pageIndex: parseInt(e, 10),
		canvasJSON: t
	}));
}
function I(e, t) {
	let n = [];
	for (let r of e.split(";")) {
		let e = r.indexOf(",");
		if (e === -1) continue;
		let i = Number(r.slice(0, e)), a = Number(r.slice(e + 1));
		Number.isFinite(i) && Number.isFinite(a) && n.push({
			x: i,
			y: t - a
		});
	}
	return n;
}
//#endregion
//#region src/core/PDFRenderer.ts
var L = `https://unpkg.com/pdfjs-dist@${e.version}/build/pdf.worker.min.mjs`, R = class {
	_task = null;
	_pdf = null;
	_baseViewports = [];
	_pdfPages = [];
	_renderTasks = [];
	_renderedCanvases = /* @__PURE__ */ new WeakSet();
	_pageCount = 0;
	get pageCount() {
		return this._pageCount;
	}
	async load(t) {
		e.GlobalWorkerOptions.workerSrc || (e.GlobalWorkerOptions.workerSrc = L);
		let n = e.getDocument({
			url: t,
			cMapPacked: !0
		});
		return this._task = n, this._pdf = await n.promise, this._pageCount = this._pdf.numPages, this._pdfPages = await Promise.all(Array.from({ length: this._pageCount }, (e, t) => this._pdf.getPage(t + 1))), this._baseViewports = this._pdfPages.map((e) => e.getViewport({ scale: 1 })), this._pageCount;
	}
	async renderPage(e, t, n) {
		let r = n ?? 1, i = this._pdfPages[e];
		if (!i) return {
			width: 0,
			height: 0
		};
		let a = window.devicePixelRatio || 1, o = i.getViewport({ scale: r }), s = Math.round(o.width), c = Math.round(o.height), l = Math.round(s * a), u = Math.round(c * a);
		t.style.width = s + "px", t.style.height = c + "px", this._renderTasks[e]?.cancel();
		let d = this._renderedCanvases.has(t), f = d ? document.createElement("canvas") : t;
		f.width = l, f.height = u;
		let p = f.getContext("2d");
		if (!p) return {
			width: s,
			height: c
		};
		p.setTransform(a, 0, 0, a, 0, 0);
		let m = i.render({
			canvasContext: p,
			canvas: f,
			viewport: o
		});
		this._renderTasks[e] = m;
		try {
			if (await m.promise, d) {
				t.width = l, t.height = u;
				let e = t.getContext("2d");
				e && (e.setTransform(1, 0, 0, 1, 0, 0), e.drawImage(f, 0, 0));
			} else this._renderedCanvases.add(t);
		} catch (e) {
			if (e?.name !== "RenderingCancelledException") throw e;
		} finally {
			this._renderTasks[e] === m && (this._renderTasks[e] = null);
		}
		return {
			width: s,
			height: c
		};
	}
	getScale(e, t = .92) {
		return this._baseViewports.length ? e * t / this._baseViewports[0].width : 1;
	}
	getBaseViewport(e) {
		return this._baseViewports[e] ?? {
			width: 612,
			height: 792
		};
	}
	getPdfDims(e) {
		let t = this._baseViewports[e];
		return t ? {
			widthPts: t.width,
			heightPts: t.height
		} : {
			widthPts: 612,
			heightPts: 792
		};
	}
	destroy() {
		this._renderTasks.forEach((e) => e?.cancel()), this._task &&= (this._task.destroy(), null), this._pdf = null, this._baseViewports = [], this._pdfPages = [], this._renderTasks = [], this._pageCount = 0;
	}
}, z = class {
	naturalWidth = 0;
	naturalHeight = 0;
	url = null;
	get pageCount() {
		return +!!this.url;
	}
	load(e) {
		return this.url = e, new Promise((t, n) => {
			let r = new Image();
			r.onload = () => {
				this.naturalWidth = r.naturalWidth, this.naturalHeight = r.naturalHeight, t({
					width: r.naturalWidth,
					height: r.naturalHeight
				});
			}, r.onerror = () => n(/* @__PURE__ */ Error("Failed to load image: " + e)), r.src = e;
		});
	}
	renderPage(e, t) {
		return Promise.resolve({
			width: this.naturalWidth,
			height: this.naturalHeight
		});
	}
	getScale(e, t = .92) {
		return this.naturalWidth ? e * t / this.naturalWidth : 1;
	}
	getBaseViewport() {
		return {
			width: this.naturalWidth,
			height: this.naturalHeight
		};
	}
	getPdfDims() {
		return {
			widthPts: this.naturalWidth,
			heightPts: this.naturalHeight
		};
	}
	destroy() {
		this.url = null, this.naturalWidth = 0, this.naturalHeight = 0;
	}
}, B = [
	"objectId",
	"createdBy",
	"timestamp",
	"actionType",
	"tool",
	"pageIndex"
], V = 4, H = 14, U = 6;
function W(e, t, n, r, i, a, o) {
	let s = r - t, c = i - n, l = Math.max(1, Math.round(Math.hypot(s, c) / (a * 2)));
	for (let r = 1; r <= l; r++) {
		let i = r / l, u = (t + i * s).toFixed(2), d = (n + i * c).toFixed(2);
		e.push(`A ${a} ${a} 0 0 ${o} ${u} ${d}`);
	}
}
function G(e, t, n = U) {
	let r = ["M 0 0"];
	return W(r, 0, 0, e, 0, n, 0), W(r, e, 0, e, t, n, 0), W(r, e, t, 0, t, n, 0), W(r, 0, t, 0, 0, n, 0), r.push("Z"), r.join(" ");
}
function K(e, t, n = U) {
	let r = ["M 0 0"];
	return W(r, 0, 0, e, t, n, 1), r.join(" ");
}
function q(e) {
	let t = Infinity, n = -Infinity, r = Infinity, i = -Infinity;
	for (let a of e) a.x < t && (t = a.x), a.x > n && (n = a.x), a.y < r && (r = a.y), a.y > i && (i = a.y);
	return {
		minX: t,
		maxX: n,
		minY: r,
		maxY: i
	};
}
function J(e, t) {
	let n = t.x - e.x, r = t.y - e.y;
	return {
		left: n >= 0 ? e.x : t.x,
		top: r >= 0 ? e.y : t.y,
		width: Math.abs(n),
		height: Math.abs(r)
	};
}
function Y(e, t) {
	let n = Math.abs(t.x - e.x), r = Math.abs(t.y - e.y);
	return {
		left: e.x - n,
		top: e.y - r,
		rx: n,
		ry: r
	};
}
function X(e, t = q(e), n = U) {
	if (e.length < 2) return "";
	let { minX: r, minY: i } = t, a = [`M ${(e[0].x - r).toFixed(2)} ${(e[0].y - i).toFixed(2)}`];
	for (let t = 0; t < e.length - 1; t++) W(a, e[t].x - r, e[t].y - i, e[t + 1].x - r, e[t + 1].y - i, n, 0);
	return W(a, e[e.length - 1].x - r, e[e.length - 1].y - i, e[0].x - r, e[0].y - i, n, 0), a.push("Z"), a.join(" ");
}
var Z = class {
	user;
	onEvent;
	onCommentPlace;
	get userId() {
		return this.user.id;
	}
	_pages;
	_dirtyPages;
	_jsonCache;
	_jsonStrCache;
	currentTool = "select";
	strokeColor = "#e74c3c";
	strokeWidth = 3;
	mode = "edit";
	fillColor = "#4a90e2";
	fillOpacity = 0;
	dashArray = [];
	lineStyle = "solid";
	constructor({ user: e, onEvent: t, onCommentPlace: n }) {
		this.user = e, this.onEvent = t, this.onCommentPlace = n ?? (() => {}), this._pages = [], this._dirtyPages = /* @__PURE__ */ new Set(), this._jsonCache = /* @__PURE__ */ new Map(), this._jsonStrCache = /* @__PURE__ */ new Map();
	}
	createCanvas(e, n, r, i, a) {
		let o = Math.round(n * a), s = Math.round(r * a), c = new t(e, {
			width: o,
			height: s,
			selection: !0,
			preserveObjectStacking: !0
		});
		c.wrapperEl.style.cssText = "position:absolute;top:0;left:0;", c.setZoom(a);
		let l = {
			fc: c,
			baseW: n,
			baseH: r,
			poly: {
				active: !1,
				points: [],
				helpers: [],
				rubberband: null
			},
			draw: {
				active: !1,
				start: null,
				shape: null
			},
			erase: { active: !1 }
		};
		return this._pages[i] = l, this._bindOutsideCommit(), this._setupEvents(l, i), this._applyToolTo(c), c;
	}
	resize(e, t) {
		let n = this._pages[e];
		n && (n.fc.setZoom(t), n.fc.setDimensions({
			width: Math.round(n.baseW * t),
			height: Math.round(n.baseH * t)
		}));
	}
	_outsidePointerHandler = null;
	_bindOutsideCommit() {
		this._outsidePointerHandler || (this._outsidePointerHandler = (e) => {
			let t = e.target;
			this._pages.forEach((e) => {
				if (!e || t && e.fc.wrapperEl.contains(t)) return;
				let n = !1;
				e.fc.getObjects().forEach((e) => {
					e instanceof a && e.isEditing && (e.exitEditing(), n = !0);
				}), n && e.fc.renderAll();
			});
		}, document.addEventListener("pointerdown", this._outsidePointerHandler, !0));
	}
	destroy() {
		this._outsidePointerHandler &&= (document.removeEventListener("pointerdown", this._outsidePointerHandler, !0), null), this._pages.forEach((e) => {
			e && (e._keyHandler && document.removeEventListener("keydown", e._keyHandler), e.fc.dispose());
		}), this._pages = [], this._dirtyPages = /* @__PURE__ */ new Set(), this._jsonCache = /* @__PURE__ */ new Map(), this._jsonStrCache = /* @__PURE__ */ new Map();
	}
	setTool(e) {
		this.commitTextEdits(), this.currentTool = e, this._pages.forEach((e) => {
			e && (this._cancelPolygon(e), this._applyToolTo(e.fc));
		});
	}
	setMode(e) {
		this.commitTextEdits(), this.mode = e, this._pages.forEach((e) => {
			e && (this._cancelPolygon(e), this._applyModeTo(e.fc));
		});
	}
	eraseAll() {
		if (this.mode === "view") return;
		let e = 0;
		this._pages.forEach((t, n) => {
			if (!t) return;
			this._cancelPolygon(t);
			let r = t.fc.getObjects().filter((e) => !e._helper);
			r.length && (t.fc.remove(...r), t.fc.discardActiveObject(), t.fc.renderAll(), this._markDirty(n), e += r.length);
		}), e !== 0 && this.onEvent({
			id: f(),
			description: `Erased all ${e} annotations`,
			action: "removed",
			tool: "erase-all",
			userId: this.user.id,
			userName: this.user.displayName,
			timestamp: Date.now()
		});
	}
	commitTextEdits() {
		this._pages.forEach((e) => {
			if (!e) return;
			let t = !1;
			e.fc.getObjects().forEach((e) => {
				e instanceof a && e.isEditing && (e.exitEditing(), t = !0);
			}), t && e.fc.renderAll();
		});
	}
	setColor(e) {
		this.strokeColor = e, this._pages.forEach((t) => {
			t && t.fc.isDrawingMode && t.fc.freeDrawingBrush && (t.fc.freeDrawingBrush.color = e);
		});
	}
	setStrokeWidth(e) {
		this.strokeWidth = e, this._pages.forEach((t) => {
			t && t.fc.isDrawingMode && t.fc.freeDrawingBrush && (t.fc.freeDrawingBrush.width = e);
		});
	}
	setFillColor(e) {
		this.fillColor = e, this._applyFillToSelection();
	}
	setFillOpacity(e) {
		this.fillOpacity = Math.max(0, Math.min(1, Number.isFinite(e) ? e : 0)), this._applyFillToSelection();
	}
	setDashArray(e) {
		this.dashArray = Array.isArray(e) ? [...e] : [];
	}
	setLineStyle(e) {
		this.lineStyle = e;
	}
	_computeFill() {
		if (this.fillOpacity <= 0) return "transparent";
		let e = this.fillColor, t = parseInt(e.slice(1, 3), 16), n = parseInt(e.slice(3, 5), 16), r = parseInt(e.slice(5, 7), 16);
		return Number.isNaN(t) || Number.isNaN(n) || Number.isNaN(r) ? "transparent" : `rgba(${t},${n},${r},${this.fillOpacity})`;
	}
	_activeDash() {
		return this.dashArray.length > 0 ? [...this.dashArray] : null;
	}
	FILL_EXEMPT = /* @__PURE__ */ new Set([
		"line",
		"arrow",
		"freehand",
		"text",
		"image",
		"comment"
	]);
	_applyFillToSelection() {
		let e = this._computeFill();
		this._pages.forEach((t, n) => {
			if (!t) return;
			let r = t.fc.getActiveObject();
			!r || r._helper || this.FILL_EXEMPT.has(r.tool ?? "") || (r.set({ fill: e }), t.fc.renderAll(), this._markDirty(n), this._fireEvent("modified", r.tool ?? "select", r, n));
		});
	}
	insertImage(e, t) {
		this._insertImage(e, t);
	}
	insertImageAt(e, t, n, r) {
		this._insertImage(e, t, n, r);
	}
	_insertImage(e, t, n, r) {
		let i = this._pages[t];
		if (i) {
			if (typeof e == "string") this._placeImage(e, i, t, n, r);
			else {
				let a = new FileReader();
				a.onload = (e) => {
					this._placeImage(e.target?.result, i, t, n, r);
				}, a.onerror = () => console.error("Failed to read image file"), a.readAsDataURL(e);
			}
		}
	}
	async _placeImage(e, t, n, r, a) {
		try {
			let o = await i.fromURL(e), s = t.baseW * .4;
			(o.width ?? 0) > s && o.scale(s / (o.width ?? 1));
			let c = o.getScaledWidth(), l = o.getScaledHeight();
			o.set({
				left: r === void 0 ? (t.baseW - c) / 2 : r - c / 2,
				top: a === void 0 ? (t.baseH - l) / 2 : a - l / 2
			}), this._attachMeta(o, "image", n), o.selectable = this.mode === "edit" && this.currentTool === "select", o.evented = this.mode === "edit" && (this.currentTool === "select" || this.currentTool === "eraser"), t.fc.add(o), t.fc.setActiveObject(o), t.fc.renderAll(), this._fireEvent("added", "image", o, n, `Inserted image on page ${n + 1}`);
		} catch (e) {
			console.error("Failed to load image:", e);
		}
	}
	_getPageJSON(e, t) {
		if (!this._dirtyPages.has(e) && this._jsonCache.has(e)) return this._jsonCache.get(e);
		let n = t.fc.toObject(B);
		return this._jsonCache.set(e, n), this._jsonStrCache.delete(e), this._dirtyPages.delete(e), n;
	}
	_getPageJSONString(e, t) {
		let n = this._getPageJSON(e, t), r = this._jsonStrCache.get(e);
		return r === void 0 && (r = JSON.stringify(n), this._jsonStrCache.set(e, r)), r;
	}
	toJSON() {
		return this._pages.map((e, t) => e ? {
			pageIndex: t,
			canvasJSON: this._getPageJSON(t, e)
		} : {
			pageIndex: t,
			canvasJSON: null
		});
	}
	toJSONWithStrings() {
		return this._pages.map((e, t) => {
			if (!e) return {
				pageIndex: t,
				canvasJSON: null
			};
			let n = this._getPageJSONString(t, e);
			return {
				pageIndex: t,
				canvasJSON: this._jsonCache.get(t) ?? null,
				canvasJSONString: n
			};
		});
	}
	getPageSnapshots() {
		let e = [];
		for (let t = 0; t < this._pages.length; t++) {
			let n = this._pages[t];
			n && e.push({
				pageIndex: t,
				jsonStr: this._getPageJSONString(t, n)
			});
		}
		return e;
	}
	async _loadPageJSON(e, t, n, r) {
		await e.fc.loadFromJSON(n, (e, t) => {
			t && B.forEach((n) => {
				e[n] !== void 0 && (t[n] = e[n]);
			});
		}), this._syncObjectInteractivity(e.fc), e.fc.renderAll(), this._jsonCache.set(t, n), r === void 0 ? this._jsonStrCache.delete(t) : this._jsonStrCache.set(t, r), this._dirtyPages.delete(t);
	}
	_clearOmittedPages(e) {
		for (let t = 0; t < this._pages.length; t++) {
			if (e.has(t)) continue;
			let n = this._pages[t];
			n && (n.fc.getObjects().length > 0 && (n.fc.clear(), n.fc.renderAll()), this._dirtyPages.delete(t), this._jsonCache.delete(t), this._jsonStrCache.delete(t));
		}
	}
	async loadFromSnapshots(e) {
		let t = /* @__PURE__ */ new Set(), n = e.map(async ({ pageIndex: e, jsonStr: n }) => {
			t.add(e);
			let r = this._pages[e];
			if (!r || !this._dirtyPages.has(e) && this._jsonStrCache.get(e) === n) return;
			let i = JSON.parse(n);
			await this._loadPageJSON(r, e, i, n);
		});
		await Promise.all(n), this._clearOmittedPages(t);
	}
	async loadFromData(e) {
		let t = /* @__PURE__ */ new Set(), n = e.map(async ({ pageIndex: e, canvasJSON: n }) => {
			if (!n) return;
			t.add(e);
			let r = this._pages[e];
			r && (!this._dirtyPages.has(e) && r.fc.getObjects().length === 0 && n.objects.length === 0 ? (this._jsonCache.set(e, n), this._jsonStrCache.delete(e)) : await this._loadPageJSON(r, e, n));
		});
		await Promise.all(n), this._clearOmittedPages(t);
	}
	_syncObjectInteractivity(e) {
		let t = this.mode === "edit", n = t && this.currentTool === "select", r = t && (this.currentTool === "select" || this.currentTool === "eraser");
		e.getObjects().forEach((e) => {
			e._helper || (e.selectable = n, e.evented = r);
		});
	}
	_applyToolTo(e) {
		if (this.mode === "view") {
			this._applyModeTo(e);
			return;
		}
		let t = this.currentTool, n = [
			"rectangle",
			"circle",
			"line",
			"arrow",
			"polygon"
		].includes(t);
		e.isDrawingMode = t === "freehand", e.selection = t === "select", t === "freehand" ? (e.freeDrawingBrush = new c(e), e.freeDrawingBrush.color = this.strokeColor, e.freeDrawingBrush.width = this.strokeWidth, e.defaultCursor = "crosshair", e.hoverCursor = "crosshair") : n || t === "text" || t === "comment" ? (e.defaultCursor = "crosshair", e.hoverCursor = "crosshair") : t === "eraser" ? (e.defaultCursor = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23fff' stroke-width='2'%3E%3Cpath d='M20 20H7L3 16l10-10 7 7-3.5 3.5'/%3E%3Cpath d='M6 11l7 7'/%3E%3C/svg%3E\") 4 20, crosshair", e.hoverCursor = "crosshair") : (e.defaultCursor = "default", e.hoverCursor = "move"), this._syncObjectInteractivity(e), e.renderAll();
	}
	_applyModeTo(e) {
		e.isDrawingMode = !1, e.selection = !1, this._syncObjectInteractivity(e), e.renderAll();
	}
	_setupEvents(e, t) {
		let { fc: n, poly: r, draw: i, erase: a } = e;
		n.on("path:created", (e) => {
			let n = e.path;
			if (!n) return;
			let r = this._activeDash();
			r && n.set({ strokeDashArray: r }), this._attachMeta(n, "freehand", t), n.selectable = this.currentTool === "select", n.evented = !0, this._fireEvent("added", "freehand", n, t);
		}), n.on("mouse:down", (r) => {
			if (this.mode === "view") return;
			let o = r.scenePoint;
			switch (this.currentTool) {
				case "eraser":
					a.active = !0, this._eraseAt(n, r.e, t);
					break;
				case "rectangle":
				case "circle":
				case "line":
				case "arrow":
					i.active = !0, i.start = {
						x: o.x,
						y: o.y
					}, i.shape = this._makeShapePreview(this.currentTool, i.start), i.shape && n.add(i.shape);
					break;
				case "polygon":
					this._polygonClick(e, t, {
						x: o.x,
						y: o.y
					}, r.e);
					break;
				case "text":
					if (r.target?.type === "i-text") break;
					this._placeText(n, {
						x: o.x,
						y: o.y
					}, t);
					break;
				case "comment":
					if (r.target) break;
					this.onCommentPlace(t, o.x, o.y, r.e);
			}
		}), n.on("mouse:move", (e) => {
			if (this.mode === "view") return;
			if (this.currentTool === "eraser" && a.active) {
				this._eraseAt(n, e.e, t);
				return;
			}
			if (!i.active || !i.shape) {
				if (this.currentTool === "polygon" && r.active && r.rubberband) {
					let t = e.scenePoint;
					r.rubberband.set({
						x2: t.x,
						y2: t.y
					}), n.requestRenderAll();
				}
				return;
			}
			let o = e.scenePoint;
			i.start && this._updateShapePreview(i.shape, this.currentTool, i.start, {
				x: o.x,
				y: o.y
			}), n.requestRenderAll();
		}), n.on("mouse:up", (e) => {
			if (this.mode === "view" || (a.active = !1, !i.active)) return;
			i.active = !1;
			let r = e.scenePoint;
			i.shape &&= (n.remove(i.shape), null);
			let o = this.currentTool, s = i.start;
			if (i.start = null, ![
				"rectangle",
				"circle",
				"line",
				"arrow"
			].includes(o) || !s) return;
			let c = this._makeFinalShape(o, s, {
				x: r.x,
				y: r.y
			});
			c && this._isValidShape(c, o) && (this._attachMeta(c, o, t), c.selectable = o === "select", c.evented = !0, n.add(c), n.renderAll(), this._fireEvent("added", o, c, t));
		}), n.on("object:modified", (e) => {
			let n = e.target;
			n && !n._helper && (this._markDirty(t), n._skipModified ? n._skipModified = !1 : this._fireEvent("modified", n.tool ?? "select", n, t));
		});
		let o = (i) => {
			i.key === "Escape" && this.currentTool === "polygon" && this._cancelPolygon(e), i.key === "Enter" && this.currentTool === "polygon" && r.points.length >= 3 && this._finalizePolygon(e, n, t);
		};
		document.addEventListener("keydown", o), e._keyHandler = o;
	}
	_eraseAt(e, t, n) {
		let r = e.findTarget(t)?.target;
		if (!r || r._helper) return;
		let i = {
			id: r.objectId ?? f(),
			description: `Erased ${r.tool ?? "annotation"} on page ${n + 1}`,
			action: "removed",
			tool: "eraser",
			userId: this.user.id,
			userName: this.user.displayName,
			timestamp: Date.now(),
			pageIndex: n
		};
		r.objectId !== void 0 && (i.objectId = r.objectId), e.discardActiveObject(), e.remove(r), e.renderAll(), this._markDirty(n), this.onEvent(i);
	}
	_makeShapePreview(e, t) {
		let n = {
			stroke: this.strokeColor,
			strokeWidth: this.strokeWidth,
			fill: this._computeFill(),
			strokeDashArray: this._activeDash(),
			objectCaching: !1,
			selectable: !1,
			evented: !1,
			strokeUniform: !0,
			_helper: !0
		};
		switch (e) {
			case "rectangle": return new d({
				...n,
				left: t.x,
				top: t.y,
				width: 0,
				height: 0,
				originX: "left",
				originY: "top"
			});
			case "circle": return new r({
				...n,
				left: t.x,
				top: t.y,
				rx: 0,
				ry: 0,
				originX: "left",
				originY: "top"
			});
			case "line":
			case "arrow": return new o([
				t.x,
				t.y,
				t.x,
				t.y
			], {
				...n,
				fill: null
			});
			default: return null;
		}
	}
	_updateShapePreview(e, t, n, r) {
		t === "rectangle" ? e.set({
			...J(n, r),
			originX: "left",
			originY: "top"
		}) : t === "circle" ? e.set(Y(n, r)) : (t === "line" || t === "arrow") && e.set({
			x2: r.x,
			y2: r.y
		});
	}
	_makeFinalShape(e, t, n) {
		let i = this._computeFill(), a = this._activeDash(), c = {
			stroke: this.strokeColor,
			strokeWidth: this.strokeWidth,
			fill: i,
			strokeDashArray: a,
			selectable: !1,
			evented: !1,
			strokeUniform: !0
		};
		if (this.lineStyle === "arc" && (e === "rectangle" || e === "line")) {
			let r = Math.min(t.x, n.x), i = Math.min(t.y, n.y), a = Math.abs(n.x - t.x), o = Math.abs(n.y - t.y), u = r + a / 2, d = i + o / 2, f = e === "rectangle" ? G(a, o) : K(n.x - t.x, n.y - t.y);
			if (!f) return null;
			let p = new s(f, {
				...c,
				strokeLineCap: "round",
				strokeLineJoin: "round"
			});
			return p.setPositionByOrigin(new l(u, d), "center", "center"), p.setCoords(), p;
		}
		switch (e) {
			case "rectangle": return new d({
				...c,
				...J(t, n),
				originX: "left",
				originY: "top"
			});
			case "circle": return new r({
				...c,
				...Y(t, n),
				originX: "left",
				originY: "top"
			});
			case "line": return new o([
				t.x,
				t.y,
				n.x,
				n.y
			], {
				...c,
				fill: null,
				strokeLineCap: "round"
			});
			case "arrow": return this._makeArrow(t, n);
			default: return null;
		}
	}
	_makeArrow(e, t) {
		let n = t.x - e.x, r = t.y - e.y, i = Math.hypot(n, r);
		if (i < V) return null;
		let a = n / i, o = r / i, c = -o, l = a, u = Math.max(H, this.strokeWidth * 4), d = t.x - a * u * .7, f = t.y - o * u * .7, p = t.x - a * u, m = t.y - o * u, h = p + c * u * .4, g = m + l * u * .4, _ = p - c * u * .4, v = m - l * u * .4, y = `M ${e.x} ${e.y} L ${d} ${f} M ${h} ${g} L ${t.x} ${t.y} L ${_} ${v}`;
		return new s(y, {
			stroke: this.strokeColor,
			strokeWidth: this.strokeWidth,
			fill: "transparent",
			strokeDashArray: this._activeDash(),
			strokeLineCap: "round",
			strokeLineJoin: "round",
			strokeUniform: !0,
			selectable: !1,
			evented: !1
		});
	}
	_isValidShape(e, t) {
		if (!e) return !1;
		if (t === "rectangle") return (e.width ?? 0) > V || (e.height ?? 0) > V;
		if (t === "circle") {
			let t = e;
			return (t.rx ?? 0) > V || (t.ry ?? 0) > V;
		}
		if (t === "line") {
			let t = e, n = (t.x2 ?? 0) - (t.x1 ?? 0), r = (t.y2 ?? 0) - (t.y1 ?? 0);
			return Math.hypot(n, r) > V;
		}
		return !0;
	}
	_polygonClick(e, t, r, i) {
		let { fc: a, poly: s } = e, c = a.getZoom();
		if (s.active && s.points.length >= 3) {
			let n = s.points[0];
			if (Math.hypot(r.x - n.x, r.y - n.y) * c < 18) {
				this._finalizePolygon(e, a, t);
				return;
			}
		}
		s.active = !0, s.points.push({
			x: r.x,
			y: r.y
		});
		let l = 4 / c, u = new n({
			left: r.x - l,
			top: r.y - l,
			radius: l,
			fill: this.strokeColor,
			stroke: "#fff",
			strokeWidth: 1 / c,
			selectable: !1,
			evented: !1
		});
		if (u._helper = !0, a.add(u), s.helpers.push(u), s.points.length > 1) {
			let e = s.points[s.points.length - 2], t = new o([
				e.x,
				e.y,
				r.x,
				r.y
			], {
				stroke: this.strokeColor,
				strokeWidth: this.strokeWidth,
				selectable: !1,
				evented: !1,
				strokeLineCap: "round"
			});
			t._helper = !0, a.add(t), s.helpers.push(t);
		}
		s.rubberband ? s.rubberband.set({
			x1: r.x,
			y1: r.y,
			x2: r.x,
			y2: r.y
		}) : (s.rubberband = new o([
			r.x,
			r.y,
			r.x,
			r.y
		], {
			stroke: this.strokeColor,
			strokeWidth: this.strokeWidth,
			strokeDashArray: [6 / c, 4 / c],
			selectable: !1,
			evented: !1
		}), s.rubberband._helper = !0, a.add(s.rubberband)), a.renderAll(), s.points.length === 3 && this._hintPolygonClose(a, s.points[0], c, e);
	}
	_hintPolygonClose(e, t, r, i) {
		let a = 10 / r, o = new n({
			left: t.x - a,
			top: t.y - a,
			radius: a,
			fill: "transparent",
			stroke: this.strokeColor,
			strokeWidth: 1.5 / r,
			strokeDashArray: [3 / r, 3 / r],
			selectable: !1,
			evented: !1
		});
		o._helper = !0, e.add(o), i.poly.helpers.push(o), e.renderAll();
	}
	_finalizePolygon(e, t, n) {
		let { poly: r } = e;
		if (r.points.length < 3) {
			this._cancelPolygon(e);
			return;
		}
		r.helpers.forEach((e) => t.remove(e)), r.rubberband && t.remove(r.rubberband);
		let i = this._computeFill(), a = this._activeDash(), o;
		if (this.lineStyle === "arc") {
			let e = q(r.points), t = (e.minX + e.maxX) / 2, n = (e.minY + e.maxY) / 2, c = X(r.points, e), u = new s(c, {
				stroke: this.strokeColor,
				strokeWidth: this.strokeWidth,
				fill: i,
				strokeDashArray: a,
				strokeLineCap: "round",
				strokeLineJoin: "round",
				strokeUniform: !0,
				selectable: !1,
				evented: !1
			});
			u.setPositionByOrigin(new l(t, n), "center", "center"), u.setCoords(), o = u;
		} else o = new u(r.points, {
			stroke: this.strokeColor,
			strokeWidth: this.strokeWidth,
			fill: i,
			strokeDashArray: a,
			strokeUniform: !0,
			selectable: !1,
			evented: !1,
			objectCaching: !1,
			strokeLineJoin: "round"
		});
		this._attachMeta(o, "polygon", n), o.selectable = this.currentTool === "select", t.add(o), t.renderAll(), this._fireEvent("added", "polygon", o, n), r.active = !1, r.points = [], r.helpers = [], r.rubberband = null;
	}
	_cancelPolygon(e) {
		let { fc: t, poly: n } = e;
		n.helpers.forEach((e) => t.remove(e)), n.rubberband && t.remove(n.rubberband), n.active = !1, n.points = [], n.helpers = [], n.rubberband = null, t.renderAll();
	}
	_placeText(e, t, n) {
		let r = new a("", {
			left: t.x,
			top: t.y,
			fontFamily: "Inter, -apple-system, sans-serif",
			fontSize: 18,
			fill: this.strokeColor,
			selectable: !0,
			evented: !0,
			editable: !0,
			cursorColor: this.strokeColor,
			padding: 4
		}), i = !1;
		r.on("editing:exited", () => {
			i || (i = !0, !r.text || !r.text.trim() ? (e.remove(r), e.renderAll()) : (this._attachMeta(r, "text", n), r._skipModified = !0, this._fireEvent("added", "text", r, n)));
		}), e.add(r), e.setActiveObject(r), r.enterEditing();
	}
	_attachMeta(e, t, n) {
		e.objectId = f(), e.createdBy = this.user.id, e.timestamp = Date.now(), e.actionType = "draw", e.tool = t, e.pageIndex = n, this._markDirty(n);
	}
	_markDirty(e) {
		this._dirtyPages.add(e), this._jsonStrCache.delete(e);
	}
	_fireEvent(e, t, n, r, i) {
		let a = {
			id: n.objectId ?? f(),
			description: i ?? `${e === "added" ? "Drew" : "Removed"} ${t} on page ${r + 1}`,
			action: e,
			tool: t,
			userId: this.user.id,
			userName: this.user.displayName,
			timestamp: n.timestamp ?? Date.now(),
			pageIndex: r
		};
		n.objectId !== void 0 && (a.objectId = n.objectId), t === "text" && n.text && (a.text = n.text, a.description = `Added text "${n.text}" on page ${r + 1}`), this.onEvent(a);
	}
}, ee = {
	freehand: "Freehand",
	rectangle: "Rectangle",
	circle: "Ellipse",
	line: "Line",
	arrow: "Arrow",
	polygon: "Polygon",
	text: "Text",
	comment: "Comment",
	image: "Image",
	eraser: "Eraser",
	"erase-all": "Erase All"
}, Q = class {
	_container;
	_events = [];
	constructor(e) {
		this._container = document.getElementById(e);
	}
	addEvent(e) {
		this._events.push(e), this._removeEmptyPlaceholder(), this._prependEntry(e);
	}
	clear() {
		this._events = [], this._container && (this._container.innerHTML = "<div class=\"log-empty\">No activity yet</div>");
	}
	repopulate(e) {
		if (!e || e.length === 0) {
			this.clear();
			return;
		}
		if (this._events = [...e], !this._container) return;
		let t = document.createDocumentFragment();
		for (let n = e.length - 1; n >= 0; n--) t.appendChild(this._createEntryElement(e[n]));
		this._container.replaceChildren(t);
	}
	getEvents() {
		return [...this._events];
	}
	_removeEmptyPlaceholder() {
		this._container?.querySelector(".log-empty")?.remove();
	}
	_prependEntry(e) {
		this._container && this._container.prepend(this._createEntryElement(e));
	}
	_createEntryElement(e) {
		let t = document.createElement("div");
		t.className = `log-entry action-${e.action}`, t.dataset.objectId = e.objectId ?? "";
		let n = e.userName && e.userName.trim() ? e.userName : e.userId ? e.userId.slice(0, 8) + "…" : "????????", r = e.pageIndex === void 0 ? "" : `Page ${e.pageIndex + 1}`, i = e.action === "added" ? "＋" : "−", a = e.tool === "eraser" || e.tool === "erase-all" ? "erased" : e.action;
		return t.innerHTML = `
      <div class="log-entry-header">
        <span class="log-badge ${e.action}">${i} ${a}</span>
        <span class="log-time">${g(e.timestamp)}</span>
      </div>
      <div class="log-detail">
        <span class="log-tool-name">${ee[e.tool] ?? e.tool ?? "Object"}</span>
        <span class="log-page">${r}</span>
      </div>
      ${e.text ? `<div class="log-text" style="margin:2px 0;font-style:italic;word-break:break-word;">“${h(e.text)}”</div>` : ""}
      <div class="log-user" title="User ID: ${h(e.userId ?? "")}">${h(n)}</div>
    `, t;
	}
}, $ = class {
	_user;
	_pagesContainerId;
	_pagesContainer = null;
	_comments;
	_pinEls;
	_counter;
	_scale;
	_activeId;
	_pendingPlacement;
	_panel;
	_popup;
	_unbindFns = [];
	constructor({ user: e, pagesContainerId: t, threadPanelId: n, newPopupId: r }) {
		this._user = e, this._pagesContainerId = t, this._pagesContainer = document.getElementById(t), this._comments = /* @__PURE__ */ new Map(), this._pinEls = /* @__PURE__ */ new Map(), this._counter = 0, this._scale = 1, this._activeId = null, this._pendingPlacement = null, this._panel = document.getElementById(n), this._popup = document.getElementById(r), this._bindPanelEvents(), this._bindPopupEvents();
	}
	startPlacement(e, t, n, r) {
		this._closeThreadSilent(), this._pendingPlacement = {
			pageIndex: e,
			baseX: t,
			baseY: n
		}, this._showPopup(r.clientX, r.clientY);
	}
	repositionAll(e) {
		this._scale = e, this._comments.forEach((e, t) => {
			let n = this._pinEls.get(t);
			n && this._positionPin(n, e);
		}), this._activeId && this._repositionOpenPanel();
	}
	setInteractive(e) {
		this._pinEls.forEach((t) => {
			t.style.pointerEvents = e ? "all" : "none";
		});
	}
	openThread(e) {
		let t = this._comments.get(e);
		t && (this._activeId && this._activeId !== e && this._pinEls.get(this._activeId)?.classList.remove("active"), this._activeId = e, this._pinEls.get(e)?.classList.add("active"), this._renderThread(t), this._panel && (this._panel.style.display = "flex"), this._repositionOpenPanel());
	}
	closeThread() {
		this._closeThreadSilent();
	}
	rebuildPins(e) {
		this._scale = e, this._pinEls.forEach((e) => e.remove()), this._pinEls.clear(), this._comments.forEach((e) => this._createPin(e));
	}
	clearAll() {
		this._pinEls.forEach((e) => e.remove()), this._pinEls.clear(), this._comments.clear(), this._counter = 0, this._activeId = null, this._closeThreadSilent(), this._hidePopup();
	}
	destroy() {
		for (let e of this._unbindFns) e();
		this._unbindFns = [], this.clearAll(), this._pagesContainer = null;
	}
	_listen(e, t, n) {
		e && (e.addEventListener(t, n), this._unbindFns.push(() => e.removeEventListener(t, n)));
	}
	toJSON() {
		return {
			counter: this._counter,
			comments: Array.from(this._comments.values())
		};
	}
	fromJSON(e, t) {
		this.clearAll(), this._scale = t, this._counter = e.counter ?? 0, (e.comments ?? []).forEach((e) => {
			this._comments.set(e.id ?? "", e), this._createPin(e);
		});
	}
	_closeThreadSilent() {
		this._activeId && this._pinEls.get(this._activeId)?.classList.remove("active"), this._activeId = null, this._panel && (this._panel.style.display = "none");
	}
	_createPin(e) {
		let t = this._getPageLayersEl(e.pageIndex);
		if (!t) return;
		let n = document.createElement("div");
		n.className = "comment-pin", n.dataset.commentId = e.id ?? "", n.title = `#${e.number} — ${e.messages[0]?.text?.slice(0, 60) ?? ""}`, n.innerHTML = `
      <div class="comment-pin-badge">${e.number}</div>
      <div class="comment-pin-tip"></div>
    `, n.addEventListener("click", (t) => {
			t.stopPropagation(), this._activeId === e.id ? this._closeThreadSilent() : this.openThread(e.id ?? "");
		}), t.appendChild(n), this._pinEls.set(e.id ?? "", n), this._positionPin(n, e);
	}
	_positionPin(e, t) {
		e.style.left = Math.round(t.baseX * this._scale) + "px", e.style.top = Math.round(t.baseY * this._scale) + "px";
	}
	_getPageLayersEl(e) {
		return (!this._pagesContainer || !this._pagesContainer.isConnected) && (this._pagesContainer = document.getElementById(this._pagesContainerId)), this._pagesContainer?.querySelector(`[data-page-index="${e}"] .page-layers`) ?? null;
	}
	_renderThread(e) {
		if (!this._panel) return;
		let t = this._panel.querySelector(".ctp-pin-num"), n = this._panel.querySelector(".ctp-messages");
		t && (t.textContent = `#${e.number}`), n && (n.innerHTML = e.messages.map((e) => `
      <div class="ctp-message">
        <div class="ctp-msg-header">
          <span class="ctp-msg-user" title="${h(e.userId ?? "")}">${h(this._renderUser(e.userId, e.userName))}</span>
          <span class="ctp-msg-time">${g(e.timestamp)}</span>
        </div>
        <div class="ctp-msg-text">${h(e.text ?? "")}</div>
      </div>
    `).join(""), n.scrollTop = n.scrollHeight);
	}
	_repositionOpenPanel() {
		if (!this._activeId) return;
		let e = this._comments.get(this._activeId);
		if (!e) return;
		let { x: t, y: n } = this._pinTipClientPos(e.pageIndex, e.baseX, e.baseY);
		this._panel && this._positionFloating(this._panel, t, n, 308, 400);
	}
	_pinTipClientPos(e, t, n) {
		let r = this._getPageLayersEl(e);
		if (!r) return {
			x: 0,
			y: 0
		};
		let i = r.getBoundingClientRect();
		return {
			x: i.left + Math.round(t * this._scale),
			y: i.top + Math.round(n * this._scale)
		};
	}
	_clampFloating(e, t, n, r, i, a) {
		t + r > window.innerWidth - 12 && (t = a), n + i > window.innerHeight - 12 && (n = window.innerHeight - i - 12), n < 12 && (n = 12), t < 12 && (t = 12), e.style.left = Math.round(t) + "px", e.style.top = Math.round(n) + "px";
	}
	_positionFloating(e, t, n, r, i) {
		this._clampFloating(e, t + 13 + 10, n - i / 2 - 13, r, i, t - 13 - 10 - r);
	}
	_bindPanelEvents() {
		if (!this._panel) return;
		this._listen(this._panel.querySelector(".ctp-close"), "click", (e) => {
			e.stopPropagation(), this._closeThreadSilent();
		});
		let e = this._panel.querySelector(".ctp-reply-input"), t = this._panel.querySelector(".ctp-reply-btn"), n = () => {
			let t = e?.value?.trim();
			if (!t || !this._activeId) return;
			let n = this._comments.get(this._activeId);
			if (!n) return;
			n.messages.push({
				id: f(),
				userId: this._user.id,
				userName: this._user.displayName,
				text: t,
				timestamp: Date.now()
			}), e && (e.value = ""), this._renderThread(n);
			let r = this._pinEls.get(this._activeId);
			r && (r.title = `#${n.number} — ${n.messages[0]?.text?.slice(0, 60) ?? ""}`);
		};
		this._listen(t, "click", (e) => {
			e.stopPropagation(), n();
		}), this._listen(e, "keydown", (e) => {
			let t = e;
			t.key === "Enter" && !t.shiftKey && (t.preventDefault(), n());
		}), this._listen(this._panel, "click", (e) => e.stopPropagation());
	}
	_showPopup(e, t) {
		if (!this._popup) return;
		this._clampFloating(this._popup, e + 14, t - 70, 288, 140, e - 288 - 14), this._popup.style.display = "flex";
		let n = this._popup.querySelector("textarea");
		n && (n.value = "", n.focus());
	}
	_hidePopup() {
		this._popup && (this._popup.style.display = "none"), this._pendingPlacement = null;
	}
	_bindPopupEvents() {
		if (!this._popup) return;
		let e = this._popup.querySelector("textarea"), t = this._popup.querySelector("#btn-post-comment"), n = this._popup.querySelector("#btn-cancel-comment"), r = () => {
			let t = e?.value?.trim();
			!t || !this._pendingPlacement ? this._hidePopup() : this._submitComment(t);
		};
		this._listen(t, "click", (e) => {
			e.stopPropagation(), r();
		}), this._listen(n, "click", (e) => {
			e.stopPropagation(), this._hidePopup();
		}), this._listen(e, "keydown", (e) => {
			let t = e;
			t.key === "Enter" && !t.shiftKey && (t.preventDefault(), r()), t.key === "Escape" && this._hidePopup();
		}), this._listen(this._popup, "click", (e) => e.stopPropagation());
	}
	_submitComment(e) {
		if (!this._pendingPlacement) return;
		let { pageIndex: t, baseX: n, baseY: r } = this._pendingPlacement;
		this._counter++;
		let i = {
			id: f(),
			pageIndex: t,
			baseX: n,
			baseY: r,
			number: this._counter,
			resolved: !1,
			messages: [{
				id: f(),
				userId: this._user.id,
				userName: this._user.displayName,
				text: e,
				timestamp: Date.now()
			}]
		};
		this._comments.set(i.id ?? "", i), this._createPin(i), this._hidePopup(), this.openThread(i.id ?? "");
	}
	_shortId(e) {
		return e ? e.slice(0, 8) + "…" : "?";
	}
	_renderUser(e, t) {
		return t && t.trim() ? t : this._shortId(e);
	}
}, te = 3, ne = class e {
	user;
	userId;
	_opts;
	_renderer = null;
	_docType = null;
	_docLabel = "";
	_baseDims = [];
	_currentScale = 1;
	_blobURL = null;
	_mode = "edit";
	_activePageIndex = 0;
	_wheelHandler = null;
	_scaleResolver = null;
	_resizeObserver = null;
	_resizeDebounced = null;
	_zoomRenderDebounced = null;
	_pageEls = [];
	_loadSeq = 0;
	_log;
	_canvas;
	_comments;
	_historyStack = [];
	_historyIndex = -1;
	_suppressHistory = !1;
	static HISTORY_MAX = 50;
	constructor(e = {}) {
		this._opts = {
			viewerPanelId: "viewer-panel",
			pagesContainerId: "pages-container",
			logContainerId: "log-entries",
			emptyStateId: "empty-state",
			loadingId: "loading-overlay",
			viewportId: "document-viewport",
			threadPanelId: "comment-thread-panel",
			newCommentPopupId: "new-comment-popup",
			displayScale: 1.5,
			...e
		}, this.user = this._resolveUser(e), this.userId = this.user.id, this._log = new Q(this._opts.logContainerId), this._canvas = new Z({
			user: this.user,
			onEvent: (e) => {
				this._log.addEvent(e), (e.action === "added" || e.action === "removed" || e.action === "modified") && this._snapshot();
			},
			onCommentPlace: (e, t, n, r) => {
				this._comments.startPlacement(e, t, n, r);
			}
		}), this._comments = new $({
			user: this.user,
			pagesContainerId: this._opts.pagesContainerId,
			threadPanelId: this._opts.threadPanelId,
			newPopupId: this._opts.newCommentPopupId
		}), this._bindResize(), this._bindZoom();
	}
	_resolveUser(e) {
		if (e.user) return e.user;
		let t = e.userId || f();
		return {
			id: t,
			displayName: t.slice(0, 8)
		};
	}
	async loadFile(e) {
		let t = _(e.name) ?? _(e.type);
		if (!t) throw Error(`Unsupported file: ${e.name}`);
		this._blobURL && URL.revokeObjectURL(this._blobURL), this._blobURL = URL.createObjectURL(e), await this._load(this._blobURL, t, e.name);
	}
	async loadURL(e, t, n = e) {
		await this._load(e, t, n);
	}
	setMode(e) {
		this._mode = e, this._canvas.setMode(e);
		let t = e === "view" || this._canvas.currentTool === "comment";
		this._comments.setInteractive(t);
		let n = document.getElementById("toolbar-panel");
		n && n.classList.toggle("view-mode", e === "view");
	}
	getMode() {
		return this._mode;
	}
	setTool(e) {
		this._mode !== "view" && (this._canvas.setTool(e), this._comments.setInteractive(e === "comment"));
	}
	setColor(e) {
		this._canvas.setColor(e);
	}
	setStrokeWidth(e) {
		this._canvas.setStrokeWidth(e);
	}
	setFillColor(e) {
		this._canvas.setFillColor(e);
	}
	setFillOpacity(e) {
		this._canvas.setFillOpacity(e);
	}
	setDashArray(e) {
		this._canvas.setDashArray(e);
	}
	setLineStyle(e) {
		this._canvas.setLineStyle(e);
	}
	getColor() {
		return this._canvas.strokeColor;
	}
	getStrokeWidth() {
		return this._canvas.strokeWidth;
	}
	getFillColor() {
		return this._canvas.fillColor;
	}
	getFillOpacity() {
		return this._canvas.fillOpacity;
	}
	getDashArray() {
		return [...this._canvas.dashArray];
	}
	getLineStyle() {
		return this._canvas.lineStyle;
	}
	clearLog() {
		this._log.clear();
	}
	getScale() {
		return this._currentScale;
	}
	getPageSize(e = 0) {
		let t = this._baseDims[e];
		return t ? { ...t } : null;
	}
	async setScale(e) {
		!Number.isFinite(e) || e <= 0 || !this._baseDims.length || await this._resizePages(e);
	}
	setScaleResolver(e) {
		this._scaleResolver = e;
	}
	eraseAll() {
		this._mode !== "view" && this._canvas.eraseAll();
	}
	insertImage(e) {
		this._mode !== "view" && this._canvas.insertImage(e, this._activePageIndex);
	}
	insertImageAt(e, t, n, r) {
		this._mode !== "view" && (this._activePageIndex = t, this._canvas.insertImageAt(e, t, n, r));
	}
	save() {
		this._canvas.commitTextEdits();
		let e = this._canvas.toJSONWithStrings().map(({ pageIndex: e, canvasJSON: t, canvasJSONString: n }) => ({
			pageIndex: e,
			pageHPts: this._getPdfDims(e).heightPts,
			canvasJSON: t,
			...n === void 0 ? {} : { canvasJSONString: n }
		}));
		return N({
			docId: this._docLabel,
			pages: e,
			comments: this._comments.toJSON(),
			log: this._log.getEvents()
		});
	}
	async restore(e) {
		this._suppressHistory = !0;
		try {
			let t = P(e);
			await this._canvas.loadFromData(t.pages ?? []), this._log.repopulate(t.log ?? []), t.comments && this._comments.fromJSON(t.comments, this._currentScale);
		} finally {
			this._suppressHistory = !1;
		}
		this._emitChange();
	}
	canUndo() {
		return this._historyIndex > 0;
	}
	canRedo() {
		return this._historyIndex < this._historyStack.length - 1;
	}
	async undo() {
		this.canUndo() && (this._historyIndex--, await this._restoreSnapshot(this._historyStack[this._historyIndex]), this._emitChange());
	}
	async redo() {
		this.canRedo() && (this._historyIndex++, await this._restoreSnapshot(this._historyStack[this._historyIndex]), this._emitChange());
	}
	async _restoreSnapshot(e) {
		this._suppressHistory = !0;
		try {
			await this._canvas.loadFromSnapshots(e.pages);
			let t = this._log.getEvents();
			if ((t.length !== e.log.length || t.length !== 0 && t[t.length - 1] !== e.log[e.log.length - 1]) && this._log.repopulate(e.log), JSON.stringify(this._comments.toJSON()) !== e.commentsJsonStr) {
				let t = JSON.parse(e.commentsJsonStr);
				this._comments.fromJSON(t, this._currentScale);
			}
		} finally {
			this._suppressHistory = !1;
		}
	}
	_resetHistory() {
		this._historyStack = [], this._historyIndex = -1, this._snapshot();
	}
	_snapshot() {
		if (this._suppressHistory) return;
		let t;
		try {
			this._canvas.commitTextEdits(), t = {
				pages: this._canvas.getPageSnapshots(),
				commentsJsonStr: JSON.stringify(this._comments.toJSON()),
				log: this._log.getEvents()
			};
		} catch {
			return;
		}
		this._historyStack = this._historyStack.slice(0, this._historyIndex + 1), this._historyStack.push(t), this._historyStack.length > e.HISTORY_MAX && (this._historyStack = this._historyStack.slice(-e.HISTORY_MAX)), this._historyIndex = this._historyStack.length - 1, this._emitChange();
	}
	_emitChange() {
		let e = this._opts.onChange;
		if (e) try {
			e();
		} catch (e) {
			console.error("[DocumentAnnotator] onChange threw:", e);
		}
	}
	destroy() {
		this._loadSeq++, this._resizeDebounced?.cancel(), this._zoomRenderDebounced?.cancel(), this._resizeObserver?.disconnect(), this._resizeObserver = null, this._resizeDebounced = null, this._zoomRenderDebounced = null;
		let e = document.getElementById(this._opts.viewportId);
		e && this._wheelHandler && e.removeEventListener("wheel", this._wheelHandler), this._wheelHandler = null, this._canvas.destroy(), this._renderer && this._renderer.destroy(), this._blobURL && URL.revokeObjectURL(this._blobURL), this._comments.destroy(), this._pageEls = [];
	}
	async _load(e, t, n) {
		let r = ++this._loadSeq;
		this._resizeDebounced?.cancel(), this._zoomRenderDebounced?.cancel(), this._showLoading(!0);
		try {
			this._canvas.destroy(), this._renderer && this._renderer.destroy(), this._comments.clearAll(), this._baseDims = [], this._pageEls = [], this._docType = t, this._docLabel = n;
			let i = this._viewerWidth();
			if (t === "pdf") {
				let t = new R();
				this._renderer = t;
				let n = await t.load(e);
				if (this._loadSeq !== r) return;
				this._currentScale = t.getScale(i);
				for (let e = 0; e < n; e++) {
					let n = t.getBaseViewport(e);
					this._baseDims.push({
						width: n.width,
						height: n.height
					});
				}
			} else {
				let t = new z();
				this._renderer = t;
				let n = await t.load(e);
				if (this._loadSeq !== r) return;
				this._currentScale = t.getScale(i), this._baseDims.push({
					width: n.width,
					height: n.height
				});
			}
			if (await this._buildDOM(n, r), this._loadSeq !== r) return;
			this._resetHistory();
		} catch (e) {
			throw this._loadSeq === r && this._showLoading(!1), e;
		}
	}
	async _buildDOM(e, t) {
		let n = document.getElementById(this._opts.pagesContainerId);
		if (!n) return;
		n.innerHTML = "", this._pageEls = [];
		let r = this._docType === "pdf" && this._baseDims.length > 1, i = this._currentScale, a = [], o = document.createDocumentFragment();
		for (let e = 0; e < this._baseDims.length; e++) {
			let { width: t, height: n } = this._baseDims[e], s = Math.round(t * i), c = Math.round(n * i), { wrapper: l, layers: u, mediaEl: d, annotCanvas: f } = this._createPageWrapper(e, s, c, r);
			o.appendChild(l), this._pageEls.push({
				layers: u,
				mediaEl: d
			}), this._docType === "pdf" && d instanceof HTMLCanvasElement && a.push({
				pageIndex: e,
				canvasEl: d
			}), this._canvas.createCanvas(f, t, n, e, i), u.addEventListener("mousedown", () => {
				this._activePageIndex = e;
			}, !0);
		}
		if (n.appendChild(o), a.length > 0 && this._renderer instanceof R) {
			if (await this._renderer.renderPage(a[0].pageIndex, a[0].canvasEl, i), this._loadSeq !== t) return;
			this._showLoading(!1), this._showEmpty(!1), this._showViewport(!0), a.length > 1 && this._renderPdfPages(a.slice(1), i, t).catch(console.error);
		} else this._showLoading(!1), this._showEmpty(!1), this._showViewport(!0);
		this._canvas.setMode(this._mode), this._comments.repositionAll(i);
		let s = e.split(/[/\\]/).pop()?.replace(/\?.*$/, "") ?? e, c = document.getElementById("doc-title");
		c && (c.textContent = s);
		let l = document.getElementById("doc-meta");
		l && (l.textContent = this._docType === "pdf" ? `${this._baseDims.length} page${this._baseDims.length === 1 ? "" : "s"} · XFDF` : `${this._baseDims[0].width} × ${this._baseDims[0].height} px · XFDF`);
		let u = document.getElementById("btn-save");
		u && (u.disabled = !1);
	}
	_createPageWrapper(e, t, n, r) {
		let i = document.createElement("div");
		if (i.className = "page-wrapper", i.dataset.pageIndex = String(e), r) {
			let t = document.createElement("div");
			t.className = "page-number-label", t.textContent = `Page ${e + 1}`, i.appendChild(t);
		}
		let a = document.createElement("div");
		a.className = "page-layers", a.style.cssText = `width:${t}px;height:${n}px;overflow:visible;`;
		let o;
		if (this._docType === "pdf") {
			let e = document.createElement("canvas");
			e.className = "pdf-layer", a.appendChild(e), o = e;
		} else {
			let e = this._renderer, r = document.createElement("img");
			r.className = "image-layer", r.src = e.url ?? "", r.style.cssText = `width:${t}px;height:${n}px;`, r.draggable = !1, a.appendChild(r), o = r;
		}
		let s = document.createElement("canvas");
		return s.className = "annotation-layer", a.appendChild(s), i.appendChild(a), {
			wrapper: i,
			layers: a,
			mediaEl: o,
			annotCanvas: s
		};
	}
	_getPdfDims(e) {
		if (this._renderer && typeof this._renderer.getPdfDims == "function") return this._renderer.getPdfDims(e);
		let t = this._baseDims[e] ?? {
			width: 612,
			height: 792
		};
		return {
			widthPts: t.width,
			heightPts: t.height
		};
	}
	_bindResize() {
		let e = document.getElementById(this._opts.viewerPanelId);
		if (!e || typeof ResizeObserver > "u") return;
		let t = p(async () => {
			if (!this._renderer || !this._baseDims.length) return;
			let e = this._viewerWidth(), t = this._scaleResolver?.(e) ?? this._renderer.getScale(e);
			Math.abs(t - this._currentScale) < .01 || await this._resizePages(t);
		}, 250);
		this._resizeDebounced = t, this._resizeObserver = new ResizeObserver(t), this._resizeObserver.observe(e);
	}
	_bindZoom() {
		let e = document.getElementById(this._opts.viewportId);
		e && (this._wheelHandler = (t) => {
			t.ctrlKey && this._renderer && this._baseDims.length && (t.preventDefault(), this._zoomAt(t, e));
		}, e.addEventListener("wheel", this._wheelHandler, { passive: !1 }));
	}
	_zoomAt(e, t) {
		let n = document.getElementById(this._opts.pagesContainerId), r = document.elementFromPoint(e.clientX, e.clientY)?.closest(".page-layers");
		if (!n || !r || !n.contains(r)) return;
		let i = this._currentScale, a = Math.max(.25, Math.min(4, i * Math.exp(-e.deltaY * .001)));
		if (a === i) return;
		let o = r.getBoundingClientRect(), s = (e.clientX - o.left) / i, c = (e.clientY - o.top) / i;
		this._resizePages(a, !0);
		let l = r.getBoundingClientRect();
		t.scrollLeft += l.left + s * a - e.clientX, t.scrollTop += l.top + c * a - e.clientY;
		try {
			this._opts.onScaleChange?.(a);
		} catch (e) {
			console.error("[DocumentAnnotator] onScaleChange threw:", e);
		}
	}
	async _resizePages(e, t = !1) {
		if (this._currentScale = e, !this._pageEls.length) return;
		let n = [];
		for (let r = 0; r < this._baseDims.length; r++) {
			let i = this._pageEls[r];
			if (!i) continue;
			let { width: a, height: o } = this._baseDims[r], s = `${Math.round(a * e)}px`, c = `${Math.round(o * e)}px`;
			i.layers.style.width = s, i.layers.style.height = c, this._docType === "pdf" ? i.mediaEl instanceof HTMLCanvasElement && (t ? (i.mediaEl.style.width = s, i.mediaEl.style.height = c) : n.push({
				pageIndex: r,
				canvasEl: i.mediaEl
			})) : i.mediaEl && (i.mediaEl.style.width = s, i.mediaEl.style.height = c), this._canvas.resize(r, e);
		}
		this._comments.repositionAll(e), this._docType === "pdf" && this._renderer instanceof R && (t ? (this._zoomRenderDebounced ||= p((e) => {
			if (this._currentScale !== e || !(this._renderer instanceof R)) return;
			let t = [];
			for (let e = 0; e < this._pageEls.length; e++) {
				let n = this._pageEls[e]?.mediaEl;
				n instanceof HTMLCanvasElement && t.push({
					pageIndex: e,
					canvasEl: n
				});
			}
			this._renderPdfPages(t, e, this._loadSeq).catch((e) => {
				console.error("[DocumentAnnotator] Failed to render zoomed PDF pages:", e);
			});
		}, 120), this._zoomRenderDebounced(e)) : (this._zoomRenderDebounced?.cancel(), await this._renderPdfPages(n, e, this._loadSeq)));
	}
	async _renderPdfPages(e, t, n) {
		let r = this._renderer;
		if (!(r instanceof R) || e.length === 0) return;
		let i = e, a = document.getElementById(this._opts.viewportId);
		if (a && e.length > 1) {
			let t = a.scrollTop + a.clientHeight / 2;
			i = [...e].map((e) => {
				let n = this._pageEls[e.pageIndex]?.layers, r = n ? n.offsetTop + n.offsetHeight / 2 : 0;
				return {
					job: e,
					dist: Math.abs(r - t)
				};
			}).sort((e, t) => e.dist - t.dist).map((e) => e.job);
		}
		let o = 0, s = Math.min(te, i.length), c = Array.from({ length: s }, async () => {
			for (; o < i.length;) {
				if (this._loadSeq !== n || this._currentScale !== t) return;
				let { pageIndex: e, canvasEl: a } = i[o++];
				await r.renderPage(e, a, t);
			}
		});
		await Promise.all(c);
	}
	_viewerWidth() {
		let e = document.getElementById(this._opts.viewerPanelId);
		return e ? e.clientWidth : window.innerWidth;
	}
	_showEmpty(e) {
		let t = document.getElementById(this._opts.emptyStateId);
		t && (t.style.display = e ? "flex" : "none");
	}
	_showViewport(e) {
		let t = document.getElementById(this._opts.viewportId);
		t && (t.style.display = e ? "flex" : "none");
	}
	_showLoading(e) {
		let t = document.getElementById(this._opts.loadingId);
		t && (t.style.display = e ? "flex" : "none");
	}
};
//#endregion
export { Q as ActivityLog, Z as AnnotationCanvas, $ as CommentManager, ne as DocumentAnnotator, z as ImageRenderer, R as PDFRenderer, p as debounce, g as formatTime, y as fromPdfDate, P as fromXFDF, f as generateUUID, _ as getDocumentType, v as toPdfDate, N as toXFDF };

//# sourceMappingURL=xfdf-annotator.js.map