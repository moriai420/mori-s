// DAILY MEME
// Mostra un meme al giorno da una cartella Google Drive privata.
// Le immagini verticali entrano intere; quelle orizzontali si possono scorrere.

const CFG = window.DAILY_MEME_CONFIG || {};
const $ = (id) => document.getElementById(id);

const stage = $("dmStage");
const player = $("dmPlayer");
const audio = $("dmAudio");
const playBtn = $("dmPlay");
const seek = $("dmSeek");
const vol = $("dmVol");
const timeEl = $("dmTime");
const desc = $("dmDesc");

const API = "https://www.googleapis.com/drive/v3/files";
const SCOPES = "https://www.googleapis.com/auth/drive.readonly";
const STORAGE_KEY = "daily_meme_google_auth";

let accessToken = "";
let tokenClient = null;
let memes = [];
let seeking = false;

const authHeaders = () => ({
  Authorization: `Bearer ${accessToken}`
});

const media = (id) => `${API}/${id}?alt=media`;

function saveAuth(response) {
  const expiresAt =
    Date.now() +
    (Number(response.expires_in || 3600) * 1000) -
    60000;

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      accessToken: response.access_token,
      expiresAt: expiresAt
    })
  );

  accessToken = response.access_token;
}

function loadSavedAuth() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "null"
    );

    if (!saved || !saved.accessToken) {
      return false;
    }

    if (Date.now() >= saved.expiresAt) {
      return false;
    }

    accessToken = saved.accessToken;
    return true;
  } catch {
    return false;
  }
}

function requestAccess(options = {}) {
  return new Promise((resolve, reject) => {
    if (!window.google?.accounts?.oauth2) {
      reject(
        new Error("Google Identity Services non caricato")
      );
      return;
    }

    if (!tokenClient) {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: CFG.CLIENT_ID,
        scope: SCOPES,
        callback: (response) => {
          if (response.error) {
            localStorage.removeItem(STORAGE_KEY);

            reject(
              new Error(
                response.error +
                " - " +
                (response.error_description || "")
              )
            );

            return;
          }

          saveAuth(response);
          resolve(accessToken);
        }
      });
    }

    tokenClient.requestAccessToken(options);
  });
}

const nameEl =
  $("dmName") ||
  (() => {
    const paragraph = document.createElement("p");
    paragraph.id = "dmName";
    paragraph.className = "dm-name";

    stage.insertAdjacentElement("afterend", paragraph);

    return paragraph;
  })();

const customStyle = document.createElement("style");

customStyle.textContent = `
  .dm-nav,
  .dm-count {
    display: none !important;
  }

  .dm-name {
    margin: 8px 0 0;
    padding: 6px 10px;
    text-align: center;
    font-family: "Space Mono", monospace;
    font-weight: 700;
    font-size: 12px;
    word-break: break-all;
    background: #fffaf4;
    border: 1px solid #2c2f36;
    border-radius: 5px;
    color: #1e1f24;
  }

  .dm-name:empty {
    display: none;
  }

  .dm-stage {
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }

  .dm-stage img,
  .dm-stage video {
    display: block;
    max-width: 100%;
    max-height: 70vh;
    width: auto;
    height: auto;
    object-fit: contain;
    border-radius: 10px;
  }

  .dm-stage.dm-wide {
    overflow-x: auto;
    overflow-y: hidden;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
  }

  .dm-stage.dm-wide img,
  .dm-stage.dm-wide video {
    max-width: none;
    width: auto;
    height: 70vh;
    object-fit: contain;
  }

  .dm-stage.dm-tall img,
  .dm-stage.dm-tall video {
    max-width: 100%;
    max-height: 70vh;
    width: auto;
    height: auto;
    object-fit: contain;
  }
`;

document.head.appendChild(customStyle);

const baseName = (name) =>
  name.replace(/\.[^.]+$/, "").trim().toLowerCase();

function showMessage(html) {
  stage.innerHTML = `<p class="dm-msg">${html}</p>`;
  player.hidden = true;
  desc.textContent = "";
  nameEl.textContent = "";
}

async function listFiles() {
  const query = encodeURIComponent(
    `'${CFG.FOLDER_ID}' in parents and trashed=false`
  );

  let files = [];
  let pageToken = "";

  do {
    const url =
      `${API}?q=${query}&pageSize=1000&orderBy=name` +
      `&fields=nextPageToken,files(id,name,mimeType,description)` +
      (pageToken ? `&pageToken=${pageToken}` : "");

    const response = await fetch(url, {
      headers: authHeaders()
    });

    if (!response.ok) {
      throw new Error(`Drive ${response.status}`);
    }

    const data = await response.json();

    files = files.concat(data.files || []);
    pageToken = data.nextPageToken || "";
  } while (pageToken);

  return files;
}

