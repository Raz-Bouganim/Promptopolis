import {
  WebContentsView,
  session,
  shell,
  type BrowserWindow,
  type Input,
  type WebContents,
} from "electron";
import { localSite, siteLabel } from "../core/local-sites.ts";
import type { SiteAction, SiteBounds, SiteState } from "../shared/run-ipc.ts";

/** What a page gets without a question. A page's own copy buttons need it. */
const PERMISSIONS = ["clipboard-sanitized-write"];

/** The app's keys that also work while the page has the focus. */
const APP_KEY = /^[1-9j]$/i;

/** Chromium's error codes. */
const ABORTED = -3;
const REFUSED = -102;

/** A page chooses how long an address it wants is. */
const BLOCKED_LENGTH = 200;

export interface SitePreviewHooks {
  window: () => BrowserWindow | null;
  /** Pages of different projects share no cookies or storage. */
  projectOf: (folder: string) => string;
  onChange: (site: SiteState | null) => void;
  /** An app key was pressed in the page. The window has the focus again. */
  onAppKey: (key: string) => void;
}

/**
 * Shows a site from this computer in a browser of its own: sandboxed, with no way to reach the app,
 * and kept on this computer's addresses.
 */
export class SitePreview {
  private readonly hooks: SitePreviewHooks;
  private readonly prepared = new Set<string>();
  private view: WebContentsView | null = null;
  private state: SiteState | null = null;
  private bounds: SiteBounds | null = null;

  constructor(hooks: SitePreviewHooks) {
    this.hooks = hooks;
  }

  read(): SiteState | null {
    return this.state;
  }

  /** @returns false for an address that isn't on this computer */
  open(folder: string, address: string): boolean {
    const url = localSite(address);
    const window = this.hooks.window();
    if (url === null || window === null) return false;
    if (this.state?.folder !== folder) this.close();
    this.state ??= {
      folder,
      url,
      isLoading: true,
      canGoBack: false,
      problem: null,
      blocked: null,
    };
    this.view ??= this.createView(window, this.hooks.projectOf(folder));
    this.load(this.view.webContents, url);
    return true;
  }

  place(bounds: SiteBounds | null): void {
    this.bounds = bounds;
    this.layOut();
  }

  act(action: SiteAction): void {
    const contents = this.view?.webContents;
    if (!contents || !this.state) return;
    if (action === "close") this.close();
    if (action === "back") {
      this.change({ problem: null, blocked: null });
      contents.navigationHistory.goBack();
    }
    // Not `reload`, which would load the error page again.
    if (action === "reload") this.load(contents, this.state.url);
    if (action === "inspect") contents.openDevTools({ mode: "detach" });
    if (action === "browser") void shell.openExternal(this.state.url);
  }

  close(): void {
    const { view } = this;
    if (!view) return;
    this.view = null;
    this.state = null;
    const window = this.hooks.window();
    window?.contentView.removeChildView(view);
    view.webContents.close();
    this.hooks.onChange(null);
  }

  private createView(window: BrowserWindow, project: string): WebContentsView {
    // Without "persist:", so it is gone when the app closes.
    const partition = `preview:${project}`;
    this.prepare(partition);
    const view = new WebContentsView({ webPreferences: { partition, sandbox: true } });
    view.setVisible(false);
    window.contentView.addChildView(view);
    this.guard(view.webContents);
    this.follow(view.webContents);
    return view;
  }

  private prepare(partition: string): void {
    if (this.prepared.has(partition)) return;
    this.prepared.add(partition);
    const own = session.fromPartition(partition);
    own.setPermissionRequestHandler((_contents, permission, answer) =>
      answer(PERMISSIONS.includes(permission)),
    );
    own.setPermissionCheckHandler((_contents, permission) => PERMISSIONS.includes(permission));
    own.on("will-download", (event) => event.preventDefault());
  }

  private guard(contents: WebContents): void {
    contents.setWindowOpenHandler(({ url }) => {
      if (localSite(url) === null) this.block(url);
      else this.load(contents, url);
      return { action: "deny" };
    });
    const stayLocal = (event: {
      url: string;
      isMainFrame: boolean;
      preventDefault: () => void;
    }): void => {
      if (!event.isMainFrame || localSite(event.url) !== null) return;
      event.preventDefault();
      this.block(event.url);
    };
    contents.on("will-frame-navigate", stayLocal);
    contents.on("will-redirect", stayLocal);
    // Or a page could refuse to be closed.
    contents.on("will-prevent-unload", (event) => event.preventDefault());
    contents.on("before-input-event", (event, input) => {
      if (this.takeKey(input)) event.preventDefault();
    });
  }

  private block(url: string): void {
    this.change({ blocked: url.slice(0, BLOCKED_LENGTH) });
  }

  private follow(contents: WebContents): void {
    const isCurrent = (): boolean => this.view?.webContents === contents;
    const update = (part: Partial<SiteState>): void => {
      if (isCurrent()) this.change(part);
    };
    contents.on("did-start-loading", () => update({ isLoading: true }));
    contents.on("did-stop-loading", () => update({ isLoading: false }));
    const arrived = (url: string): void =>
      update({ url, canGoBack: contents.navigationHistory.canGoBack() });
    contents.on("did-navigate", (_event, url) => {
      // A failed page has an address too, of the error.
      if (localSite(url) === null) return;
      arrived(url);
      update({ blocked: null });
    });
    contents.on("did-navigate-in-page", (_event, url, isMainFrame) => {
      if (isMainFrame) arrived(url);
    });
    contents.on("did-fail-load", (_event, code, reason, url, isMainFrame) => {
      if (!isMainFrame || code === ABORTED) return;
      const why = code === REFUSED ? "Is the website running?" : reason;
      update({ problem: `Nothing answers at ${siteName(url)}. ${why}` });
    });
    contents.on("render-process-gone", () => update({ problem: "The page crashed." }));
  }

  private load(contents: WebContents, url: string): void {
    this.change({ url, problem: null, blocked: null });
    // `did-fail-load` says why.
    contents.loadURL(url).catch(() => {});
  }

  /** @returns whether the page shouldn't get the key */
  private takeKey({ type, key, meta, control, alt, shift, isAutoRepeat }: Input): boolean {
    const isHeld = process.platform === "darwin" ? meta && !control : control && !meta;
    if (type !== "keyDown" || !isHeld || alt || shift || isAutoRepeat) return false;
    if (key.toLowerCase() === "r") {
      this.act("reload");
      return true;
    }
    if (!APP_KEY.test(key)) return false;
    this.hooks.window()?.webContents.focus();
    this.hooks.onAppKey(key);
    return true;
  }

  private change(part: Partial<SiteState>): void {
    if (!this.state) return;
    this.state = { ...this.state, ...part };
    this.layOut();
    this.hooks.onChange(this.state);
  }

  /** The view lies over the window's page, so it only shows where that page left room for it. */
  private layOut(): void {
    const window = this.hooks.window();
    if (!this.view || !window) return;
    const isShown = this.bounds !== null && this.state?.problem === null;
    if (this.bounds !== null) {
      const zoom = window.webContents.getZoomFactor();
      const { x, y, width, height } = this.bounds;
      this.view.setBounds({
        x: Math.round(x * zoom),
        y: Math.round(y * zoom),
        width: Math.round(width * zoom),
        height: Math.round(height * zoom),
      });
    }
    this.view.setVisible(isShown);
  }
}

function siteName(url: string): string {
  return URL.canParse(url) ? siteLabel(url) : url;
}
