// Verified live, not unit-tested.

import { useEffect, useRef, useState } from "react";
import { siteLabel } from "../../../../../core/local-sites.ts";
import type { SiteState } from "../../../../../shared/run-ipc.ts";
import { useSitePlace } from "../../../hooks/use-site-place.ts";
import styles from "./SitePane.module.css";

interface SitePaneProps {
  folder: string;
  /** `null` before an address is given. */
  site: SiteState | null;
}

/** A website this computer serves, with the page itself drawn over it by `main/`. */
export function SitePane({ folder, site }: SitePaneProps): JSX.Element {
  return (
    <section className={styles.pane} aria-label="Website">
      <div className={styles.bar}>
        {site && (
          <>
            <button disabled={!site.canGoBack} onClick={() => act("back")}>
              Back
            </button>
            <button disabled={site.isLoading} onClick={() => act("reload")}>
              {site.isLoading ? "Loading" : "Reload"}
            </button>
          </>
        )}
        <AddressForm key={site?.url} folder={folder} url={site?.url ?? null} />
        {site && (
          <>
            <button title="Opens it in your own browser" onClick={() => act("browser")}>
              Browser
            </button>
            <button title="Opens the browser's developer tools" onClick={() => act("inspect")}>
              Inspect
            </button>
            <button onClick={() => act("close")}>Close</button>
          </>
        )}
      </div>
      {site?.blocked && (
        <p role="alert">
          The page wanted to go to {site.blocked}. The preview only opens sites on this computer.
        </p>
      )}
      {site === null && <p>Start your website with Run, then type its address or its port here.</p>}
      {site?.problem && <p role="alert">{site.problem}</p>}
      {site && <Page />}
    </section>
  );
}

function act(action: Parameters<typeof window.promptopolis.run.siteAction>[0]): void {
  window.promptopolis.run.siteAction(action);
}

function Page(): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  useSitePlace(ref);
  useEffect(
    () =>
      window.promptopolis.run.onAppKey((key) => {
        // As if it was pressed here, so the app's keys are listed in one place.
        const code = /\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`;
        window.dispatchEvent(new KeyboardEvent("keydown", { key, code, ctrlKey: true }));
      }),
    [],
  );
  return <div className={styles.page} ref={ref} />;
}

function AddressForm({ folder, url }: { folder: string; url: string | null }): JSX.Element {
  const [address, setAddress] = useState(url === null ? "" : siteLabel(url));
  const [isRefused, setIsRefused] = useState(false);
  const go = async (): Promise<void> => {
    const isOpen = await window.promptopolis.run.openSite(folder, address).catch(() => false);
    setIsRefused(!isOpen);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void go();
      }}
    >
      <input
        aria-label="Address"
        placeholder="localhost:3000"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
      />
      {isRefused && <p role="alert">Only addresses on this computer, such as localhost:3000.</p>}
    </form>
  );
}
