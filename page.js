// Every strip contains the input and the same sixteen frame indices.
// A single index advances the photographs and the SVG annotations together.
document.querySelectorAll(".sequence").forEach((figure) => {
  const control = figure.querySelector(".playback");
  const button = control.querySelector("button");
  const range = control.querySelector("input");
  const counter = control.querySelector("output");
  const tracks = Array.from(figure.querySelectorAll("circle"), (ring) => ({
    ring,
    points: ring.dataset.path.split(" ").map((pair) => pair.split(",").map(Number)),
  }));
  const end = Number(range.max);
  let timer;
  let frame = Number(range.value);
  let restart = true;

  function show(next) {
    frame = next;
    figure.style.setProperty("--frame", frame);
    for (const {ring, points} of tracks) {
      const [x, y] = points[points.length === 1 ? 0 : frame];
      ring.setAttribute("cx", x);
      ring.setAttribute("cy", y);
    }
    range.value = frame;
    counter.value = frame === 0 ? "Input" : "Frame " + frame + " / " + end;
    range.setAttribute("aria-valuetext", frame === 0 ? "Input frame" : "Frame " + frame + " of " + end);
  }

  function pause() {
    clearInterval(timer);
    timer = undefined;
    button.textContent = "Play";
  }

  function play() {
    document.dispatchEvent(new Event("pause-sequences"));
    if (restart || frame === end) show(0);
    restart = false;
    button.textContent = "Pause";
    // Four frames a second gives readers twice the original viewing time.
    timer = setInterval(() => {
      show(frame + 1);
      if (frame === end) pause();
    }, 250);
  }

  document.addEventListener("pause-sequences", pause);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("pagehide", pause);
  button.addEventListener("click", () => timer === undefined ? play() : pause());
  range.addEventListener("input", () => {
    pause();
    restart = false;
    show(Number(range.value));
  });
  show(frame);
  control.hidden = false;
});

const switcher = document.querySelector(".example-switch");
const tabs = Array.from(switcher.querySelectorAll("[role=tab]"));
const panels = tabs.map(tab => document.getElementById(tab.getAttribute("aria-controls")));

function choose(index, focus = false) {
  document.dispatchEvent(new Event("pause-sequences"));
  for (const [i, tab] of tabs.entries()) {
    const selected = i === index;
    panels[i].hidden = !selected;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  if (focus) tabs[index].focus();
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => choose(index));
  tab.addEventListener("keydown", (event) => {
    const positions = {
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    if (Object.hasOwn(positions, event.key)) {
      event.preventDefault();
      choose(positions[event.key], true);
    }
  });
});
switcher.hidden = false;

// Pause on the current frames for printing and include the experimental notes.
const notes = document.querySelector("#measurements details");
let savedNotes;
window.addEventListener("beforeprint", () => {
  document.dispatchEvent(new Event("pause-sequences"));
  savedNotes = notes.open;
  notes.open = true;
});
window.addEventListener("afterprint", () => { notes.open = savedNotes; });