function groupFiles(files) {
  const grouped = {};

  files.forEach((file) => {
    const key = baseName(file.name);
    const meme = (grouped[key] = grouped[key] || { key });

    if (file.mimeType?.startsWith("image/")) {
      meme.img = file;
    } else if (
      file.mimeType?.startsWith("video/") ||
      /\.(mp4|webm|mov|m4v)$/i.test(file.name)
    ) {
      meme.vid = file;
    } else if (
      file.mimeType?.startsWith("audio/") ||
      /\.(mp3|m4a|wav|ogg|aac)$/i.test(file.name)
    ) {
      meme.aud = file;
    } else if (
      file.mimeType === "text/plain" ||
      /\.txt$/i.test(file.name)
    ) {
      meme.txt = file;
    }
  });

  return Object.values(grouped)
    .filter((meme) => meme.img || meme.vid || meme.aud)
    .sort((first, second) =>
      first.key.localeCompare(second.key, "it", {
        numeric: true
      })
    );
}

function getDayNumber() {
  const date = new Date();

  return Math.floor(
    Date.UTC(
      date.getFullYear(),
      date.getMonth(),
      date.getDate()
    ) / 86400000
  );
}

function createRandomGenerator(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;

    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value =
      (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^
      value;

    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function createOrder(total, cycle) {
  const items = Array.from(
    { length: total },
    (_, index) => index
  );

  const random = createRandomGenerator(cycle * 7919 + 12345);

  for (let index = total - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1));

    [items[index], items[swapIndex]] = [
      items[swapIndex],
      items[index]
    ];
  }

  return items;
}

function getOrder(total, cycle) {
  const order = createOrder(total, cycle);
  const previousOrder = createOrder(total, cycle - 1);

  if (
    cycle > 0 &&
    previousOrder[total - 1] === order[0]
  ) {
    [order[0], order[1]] = [order[1], order[0]];
  }

  return order;
}

function getTodayIndex() {
  const total = memes.length;
  const day = getDayNumber();

  if (total < 2) {
    return 0;
  }

  if (CFG.ORDER === "alfabetico" || total === 2) {
    return day % total;
  }

  return getOrder(total, Math.floor(day / total))[day % total];
}

function resetAudio() {
  audio.pause();
  audio.removeAttribute("src");
  playBtn.textContent = "▶ ASCOLTA";
  seek.value = 0;
  timeEl.textContent = "0:00 / 0:00";
  player.classList.remove("playing");
}

async function fetchDriveFile(fileId, label) {
  const response = await fetch(media(fileId), {
    headers: authHeaders()
  });

  if (!response.ok) {
    throw new Error(
      `${label} non accessibile: ${response.status}`
    );
  }

  return response.blob();
}

function setMediaLayout(element, width, height) {
  stage.classList.remove("dm-wide", "dm-tall");

  if (width > height) {
    stage.classList.add("dm-wide");
  } else {
    stage.classList.add("dm-tall");
  }
}

async function show(index) {
  if (!memes.length) {
    return;
  }

  const meme = memes[index];

  resetAudio();

  stage.classList.remove("dm-wide", "dm-tall");
  stage.innerHTML = "";

  try {
    if (meme.vid) {
      const video = document.createElement("video");
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";

      const blob = await fetchDriveFile(
        meme.vid.id,
        "Video"
      );

      const objectUrl = URL.createObjectURL(blob);

      video.onloadedmetadata = () => {
        setMediaLayout(
          video,
          video.videoWidth,
          video.videoHeight
        );
      };

      video.onerror = () => {
        stage.classList.remove("dm-wide", "dm-tall");
      };

      video.src = objectUrl;
      stage.appendChild(video);
    }

    if (meme.img) {
      const image = new Image();
      image.alt = meme.key;

      const blob = await fetchDriveFile(
        meme.img.id,
        "Immagine"
      );

      const objectUrl = URL.createObjectURL(blob);

      image.onload = () => {
        setMediaLayout(
          image,
          image.naturalWidth,
          image.naturalHeight
        );
      };

      image.onerror = () => {
        stage.classList.remove("dm-wide", "dm-tall");
      };

      image.src = objectUrl;
      stage.appendChild(image);
    }

    if (meme.aud) {
      const badge = document.createElement("div");
      badge.className = "dm-audio-badge";
      badge.textContent = "🔊 AUDIO MEME";

      stage.appendChild(badge);

      player.hidden = false;
      player.classList.toggle(
        "hero",
        !meme.img && !meme.vid
      );

      audio.volume = Number(vol.value);

      const blob = await fetchDriveFile(
        meme.aud.id,
        "Audio"
      );

      audio.src = URL.createObjectURL(blob);
    } else {
      player.hidden = true;
      player.classList.remove("hero");
    }

    nameEl.textContent = [meme.vid, meme.img, meme.aud]
      .filter(Boolean)
      .map((file) => file.name)
      .join(" + ");

    desc.textContent =
      meme.img?.description ||
      meme.vid?.description ||
      meme.aud?.description ||
      "";

    if (meme.txt) {
      const response = await fetch(media(meme.txt.id), {
        headers: authHeaders()
      });

      if (response.ok) {
        desc.textContent = (await response.text()).trim();
      }
    }
  } catch (error) {
    console.error(error);

    showMessage(
      "Non riesco a mostrare questo meme.<br><small>" +
      error.message +
      "</small>"
    );
  }
}

