// Poses measured from the reel. The origin is the centre of the round part
// of the keyhole. Distances are fractions of the length of the key.
// Seconds, tip x/y, in-plane angle, roll, yaw, depth inside the lock.
const poses = [
  // Lift on the first tap, then meet the original turn on the music cue.
  [0, 0.5, 0.98, 0, 0, 0, 0],
  [0.18, 0.51, 0.915, -4, 0, 0, 0],
  [0.85, 0.55, 0.81, -10, 0, 0, 0],
  [1.65, 0.615, 0.64, -21, 0, 0, 0],
  [2.16, 0.65, 0.43, -34, 0, 0, 0],
  [2.4, 0.65, 0.26, -53, 0, 0, 0],
  [2.5, 0.49, 0.08, -88, 4, 0, 0],
  [2.6, 0.38, 0.025, -124, 15, 0, 0],
  [2.8, 0.195, 0.135, -163, 80, 0, 0],
  [3.0, 0.14, 0.085, -174, 142, 0, 0],
  [3.2, 0.1, 0.06, -179, 173, 0, 0],
  [3.45, 0.045, 0.047, -180, 180, 0, 0],
  [3.7, 0.006, 0.048, -180, 180, 0, 0.035],
  [3.95, 0, 0.05, -180, 180, 7, 0.105],
  [4.25, 0, 0.05, -180, 180, 19, 0.146],
  [4.6, 0, 0.05, -180, 180, 39, 0.202],
  [5.0, 0, 0.05, -180, 180, 58, 0.238],
  [5.4, 0, 0.05, -180, 180, 72, 0.245],
  [5.8, 0, 0.05, -180, 180, 78, 0.25],
  [6.15, 0, 0.05, -180, 180, 82, 0.26],
  [6.5, 0, 0.05, -180, 180, 87, 0.27],
  [6.8, 0, 0.05, -180, 180, 89.4, 0.27],
];
// Smooth the sampled trajectory without overshooting at reversals or holds.
function poseAt(seconds) {
  const index = poses.findIndex(([time]) => time > seconds);
  if (index === 0) return poses[0];
  if (index < 0) return poses.at(-1);
  const a = poses[index - 1],
    b = poses[index],
    dt = b[0] - a[0],
    t = (seconds - a[0]) / dt;
  return a.map((value, i) => {
    const slope = (j) => {
      if (j === 0 || j === poses.length - 1) return 0;
      const u = poses[j - 1],
        v = poses[j],
        w = poses[j + 1];
      const left = (v[i] - u[i]) / (v[0] - u[0]),
        right = (w[i] - v[i]) / (w[0] - v[0]);
      return left * right > 0 ? (2 * left * right) / (left + right) : 0;
    };
    return (
      value +
      (b[i] - value) * t * t * (3 - 2 * t) +
      dt * t * (1 - t) * ((1 - t) * slope(index - 1) - t * slope(index))
    );
  });
}

export function progress(seconds, start, end) {
  const t = Math.max(0, Math.min(1, (seconds - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function drawOpening(cover, seconds) {
  const [, x, y, angle, roll, yaw, depth] = poseAt(seconds);
  const key = cover.querySelector('#key');
  // Pivot the bow towards the viewer. Only the length of shaft still
  // outside the lock remains visible; the inserted teeth are occluded.
  key.style.transform = `translateX(${100 * x}%) translateY(${(y * 100 * 128) / 49}%) rotateZ(${angle}deg) rotateY(${yaw}deg) translateX(${depth * 100}%)`;
  // The symmetric bow stays broadside while the cut bit rolls underneath the shaft.
  key.style.setProperty('--bit-roll', roll + 'deg');
  key.style.setProperty('--insert', Math.min(depth, 0.245) * 100 + '%');
  // Fade to the solid edge before the embossed faces become thin stripes.
  key.style.setProperty('--teeth', 1 - progress(seconds, 4.45, 4.97));
  key.style.setProperty('--edge', progress(seconds, 4.72, 5.92));
  key.style.setProperty('--face', 1 - progress(seconds, 5.47, 6.46));
  key.parentElement.style.setProperty(
    '--lift',
    progress(seconds, 0, 2.4) * (1 - progress(seconds, 3.65, 5.5)),
  );
  cover.classList.toggle('lifting', seconds > 0);
  cover.querySelector('.intro').style.opacity = 1 - progress(seconds, 0, 0.68);
  cover.querySelector('.lock i').style.opacity = progress(seconds, 6.14, 6.82);
  cover.style.opacity = 1 - progress(seconds, 8.17, 8.72);
}
