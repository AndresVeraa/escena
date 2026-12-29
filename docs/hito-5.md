# Hito 5 · Plan de lanzamiento

**Aprobado el 28 de diciembre de 2026, con un solo ambiente cerrado.** Los cambios de código que no necesitan cuentas ya están. Todavía no se crea ninguna cuenta. Para publicar: `docs/desplegar.md`. Precios consultados ese día; confírmalos en cada página antes de pagar.

## 1. Cuentas, en orden

| # | Cuenta | Para qué | Al empezar | Cuándo se paga más |
| --- | --- | --- | --- | --- |
| 1 | Correo propio de Escena | Dueño de las demás cuentas y contacto público | 0 | — |
| 2 | Cloudflare: dominio | La dirección de la web; Resend también lo necesita | .co: unos 30 USD al año · .com: unos 11 USD al año | Igual cada año |
| 3 | Cloudflare: R2 | Música y fotos | 0 hasta 10 GB, pero pide una tarjeta | 0,015 USD por GB al mes; la salida es gratis |
| 4 | Neon | Base de datos | 0 (1 GB y 100 horas de cómputo) | Plan Launch, por uso |
| 5 | Resend | Enviar correos | 0 (3.000 al mes, 100 al día) | 20 USD al mes por 50.000 |
| 6 | Railway | Encender la web, la API y el worker | Plan Hobby: 5 USD, que incluyen 5 USD de uso | Se paga lo que pase de 5 USD |
| 7 | Sentry (opcional) | Avisos de errores | 0 (una persona, 5.000 errores) | Unos 26 USD al mes |

Al registrar la tarjeta en R2, algunas personas reportan un cobro de verificación de 5 USD; revisa que se devuelva. R2 no tiene tope: si pasas de lo gratis, cobra.

GitHub ya existe. Dos pasos en todas: quien entre a una se salta la seguridad de Escena.

### Total estimado al mes, sin contar el dominio

| Momento | USD | COP aprox. (a 3.500) |
| --- | --- | --- |
| Prueba con fundadores | 7 a 10 | 25.000 a 35.000 |
| Abierto al público, al comienzo | 15 a 25 | 52.000 a 88.000 |

- **Railway es casi todo el costo.** En este computador, los tres programas usan unos 660 MB de memoria (API 375, web 206, worker 76). A 10 USD por GB al mes son unos 6,6 USD, más el procesador. En Railway puede variar.
- **Es más que los 6 USD de `docs/decisiones.md`,** que no contaban el worker ni la memoria medida.
- **30 artistas con 10 canciones** en WAV ocupan unos 24 GB: unos 0,20 USD al mes.
- Aparte, y por cotizar: abogado y prueba de penetración.

## 2. Un ajuste para usar Neon gratis (hecho)

Neon gratis da 100 horas de cómputo al mes. Encendida siempre, en su tamaño mínimo, la base gasta unas 180, así que **se apagaría hacia el día 16**. Neon la duerme tras 5 minutos sin uso, pero no habría podido: el worker preguntaba por trabajo cada 4 segundos, la cola de correos cada 15 y otras tareas cada minuto.

Ahora, cuando no hay nada pendiente, los programas esperan sin tocar la base. Despiertan cuando alguien usa Escena, a la hora de algo programado y cada 6 horas para una revisión general. Una pestaña olvidada tampoco la mantiene encendida: deja de preguntar a los 5 minutos.

**El límite sigue ahí:** 100 horas al mes son unas 13 horas al día de uso en el tamaño mínimo. Alcanza para la prueba; con público, no.

## 3. Variables de entorno

Las escribes tú en Railway. No se pegan en el chat ni se guardan en el repositorio.

**Servicio `api`** (sin dirección pública)

| Variable | Valor |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | `3001` |
| `WEB_ORIGIN` | `https://` y el dominio de la web |
| `TRUST_PROXY` | `1` |
| `REGISTRO_ABIERTO` | `con-codigo` durante la prueba. `no` lo cierra; `si` lo abre a todos |
| `REGISTRO_MENORES` | `no` hasta que lo apruebe el abogado (es lo que vale si no se pone) |
| `SECRETO_SESIONES` | Se genera con el comando de `apps/api/.env.example` |
| `SECRETO_WORKER` | Otro distinto, generado igual |
| `URL_BASE_DATOS` | Neon, usuario `escena_api`, conexión directa (sin `-pooler`) y `sslmode=require` |
| `R2_CUENTA`, `R2_CLAVE_ID`, `R2_CLAVE_SECRETA`, `R2_BUCKET` | Cloudflare > R2, con permiso solo sobre ese bucket |
| `RESEND_CLAVE`, `CORREO_REMITENTE` | Resend, con el dominio verificado |
| `SENTRY_DSN` | Opcional |

`ORIGENES_DESARROLLO` y `CARPETA_DATOS` no se cargan. Los límites de la lista de espera ya tienen valor por defecto.

**Servicio `web`** (el único público)

| Variable | Valor |
| --- | --- |
| `NODE_ENV` | `production` |
| `API_URL` | Dirección privada de la API: `http://….railway.internal:3001` |
| `ORIGEN_ARCHIVOS` | `https://<cuenta>.r2.cloudflarestorage.com` |
| `NEXT_PUBLIC_CORREO_CONTACTO` | El correo de contacto real |
| `PORTADA` | `muy-pronto` hasta el día de apertura. Mientras tanto se ve el aviso de versión de prueba y los buscadores no la muestran |
| `SENTRY_DSN` | Opcional |

`API_URL`, `ORIGEN_ARCHIVOS`, `PORTADA` y el correo se fijan al compilar: si cambian, hay que volver a publicar.