playBtn.addEventListener("click", () => {
  if (audio.paused) {
    audio.play().catch(() => {
      timeEl.textContent = "audio non riproducibile";
    });
  } else {
    audio.pause();
  }
});

audio.addEventListener("loadedmetadata", () => {
  timeEl.textContent = `0:00 / ${formatTime(audio.duration)}`;
});

audio.addEventListener("timeupdate", () => {
  if (!audio.duration) {
    return;
  }

  if (!seeking) {
    seek.value = (audio.currentTime / audio.duration) * 100;
  }

  timeEl.textContent =
    `${formatTime(audio.currentTime)} / ` +
    `${formatTime(audio.duration)}`;
});

seek.addEventListener("pointerdown", () => {
  seeking = true;
});

seek.addEventListener("input", () => {
  if (audio.duration) {
    audio.currentTime =
      (Number(seek.value) / 100) * audio.duration;
  }
});

seek.addEventListener("pointerup", () => {
  seeking = false;
});

vol.addEventListener("input", () => {
  audio.volume = Number(vol.value);
});

audio.addEventListener("play", () => {
  playBtn.textContent = "❚❚ PAUSA";
  player.classList.add("playing");
});

audio.addEventListener("pause", () => {
  playBtn.textContent = "▶ ASCOLTA";
  player.classList.remove("playing");
});

audio.addEventListener("ended", () => {
  playBtn.textContent = "▶ ASCOLTA";
  player.classList.remove("playing");
  seek.value = 0;
  timeEl.textContent = `0:00 / ${formatTime(audio.duration)}`;
});

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

$("dmChangeAccount").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  accessToken = "";
  tokenClient = null;

  requestAccess({ prompt: "select_account" })
    .then(() => location.reload())
    .catch((error) => {
      showMessage(
        "Non sono riuscita a cambiare account.<br><small>" +
        error.message +
        "</small>"
      );
    });
});

(async function init() {
  $("dmDate").textContent = new Date().toLocaleDateString(
    "it-IT",
    {
      day: "numeric",
      month: "short",
      year: "numeric"
    }
  );

  if (!CFG.CLIENT_ID || !CFG.FOLDER_ID) {
    showMessage(
      "Configurazione incompleta.<br>" +
      "Aggiungi <b>CLIENT_ID</b> e <b>FOLDER_ID</b> in config.js."
    );

    return;
  }

  try {
    const hasSavedAccess = loadSavedAuth();

    if (hasSavedAccess) {
      try {
        const files = await listFiles();
        memes = groupFiles(files);

        if (memes.length) {
          await show(getTodayIndex());
          return;
        }

        showMessage(
          "Nessun meme riconosciuto nella cartella."
        );

        return;
      } catch (error) {
        console.error(error);
        localStorage.removeItem(STORAGE_KEY);
      }
    }

    await requestAccess({ prompt: "" });

    const files = await listFiles();
    memes = groupFiles(files);

    console.log("File trovati:", files.length);
    console.log("Meme riconosciuti:", memes.length);

    if (!memes.length) {
      showMessage(
        "Nessun meme riconosciuto.<br>" +
        "Controlla che foto, video o audio siano direttamente nella cartella Drive."
      );

      return;
    }

    await show(getTodayIndex());
  } catch (error) {
    console.error(error);

    showMessage(
      "Accesso a Drive non riuscito.<br><small>" +
      error.message +
      "</small>"
    );
  }
})();