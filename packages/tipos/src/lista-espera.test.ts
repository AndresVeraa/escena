import { describe, expect, it } from 'vitest';
import {
  solicitudListaEsperaSchema,
  VERSION_CONSENTIMIENTO_LISTA_ESPERA,
} from './lista-espera.js';

const valida = {
  correo: '  Ana@Correo.com ',
  mayorDeEdad: true,
  acepta: true,
  versionConsentimiento: VERSION_CONSENTIMIENTO_LISTA_ESPERA,
  sitioWeb: '',
};

describe('solicitudListaEsperaSchema', () => {
  it('acepta una solicitud válida y normaliza el correo', () => {
    const r = solicitudListaEsperaSchema.parse(valida);
    expect(r.correo).toBe('ana@correo.com');
  });

  it('rechaza un correo incompleto', () => {
    expect(
      solicitudListaEsperaSchema.safeParse({ ...valida, correo: 'ana@correo' })
        .success,
    ).toBe(false);
  });

  it('rechaza la casilla sin marcar', () => {
    expect(
      solicitudListaEsperaSchema.safeParse({ ...valida, acepta: false })
        .success,
    ).toBe(false);
  });

  it('rechaza la casilla de edad sin marcar o ausente', () => {
    expect(
      solicitudListaEsperaSchema.safeParse({ ...valida, mayorDeEdad: false })
        .success,
    ).toBe(false);
    const { mayorDeEdad: _omitida, ...sinEdad } = valida;
    expect(solicitudListaEsperaSchema.safeParse(sinEdad).success).toBe(false);
  });

  it('rechaza la versión anterior, que no tenía la casilla de edad', () => {
    expect(
      solicitudListaEsperaSchema.safeParse({
        ...valida,
        versionConsentimiento: '2026-12-19',
      }).success,
    ).toBe(false);
  });

  it('rechaza una versión de consentimiento que no existe', () => {
    expect(
      solicitudListaEsperaSchema.safeParse({
        ...valida,
        versionConsentimiento: '2020-01-01',
      }).success,
    ).toBe(false);
  });

  it('rechaza campos que no están en el esquema', () => {
    expect(
      solicitudListaEsperaSchema.safeParse({ ...valida, rol: 'admin' }).success,
    ).toBe(false);
  });

  it('rechaza correos de más de 254 caracteres', () => {
    const largo = `${'a'.repeat(250)}@c.co`;
    expect(
      solicitudListaEsperaSchema.safeParse({ ...valida, correo: largo })
        .success,
    ).toBe(false);
  });
});
