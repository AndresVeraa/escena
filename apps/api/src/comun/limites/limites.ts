import { Global, Inject, Injectable, Module } from '@nestjs/common';
import { HttpException, HttpStatus } from '@nestjs/common';
import { eq, lte, sql } from 'drizzle-orm';
import { BASE_DATOS, type BaseDatos } from '../../base-datos/base-datos.js';
import { huella, SECRETO } from '../../config/secreto.js';
import { limites } from './tablas.js';

export type Regla = { maximo: number; minutos: number };

/**
 * Límite de intentos guardado en Postgres: sobrevive a reinicios y vale para todas
 * las instancias. Ventana fija: a los N minutos del primer intento, se vuelve a cero.
 */
@Injectable()
export class Limites {
  constructor(
    @Inject(BASE_DATOS) private readonly db: BaseDatos,
    @Inject(SECRETO) private readonly secreto: string,
  ) {}

  private clave(accion: string, quien: string) {
    return huella(this.secreto, `limite:${accion}`, quien);
  }

  /** Suma un intento. Devuelve false si ya pasó el máximo. */
  async consumir(
    accion: string,
    quien: string,
    { maximo, minutos }: Regla,
    ahora = new Date(),
  ): Promise<boolean> {
    const reinicia = new Date(ahora.getTime() + minutos * 60_000);
    const vencio = sql`${limites.reiniciaEn} <= ${ahora.toISOString()}::timestamptz`;
    // Una sola instrucción: dos peticiones al mismo tiempo no se saltan la cuenta.
    const [fila] = await this.db
      .insert(limites)
      .values({
        clave: this.clave(accion, quien),
        intentos: 1,
        reiniciaEn: reinicia,
      })
      .onConflictDoUpdate({
        target: limites.clave,
        set: {
          intentos: sql`case when ${vencio} then 1 else ${limites.intentos} + 1 end`,
          reiniciaEn: sql`case when ${vencio} then ${reinicia.toISOString()}::timestamptz else ${limites.reiniciaEn} end`,
        },
      })
      .returning({ intentos: limites.intentos });
    return (fila?.intentos ?? maximo + 1) <= maximo;
  }

  /** Igual que consumir, pero responde 429 al pasar el máximo. */
  async exigir(accion: string, quien: string, regla: Regla): Promise<void> {
    if (!(await this.consumir(accion, quien, regla))) {
      throw new HttpException(
        'Hiciste muchos intentos. Espera unos minutos y vuelve a intentarlo.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Vuelve a cero (por ejemplo, al entrar con la contraseña correcta). */
  async reiniciar(accion: string, quien: string): Promise<void> {
    await this.db
      .delete(limites)
      .where(eq(limites.clave, this.clave(accion, quien)));
  }

  async borrarVencidos(ahora = new Date()): Promise<void> {
    await this.db.delete(limites).where(lte(limites.reiniciaEn, ahora));
  }
}

@Global()
@Module({ providers: [Limites], exports: [Limites] })
export class LimitesModule {}
