const video = document.getElementById('video');

const ui = {
  title: document.getElementById('channel-title'),
  status: document.getElementById('status'),
  res: document.getElementById('res'),
  bitrate: document.getElementById('bitrate'),
  buffer: document.getElementById('buffer'),
  latency: document.getElementById('latency'),
  dvr: document.getElementById('dvr'),
  dropped: document.getElementById('dropped'),
  lastError: document.getElementById('last-error'),
  goLive: document.getElementById('go-live'),
  copyDebug: document.getElementById('copy-debug')
};

let hls;
let config;
let lastError = "-";

function setStatus(text, bad = false) {
  ui.status.innerText = text;
  ui.status.style.color = bad ? "#ff4d4d" : "#00ffcc";
}

function getBufferAhead() {
  const { currentTime, buffered } = video;
  if (!buffered.length) return 0;
  for (let i = 0; i < buffered.length; i++) {
    if (currentTime >= buffered.start(i) && currentTime <= buffered.end(i)) {
      return buffered.end(i) - currentTime;
    }
  }
  return 0;
}

function updateStats() {
  if (hls && hls.levels && hls.levels.length) {
    const idxCandidates = [hls.currentLevel, hls.nextLevel, hls.loadLevel].filter(i => i >= 0);
    const idx = idxCandidates.length ? idxCandidates[0] : null;

    if (idx !== null && hls.levels[idx]) {
      const level = hls.levels[idx];
      ui.res.innerText = `${level.width}x${level.height}`;
      ui.bitrate.innerText = `${(level.bitrate / 1e6).toFixed(2)} Mbps`;
    }
  }

  ui.buffer.innerText = `${getBufferAhead().toFixed(2)}s`;

  if (hls && hls.playingDate) {
    const latency = (Date.now() - hls.playingDate.getTime()) / 1000;
    ui.latency.innerText = `${latency.toFixed(2)}s`;
  } else {
    ui.latency.innerText = "PDT missing";
  }

  if (video.seekable.length) {
    const dvrWindow = video.seekable.end(0) - video.seekable.start(0);
    ui.dvr.innerText = dvrWindow > 60 ? `${Math.floor(dvrWindow / 60)} min` : "Live Only";
  }

  const quality = video.getVideoPlaybackQuality?.();
  ui.dropped.innerText = quality ? quality.droppedVideoFrames : "-";
  ui.lastError.innerText = lastError;
}

async function init() {
  try {
    const res = await fetch('./config.json');
    config = await res.json();
    ui.title.innerText = config.channelName;

    if (Hls.isSupported()) {
      hls = new Hls({
        lowLatencyMode: config.lowLatencyMode,
        backBufferLength: config.player.maxBackBufferSeconds,
        liveSyncDurationCount: config.player.liveSyncDurationCount || 3,
        liveMaxLatencyDurationCount: config.player.liveMaxLatencyDurationCount || 10
      });

      hls.loadSource(config.streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, async () => {
        setStatus("PLAYING");
        if (config.autoPlay) {
          if (config.autoPlayMuted) video.muted = true;
          try {
            await video.play();
          } catch (e) {
            lastError = `Autoplay blocked: ${e.name}`;
            setStatus("CLICK TO PLAY", false);
          }
        }
      });

      hls.on(Hls.Events.ERROR, (event, data) => {
        lastError = `${data.details}`;
        if (data.fatal) setStatus("FATAL ERROR", true);
      });

    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = config.streamUrl;
      setStatus("NATIVE HLS");
    }

    setInterval(updateStats, config.ui.updateIntervalMs);

  } catch (err) {
    lastError = "Config load failed";
    setStatus("INIT ERROR", true);
  }
}

ui.goLive.addEventListener('click', () => {
  if (video.seekable.length) {
    video.currentTime = video.seekable.end(0) - 0.5;
  }
});

ui.copyDebug.addEventListener('click', () => {
  const debugData = {
    url: config.streamUrl,
    buffer: getBufferAhead(),
    latency: ui.latency.innerText,
    error: lastError
  };
  navigator.clipboard.writeText(JSON.stringify(debugData, null, 2));
  alert("Log copied to clipboard");
});

init();