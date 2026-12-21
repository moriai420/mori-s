// SUONERIE
// carica un audio, scegli il pezzo (max 29 s) e crea un file da salvare su iPhone

(() => {
  const $ = (id) => document.getElementById(id);

  const fileIn = $("ringFile");
  if (!fileIn) return;

  const MAX = 29;
  const SR = 44100;

  const info = $("ringInfo");
  const editor = $("ringEditor");
  const wave = $("ringWave");
  const wg = wave.getContext("2d");

  const startR = $("ringStart");
  const lenR = $("ringLen");
  const rangeLbl = $("ringRange");
  const fadeCb = $("ringFade");

  const playBtn = $("ringPlayBtn");
  const makeBtn = $("ringMakeBtn");
  const statusEl = $("ringStatus");

  const resBox = $("ringResult");
  const resAudio = $("ringResultAudio");
  const shareBtn = $("ringShareBtn");
  const dlLink = $("ringDownload");

  let audioContext = null;
  let sourceBuffer = null;
  let peaks = [];
  let ringtoneName = "suoneria";

  let start = 0;
  let length = MAX;

  let previewSource = null;
  let previewStartTime = 0;
  let isPlaying = false;
  let animationId = 0;

  let resultFile = null;
  let resultUrl = "";

  const getAudioContext = () => {
    if (!audioContext) {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      audioContext = new AudioContextClass();
    }

    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    return audioContext;
  };

  const formatTime = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const rest = seconds - minutes * 60;

    return `${minutes}:${rest.toFixed(1).padStart(4, "0")}`;
  };

  const setStatus = (text) => {
    statusEl.textContent = text || "";
  };

  function updateRangeLabel() {
    rangeLbl.textContent =
      `${formatTime(start)} → ${formatTime(start + length)} ` +
      `(${length.toFixed(1)} s)`;
  }

  function computePeaks() {
    const bars = 600;
    const channels = sourceBuffer.numberOfChannels;
    const samplesPerBar = Math.max(
      1,
      Math.floor(sourceBuffer.length / bars)
    );

    peaks = new Array(bars).fill(0);

    for (let channel = 0; channel < channels; channel++) {
      const data = sourceBuffer.getChannelData(channel);

      for (let bar = 0; bar < bars; bar++) {
        let maximum = 0;
        const from = bar * samplesPerBar;
        const to = Math.min(
          sourceBuffer.length,
          from + samplesPerBar
        );

        for (
          let sample = from;
          sample < to;
          sample += Math.max(1, Math.floor(samplesPerBar / 40))
        ) {
          const value = Math.abs(data[sample]);

          if (value > maximum) {
            maximum = value;
          }
        }

        if (maximum > peaks[bar]) {
          peaks[bar] = maximum;
        }
      }
    }
  }

  function drawWaveform(playhead = null) {
    const width = wave.width;
    const height = wave.height;

    const styles = getComputedStyle(document.documentElement);

    const background =
      styles.getPropertyValue("--lcd-bg").trim() || "#22b3a0";
    const foreground =
      styles.getPropertyValue("--pink").trim() || "#a98bec";
    const soft =
      styles.getPropertyValue("--pink-soft").trim() || "#d9c8fb";

    wg.fillStyle = background;
    wg.fillRect(0, 0, width, height);

    if (!sourceBuffer) return;

    const selectionStart = (start / sourceBuffer.duration) * width;
    const selectionEnd =
      ((start + length) / sourceBuffer.duration) * width;

    wg.fillStyle = "rgba(255, 255, 255, 0.18)";
    wg.fillRect(
      selectionStart,
      0,
      selectionEnd - selectionStart,
      height
    );

    peaks.forEach((peak, index) => {
      const barHeight = Math.max(2, peak * (height - 10));
      const isSelected =
        index >= selectionStart && index <= selectionEnd;

      wg.fillStyle = isSelected ? soft : foreground;
      wg.globalAlpha = isSelected ? 1 : 0.55;
      wg.fillRect(index, (height - barHeight) / 2, 1, barHeight);
    });

    wg.globalAlpha = 1;
    wg.strokeStyle = "#ffffff";
    wg.lineWidth = 2;
    wg.strokeRect(
      selectionStart + 1,
      1,
      Math.max(2, selectionEnd - selectionStart - 2),
      height - 2
    );

    if (playhead !== null) {
      const playheadX =
        ((start + playhead) / sourceBuffer.duration) * width;

      wg.fillStyle = "#ffffff";
      wg.fillRect(playheadX - 1, 0, 2, height);
    }
  }

  function setStart(value, fromSlider = false) {
    if (!sourceBuffer) return;

    start = Math.max(
      0,
      Math.min(sourceBuffer.duration - length, value)
    );

    if (!fromSlider) {
      startR.value = start;
    }

    updateRangeLabel();
    drawWaveform();
  }

  function setLength(value) {
    if (!sourceBuffer) return;

    length = Math.max(
      Math.min(5, sourceBuffer.duration),
      Math.min(MAX, sourceBuffer.duration, value)
    );

    start = Math.max(
      0,
      Math.min(sourceBuffer.duration - length, start)
    );

    startR.max = Math.max(0, sourceBuffer.duration - length);
    startR.value = start;

    updateRangeLabel();
    drawWaveform();
  }

  function stopPreview() {
    if (previewSource) {
      try {
        previewSource.onended = null;
        previewSource.stop();
      } catch {}

      previewSource = null;
    }

    isPlaying = false;
    cancelAnimationFrame(animationId);
    playBtn.textContent = "▶ ANTEPRIMA";
    drawWaveform();
  }

  function startPreview() {
    if (!sourceBuffer) return;

    const mainAudio = $("audioPlayer");

    if (mainAudio && !mainAudio.paused) {
      mainAudio.pause();
    }

    const context = getAudioContext();

    previewSource = context.createBufferSource();
    previewSource.buffer = sourceBuffer;

    const gain = context.createGain();
    previewSource.connect(gain);
    gain.connect(context.destination);

    const fade =
      fadeCb.checked ? Math.min(0.4, length / 4) : 0;
    const startTime = context.currentTime + 0.05;

    if (fade) {
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(
        1,
        startTime + fade
      );
      gain.gain.setValueAtTime(
        1,
        startTime + length - fade
      );
      gain.gain.linearRampToValueAtTime(
        0,
        startTime + length
      );
    }

    previewSource.start(startTime, start, length);
    previewStartTime = startTime;
    isPlaying = true;
    playBtn.textContent = "■ STOP";

    previewSource.onended = stopPreview;

    const updatePlayhead = () => {
      if (!isPlaying) return;

      drawWaveform(
        Math.max(0, context.currentTime - previewStartTime)
      );

      animationId = requestAnimationFrame(updatePlayhead);
    };

    updatePlayhead();
  }

  playBtn.addEventListener("click", () => {
    if (isPlaying) {
      stopPreview();
    } else {
      startPreview();
    }
  });

  async function decodeAudio(arrayBuffer) {
    const context = getAudioContext();

    return new Promise((resolve, reject) => {
      const promise = context.decodeAudioData(
        arrayBuffer,
        resolve,
        reject
      );

      if (promise && promise.catch) {
        promise.catch(reject);
      }
    });
  }

  fileIn.addEventListener("change", async () => {
    const file = fileIn.files && fileIn.files[0];

    if (!file) return;

    stopPreview();
    resBox.hidden = true;
    setStatus("carico e leggo l’audio...");

    info.textContent = file.name;

    try {
      sourceBuffer = await decodeAudio(await file.arrayBuffer());
    } catch (error) {
      console.error(error);

      sourceBuffer = null;
      editor.hidden = true;
      info.textContent = "nessun file caricato.";
      setStatus(
        "non riesco a leggere questo file. prova con mp3, m4a o wav."
      );

      return;
    }

    ringtoneName =
      file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[^\w\- ]+/g, "")
        .trim()
        .slice(0, 40) || "suoneria";

    computePeaks();

    length = Math.min(MAX, sourceBuffer.duration);
    start = 0;

    lenR.min = Math.min(5, sourceBuffer.duration);
    lenR.max = Math.min(MAX, sourceBuffer.duration);
    lenR.value = length;

    startR.max = Math.max(0, sourceBuffer.duration - length);
    startR.value = 0;

    info.textContent =
      `${file.name} · durata ${formatTime(sourceBuffer.duration)}` +
      (sourceBuffer.duration < MAX
        ? " (più corto di 29 s: uso tutto il brano)"
        : "");

    editor.hidden = false;
    setStatus("");
    updateRangeLabel();
    drawWaveform();
  });

  startR.addEventListener("input", () => {
    setStart(Number(startR.value), true);
  });

  lenR.addEventListener("input", () => {
    setLength(Number(lenR.value));
  });

  let dragOffset = null;

  const pointerToTime = (event) => {
    const rectangle = wave.getBoundingClientRect();

    return (
      ((event.clientX - rectangle.left) / rectangle.width) *
      sourceBuffer.duration
    );
  };

  wave.addEventListener("pointerdown", (event) => {
    if (!sourceBuffer) return;

    wave.setPointerCapture(event.pointerId);

    const clickedTime = pointerToTime(event);

    dragOffset =
      clickedTime >= start && clickedTime <= start + length
        ? clickedTime - start
        : length / 2;

    setStart(clickedTime - dragOffset);
  });

  wave.addEventListener("pointermove", (event) => {
    if (dragOffset === null || !sourceBuffer) return;

    setStart(pointerToTime(event) - dragOffset);
  });

  ["pointerup", "pointercancel"].forEach((eventName) => {
    wave.addEventListener(eventName, () => {
      dragOffset = null;
    });
  });

  async function renderSelection() {
    const OfflineAudioContextClass =
      window.OfflineAudioContext || window.webkitOfflineAudioContext;

    const frameCount = Math.round(length * SR);
    const offlineContext = new OfflineAudioContextClass(
      2,
      frameCount,
      SR
    );

    const source = offlineContext.createBufferSource();
    source.buffer = sourceBuffer;

    const gain = offlineContext.createGain();
    source.connect(gain);
    gain.connect(offlineContext.destination);

    const fade =
      fadeCb.checked ? Math.min(0.4, length / 4) : 0;

    if (fade) {
      gain.gain.setValueAtTime(0, 0);
      gain.gain.linearRampToValueAtTime(1, fade);
      gain.gain.setValueAtTime(1, length - fade);
      gain.gain.linearRampToValueAtTime(0, length);
    }

    source.start(0, start, length);

    return offlineContext.startRendering();
  }

  async function recordSelection(audioBuffer) {
    if (!window.MediaRecorder) {
      throw new Error("MediaRecorder non supportato");
    }

    const mimeTypes = [
      "audio/mp4;codecs=mp4a.40.2",
      "audio/mp4",
      "audio/aac"
    ];

    const mimeType = mimeTypes.find((type) =>
      MediaRecorder.isTypeSupported(type)
    );

    if (!mimeType) {
      throw new Error("Registrazione AAC/MP4 non supportata");
    }

    const context = getAudioContext();
    const destination = context.createMediaStreamDestination();
    const source = context.createBufferSource();

    source.buffer = audioBuffer;
    source.connect(destination);

    const recorder = new MediaRecorder(destination.stream, {
      mimeType,
      audioBitsPerSecond: 128000
    });

    const chunks = [];

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size) {
        chunks.push(event.data);
      }
    };

    const recordingFinished = new Promise((resolve) => {
      recorder.onstop = resolve;
    });

    recorder.start();

    await new Promise((resolve) => {
      source.onended = resolve;
      source.start();
    });

    await new Promise((resolve) => setTimeout(resolve, 250));

    recorder.stop();
    await recordingFinished;

    if (!chunks.length) {
      throw new Error("Nessun audio registrato");
    }

    return new Blob(chunks, { type: mimeType });
  }

  function encodeWav(audioBuffer) {
    const sampleCount = audioBuffer.length;
    const channels = 2;

    const bytesPerSample = 2;
    const dataSize = sampleCount * channels * bytesPerSample;
    const fileSize = 44 + dataSize;

    const buffer = new ArrayBuffer(fileSize);
    const view = new DataView(buffer);

    const writeText = (offset, text) => {
      [...text].forEach((character, index) => {
        view.setUint8(offset + index, character.charCodeAt(0));
      });
    };

    writeText(0, "RIFF");
    view.setUint32(4, fileSize - 8, true);
    writeText(8, "WAVE");
    writeText(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, audioBuffer.sampleRate, true);
    view.setUint32(
      28,
      audioBuffer.sampleRate * channels * bytesPerSample,
      true
    );
    view.setUint16(32, channels * bytesPerSample, true);
    view.setUint16(34, 16, true);
    writeText(36, "data");
    view.setUint32(40, dataSize, true);

    const left = audioBuffer.getChannelData(0);
    const right =
      audioBuffer.numberOfChannels > 1
        ? audioBuffer.getChannelData(1)
        : left;

    let offset = 44;

    for (let sample = 0; sample < sampleCount; sample++) {
      const leftValue = Math.max(
        -1,
        Math.min(1, left[sample])
      );
      const rightValue = Math.max(
        -1,
        Math.min(1, right[sample])
      );

      view.setInt16(
        offset,
        leftValue * 32767,
        true
      );
      view.setInt16(
        offset + 2,
        rightValue * 32767,
        true
      );

      offset += 4;
    }

    return new Blob([buffer], { type: "audio/wav" });
  }

  makeBtn.addEventListener("click", async () => {
    if (!sourceBuffer) return;

    stopPreview();
    makeBtn.disabled = true;
    resBox.hidden = true;
    setStatus("creo la suoneria...");

    try {
      const renderedBuffer = await renderSelection();

      let blob;
      let extension = "m4r";
      let kind = "";

      try {
        setStatus("registro la suoneria selezionata...");
        blob = await recordSelection(renderedBuffer);
      } catch (error) {
        console.error(error);

        blob = encodeWav(renderedBuffer);
        extension = "wav";
        kind = "wav";
      }

      if (resultUrl) {
        URL.revokeObjectURL(resultUrl);
      }

      resultUrl = URL.createObjectURL(blob);

      const fileName = `${ringtoneName}_suoneria.${extension}`;

      resultFile = {
        blob,
        fname: fileName,
        ext: extension
      };

      resAudio.src = resultUrl;
      dlLink.href = resultUrl;
      dlLink.download = fileName;

      $("ringSteps").hidden = extension === "wav";

      shareBtn.textContent = extension === "wav"
        ? "📲 CONDIVIDI IL FILE"
        : "📲 SALVA SU IPHONE (come suoneria)";

      resBox.hidden = false;

      setStatus(
        kind === "wav"
          ? "questo browser non supporta la registrazione AAC: ho creato un .wav. Aprilo con GarageBand oppure riprova da Safari aggiornato."
          : `fatto! ${fileName} · ${length.toFixed(1)} s`
      );

      resBox.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
      });
    } catch (error) {
      console.error(error);
      setStatus(
        "qualcosa è andato storto nel creare la suoneria. riprova."
      );
    }

    makeBtn.disabled = false;
  });

  shareBtn.addEventListener("click", async () => {
    if (!resultFile) return;

    const { blob, fname, ext } = resultFile;

    const filesToTry =
      ext === "wav"
        ? [
            new File([blob], fname, {
              type: "audio/wav"
            })
          ]
        : [
            new File([blob], fname, {
              type: "audio/x-m4r"
            }),
            new File([blob], fname, {
              type: "audio/mp4"
            })
          ];

    for (const file of filesToTry) {
      try {
        if (
          navigator.canShare &&
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            files: [file],
            title: fname
          });

          return;
        }
      } catch (error) {
        if (error && error.name === "AbortError") {
          return;
        }
      }
    }

    dlLink.click();

    setStatus(
      "condivisione non disponibile qui: ho scaricato il file. aprilo da File e segui i passaggi qui sotto."
    );
  });
})();



