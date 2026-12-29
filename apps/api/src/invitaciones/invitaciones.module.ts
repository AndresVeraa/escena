import { randomInt } from 'node:crypto';
import {
  BadRequestException,
  Inject,
  Injectable,
  Module,
} from '@nestjs/common';
import { and, asc, eq, getTableColumns, gt, isNull, or } from 'drizzle-orm';
import type { CodigoError } from '@escena/tipos';
import { BASE_DATOS, type BaseDatos } from '../base-datos/base-datos.js';
import { huella, SECRETO } from '../config/secreto.js';
import { codigosFundador } from './tablas.js';

const DIAS_CODIGO = 60;
/** Sin letras ni números que se confundan al dictarlos (0/O, 1/I/L). */
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const codigoInvalido = () =>
  new BadRequestException({
    message: 'Ese código no existe, ya se usó o venció.',
    codigo: 'codigo-invalido' satisfies CodigoError,
  });

export type Invitacion = { id: string; reservadoPor: string | null };

/**
 * Códigos de fundador. Al crear la cuenta el código queda apartado para ella, y se gasta
 * al crear el perfil de creador, que así queda verificado.
 */
@Injectable()
export class InvitacionesService {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(SECRETO) private readonly secreto: string,
  ) {}

  private huellaDe(codigo: string): string {
    return huella(
      this.secreto,
      'codigo-fundador',
      codigo.toUpperCase().replaceAll('-', ''),
    );
  }

  private vigente(codigo: string) {
    return and(
      eq(codigosFundador.huella, this.huellaDe(codigo)),
      isNull(codigosFundador.usadoEn),
      gt(codigosFundador.venceEn, new Date()),
    );
  }

  /** Existe, no se ha gastado y no venció. Puede estar apartado. */
  async buscar(codigo: string): Promise<Invitacion | null> {
    const [c] = await this.db
      .select({
        id: codigosFundador.id,
        reservadoPor: codigosFundador.reservadoPor,
      })
      .from(codigosFundador)
      .where(this.vigente(codigo));
    return c ?? null;
  }

  /** Igual, pero nadie más lo puede tomar hasta que termine la transacción. */
  async bloquear(tx: BaseDatos, codigo: string): Promise<Invitacion | null> {
    const [c] = await tx
      .select({
        id: codigosFundador.id,
        reservadoPor: codigosFundador.reservadoPor,
      })
      .from(codigosFundador)
      .where(this.vigente(codigo))
      .for('update');
    return c ?? null;
  }

  async apartar(tx: BaseDatos, id: string, usuarioId: string): Promise<void> {
    await tx
      .update(codigosFundador)
      .set({ reservadoPor: usuarioId })
      .where(eq(codigosFundador.id, id));
  }

  /** ¿Se registró con un código que todavía no gasta? */
  async tieneApartado(usuarioId: string): Promise<boolean> {
    const [c] = await this.db
      .select({ id: codigosFundador.id })
      .from(codigosFundador)
      .where(
        and(
          eq(codigosFundador.reservadoPor, usuarioId),
          isNull(codigosFundador.usadoEn),
        ),
      )
      .limit(1);
    return c !== undefined;
  }

  /**
   * Gasta el código que escribió o, si no escribió ninguno, el que apartó al registrarse.
   * Se comprueba en la misma instrucción: no sirve para dos personas. false si no hay.
   */
  async gastar(
    tx: BaseDatos,
    usuarioId: string,
    codigo?: string,
  ): Promise<boolean> {
    const suyo = eq(codigosFundador.reservadoPor, usuarioId);
    const [usado] = await tx
      .update(codigosFundador)
      .set({ usadoEn: new Date(), usadoPor: usuarioId })
      .where(
        codigo
          ? and(
              this.vigente(codigo),
              or(isNull(codigosFundador.reservadoPor), suyo),
            )
          : and(suyo, isNull(codigosFundador.usadoEn)),
      )
      .returning({ id: codigosFundador.id });
    if (!usado && codigo) throw codigoInvalido();
    return usado !== undefined;
  }

  /** El código solo se ve aquí: en la base queda su huella. */
  async crear(nota: string): Promise<string> {
    const grupo = () =>
      Array.from({ length: 4 }, () => LETRAS[randomInt(LETRAS.length)]).join(
        '',
      );
    const codigo = [grupo(), grupo(), grupo()].join('-');
    await this.db.insert(codigosFundador).values({
      huella: this.huellaDe(codigo),
      nota,
      venceEn: new Date(Date.now() + DIAS_CODIGO * 24 * 60 * 60_000),
    });
    return codigo;
  }

  listar() {
    const { huella: _huella, ...visibles } = getTableColumns(codigosFundador);
    return this.db
      .select(visibles)
      .from(codigosFundador)
      .orderBy(asc(codigosFundador.creado));
  }
}

@Module({ providers: [InvitacionesService], exports: [InvitacionesService] })
export class InvitacionesModule {}
