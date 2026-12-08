
const intro = document.getElementById("intro");
const experience = document.getElementById("experience");
const silenceScreen = document.getElementById("silenceScreen");

const enterButton = document.getElementById("enterButton");
const muteButton = document.getElementById("muteButton");
const silenceButton = document.getElementById("silenceButton");
const returnButton = document.getElementById("returnButton");
const volumeSlider = document.getElementById("volume");

const soundscape = document.getElementById("soundscape");
const soundStatus = document.getElementById("soundStatus");
const liveDot = document.querySelector(".live-dot");
const layerCount = document.getElementById("layerCount");
const sceneLabel = document.getElementById("sceneLabel");
const sceneCaption = document.getElementById("sceneCaption");
const activeList = document.getElementById("activeList");

let audioContext;
let masterGain;
let noiseBuffer;
let soundOn = true;
let started = false;

const activeLayers = {};
const names = {
  rain: "Rain",
  train: "Train",
  steps: "Footsteps",
  voices: "Voices"
};

// Create a reusable noise sound for rain and footsteps.
function createNoiseBuffer() {
  const length = audioContext.sampleRate * 3;
  const buffer = audioContext.createBuffer(
    1,
    length,
    audioContext.sampleRate
  );

  const data = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  return buffer;
}

// Start the audio system after the user's first click.
async function startAudio() {
  if (!audioContext) {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    audioContext = new AudioContextClass();

    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.7;
    masterGain.connect(audioContext.destination);

    noiseBuffer = createNoiseBuffer();
  }

  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }

  started = true;
  soundStatus.textContent = "SOUND SYSTEM ACTIVE";
  liveDot.classList.add("on");
}

// Create a looping noise source.
function makeNoise() {
  const source = audioContext.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  return source;
}

// Smoothly connect a sound to the main volume.
function makeGain(value) {
  const gain = audioContext.createGain();
  gain.gain.value = value;
  gain.connect(masterGain);
  return gain;
}

// RAIN: soft, continuous filtered noise.
function startRain() {
  const source = makeNoise();

  const filter = audioContext.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 1100;
  filter.Q.value = 0.55;

  const gain = makeGain(0.24);

  source.connect(filter);
  filter.connect(gain);
  source.start();

  return {
    stop() {
      source.stop();
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    }
  };
}

// TRAIN: a low rumbling sound with a moving mechanical tone.
function startTrain() {
  const noise = makeNoise();

  const filter = audioContext.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 230;

  const noiseGain = makeGain(0.32);
  noise.connect(filter);
  filter.connect(noiseGain);
  noise.start();

  const oscillator = audioContext.createOscillator();
  oscillator.type = "sawtooth";
  oscillator.frequency.value = 58;

  const toneGain = makeGain(0.045);
  oscillator.connect(toneGain);
  oscillator.start();

  const lfo = audioContext.createOscillator();
  lfo.frequency.value = 0.18;

  const lfoGain = audioContext.createGain();
  lfoGain.gain.value = 45;

  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start();

  return {
    stop() {
      noise.stop();
      oscillator.stop();
      lfo.stop();

      noise.disconnect();
      filter.disconnect();
      noiseGain.disconnect();
      oscillator.disconnect();
      toneGain.disconnect();
      lfo.disconnect();
      lfoGain.disconnect();
    }
  };
}

// FOOTSTEPS: repeating soft impacts.
function startSteps() {
  const interval = setInterval(() => {
    if (!audioContext || audioContext.state !== "running") return;

    const now = audioContext.currentTime;

    const oscillator = audioContext.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(105, now);
    oscillator.frequency.exponentialRampToValueAtTime(48, now + 0.16);

    const envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.linearRampToValueAtTime(0.25, now + 0.015);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    oscillator.connect(envelope);
    envelope.connect(masterGain);

    oscillator.start(now);
    oscillator.stop(now + 0.22);

    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    }
  }, 650);

  return {
    stop() {
      clearInterval(interval);
    }
  };
}

