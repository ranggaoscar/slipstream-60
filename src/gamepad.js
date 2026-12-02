function pressed(button) {
  if (typeof button === 'boolean') return button;
  if (typeof button === 'number') return button > 0.5;
  return Boolean(button?.pressed || button?.value > 0.5);
}

export function readSteer(prev, axes, buttons, deadzone = 0.5) {
  const axis = Number(axes?.[0]) || 0;
  const left = pressed(buttons?.[14]) || axis < -deadzone;
  const right = pressed(buttons?.[15]) || axis > deadzone;
  const active = left || right;
  const previous = prev ?? {};
  const state = {
    active,
    a: pressed(buttons?.[0]),
    start: pressed(buttons?.[9]),
  };

  return {
    dir: active && !previous.active ? (left === right ? 0 : left ? -1 : 1) : 0,
    state,
  };
}

export function isResultActivationReady(endedAt, now) {
  return now - endedAt >= 1500;
}