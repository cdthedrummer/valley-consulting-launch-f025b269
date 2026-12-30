const journey = document.querySelector('.journey');
const stage = document.querySelector('.stage');
const art = document.querySelector('.art');
const report = document.querySelector('.report');
const sheets = [...report.querySelectorAll('.sheet')];
const chapters = [...document.querySelectorAll('.opening, .story section')];
const collection = document.querySelector('#collection');
const slot = collection.querySelector('.slot');
const rail = document.querySelector('.rail');
const [previous, next] = rail.querySelectorAll('button');
const unfold = rail.querySelector('.unfold');
const still = matchMedia('(prefers-reduced-motion: reduce), (max-height: 649px)');
const sheetAngles = sheets.map(el => parseFloat(getComputedStyle(el).getPropertyValue('--angle')));

// x/y are offsets in percent of the report's width. Each layer follows its own path.
const separated = [
  [-6, -4, -12, .88], [-37, -19, -9, .86], [22, -20, 8, .84],
  [-4, 19, -6, .92], [8, 7, 9, 1]
];
const deciding = [
  [6, 0, 2, 1], [-36, -17, 0, .86], [22, -18, 0, .88],
  [-7, 15, 0, .95], [-24, 10, -6, .85]
];
const aligned = [
  [4, 1, -5, 1], [-5, 0, -5, 1], [-5, 2, -5, 1], [1, 0, -5, 1], [-1, 0, -2, 1]
];
const teaching = [
  [-4, 0, -7, .98], [-11, 0, 5, .98], [-8, -3, 8, .93],
  [-5, -3, -3, .98], [-14, 2, -3, .9]
];
const automated = [
  [-4, 0, -5, 1], [-13, 1, -5, 1], [-12, 2, -5, 1],
  [-6, -1, -5, 1], [-21, 6, -7, .85]
];
const assessed = [
  [-4, 1, -9, .95], [-9, 7, 2, .95], [-9, -2, 4, .95],
  [-7, -2, -7, .95], [-22, 4, -4, .85]
];
const origins = sheetAngles.map(angle => [0, 0, angle, 1]);
// Start with the note on the left so the handoff labels stay legible.
const handoff = [...origins.slice(0, -1), [-32, 6, -8, 1]];
const poses = [handoff, origins, separated, deciding, automated, assessed, teaching, aligned];
const reportStart = poses.indexOf(origins);
const last = poses.length - 1;
// One scene per ordinary page scroll, with extra reading room for the launch.
const stride = 90;
const hold = 50;
const rollout = last - 1;
const travel = last * stride + hold;
journey.style.setProperty('--travel', travel + 'svh');
journey.style.setProperty('--rollout', rollout * stride + 'svh');
const scaleAnchor = document.getElementById('scale');

function currentStep() {
  const y = Math.max(0, Math.min(1, scrollY / distance)) * travel;
  if (y <= rollout * stride) return y / stride;
  return Math.max(rollout, (y - hold) / stride);
}

function sceneTop(scene) {
  const y = scene * stride + (scene === last ? hold : 0);
  return distance * y / travel;
}
const mix = (a, b, t) => a + (b - a) * t;
function ease(t) {
  const p = Math.min(1, Math.max(0, t));
  return p * p * (3 - 2 * p);
}

// The same timeline drives both the scrolling object and the still illustrations.
function annotate(el, scene) {
  // Keep report-specific timings relative to "Work, Recomposed".
  const step = scene - reportStart;
  el.style.setProperty('--routing', 1 - ease(scene / .64));
  el.style.setProperty('--mismatch', ease((step + .6) / .52) * (1 - ease(step / .55)));
  const reveal = start => ease((step - start) / .35);
  el.style.setProperty('--dates', reveal(.42) * (1 - reveal(2.61)));
  el.style.setProperty('--fixed', reveal(2.15));
  el.style.setProperty('--checked', reveal(2.64));
  el.style.setProperty('--run', reveal(1.58) * (1 - reveal(5.13)));
  el.style.setProperty('--notes', 1 - reveal(2.32));
  el.style.setProperty('--monday', reveal(2.32) - reveal(3.32));
  el.style.setProperty('--value', reveal(3.32) - reveal(4.32));
  el.style.setProperty('--guide', reveal(4.32));
  const fold = 1 - reveal(5.05);
  el.style.setProperty('--spread', reveal(4.4) * fold);
  el.style.setProperty('--first', reveal(4.44) * fold);
  el.style.setProperty('--second', reveal(4.49) * fold);
  el.style.setProperty('--dashboard', reveal(3.48) - reveal(5.15));
}

