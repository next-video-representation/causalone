// One clock for both models, all scenes and the expanded comparison.
// Each lossless strip has the input and 16 predicted frames.
const gallery = document.querySelector('#video');
const scenes = [...gallery.querySelectorAll('.scene')];
const dialog = document.querySelector('dialog');
const comparison = dialog.querySelector('#comparison');
const controls = gallery.querySelector('.transport');
const toggle = controls.querySelector('.toggle');
const range = controls.querySelector('input');
const counter = controls.querySelector('output');
const marks = controls.querySelector('.marks');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const end = Number(range.max);
let frame = reducedMotion.matches ? end : 0;
let playing = !reducedMotion.matches;
let interval;
let selected = 0;
let highlighted = false;
let detailHighlighted = true;

function annotations(container) {
  return [...container.querySelectorAll('circle[data-path]')].map(ring => ({
    ring,
    track: ring.dataset.path.split(' ').map(point => point.split(','))
  }));
}
const tracks = annotations(gallery);
let detailTracks = [];

function show(index) {
  frame = index;
  document.body.style.setProperty('--frame', frame);
  for (const {ring, track} of [...tracks, ...detailTracks]) {
    const [x,y] = track[frame] || track[0];
    ring.setAttribute('cx', x);
    ring.setAttribute('cy', y);
  }
  range.value = frame;
  range.setAttribute('aria-valuetext', frame ? 'Frame ' + frame + ' of ' + end : 'Input frame');
  counter.value = String(frame).padStart(2,'0') + ' / ' + end;
}

function updatePlayback() {
  clearInterval(interval);
  if (playing && !document.hidden) {
    interval = setInterval(() => show((frame + 1) % (end + 1)), 250);
  }
  toggle.querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
  toggle.querySelector('span').textContent = (playing ? 'Pause' : 'Play') + (dialog.open ? '' : ' all');
}
function updateHighlights() {
  gallery.classList.toggle('show-marks', highlighted);
  dialog.classList.toggle('show-marks', detailHighlighted);
  marks.setAttribute('aria-pressed', dialog.open ? detailHighlighted : highlighted);
}
function changeScene(index) {
  selected = (index + scenes.length) % scenes.length;
  const scene = scenes[selected];
  dialog.querySelector('h2').textContent = scene.querySelector('.scene-name').textContent;
  dialog.querySelector('#observation').textContent = scene.nextElementSibling.textContent;
  comparison.replaceChildren(scene.querySelector('.views').cloneNode(true));
  detailTracks = annotations(comparison);
  show(frame);
}

for (const [i,scene] of scenes.entries()) {
  scene.disabled = false;
  scene.addEventListener('click', () => {
    changeScene(i);
    dialog.querySelector('#dialog-transport').append(controls);
    dialog.showModal();
    updatePlayback();
    updateHighlights();
  });
}
dialog.querySelector('.next').onclick = () => changeScene(selected + 1);
dialog.querySelector('.prev').onclick = () => changeScene(selected - 1);
dialog.querySelector('.close').onclick = () => dialog.close();
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (event.clientX < r.left || event.clientY < r.top || event.clientX > r.right || event.clientY > r.bottom) dialog.close();
});
dialog.addEventListener('keydown', event => {
  if (event.target === range) return;
  if (event.key === 'ArrowLeft') changeScene(selected - 1);
  if (event.key === 'ArrowRight') changeScene(selected + 1);
});
dialog.addEventListener('close', () => {
  gallery.querySelector('.section-head').append(controls);
  comparison.replaceChildren();
  detailTracks = [];
  updateHighlights();
  updatePlayback();
});
toggle.onclick = () => {
  playing = !playing;
  updatePlayback();
};
range.oninput = () => {
  playing = false;
  updatePlayback();
  show(Number(range.value));
};
marks.onclick = () => {
  if (dialog.open) detailHighlighted = !detailHighlighted;
  else highlighted = !highlighted;
  updateHighlights();
};
document.addEventListener('visibilitychange', updatePlayback);
reducedMotion.addEventListener('change', event => {
  if (event.matches) {
    playing = false;
    updatePlayback();
  }
});
window.addEventListener('beforeprint', () => {
  clearInterval(interval);
  for (const scene of scenes) {
    const poster = Number(scene.closest('figure').style.getPropertyValue('--poster'));
    for (const {ring,track} of annotations(scene)) {
      const [x,y] = track[poster] || track[0];
      ring.setAttribute('cx',x);
      ring.setAttribute('cy',y);
    }
  }
});
window.addEventListener('afterprint', () => {show(frame); updatePlayback()});
controls.hidden = false;
show(frame);
updateHighlights();
updatePlayback();

const links = [...document.querySelectorAll('nav a')];
const sections = links.map(link => document.querySelector(link.hash));
function updateNavigation() {
  let current = 0;
  for (const [i,section] of sections.entries()) {
    if (section.getBoundingClientRect().top <= 117) current = i;
  }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = links.length - 1;
  links.forEach((link,i) => {
    if (i === current) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll',updateNavigation,{passive:true});
window.addEventListener('resize',updateNavigation);
updateNavigation();
