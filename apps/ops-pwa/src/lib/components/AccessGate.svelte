<script lang="ts">
import { Badge, Button, SurfaceCard } from "@final-third/ui";

interface Props {
  kind: "unauthorized" | "forbidden" | "offline";
  message: string;
  onretry?: () => void;
}

let { kind, message, onretry }: Props = $props();

const heading = $derived.by(() => {
  switch (kind) {
    case "unauthorized":
      return "Cloudflare Access Verification Required";
    case "forbidden":
      return "Access Denied — Insufficient Role";
    case "offline":
      return "Offline Blocked — Live Connection Required";
  }
});

const badgeText = $derived.by(() => {
  switch (kind) {
    case "unauthorized":
      return "HTTP 401 · UNAUTHORIZED";
    case "forbidden":
      return "HTTP 403 · FORBIDDEN";
    case "offline":
      return "OFFLINE · ZERO CACHE";
  }
});

const tone = $derived(kind === "offline" ? "guidance" : "crisis");
</script>

<section class="gate-wrap" aria-live="polite">
  <SurfaceCard tone="ops" reticle={true} padding="lg" class="gate-card">
    <div class="gate-content">
      <Badge {tone} mono>{badgeText}</Badge>
      <h2 class="gate-title">{heading}</h2>
      <p class="gate-copy">{message}</p>
      <p class="gate-meta">
        Zero moderation rows or audit records are persisted offline. Cloudflare Access RS256 JWT
        verification (<code>aud</code> + <code>iss</code>) and <code>Cache-Control: no-store</code>
        are strictly enforced on every request.
      </p>

      {#if onretry}
        <div class="gate-actions">
          <Button variant="primary" onclick={onretry}>Retry Live Verification</Button>
        </div>
      {/if}
    </div>
  </SurfaceCard>
</section>

<style>
  .gate-wrap {
    display: flex;
    justify-content: center;
    padding: 20px 0;
  }

  .gate-content {
    max-width: 560px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .gate-title {
    margin: 0;
    font-family: var(--font-display);
    font-size: 1.5rem;
    font-weight: 400;
    line-height: 1.2;
    color: var(--fg-primary);
  }

  .gate-copy {
    margin: 0;
    font-size: 0.94rem;
    color: var(--fg-primary);
  }

  .gate-meta {
    margin: 0;
    font-size: 0.82rem;
    color: var(--fg-secondary);
  }

  .gate-meta code {
    font-family: var(--font-mono);
    font-size: 0.78rem;
    color: var(--accent);
  }

  .gate-actions {
    padding-top: 4px;
  }
</style>
