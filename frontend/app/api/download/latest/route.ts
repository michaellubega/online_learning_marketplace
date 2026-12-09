import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const revalidate = 300;

const LATEST_RELEASE_API =
  "https://api.github.com/repos/michaellubega/online_learning_marketplace/releases/latest";

type ReleaseAsset = {
  name?: string;
  browser_download_url?: string;
  size?: number;
};

export async function GET(request: Request) {
  try {
    const releaseResponse = await fetch(LATEST_RELEASE_API, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      next: { revalidate: 300 },
    });

    if (!releaseResponse.ok) {
      return NextResponse.json(
        { error: "Could not retrieve the latest LiveLearn release." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    const release = await releaseResponse.json();
    const assets: ReleaseAsset[] = Array.isArray(release.assets) ? release.assets : [];
    const apk = assets.find((asset) => asset.name === "app-release.apk");
    const manifestAsset = assets.find((asset) => asset.name === "livelearn-update.json");

    if (!apk?.browser_download_url || !manifestAsset?.browser_download_url) {
      return NextResponse.json(
        { error: "The latest release does not contain a published APK and update manifest." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    const manifestResponse = await fetch(manifestAsset.browser_download_url, {
      headers: { Accept: "application/octet-stream" },
      next: { revalidate: 300 },
    });

    if (!manifestResponse.ok) {
      return NextResponse.json(
        { error: "Could not read the latest LiveLearn APK version." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    const manifest = await manifestResponse.json();
    const versionCode = Number(manifest.versionCode);
    const versionName = String(manifest.versionName || "");

    if (!Number.isInteger(versionCode) || versionCode < 1 || !versionName || manifest.apkAsset !== "app-release.apk") {
      return NextResponse.json(
        { error: "The latest LiveLearn release manifest is invalid." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    const url = new URL(request.url);
    if (url.searchParams.get("info") === "1") {
      return NextResponse.json(
        {
          versionCode,
          versionName,
          publishedAt: release.published_at || release.created_at || null,
          downloadUrl: "/api/download/latest",
          sizeBytes: apk.size || null,
          releaseUrl: release.html_url || null,
        },
        { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=240" } },
      );
    }

    return NextResponse.redirect(apk.browser_download_url, {
      status: 302,
      headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=240" },
    });
  } catch {
    return NextResponse.json(
      { error: "The LiveLearn download service is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
