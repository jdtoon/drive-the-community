<script lang="ts">
import type { OpsSessionResponse } from "@final-third/rpc-types";
import { Badge, Button } from "@final-third/ui";
import type { Snippet } from "svelte";

interface Props {
  title: string;
  activeNav: "home" | "inbox" | "audit" | "showcase";
  session?: OpsSessionResponse | null;
  onsignout?: () => void;
  children?: Snippet;
}

let { title, activeNav, session = null, onsignout, children }: Props = $props();
</script>

<div class="ops-frame">
  <header class="ops-topbar">
    <div class="ops-topbar__inner">
      <div class="ops-topbar__identity">
        <span class="ops-topbar__eyebrow">THE FINAL THIRD · PRIVATE OPS</span>
        <h1 class="ops-topbar__title">{title}</h1>
      </div>

      <div class="ops-topbar__badges">
        <Badge tone="ops" mono>Cache-Control: no-store</Badge>
        {#if session}
          <Badge tone={session.role === "moderator" ? "qiyam" : "guidance"} mono>
            Cloudflare Access · {session.role === "moderator" ? "Moderator" : "Auditor"} ({session.subjectLabel})
          </Badge>
        {:else}
          <Badge tone="neutral" mono>Cloudflare Access</Badge>
        {/if}
      </div>
    </div>

    <nav class="ops-nav" aria-label="Ops sections">
      <div class="ops-nav__links">
        <a
          href="/"
          class="ops-nav__link {activeNav === 'home' ? 'ops-nav__link--active' : ''}"
          aria-current={activeNav === "home" ? "page" : undefined}
        >
          Overview
        </a>
        <a
          href="/inbox"
          class="ops-nav__link {activeNav === 'inbox' ? 'ops-nav__link--active' : ''}"
          aria-current={activeNav === "inbox" ? "page" : undefined}
        >
          Adab Review Inbox
        </a>
        <a
          href="/audit"
          class="ops-nav__link {activeNav === 'audit' ? 'ops-nav__link--active' : ''}"
          aria-current={activeNav === "audit" ? "page" : undefined}
        >
          Telemetry &amp; Audit
        </a>
        <a
          href="/showcase"
          class="ops-nav__link {activeNav === 'showcase' ? 'ops-nav__link--active' : ''}"
          aria-current={activeNav === "showcase" ? "page" : undefined}
        >
          Judge Showcase
        </a>
      </div>

      {#if onsignout}
        <Button variant="ghost" onclick={onsignout}>Sign Out &amp; Purge Cache</Button>
      {/if}
    </nav>
  </header>

  {#if session?.role === "auditor"}
    <div class="ops-judge-banner" role="status">
      READ-ONLY JUDGE AUDIT SHOWCASE · Write controls disabled
    </div>
  {/if}

  <main class="ops-main">
    {#if children}
      {@render children()}
    {/if}
  </main>
</div>

<style>
  .ops-frame {
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
    background-color: var(--bg-canvas);
    color: var(--fg-primary);
  }

  .ops-topbar {
    background-color: var(--ops-surface);
    border-bottom: 1px solid var(--border-interactive);
    padding: 12px 16px;
  }

  .ops-topbar__inner,
  .ops-nav {
    max-width: 1180px;
    margin: 0 auto;
    width: 100%;
  }

  .ops-topbar__inner {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .ops-topbar__identity {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .ops-topbar__eyebrow {
    font-family: var(--font-mono);
    font-size: 0.68rem;
    letter-spacing: 0.12em;
    color: var(--accent);
  }

  .ops-topbar__title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.48rem;
    font-weight: 400;
    line-height: 1.15;
    color: var(--fg-primary);
  }

  .ops-topbar__badges {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .ops-nav {
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid var(--border-subtle);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .ops-nav__links {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .ops-nav__link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 8px 14px;
    border-radius: var(--radius-button);
    border: 1px solid var(--border-subtle);
    background-color: var(--bg-elevated);
    color: var(--fg-secondary);
    text-decoration: none;
    font-size: 0.85rem;
    font-weight: 500;
    transition:
      border-color var(--motion-duration-fast) var(--motion-ease),
      color var(--motion-duration-fast) var(--motion-ease);
  }

  .ops-nav__link:hover {
    color: var(--fg-primary);
    border-color: var(--border-interactive);
  }

  .ops-nav__link--active {
    background-color: var(--bg-card);
    color: var(--accent);
    border-color: var(--accent);
  }

  .ops-judge-banner {
    background-color: color-mix(in srgb, var(--guidance) 14%, var(--bg-elevated));
    border-bottom: 1px solid color-mix(in srgb, var(--guidance) 42%, transparent);
    color: var(--guidance);
    font-family: var(--font-mono);
    font-size: 0.74rem;
    letter-spacing: 0.08em;
    text-align: center;
    padding: 8px 16px;
  }

  .ops-main {
    flex: 1;
    width: 100%;
    max-width: 1180px;
    margin: 0 auto;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  @media (max-width: 389px) {
    .ops-topbar {
      padding: 12px 11px;
    }

    .ops-main {
      padding: 13px 11px 16px;
    }
  }
</style>
