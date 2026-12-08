import { err, ok, type Result } from "@final-third/errors";
import { type OptionalCharityCard, optionalCharityCardSchema } from "@final-third/rpc-types";
import { z } from "zod";
import { UPSTREAM_FETCH_TIMEOUT_MS } from "./quran-foundation.js";

const LAUNCHGOOD_PUBLIC_CAMPAIGNS_URL =
  "https://www.launchgood.com/api/v1/campaigns?category=ramadan&limit=2";

const rawCampaignSchema = z.object({
  title: z.string().trim().min(1).optional(),
  name: z.string().trim().min(1).optional(),
  subtitle: z.string().trim().min(1).optional(),
  summary: z.string().trim().min(1).optional(),
  tagline: z.string().trim().min(1).optional(),
  url: z.string().trim().min(1).optional(),
  slug: z.string().trim().min(1).optional(),
});

const launchGoodResponseSchema = z.union([
  z.array(rawCampaignSchema),
  z.object({ campaigns: z.array(rawCampaignSchema) }),
  z.object({ data: z.array(rawCampaignSchema) }),
]);

function resolveSafeLaunchGoodUrl(rawUrl?: string, slug?: string): string | null {
  let candidate: string;
  if (rawUrl) {
    candidate = rawUrl.startsWith("/") ? `https://www.launchgood.com${rawUrl}` : rawUrl;
  } else if (slug) {
    const cleanSlug = slug.replace(/^\/+/, "");
    if (cleanSlug.length === 0) {
      return null;
    }
    candidate = `https://www.launchgood.com/campaign/${encodeURIComponent(cleanSlug)}`;
  } else {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== "launchgood.com" && !host.endsWith(".launchgood.com")) {
    return null;
  }

  return parsed.toString();
}

function extractCampaigns(
  payload: z.infer<typeof launchGoodResponseSchema>,
): readonly z.infer<typeof rawCampaignSchema>[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  if ("campaigns" in payload) {
    return payload.campaigns;
  }
  return payload.data;
}

export async function fetchLaunchGoodCampaignCard(
  fetchFn: typeof fetch,
): Promise<Result<OptionalCharityCard, string>> {
  let response: Response;
  try {
    response = await fetchFn(LAUNCHGOOD_PUBLIC_CAMPAIGNS_URL, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
    });
  } catch (error) {
    return err(error instanceof Error ? error.message : String(error));
  }

  if (!response.ok) {
    return err(`LaunchGood HTTP ${response.status}`);
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return err("LaunchGood returned invalid JSON");
  }

  const parsed = launchGoodResponseSchema.safeParse(json);
  if (!parsed.success) {
    return err("LaunchGood schema mismatch");
  }

  const campaigns = extractCampaigns(parsed.data);
  for (const campaign of campaigns.slice(0, 2)) {
    const campaignName = campaign.title ?? campaign.name;
    const url = resolveSafeLaunchGoodUrl(campaign.url, campaign.slug);
    if (!campaignName || !url) {
      continue;
    }

    const subtitle =
      campaign.subtitle ??
      campaign.summary ??
      campaign.tagline ??
      "Optional Ramadan charity campaign on LaunchGood";

    const cardCandidate: OptionalCharityCard = {
      title: "Seal the night with hidden charity",
      subtitle,
      campaignName,
      url,
      source: "launchgood",
    };

    const validated = optionalCharityCardSchema.safeParse(cardCandidate);
    if (validated.success) {
      return ok(validated.data);
    }
  }

  return err("LaunchGood returned no valid public Ramadan campaigns");
}
