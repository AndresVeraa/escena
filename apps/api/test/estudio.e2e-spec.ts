import { eq } from 'drizzle-orm';
import {
  agendaSchema,
  beatsPropiosSchema,
  creditosRecibidosSchema,
  estadisticasSchema,
  extrasPerfilSchema,
  inicioEstudioSchema,
  lanzamientoEstudioSchema,
  listaLanzamientosSchema,
  miEstudioSchema,
  paginaBeatsSchema,
  perfilEstudioSchema,
  subidaSchema,
  trabajoSchema,
  VERSION_DERECHOS,
  VERSION_DERECHOS_SET,
} from '@escena/tipos';
import { artistas } from '../src/catalogo/tablas.js';
import { MusicaService } from '../src/catalogo/musica.service.js';
import { MediosService } from '../src/medios/medios.service.js';
import { medios } from '../src/medios/tablas.js';
import {
  cookieDe,
  crearApp,
  solicitudCreador,
  type Creador,
  type Prueba,
} from './ayudas.js';

const DERECHOS = { derechos: true, versionDerechos: VERSION_DERECHOS };
const AJENO = '6f1e2d3c-4b5a-4978-8a6b-5c4d3e2f1a0b';

describe('Escena Estudio (e2e)', () => {
  let p: Prueba;
  let oyente: string;
  let ana: Creador;
  let beto: Creador;
  let pendiente: Creador;

  beforeAll(async () => {
    p = await crearApp();
    oyente = await p.conSesion('oyente');
    ana = await p.creador('ana-canta');
    beto = await p.creador('beto-beats', { roles: ['productor', 'dj'] });
    pendiente = await p.creador('nuevo', { verificado: false });
  });
  afterAll(() => p.cerrar());

  const lanzar = async (c: Creador, publicar = true) => {
    const medio = await p.medio(c.cookie, 'cancion');
    const { body } = await p
      .pedir('post', '/estudio/lanzamientos', {
        cookie: c.cookie,
        cuerpo: { medios: [medio] },
      })
      .expect(201);
    if (publicar)
      await p
        .pedir('post', `/estudio/lanzamientos/${body.id}/publicar`, {
          cookie: c.cookie,
          cuerpo: DERECHOS,
        })
        .expect(200);
    return lanzamientoEstudioSchema.parse(
      await p.leer(`/estudio/lanzamientos/${body.id}`, c.cookie),
    );
  };

  describe('quién entra', () => {
    const RUTAS = [
      ['get', '/estudio/yo'],
      ['get', '/estudio/perfil'],
      ['patch', '/estudio/perfil'],
      ['get', '/estudio/creadores?q=ana'],
      ['get', '/estudio/creadores/ana-canta'],
      ['get', '/estudio/lanzamientos'],
      ['post', '/estudio/lanzamientos'],
      ['get', '/estudio/creditos'],
      ['get', '/estudio/sets'],
      ['get', '/estudio/beats'],
      ['get', '/estudio/beats/mios'],
      ['get', '/estudio/agenda'],
      ['get', '/estudio/mensajes'],
      ['get', '/estudio/estadisticas'],
      ['get', '/estudio/inicio'],
      ['post', '/estudio/medios'],
      ['post', '/estudio/publicaciones'],
    ] as const;

    it.each(RUTAS)(
      '%s %s: 401 sin sesión y 403 para un oyente',
      async (m, r) => {
        await p.pedir(m, r).expect(401);
        await p.pedir(m, r, { cookie: oyente }).expect(403);
      },
    );

    it('un menor no puede pedir cuenta de creador', async () => {
      const correo = 'mama-joven@correo.com';
      await p.registrar('joven', 16).expect(202);
      await p
        .pedir('post', '/cuentas/verificar-correo', {
          cuerpo: { token: await p.codigo('joven@correo.com', 'Confirma') },
        })
        .expect(204);
      const cookie = await p.ingresar('joven');
      expect((await p.correos(correo)).length).toBeGreaterThan(0);
      await p
        .pedir('post', '/estudio/solicitud', {
          cookie,
          cuerpo: solicitudCreador('joven'),
        })
        .expect(403);
    });
  });

  describe('pedir la cuenta', () => {
    it('con código queda verificada; sin código, espera', async () => {
      const yo = async (c: Creador) =>
        miEstudioSchema.parse(await p.leer('/estudio/yo', c.cookie));
      expect(await yo(ana)).toMatchObject({
        verificacion: 'verificado',
        fundador: true,
      });
      expect(await yo(pendiente)).toMatchObject({
        verificacion: 'pendiente',
        fundador: false,
      });
      await p.pedir('get', '/artistas/ana-canta').expect(200);
      await p.pedir('get', '/artistas/nuevo').expect(404);
    });

    it('cada código sirve una vez, y uno falso no crea nada', async () => {
      const cookie = await p.conSesion('tramposo');
      const { InvitacionesService } =
        await import('../src/invitaciones/invitaciones.module.js');
      const codigo = await p.app.get(InvitacionesService).crear('prueba');
      const pedir = (cambios: object, con = cookie) =>
        p.pedir('post', '/estudio/solicitud', {
          cookie: con,
          cuerpo: solicitudCreador('tramposo', cambios),
        });
      const malo = await pedir({ codigo: 'AAAA-BBBB-CCCC' }).expect(400);
      expect(malo.body.codigo).toBe('codigo-invalido');
      await pedir({ independiente: false }).expect(400);
      await pedir({ rol: 'moderador' }).expect(400);
      const r = await pedir({ codigo }).expect(201);
      const otro = await p.conSesion('tramposo-dos');
      await pedir({ codigo, direccion: 'tramposo-dos' }, otro).expect(400);
      // La sesión vieja, de oyente, dejó de servir.
      await p.pedir('get', '/estudio/yo', { cookie }).expect(401);
      await p.pedir('get', '/estudio/yo', { cookie: cookieDe(r) }).expect(200);
    });

    it('no se puede usar la dirección ni el nombre de usuario de otra persona', async () => {
      const cookie = await p.conSesion('suplanta');
      for (const direccion of ['ana-canta', 'oyente'])
        await p
          .pedir('post', '/estudio/solicitud', {
            cookie,
            cuerpo: solicitudCreador('suplanta', { direccion }),
          })
          .expect(409);
    });
  });

  describe('archivos', () => {
    it('se reanuda: dice qué partes faltan y no se completa antes de tiempo', async () => {
      const { body } = await p
        .pedir('post', '/estudio/medios', {
          cookie: ana.cookie,
          cuerpo: { proposito: 'cancion', nombre: 'a.wav', tamano: 5_242_885 },
        })
        .expect(201);
      const subida = subidaSchema.parse(body);
      expect(subida.faltan.map((f) => f.numero)).toEqual([1, 2]);
      const segunda = subida.faltan[1]!.url.replace('/api', '');
      const mandar = (ruta: string, datos: string) =>
        p
          .pedir('put', ruta)
          .set('Content-Type', 'application/octet-stream')
          .send(datos);
      // Más grande o más pequeña de lo firmado: no entra.
      await mandar(segunda, 'demasiado').expect(404);
      await mandar(segunda, 'poco').expect(404);
      await mandar(segunda, 'justo').expect(200);
      await mandar(segunda.replace(/\/2\/5$/, '/1/5'), 'justo').expect(404);
      const luego = await p.leer(
        `/estudio/medios/${subida.id}/subida`,
        ana.cookie,
      );
      expect(luego.faltan.map((f: { numero: number }) => f.numero)).toEqual([
        1,
      ]);
      await p
        .pedir('post', `/estudio/medios/${subida.id}/completar`, {
          cookie: ana.cookie,
        })
        .expect(400);
    });

    it('nadie ve ni usa el archivo de otra persona', async () => {
      const id = await p.medio(ana.cookie, 'cancion');
      const { cookie } = beto;
      await p.pedir('get', `/estudio/medios/${id}`, { cookie }).expect(404);
      await p
        .pedir('get', `/estudio/medios/${id}/subida`, { cookie })
        .expect(404);
      await p
        .pedir('post', `/estudio/medios/${id}/completar`, { cookie })
        .expect(404);
      await p
        .pedir('post', '/estudio/lanzamientos', {
          cookie,
          cuerpo: { medios: [id] },
        })
        .expect(404);
      // Ni sirve para otra cosa que aquello para lo que se subió.
      await p
        .pedir('post', '/estudio/beats', {
          cookie: ana.cookie,
          cuerpo: { medioId: id },
        })
        .expect(404);
    });

    it('rechaza archivos más grandes que el límite', async () => {
      await p
        .pedir('post', '/estudio/medios', {
          cookie: ana.cookie,
          cuerpo: {
            proposito: 'imagen',
            nombre: 'a.png',
            tamano: 16 * 1024 ** 2,
          },
        })
        .expect(400);
    });

    it('las rutas del worker no existen para nadie más', async () => {
      const tomar = '/interno/medios/tomar';
      await p.pedir('post', tomar).expect(404);
      await p.pedir('post', tomar, { cookie: ana.cookie }).expect(404);
      await p.pedir('post', tomar, { bearer: 'x'.repeat(43) }).expect(404);
    });

    it('un worker atrasado no pisa el trabajo del nuevo', async () => {
      const id = await p.medio(ana.cookie, 'cancion', { procesar: false });
      const servicio = p.app.get(MediosService);
      const primero = trabajoSchema.parse(await servicio.tomar());
      expect(primero.id).toBe(id);
      expect(await servicio.tomar()).toBeNull();
      const luego = await servicio.tomar(new Date(Date.now() + 31 * 60_000));
      expect(luego!.intento).toBe(primero.intento + 1);
      await expect(servicio.renovar(id, primero.intento)).rejects.toThrow();
      await servicio.renovar(id, luego!.intento);
      await expect(
        servicio.fallar(id, { intento: primero.intento, motivo: 'interno' }),
      ).rejects.toThrow();
      await servicio.fallar(id, { intento: luego!.intento, motivo: 'formato' });
      const estado = await p.leer(`/estudio/medios/${id}`, ana.cookie);
      expect(estado).toMatchObject({ estado: 'error', vista: null });
    });

    it('al borrar la cuenta se borran sus archivos', async () => {
      const c = await p.creador('se-va');
      const id = await p.medio(c.cookie, 'cancion');
      await p
        .pedir('delete', '/cuentas/yo', {
          cookie: c.cookie,
          cuerpo: { contrasena: 'rio pamplonita 7' },
        })
        .expect(204);
      await p.app.get(MediosService).limpiar();
      expect(await p.db.select().from(medios).where(eq(medios.id, id))).toEqual(
        [],
      );
      await p.pedir('get', '/artistas/se-va').expect(404);
    });
  });

  describe('música', () => {
    it('nace en borrador con lo que detectó el worker y se publica con derechos', async () => {
      const l = await lanzar(ana, false);
      expect(l).toMatchObject({ estado: 'borrador', tipo: 'sencillo' });
      expect(l.canciones[0]).toMatchObject({
        titulo: 'mi archivo-1',
        estado: 'lista',
        bpm: 98,
        tonalidad: 'la-menor',
        avisos: [{ tipo: 'silencio-inicio', segundos: 3 }],
      });
      const ruta = `/estudio/lanzamientos/${l.id}`;
      const publicar = (cuerpo: object) =>
        p.pedir('post', `${ruta}/publicar`, { cookie: ana.cookie, cuerpo });
      await publicar({ ...DERECHOS, derechos: false }).expect(400);
      const cancion = l.canciones[0]!.id;
      await p.pedir('post', `/canciones/${cancion}/escucha`).expect(404);
      await publicar(DERECHOS).expect(200);
      const perfil = await p.leer('/artistas/ana-canta');
      expect(perfil.lanzamientos.at(0).canciones[0].id).toBe(cancion);
      const audio = await p.leer(`/canciones/${cancion}/audio`);
      expect(audio.hlsUrl).toBeTruthy();
    });

    it('sin verificar todo queda en borrador', async () => {
      const l = await lanzar(pendiente, false);
      await p
        .pedir('post', `/estudio/lanzamientos/${l.id}/publicar`, {
          cookie: pendiente.cookie,
          cuerpo: DERECHOS,
        })
        .expect(403);
      await p
        .pedir('post', '/estudio/publicaciones', {
          cookie: pendiente.cookie,
          cuerpo: { texto: 'Hola' },
        })
        .expect(403);
    });

    it('nadie ve ni cambia la música de otra persona', async () => {
      const l = await lanzar(ana, false);
      const { cookie } = beto;
      const c = l.canciones[0]!.id;
      const intentos: [Parameters<Prueba['pedir']>[0], string, object?][] = [
        ['get', `/estudio/lanzamientos/${l.id}`],
        ['patch', `/estudio/lanzamientos/${l.id}`, { titulo: 'Mío' }],
        ['delete', `/estudio/lanzamientos/${l.id}`],
        ['post', `/estudio/lanzamientos/${l.id}/publicar`, DERECHOS],
        ['post', `/estudio/lanzamientos/${l.id}/borrador`],
        ['post', `/estudio/lanzamientos/${l.id}/orden`, { canciones: [c] }],
        ['patch', `/estudio/canciones/${c}`, { titulo: 'Mía' }],
        ['delete', `/estudio/canciones/${c}`],
        [
          'post',
          `/estudio/canciones/${c}/creditos`,
          { tipo: 'produccion', nombre: 'Yo' },
        ],
      ];
      for (const [metodo, ruta, cuerpo] of intentos)
        await p.pedir(metodo, ruta, { cookie, cuerpo }).expect(404);
      expect(
        listaLanzamientosSchema
          .parse(await p.leer('/estudio/lanzamientos', cookie))
          .some((x) => x.id === l.id),
      ).toBe(false);
    });

    it('programado: sale solo cuando llega la hora', async () => {
      const l = await lanzar(ana, false);
      const cuando = new Date(Date.now() + 60 * 60_000);
      await p
        .pedir('post', `/estudio/lanzamientos/${l.id}/publicar`, {
          cookie: ana.cookie,
          cuerpo: { ...DERECHOS, publicarEn: cuando.toISOString() },
        })
        .expect(200);
      const musica = p.app.get(MusicaService);
      const estado = async () =>
        (await p.leer(`/estudio/lanzamientos/${l.id}`, ana.cookie)).estado;
      await musica.publicarProgramados();
      expect(await estado()).toBe('programado');
      await musica.publicarProgramados(new Date(cuando.getTime() + 1000));
      expect(await estado()).toBe('publicado');
    });

    it('créditos: los confirma la persona acreditada y nadie más', async () => {
      const l = await lanzar(ana, false);
      const cancion = l.canciones[0]!.id;
      const { body } = await p
        .pedir('post', `/estudio/canciones/${cancion}/creditos`, {
          cookie: ana.cookie,
          cuerpo: { tipo: 'produccion', artistaId: beto.id },
        })
        .expect(201);
      const credito = body.canciones[0].creditos[0];
      expect(credito).toMatchObject({ estado: 'pendiente', conPerfil: true });
      const responder = (cookie: string) =>
        p.pedir('post', `/estudio/creditos/${credito.id}/respuesta`, {
          cookie,
          cuerpo: { confirma: true },
        });
      await responder(ana.cookie).expect(404);
      await p
        .pedir('post', `/estudio/lanzamientos/${l.id}/publicar`, {
          cookie: ana.cookie,
          cuerpo: DERECHOS,
        })
        .expect(200);
      const avisos = await p.leer('/notificaciones', beto.cookie);
      expect(avisos.elementos[0]).toMatchObject({
        tipo: 'credito',
        ruta: '/estudio/musica/creditos',
      });
      const extras = async () =>
        extrasPerfilSchema.parse(await p.leer('/artistas/beto-beats/extras'));
      expect((await extras()).producciones).toEqual([]);
      await responder(beto.cookie).expect(204);
      expect((await extras()).producciones.map((c) => c.id)).toEqual([cancion]);
      const recibidos = creditosRecibidosSchema.parse(
        await p.leer('/estudio/creditos', beto.cookie),
      );
      expect(recibidos[0]!.estado).toBe('confirmado');
      await p
        .pedir('delete', `/estudio/creditos/${credito.id}`, {
          cookie: beto.cookie,
        })
        .expect(404);
    });

    it('HLS: la lista maestra y cada calidad apuntan a direcciones firmadas', async () => {
      const l = await lanzar(ana);
      const { hlsUrl } = await p.leer(`/canciones/${l.canciones[0]!.id}/audio`);
      const maestra = await p
        .pedir('get', hlsUrl.replace(/^\/api/, ''))
        .expect(200);
      expect(maestra.text).toContain('#EXTM3U');
      expect(maestra.text.match(/STREAM-INF/g)).toHaveLength(3);
      expect(maestra.text).not.toContain('original');
    });
  });

  describe('perfil', () => {
    it('edita lo suyo y rechaza enlaces disfrazados', async () => {
      const editar = (cuerpo: object) =>
        p.pedir('patch', '/estudio/perfil', { cookie: ana.cookie, cuerpo });
      const foto = await p.medio(ana.cookie, 'imagen');
      const r = await editar({
        fotoId: foto,
        biografiaCorta: 'Canto en Cúcuta.',
      }).expect(200);
      expect(perfilEstudioSchema.parse(r.body)).toMatchObject({
        biografiaCorta: 'Canto en Cúcuta.',
        colores: { primario: '#112233', secundario: '#445566' },
      });
      for (const malo of [
        {
          enlaces: [
            { plataforma: 'spotify', url: 'https://spotify.com.malo.co/x' },
          ],
        },
        { enlaces: [{ plataforma: 'spotify', url: 'javascript:alert(1)' }] },
        { verificacion: 'verificado' },
        { fundador: true },
        { slug: 'otra' },
      ])
        await editar(malo).expect(400);
    });

    it('las fotos de prensa ajenas no se pueden quitar', async () => {
      const { body } = await p
        .pedir('post', '/estudio/perfil/fotos', {
          cookie: ana.cookie,
          cuerpo: {
            medioId: await p.medio(ana.cookie, 'imagen'),
            descripcion: 'En la tarima',
            descargable: true,
          },
        })
        .expect(201);
      const ruta = `/estudio/perfil/fotos/${body.fotos[0].id}`;
      await p.pedir('delete', ruta, { cookie: beto.cookie }).expect(404);
      await p.pedir('delete', ruta, { cookie: ana.cookie }).expect(204);
    });
  });

  describe('publicaciones', () => {
    it('las crea y borra solo su dueño, con canciones propias', async () => {
      const crear = (cuerpo: object) =>
        p.pedir('post', '/estudio/publicaciones', {
          cookie: ana.cookie,
          cuerpo,
        });
      const deBeto = await lanzar(beto);
      await crear({ cancionId: deBeto.canciones[0]!.id }).expect(404);
      await crear({ texto: '' }).expect(400);
      const { body } = await crear({
        texto: 'Nota nueva',
        audioId: await p.medio(ana.cookie, 'audio-publicacion'),
      }).expect(201);
      expect(body.audio).toMatchObject({ titulo: 'Nota de voz' });
      const ruta = `/estudio/publicaciones/${body.id}`;
      await p.pedir('delete', ruta, { cookie: beto.cookie }).expect(404);
      await p.pedir('delete', ruta, { cookie: ana.cookie }).expect(204);
    });
  });

  describe('beats', () => {
    it('solo los ven los creadores, publicados y con filtros', async () => {
      const marca = await p.medio(beto.cookie, 'marca-voz');
      await p
        .pedir('patch', '/estudio/perfil', {
          cookie: beto.cookie,
          cuerpo: { marcaVozId: marca },
        })
        .expect(200);
      const medioId = await p.medio(beto.cookie, 'beat', { procesar: false });
      const { body: beat } = await p
        .pedir('post', '/estudio/beats', {
          cookie: beto.cookie,
          cuerpo: { medioId },
        })
        .expect(201);
      const trabajo = await p.procesar();
      expect(trabajo.marcaVoz).toBeTruthy();
      const buscar = async (filtros = '') =>
        paginaBeatsSchema.parse(
          await p.leer(`/estudio/beats?${filtros}`, ana.cookie),
        );
      expect((await buscar()).total).toBe(0);
      const ruta = `/estudio/beats/${beat.id}`;
      for (const [m, r, cuerpo] of [
        ['get', ruta, undefined],
        ['patch', ruta, { titulo: 'Mío' }],
        ['post', `${ruta}/publicar`, DERECHOS],
        ['post', `${ruta}/retirar`, undefined],
        ['post', `${ruta}/proteger`, undefined],
        ['delete', ruta, undefined],
      ] as const)
        await p.pedir(m, r, { cookie: ana.cookie, cuerpo }).expect(404);
      await p
        .pedir('post', `${ruta}/publicar`, {
          cookie: beto.cookie,
          cuerpo: DERECHOS,
        })
        .expect(200);
      expect(
        (await buscar('bpmMinimo=90&bpmMaximo=100')).elementos[0],
      ).toMatchObject({ id: beat.id, protegida: true, mio: false });
      expect((await buscar('bpmMinimo=120')).total).toBe(0);
      expect(
        beatsPropiosSchema.parse(
          await p.leer('/estudio/beats/mios', beto.cookie),
        ),
      ).toHaveLength(1);
    });
  });

  describe('sets', () => {
    it('son del rol DJ y piden derechos de todas las canciones', async () => {
      const enlace = {
        clase: 'enlace',
        titulo: 'Mi set',
        enlace: 'https://www.mixcloud.com/beto/set',
      };
      const crear = (cookie: string, cuerpo: object) =>
        p.pedir('post', '/estudio/sets', { cookie, cuerpo });
      await crear(ana.cookie, enlace).expect(403);
      await crear(beto.cookie, {
        ...enlace,
        enlace: 'https://malo.co/x',
      }).expect(400);
      const propio = {
        clase: 'propio',
        titulo: 'En vivo',
        medioId: await p.medio(beto.cookie, 'set'),
        pistas: [{ desde: 0, titulo: 'Entrada', artista: 'Beto' }],
        versionDerechos: VERSION_DERECHOS_SET,
      };
      await crear(beto.cookie, propio).expect(400);
      await crear(beto.cookie, { ...propio, derechos: true }).expect(201);
      const { body } = await crear(beto.cookie, enlace).expect(201);
      expect(body).toHaveLength(2);
      const ruta = `/estudio/sets/${body[0].id}`;
      await p.pedir('delete', ruta, { cookie: ana.cookie }).expect(404);
      await p.pedir('delete', ruta, { cookie: beto.cookie }).expect(204);
    });
  });

  describe('agenda', () => {
    const solicitud = (cambios: object = {}) => ({
      artistaId: beto.id,
      tipo: 'bar',
      fecha: new Date(Date.now() + 20 * 24 * 60 * 60_000).toISOString(),
      lugar: 'La Terraza',
      ciudad: 'Cúcuta',
      mensaje: 'Queremos que toques.',
      acepta: true,
      ...cambios,
    });
    const pedir = (cookie: string | undefined, cambios?: object) =>
      p.pedir('post', '/solicitudes-fecha', {
        cookie,
        cuerpo: solicitud(cambios),
      });

    it('la pide cualquier adulto con sesión; llega al correo y a la agenda de esa persona', async () => {
      await pedir(undefined).expect(401);
      await pedir(oyente, { artistaId: ana.id }).expect(404);
      await pedir(oyente, { acepta: false }).expect(400);
      await pedir(oyente, { fecha: '2020-01-01T20:00:00Z' }).expect(400);
      await pedir(beto.cookie).expect(400);
      await pedir(oyente).expect(204);
      const [correo] = await p.correos('beto-beats@correo.com');
      expect(correo!.asunto).toMatch(/fecha/i);
      const agenda = agendaSchema.parse(
        await p.leer('/estudio/agenda', beto.cookie),
      );
      expect(agenda.solicitudes).toHaveLength(1);
      const de = await p.leer('/estudio/agenda', ana.cookie);
      expect(de.solicitudes).toEqual([]);
      const id = agenda.solicitudes[0]!.id;
      const responder = (cookie: string) =>
        p.pedir('post', `/estudio/agenda/solicitudes/${id}/respuesta`, {
          cookie,
          cuerpo: { acepta: true },
        });
      await responder(ana.cookie).expect(409);
      const { body } = await responder(beto.cookie).expect(200);
      // Aceptar no publica nada: queda "por confirmar".
      expect(body.fechas[0]).toMatchObject({
        lugar: 'La Terraza',
        confirmada: false,
      });
      expect((await p.leer('/artistas/beto-beats')).fechas).toEqual([]);
      const ruta = `/estudio/agenda/fechas/${body.fechas[0].id}`;
      const confirmar = { confirmada: true };
      await p
        .pedir('patch', ruta, { cookie: ana.cookie, cuerpo: confirmar })
        .expect(404);
      await p.pedir('delete', ruta, { cookie: ana.cookie }).expect(404);
      await p
        .pedir('patch', ruta, { cookie: beto.cookie, cuerpo: confirmar })
        .expect(200);
      expect((await p.leer('/artistas/beto-beats')).fechas).toHaveLength(1);
      // La nota privada nunca sale en el perfil.
      expect(
        JSON.stringify(await p.leer('/artistas/beto-beats')),
      ).not.toContain('Solicitud de');
    });

    it('un menor no puede pedir fechas', async () => {
      await p.sembrar();
      const menor = await p.como('oyente-menor');
      await pedir(menor).expect(403);
    });

    it('máximo cinco al día', async () => {
      const cookie = await p.conSesion('insistente');
      for (let i = 0; i < 5; i++) await pedir(cookie).expect(204);
      await pedir(cookie).expect(429);
    });
  });

  describe('estadísticas', () => {
    it('cuenta una vez, no cuenta lo propio y solo las ve su dueño', async () => {
      const c = await p.creador('contada');
      const l = await lanzar(c);
      const ruta = `/canciones/${l.canciones[0]!.id}/escucha`;
      const ip = '198.51.100.7';
      await p.pedir('post', ruta, { ip }).expect(204);
      await p.pedir('post', ruta, { ip }).expect(204);
      await p.pedir('post', ruta, { cookie: c.cookie }).expect(204);
      await p.pedir('post', ruta, { cookie: oyente }).expect(204);
      await p.pedir('post', `/comunidad/${c.id}/visita`, { ip }).expect(204);
      await p.pedir('post', `/comunidad/${c.id}/visita`, { ip }).expect(204);
      await p
        .pedir('post', `/comunidad/${c.id}/clic`, {
          ip,
          cuerpo: { plataforma: 'spotify' },
        })
        .expect(204);
      await p.pedir('post', `/comunidad/${AJENO}/visita`).expect(404);
      const e = estadisticasSchema.parse(
        await p.leer('/estudio/estadisticas?periodo=7', c.cookie),
      );
      expect(e.escuchas).toEqual({ valor: 2, anterior: 0 });
      expect(e.visitas.valor).toBe(1);
      expect(e.clics.valor).toBe(1);
      expect(e.serie).toHaveLength(7);
      expect(e.serie.at(-1)!.escuchas).toBe(2);
      expect(e.canciones[0]).toMatchObject({ escuchas: 2 });
      const deAna = await p.leer('/estudio/estadisticas', ana.cookie);
      expect(deAna.canciones.map((x: { id: string }) => x.id)).not.toContain(
        l.canciones[0]!.id,
      );
      const inicio = inicioEstudioSchema.parse(
        await p.leer('/estudio/inicio', c.cookie),
      );
      expect(inicio.pendientes.map((x) => x.tipo)).toContain('perfil');
    });

    it('sin verificar, nadie puede escuchar ni sumar', async () => {
      const [a] = await p.db
        .select()
        .from(artistas)
        .where(eq(artistas.slug, 'nuevo'));
      await p.pedir('post', `/comunidad/${a!.id}/visita`).expect(404);
      await p.pedir('get', '/artistas/nuevo/extras').expect(404);
    });
  });
});