**Servicio `worker`** (sin dirección pública): `NODE_ENV=production`, la misma `API_URL` y el mismo `SECRETO_WORKER` de la API.

**Servicio `copias`** (sin dirección pública, una vez al día)

| Variable | Valor |
| --- | --- |
| `URL_BASE_DATOS_COPIAS` | Neon, usuario `escena_copias`, que solo lee. Conexión directa y `sslmode=require` |
| `CLAVE_COPIAS` | Se genera; ver `docs/copias-de-seguridad.md`. **Guárdala también fuera de Railway** |
| `R2_CUENTA` | La misma de la API |
| `COPIAS_CLAVE_ID`, `COPIAS_CLAVE_SECRETA`, `COPIAS_BUCKET` | Otro bucket con su propia clave |
| `SENTRY_DSN` | Opcional |

**Solo en tu computador:** `URL_BASE_DATOS_MIGRACIONES`, con el usuario dueño de la base, y `URL_BASE_DATOS_RESTAURAR` el día que haya que restaurar. Nunca en Railway.

## 4. El ambiente de prueba

**Recomendación: un solo ambiente cerrado que después se abre.** Así los fundadores no suben su música dos veces y no se pagan dos copias. Tiene tres momentos:

1. **Ensayo, solo tú:** cuentas inventadas, para romper cosas. Al final se borra todo.
2. **Fundadores:** 5 artistas primero; una semana después, hasta 30. Lo que suben se queda.
3. **Apertura.**

La prueba de penetración se hace en una copia temporal con datos inventados, que se apaga al terminar.

**Cómo lo vive un artista**
- Recibe por WhatsApp un enlace personal, que ya trae su código, y una guía de una página (`docs/guia-para-artistas.md`).
- Crea su cuenta, confirma el correo, crea su perfil y queda verificado. El código no se escribe dos veces.
- Completa su perfil, sube música y prueba en su celular.
- Ve un aviso de "Versión de prueba" con un botón para contar qué falló.

**Reglas**
- **Solo mayores de 18.** El flujo de menores queda apagado hasta que lo apruebe el abogado.
- **Solo con invitación.** Quien llegue a la portada sin cuenta ve "Muy pronto" con la lista de espera.
- **Los perfiles sí se abren con el enlace,** para que cada artista los pueda mostrar. Los buscadores no los muestran.
- Sin la semilla: trae cuentas con contraseña conocida.
- Copia de seguridad diaria: la de Neon gratis solo cubre 6 horas.

**Se pasa a la apertura cuando** 10 artistas tengan el perfil completo y compartan su página, y no queden fallas graves.

## 5. Qué tiene que estar listo

### Antes de invitar a los fundadores

**En el código (Claude)**
- [x] Dejar dormir la base (punto 2).
- [x] Registro solo con código.
- [x] Registro de menores apagado durante la prueba.
- [ ] Página y casilla de términos: **preparadas**, falta el texto del abogado (ver abajo).
- [x] Aviso de versión de prueba, botón para contar fallas (llegan a `/moderacion/fallas`) y bloqueo a buscadores.
- [x] Archivos de despliegue, con ffmpeg en el worker. Falta construirlos una vez con Docker: ver "Ensayo".
- [x] Copia de seguridad diaria y guía para restaurarla.
- [x] Guía de una página para los artistas.

**Cuando llegue el texto de los términos,** se escribe en un solo lugar, `packages/tipos/src/terminos.ts`: versión, texto de la casilla y apartados. Con eso aparecen la página `/terminos` y sus enlaces, el registro pide la casilla sin marcar, y se guarda la prueba (fecha, hora, IP, texto y versión). Si para entonces ya hay cuentas creadas, falta algo más: pedirles que los acepten al entrar. Por eso conviene tenerlos antes de invitar.

**De tu lado**
- [ ] Elegir y comprar el dominio.
- [ ] Correo de contacto real.
- [ ] Puntos 🔴 de `docs/para-el-abogado.md`.
- [ ] Que GitHub Actions funcione: hoy ninguna revisión automática arranca.
- [ ] Tu cuenta de administración con dos pasos y los códigos de respaldo en papel.
- [ ] Lista de los primeros 5 artistas.

**Ensayo, juntos**
- [ ] Crear cuenta, confirmar correo, subir un WAV, escuchar, reportar y borrar la cuenta.
- [ ] Comprobar que los límites ven la IP real de cada persona.
- [ ] Construir los tres servicios con sus recetas. Los pasos se ensayaron sin Docker, en una copia limpia.
- [ ] Restaurar una copia de seguridad.
- [ ] Topes de gasto o alertas en Railway, Cloudflare y Neon.

### Antes de abrir al público

- [ ] Puntos 🟡 del abogado y quitar el aviso de borrador de `/privacidad`.
- [ ] Prueba de penetración, con lo grave corregido y vuelto a comprobar.
- [ ] Revisión contra OWASP Top 10 y `docs/como-esta-protegido.md` actualizado.
- [ ] Prueba de carga básica.
- [ ] Neon en plan Launch, que guarda hasta 7 días de historia.
- [ ] Unos 30 perfiles completos.
- [ ] `PORTADA=abierta` y `REGISTRO_ABIERTO=si`. `REGISTRO_MENORES=si`, solo con el visto bueno del abogado.

## 6. Orden de trabajo

1. Mandar `docs/para-el-abogado.md`: es lo que más puede tardar.
2. ~~Claude hace los cambios de código, sin cuentas.~~ Hecho.
3. Creas las cuentas, en el orden de la tabla.
4. Publicamos y hacemos el ensayo.
5. Con los puntos 🔴 resueltos, entran 5 artistas y luego el resto.
6. Prueba de penetración, puntos 🟡 y apertura.
