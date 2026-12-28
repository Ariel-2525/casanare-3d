/**
 * Convención de manejo: yaw 0 mira al norte (-Z).
 * El frente visual de cada vehículo conducible, con los faros, queda en -Z local.
 * Acelerar (velocidad > 0) avanza hacia los faros; reversa retrocede.
 */
export function frenteVehiculo(yaw) {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

export function avanzarVehiculo(x, z, yaw, velocidad, dt) {
  const frente = frenteVehiculo(yaw);
  return {
    x: x + frente.x * velocidad * dt,
    z: z + frente.z * velocidad * dt,
    fx: frente.x,
    fz: frente.z,
  };
}

/**
 * Timón a la derecha (positivo) reduce el yaw.
 * Con yaw 0 el frente apunta a -Z, así que girar a la derecha lleva el morro hacia +X.
 */
export function yawTrasGiro(yaw, derecha, velocidadGiro, dt, sentido = 1) {
  return yaw - derecha * sentido * velocidadGiro * dt;
}