// VOICES: layered tones that create a distant, human-like atmosphere.
function startVoices() {
  const frequencies = [196, 246.94, 293.66];
  const oscillators = [];
  const gains = [];

  frequencies.forEach((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;

    const gain = makeGain(0.035);

    oscillator.connect(gain);
    oscillator.start();

    oscillators.push(oscillator);
    gains.push(gain);
  });

  const lfo = audioContext.createOscillator();
  lfo.frequency.value = 0.22;

  const modulation = audioContext.createGain();
  modulation.gain.value = 0.018;

  lfo.connect(modulation);

  gains.forEach(gain => {
    modulation.connect(gain.gain);
  });

  lfo.start();

  return {
    stop() {
      oscillators.forEach(oscillator => {
        oscillator.stop();
        oscillator.disconnect();
      });

      gains.forEach(gain => gain.disconnect());

      lfo.stop();
      lfo.disconnect();
      modulation.disconnect();
    }
  };
}

const soundCreators = {
  rain: startRain,
  train: startTrain,
  steps: startSteps,
  voices: startVoices
};

// Activate or remove one sound.
async function toggleLayer(name) {
  if (!started) {
    await startAudio();
  }

  if (activeLayers[name]) {
    activeLayers[name].stop();
    delete activeLayers[name];
  } else {
    activeLayers[name] = soundCreators[name]();
  }

  updateInterface();
}

// Update the visual environment.
function updateInterface() {
  const activeNames = Object.keys(activeLayers);
  const count = activeNames.length;

  layerCount.innerHTML =
    `${count} <span>SOUND${count === 1 ? "" : "S"} ACTIVE</span>`;

  if (count === 0) {
    sceneLabel.textContent = "AN EMPTY SPACE";
    sceneCaption.textContent = "Nothing has happened here yet.";
    activeList.textContent = "Waiting for your first sound...";
    soundscape.classList.remove("has-sound");
  } else {
    sceneLabel.textContent = "A LIVING ENVIRONMENT";
    sceneCaption.textContent = "Listen. The atmosphere is changing.";
    activeList.textContent = activeNames
      .map(name => names[name])
      .join("  /  ");

    soundscape.classList.add("has-sound");
  }

  document.querySelectorAll(".sound-card").forEach(card => {
    const name = card.dataset.layer;
    const isActive = Boolean(activeLayers[name]);

    card.classList.toggle("active", isActive);
    card.querySelector(".card-status").textContent =
      isActive ? "ACTIVE ✓" : "ADD +";
  });
}

// Enter the experience.
enterButton.addEventListener("click", async () => {
  await startAudio();

  intro.classList.add("hidden");
  experience.classList.remove("hidden");
});

// Activate each sound card.
document.querySelectorAll(".sound-card").forEach(card => {
  card.addEventListener("click", () => {
    toggleLayer(card.dataset.layer);
  });
});

// Master volume control.
volumeSlider.addEventListener("input", () => {
  if (!masterGain) return;

  const volume = Number(volumeSlider.value) / 100;
  masterGain.gain.setTargetAtTime(
    soundOn ? volume : 0,
    audioContext.currentTime,
    0.05
  );
});

// Mute and unmute.
muteButton.addEventListener("click", async () => {
  if (!started) {
    await startAudio();
  }

  soundOn = !soundOn;

  const volume = Number(volumeSlider.value) / 100;

  masterGain.gain.setTargetAtTime(
    soundOn ? volume : 0,
    audioContext.currentTime,
    0.05
  );

  muteButton.textContent = soundOn ? "MUTE" : "UNMUTE";
  soundStatus.textContent = soundOn
    ? "SOUND SYSTEM ACTIVE"
    : "SOUND MUTED";

  liveDot.classList.toggle("on", soundOn);
});

// Remove every active sound.
function removeAllSounds() {
  Object.keys(activeLayers).forEach(name => {
    activeLayers[name].stop();
    delete activeLayers[name];
  });

  updateInterface();
}

// Experience silence.
silenceButton.addEventListener("click", () => {
  removeAllSounds();

  experience.classList.add("hidden");
  silenceScreen.classList.remove("hidden");

  document.body.classList.add("in-silence");
});

// Return to the sound composition.
returnButton.addEventListener("click", () => {
  silenceScreen.classList.add("hidden");
  experience.classList.remove("hidden");

  document.body.classList.remove("in-silence");
});

// Initial interface state.
updateInterface();