// Print a fixed view from the same artwork for motion-free reading.
function printView(pose) {
  const copy = report.cloneNode(true);
  copy.className = 'print';
  copy.setAttribute('aria-hidden', 'true');
  annotate(copy, poses.indexOf(pose));
  copy.querySelectorAll('.sheet').forEach((sheet, i) => {
    const [x, y, angle, scale] = pose[i];
    // Translation percentages in CSS are relative to the sheet, not its parent.
    const width = sheets[i].offsetWidth;
    const height = sheets[i].offsetHeight;
    sheet.style.transform = `translate(${x * report.offsetWidth / width}%,${y * report.offsetWidth / height}%) rotate(${angle}deg) scale(${scale})`;
  });
  return copy;
}

let distance, dx, dy, ratio, size, frame;
function measure() {
  // Keep the fragment at the actual scroll position, even on a direct #scale visit.
  const anchorParent = still.matches ? chapters[rollout] : journey;
  if (scaleAnchor.parentElement !== anchorParent) anchorParent.prepend(scaleAnchor);
  if (still.matches) {
    stage.style.removeProperty('--lift');
    document.body.classList.remove('at-start', 'dark-rail');
    if (!slot.firstChild) {
      slot.append(printView(aligned));
      chapters.slice(1).forEach((el,i) => el.querySelector('.kicker').after(printView(poses[i+1])));
    }
    [art, report, ...sheets, ...chapters, rail, collection].forEach(el => {
      el.removeAttribute('style');
      el.inert = false;
    });
    return;
  }
  slot.replaceChildren();
  document.querySelectorAll('.story .print').forEach(el => el.remove());
  distance = journey.offsetHeight - stage.offsetHeight;
  const target = slot.getBoundingClientRect();
  size = art.offsetWidth;
  ratio = target.width / size;
  dx = target.left + target.width / 2 - art.offsetLeft;
  dy = target.top + scrollY - distance + target.height / 2 - art.offsetTop;
  draw();
}

function draw() {
  frame = null;
  if (still.matches) return;
  const step = currentStep();
  const beat = Math.min(last - 1, Math.floor(step));
  const local = step - beat;
  const reveal = step - (last - 1);
  const pull = ease(reveal);
  const lift = ease((step / reportStart - .18) / .64);
  stage.style.setProperty('--lift', lift);
  document.body.classList.toggle('at-start', lift < .88);
  document.body.classList.toggle('dark-rail', lift < .09);
  const progress = step - reportStart;
  const zoom = mix(1 - .16 * (ease(progress) - ease(progress - 2.55)), ratio, pull);
  art.style.transform = `translate(${dx * pull}px,${dy * pull}px) scale(${zoom})`;
  annotate(report, step);
  sheets.forEach((sheet, i) => {
    const t = ease((local - i * .042) / .8);
    const [x,y,angle,scale] = poses[beat][i].map((v,j) => mix(v,poses[beat + 1][i][j],t));
    sheet.style.transform = `translate(${x * size / 100}px,${y * size / 100}px) rotate(${angle}deg) scale(${scale})`;
  });
  const scene = Math.round(step);
  chapters.forEach((el, i) => {
    const active = i === scene && reveal < .25;
    // Both layers participate in the wipe. Only the active one accepts focus.
    const shown = active || (i <= reportStart && step < reportStart);
    if (el.inert !== !active) el.inert = !active;
    if (el.style.opacity === (shown ? '1' : '0')) return;
    el.style.opacity = shown ? '1' : '0';
    el.style.visibility = shown ? 'visible' : 'hidden';
  });
  previous.disabled = scene === 0;
  unfold.href = scene === 0 ? '#recomposed' : scene >= last - 1 ? '#collection' : '#unfold';
  rail.style.opacity = 1 - ease(reveal / .38);
  rail.inert = reveal > .35;
  collection.style.opacity = ease((reveal - .34) / .6);
  collection.style.pointerEvents = reveal < .65 ? 'none' : '';
}

