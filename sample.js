// ----- Basic setup -----
const LICENSE_KEY = "[BITMOVIN_LICENSE_KEY]";
const token = "[TOKEN]";

const assetId = "hdr-live-channel-02";

const certificateUrl =
  "https://d3kf5r1oxqxaz9.cloudfront.net/certificates/fairplay.cer";
const hlsStreamUrl =
  "https://d3dnfajohicqid.cloudfront.net/ch2/drm/hls-main/index.m3u8";
const laUrl = `https://fps.ezdrm.com/api/licenses/auth?pX=D16B27&assetID=${assetId}&CustomData=${token}`;

const statusEl = document.getElementById("status");
const setStatus = (msg) => (statusEl.textContent = `status: ${msg}`);

const playerContainer = document.getElementById("player");
const player = new bitmovin.player.Player(playerContainer, {
  key: LICENSE_KEY,
  playback: { autoplay: true, muted: true },
});

// Pretty-print any error-like thing
function logErr(tag, e) {
  console.group(tag);
  // Bitmovin errors usually have code, name, message, and sometimes data / subCode
  const safe = {
    code: e?.code,
    name: e?.name,
    message: e?.message,
    subCode: e?.subCode,
    category: e?.category,
    severity: e?.severity,
    data: e?.data,
    stack: e?.stack,
    raw: e,
  };
  console.log(JSON.stringify(safe, null, 2));
  if (e?.data) console.dir(e.data);
  console.groupEnd();
}

player.on(bitmovin.player.PlayerEvent.Error, (e) => {
  setStatus(`error: ${e?.code ?? "unknown"}`);
  logErr("[PlayerEvent.Error]", e);
});
player.on(bitmovin.player.PlayerEvent.Warning, (e) => {
  console.warn("[PlayerEvent.Warning]", e);
});
player.on(bitmovin.player.PlayerEvent.SourceError, (e) => {
  logErr("[PlayerEvent.SourceError]", e);
});
player.on(bitmovin.player.PlayerEvent.PlaybackFailed, (e) => {
  logErr("[PlayerEvent.PlaybackFailed]", e);
});

player.on(bitmovin.player.PlayerEvent.Ready, () => setStatus("ready"));
player.on(bitmovin.player.PlayerEvent.SourceLoaded, () =>
  setStatus("source loaded")
);
player.on(bitmovin.player.PlayerEvent.Play, () => setStatus("playing"));
player.on(bitmovin.player.PlayerEvent.Paused, () => setStatus("paused"));

player.on(bitmovin.player.PlayerEvent.LicenseRequest, (e) => {
  console.log("[EVENT] LicenseRequest:", e);
});

player.on(bitmovin.player.PlayerEvent.LicenseResponse, (e) => {
  console.log("[EVENT] LicenseResponse:", e);
});

player.on(bitmovin.player.PlayerEvent.LicenseError, (e) => {
  console.error("[EVENT] LicenseError:", e);
});

player.on(bitmovin.player.PlayerEvent.DRMSessionUpdate, (e) => {
  console.log("[EVENT] DRMSessionUpdate:", e);
});

(async function load() {
  try {
    setStatus("loading source…");
    await player.load({
      title: "FairPlay Test",
      hls: hlsStreamUrl,

      drm: {
        fairplay: {
          LA_URL: laUrl,
          certificateURL: certificateUrl,
          prepareContentId: (cid) => {
            const contentId =
              (cid + "").match(/skd:\/\/([0-9a-f-]+)/i)?.[1] ?? cid;

            console.log("[cid]", cid);
            return contentId;
          },
          prepareMessage: (evt) =>
            new Blob([evt.message], { type: "application/octet-binary" }),
          headers: { "content-type": "application/octet-stream" },
          useUint16InitData: true,
          licenseResponseType: "blob",
          prepareLicenseAsync: (ckcBlob) =>
            new Promise((resolve, reject) => {
              const r = new FileReader();
              r.onloadend = () => resolve(new Uint8Array(r.result));
              r.onerror = () => reject(r.error);
              r.readAsArrayBuffer(ckcBlob);
            }),
        },
      },
    });

    setStatus("ready (source loaded)");
  } catch (e) {
    setStatus(`load failed`);
    logErr("[player.load.catch]", e);
  }
})();
