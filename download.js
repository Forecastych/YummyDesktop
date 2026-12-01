const endpoint = "https://api.github.com/repos/Forecastych/YummyDesktop/releases/latest";
const assetBase = "https://github.com/Forecastych/YummyDesktop/releases/download/";
const installerName = /^YummyAnime-Desktop-Setup-[0-9][0-9A-Za-z.+-]*\.exe$/;
const button = document.getElementById("download");
const info = document.getElementById("release-info");

async function resolveInstaller() {
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(4500) });
  if (!response.ok) return;

  const release = await response.json();
  if (typeof release.tag_name !== "string" || !Array.isArray(release.assets)) return;

  const expectedPrefix = assetBase + encodeURIComponent(release.tag_name) + "/";
  const installer = release.assets.find(asset =>
    installerName.test(asset.name) &&
    asset.state === "uploaded" &&
    asset.browser_download_url === expectedPrefix + encodeURIComponent(asset.name)
  );

  if (!installer) {
    info.textContent = "Актуальная версия и файлы на GitHub";
    return;
  }

  button.href = installer.browser_download_url;
  const version = release.tag_name.replace(/^v(?=\d)/, "");
  info.textContent = `Windows 10/11 · x64 · версия ${version}`;
}

// The HTML link leads to the current release if the API cannot be reached.
resolveInstaller().catch(() => {});
