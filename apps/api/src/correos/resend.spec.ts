import { CorreoRechazado } from './correos.js';
import { aHtml, CorreosResend } from './resend.js';

const CORREO = {
  para: 'persona@correo.com',
  asunto: 'Hola <script>',
  parrafos: ['Soy "ana" & <b>más</b>'],
  boton: { texto: 'Abrir', url: 'https://escena.example/a?b=1&c="x"' },
};
const respuesta = (status: number) => new Response('{}', { status });

describe('CorreosResend', () => {
  const preparar = (...estados: number[]) => {
    const pedir = vi.fn<typeof fetch>();
    for (const e of estados) pedir.mockResolvedValueOnce(respuesta(e));
    return {
      pedir,
      correos: new CorreosResend('re_x', 'Escena <a@b.co>', pedir, 0),
    };
  };

  it('envía a la dirección correcta con el correo completo', async () => {
    const { pedir, correos } = preparar(200);
    await correos.enviar(CORREO);
    const [url, opciones] = pedir.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    const cuerpo = JSON.parse(opciones!.body as string);
    expect(cuerpo).toMatchObject({ to: [CORREO.para], subject: CORREO.asunto });
    expect(cuerpo.text).toContain('Abrir: https://escena.example');
  });

  it('escapa lo que escriben las personas', () => {
    const html = aHtml(CORREO);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>');
    expect(html).toContain('c=&quot;x&quot;');
  });

  it('reintenta caídas y límites con la misma clave, para no enviar dos veces', async () => {
    const { pedir, correos } = preparar(500, 429, 200);
    await correos.enviar(CORREO);
    const claves = pedir.mock.calls.map(
      ([, o]) => (o!.headers as Record<string, string>)['Idempotency-Key'],
    );
    expect(claves).toHaveLength(3);
    expect(new Set(claves).size).toBe(1);
  });

  it('no repite un correo mal armado, y el error no dice a quién iba', async () => {
    const { pedir, correos } = preparar(422);
    await expect(correos.enviar(CORREO)).rejects.toThrow(/estado 422/);
    expect(pedir).toHaveBeenCalledTimes(1);
    const { correos: otros } = preparar(500, 500, 500);
    // Una clave vencida se puede corregir: ese correo no se da por perdido.
    const malaClave = await preparar(401)
      .correos.enviar(CORREO)
      .catch((e: Error) => e);
    expect(malaClave).not.toBeInstanceOf(CorreoRechazado);
    const error = await otros.enviar(CORREO).catch((e: Error) => e.message);
    expect(error).not.toContain(CORREO.para);
  });
});
