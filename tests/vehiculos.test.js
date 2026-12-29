import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolverCalidad } from '../src/motor/calidad.js';
import { FLOTA_POR_TIPO } from '../src/motor/flota.js';
import { estiloEstacionado } from '../src/motor/estacionados.js';
import { formaVehiculoJugador } from '../src/motor/colisiones.js';

test('cada tipo de tráfico conserva su arquetipo de flota al tomarlo', () => {
  for (let tipo = 0; tipo < FLOTA_POR_TIPO.length; tipo++) {
    const flota = FLOTA_POR_TIPO[tipo];
    assert.ok(flota, `tipo ${tipo}`);
    assert.equal(formaVehiculoJugador({ flota, perfil: 'auto' }), flota);
  }
  assert.equal(FLOTA_POR_TIPO[0], 'sedan');
  assert.equal(FLOTA_POR_TIPO[1], 'pickup');
  assert.equal(FLOTA_POR_TIPO[2], 'coupe');
  assert.equal(FLOTA_POR_TIPO[3], 'moto');
  assert.equal(FLOTA_POR_TIPO[13], 'suv');
});

test('un auto o moto estacionado en la calle conserva modelo y color', () => {
  const sedan = estiloEstacionado({ clave: 'sedan', color: 0xa3262f });
  assert.equal(sedan.flota, 'sedan');
  assert.equal(sedan.color, 0xa3262f);
  assert.equal(sedan.perfil, 'auto');
  const moto = estiloEstacionado({ clave: 'moto', color: 0xff621f });
  assert.equal(moto.flota, 'moto');
  assert.equal(moto.perfil, 'moto');
});

test('el tráfico crece con la calidad y queda acotado en el teléfono', () => {
  const bajo = resolverCalidad('bajo', false);
  const medio = resolverCalidad('medio', false);
  const alto = resolverCalidad('alto', false);
  const bajoMovil = resolverCalidad('bajo', true);
  const medioMovil = resolverCalidad('medio', true);
  const altoMovil = resolverCalidad('alto', true);
  assert.ok(bajo.maxVehiculos < medio.maxVehiculos && medio.maxVehiculos < alto.maxVehiculos);
  assert.ok(bajoMovil.maxVehiculos <= 22);
  assert.ok(medioMovil.maxVehiculos <= 32);
  assert.ok(altoMovil.maxVehiculos <= 38);
  assert.ok(altoMovil.maxVehiculos > 28);
  assert.ok(altoMovil.maxVehiculos < alto.maxVehiculos);
  assert.ok(alto.maxVehiculos <= 80);
});