function changeScene(direction) {
  const current = Math.round(currentStep());
  const target = Math.min(last, Math.max(0, current + direction));
  if (target === last) collection.focus({preventScroll:true});
  window.scrollTo({top:sceneTop(target),behavior:'smooth'});
}
previous.onclick = () => changeScene(-1);
next.onclick = () => changeScene(1);
unfold.onclick = e => {
  e.preventDefault();
  changeScene(1);
};
window.addEventListener('scroll', () => {
  if (!frame && !still.matches) frame = requestAnimationFrame(draw);
}, {passive:true});
window.addEventListener('resize', measure);
still.addEventListener('change', measure);
for (const link of document.querySelectorAll('.explore, #recomposed .read')) {
  link.onclick = e => {
    if (still.matches || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    changeScene(1);
  };
}
measure();

// A direct link can land before the dynamic module sizes the scroll journey.
if (location.hash === '#scale' || location.hash === '#collection') {
  document.querySelector(location.hash).scrollIntoView();
} else if (['#recomposed', '#unfold'].includes(location.hash)) {
  const target = document.querySelector(location.hash);
  if (still.matches) target.scrollIntoView();
  else window.scrollTo(0, sceneTop(chapters.indexOf(target)));
}

// Keep the map and the controls tied to the section the reader can see.
const decision = document.querySelector('#adoption');
const blueprint = decision.querySelector('.blueprint');
const panel = decision.querySelector('.map-panel');
const sections = [...decision.querySelectorAll('.decisions section')];
const [back, forward] = decision.querySelectorAll('.map-controls button');
const status = decision.querySelector('output');
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function readingLine() {
  const top = decision.querySelector('.kicker').getBoundingClientRect().bottom;
  return top + (getComputedStyle(panel.parentElement).display === 'block' &&
    getComputedStyle(panel).position === 'sticky' ? panel.offsetHeight : 0);
}

function updateMap() {
  if (!decision.open) return;
  const line = readingLine() + 55;
  let index = 0;
  sections.forEach((section, i) => {
    if (section.getBoundingClientRect().top <= line) index = i;
  });
  if (Number(blueprint.dataset.step) === index) return;
  blueprint.dataset.step = index;
  back.disabled = index === 0;
  forward.disabled = index === sections.length - 1;
  status.textContent = '0' + (index + 1) + ' / 0' + sections.length + ' · ' + sections[index].dataset.label;
}

function goToDecision(direction) {
  const section = sections[Number(blueprint.dataset.step) + direction];
  if (!section) return;
  decision.scrollBy({
    top: section.getBoundingClientRect().top - readingLine() - 12,
    behavior: motion.matches ? 'instant' : 'smooth'
  });
}

back.onclick = () => goToDecision(-1);
forward.onclick = () => goToDecision(1);
decision.addEventListener('scroll', updateMap, {passive:true});
window.addEventListener('resize', updateMap);

// Let visitors review and send their own note in their email app.
const note = document.querySelector('#brief');
const draft = document.querySelector('#contact .draft');
draft.addEventListener('click', event => {
  if (!note.value.trim()) return;
  event.preventDefault();
  // Keep the visitor's note out of link URLs collected by page analytics.
  window.location.href = draft.href + '&body=' + encodeURIComponent(note.value.trim());
});

// Native dialogs retain keyboard focus and history links work in the offline preview too.
const dialogs = [...document.querySelectorAll('dialog')];
function closePage() {
  if (history.state?.fromCollection) history.back();
  else if (location.hash === '#contact' || location.hash === '#about') {
    history.replaceState(null, '', '#top');
    syncPage();
    document.querySelector('.brand').focus();
    window.scrollTo(0, 0);
  } else {
    history.replaceState(null, '', '#collection');
    syncPage();
    collection.scrollIntoView();
    collection.focus({preventScroll:true});
  }
}
for (const dialog of dialogs) {
  const close = document.createElement('button');
  close.textContent = '×';
  close.setAttribute('aria-label', 'Close');
  close.onclick = closePage;
  dialog.querySelector('.kicker').append(close);
  dialog.oncancel = e => {
    e.preventDefault();
    closePage();
  };
  dialog.onclick = e => {
    const bounds = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < bounds.left || e.clientX > bounds.right ||
      e.clientY < bounds.top || e.clientY > bounds.bottom)) closePage();
  };
  document.querySelectorAll(`a[href="#${dialog.id}"]`).forEach(link => {
    link.onclick = e => {
      if (e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
      e.preventDefault();
      if (link.closest('dialog')) {
        history.replaceState(history.state, '', link.hash);
      } else {
        history.pushState({fromCollection:true}, '', link.hash);
      }
      syncPage();
    };
  });
}
function syncPage() {
  for (const dialog of dialogs) {
    if (dialog.open && location.hash !== '#' + dialog.id) dialog.close();
  }
  for (const dialog of dialogs) {
    if (location.hash === '#' + dialog.id && !dialog.open) {
      dialog.querySelectorAll('figure').forEach((figure, i) => {
        if (!figure.querySelector('.print')) figure.prepend(printView(i ? automated : separated));
      });
      dialog.showModal();
      dialog.scrollTop = 0;
      if (dialog === decision) updateMap();
    }
  }
}
window.addEventListener('hashchange', syncPage);
syncPage();
