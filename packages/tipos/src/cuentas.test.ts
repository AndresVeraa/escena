import { describe, expect, it } from 'vitest';
import {
  calcularEdad,
  contrasenaSchema,
  datosAcudienteSchema,
  hoyEnColombia,
  necesitaAcudiente,
  registroSchema,
  respuestaAcudienteSchema,
  VERSION_CONSENTIMIENTO_REGISTRO,
} from './cuentas.js';

describe('calcularEdad', () => {
  it('cuenta años cumplidos: el día antes del cumpleaños todavía no', () => {
    expect(calcularEdad('2012-12-23', '2026-12-22')).toBe(13);
    expect(calcularEdad('2012-12-22', '2026-12-22')).toBe(14);
    expect(calcularEdad('2008-12-23', '2026-12-22')).toBe(17);
    expect(calcularEdad('2008-12-22', '2026-12-22')).toBe(18);
  });

  it('quien nació el 29 de febrero cumple el 1 de marzo en año no bisiesto', () => {
    expect(calcularEdad('2008-02-29', '2026-02-28')).toBe(17);
    expect(calcularEdad('2008-02-29', '2026-03-01')).toBe(18);
  });

  it('usa el día de Colombia, no el del servidor', () => {
    // 3 a. m. UTC del 23 es todavía 22 en Colombia.
    expect(hoyEnColombia(new Date('2026-12-23T03:00:00Z'))).toBe('2026-12-22');
  });

  it('pide acudiente de 14 a 17', () => {
    expect([13, 14, 17, 18].map(necesitaAcudiente)).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });
});

describe('registroSchema', () => {
  const valido = {
    nombreUsuario: 'Ana-Rios',
    correo: ' Ana@Correo.com ',
    contrasena: 'una-clave-larga',
    fechaNacimiento: '1990-05-04',
    acepta: true,
    versionConsentimiento: VERSION_CONSENTIMIENTO_REGISTRO,
  };

  it('normaliza el nombre de usuario y el correo', () => {
    expect(registroSchema.parse(valido)).toMatchObject({
      nombreUsuario: 'ana-rios',
      correo: 'ana@correo.com',
    });
  });

  it('rechaza rol, estado o cualquier campo de más', () => {
    for (const extra of [{ rol: 'administrador' }, { estado: 'activa' }])
      expect(registroSchema.safeParse({ ...valido, ...extra }).success).toBe(
        false,
      );
  });

  it('rechaza la casilla sin marcar, nombres reservados y fechas imposibles', () => {
    for (const cambio of [
      { acepta: false },
      { nombreUsuario: 'soporte-escena' },
      { fechaNacimiento: '2010-02-30' },
      { fechaNacimiento: '2999-01-01' },
      { fechaNacimiento: '1850-01-01' },
    ])
      expect(registroSchema.safeParse({ ...valido, ...cambio }).success).toBe(
        false,
      );
  });

  it('el correo del acudiente no puede ser el mismo de la cuenta', () => {
    const acudiente = {
      nombre: 'María Gómez',
      correo: 'ANA@correo.com',
      parentesco: 'madre',
    };
    expect(registroSchema.safeParse({ ...valido, acudiente }).success).toBe(
      false,
    );
  });
});

describe('otros esquemas', () => {
  it('rechaza contraseñas cortas o muy comunes', () => {
    expect(contrasenaSchema.safeParse('corta').success).toBe(false);
    expect(contrasenaSchema.safeParse('Colombia').success).toBe(false);
    expect(contrasenaSchema.safeParse('rio pamplonita 7').success).toBe(true);
  });

  it('el nombre del acudiente acepta tildes pero no enlaces ni etiquetas', () => {
    const con = (nombre: string) =>
      datosAcudienteSchema.safeParse({
        nombre,
        correo: 'm@correo.com',
        parentesco: 'madre',
      }).success;
    expect(con("María José O'Neill")).toBe(true);
    expect(con('Gana ya https://spam.example')).toBe(false);
    expect(con('<b>María</b>')).toBe(false);
  });

  it('autorizar exige la certificación', () => {
    const token = 'x'.repeat(43);
    expect(
      respuestaAcudienteSchema.safeParse({
        decision: 'autorizar',
        token,
        certifica: false,
        versionConsentimiento: '2026-12-22',
      }).success,
    ).toBe(false);
    expect(
      respuestaAcudienteSchema.safeParse({ decision: 'negar', token }).success,
    ).toBe(true);
  });
});
