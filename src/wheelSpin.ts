export const europeanPockets = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
  5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];
export interface PlaySpin {
  pocket: number;
  startedAt: number;
  duration: number;
}

export const SPIN_DURATION_MS = 4400;

const tau = 2 * Math.PI;
const launchAngle = -2.02;
const initialRotor = .64;
const deflectorTime = .57;
const nextContact = .69;
const finalContact = .76;
const captureTime = .825;
const deflectorAngle = -2.5 * tau; // A fixed brass diamond, on the left wall.
const frontAngle = Math.PI / 2 - 3 * tau;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const segment = (t: number, a: number, b: number) => clamp((t-a)/(b-a));
function smooth(value: number) { return value * value * (3 - 2 * value); }

// Integral of a quick launch impulse. The handoff from the idle pose starts at rest.
const launch = (t: number) => t - .025 * (1 - Math.exp(-t / .025));
const launchRate = (t: number) => 1 - Math.exp(-t / .025);
const launchEnd = launch(1);

function rotorAt(t: number, travel: number) {
  const remaining = Math.max(0, 1 - launch(t) / launchEnd);
  return initialRotor - travel * (1 - remaining ** 1.65);
}
function rotorSpeedAt(t: number, travel: number) {
  const remaining = Math.max(0, 1 - launch(t) / launchEnd);
  return -travel * 1.65 * remaining ** .65 * launchRate(t) / launchEnd;
}
function hop(t: number, a: number, b: number) {
  const u = segment(t, a, b);
  return 4 * u * (1 - u);
}

export interface BallRace {
  startRadius: number; strikeRadius: number; endRadius: number;
  startY: number; strikeY: number; endY: number;
}

// Independent XZ orbital angles are measured from +X toward +Z. Three's
// positive Y rotation subtracts from that angle. This preserves each asset's
// measured zero offset and makes the physical ball stop inside its numbered bed.
export function sampleWheelSpin(t: number, pocket: number, zeroOffset: number, race: BallRace) {
  t = clamp(t);
  const finalRotation = zeroOffset + europeanPockets.indexOf(pocket) * tau / europeanPockets.length - Math.PI;
  const travel = 2 * tau + ((initialRotor - finalRotation) % tau + tau) % tau;
  const rotor = rotorAt(t, travel);
  const targetAngle = (rotation: number) => frontAngle + initialRotor - travel - rotation;

  let angle: number;
  if (t <= deflectorTime) {
    const u = launch(t) / launch(deflectorTime);
    angle = launchAngle + (deflectorAngle - launchAngle) * u * (1.36 - .36 * u);
  } else if (t < captureTime) {
    const duration = captureTime - deflectorTime;
    const u = (t - deflectorTime) / duration;
    const releaseVelocity = (deflectorAngle - launchAngle) * .64 * launchRate(deflectorTime) / launch(deflectorTime);
    const capturedAngle = targetAngle(rotorAt(captureTime, travel));
    const capturedVelocity = -rotorSpeedAt(captureTime, travel);
    // A Hermite curve matches the incoming velocity at the fixed deflector
    // and the moving pocket's velocity at capture, including reversal of roll.
    const v = 1 - u;
    angle = deflectorAngle * (1 + 2*u)*v*v + releaseVelocity * duration*u*v*v
      + capturedAngle * u*u*(3 - 2*u) - capturedVelocity * duration*u*u*v;
  } else {
    angle = targetAngle(rotor);
  }

  const bank = smooth(segment(t, .385, deflectorTime));
  const drop = smooth(segment(t, deflectorTime, captureTime));
  const firstBounce = hop(t, deflectorTime, nextContact);
  const secondBounce = hop(t, nextContact, finalContact);
  const lastBounce = hop(t, finalContact, captureTime);
  // Short ballistic arcs clear the sloping rail and then the pocket dividers.
  // Each contact spends a little energy, leaving the ball seated in the rotor.
  const lift = .052 * firstBounce + .027 * secondBounce + .009 * lastBounce;
  const radius = race.startRadius + (race.strikeRadius - race.startRadius) * bank
    + (race.endRadius - race.strikeRadius) * drop + .012 * firstBounce - .008 * secondBounce;
  const surface = race.startY + (race.strikeY - race.startY) * bank + (race.endY - race.strikeY) * drop;
  return { rotor, angle, radius, y: surface + lift, lift };
}
