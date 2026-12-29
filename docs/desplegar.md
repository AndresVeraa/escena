# Cómo publicar Escena en Railway

Para cuando existan las cuentas (`docs/hito-5.md`, punto 1). Las claves se escriben en Railway, nunca en el chat ni en el repositorio.

Todo sale de tres recetas de construcción (Dockerfile): `apps/api`, `apps/web` y `apps/worker`, que ya instala ffmpeg.

> **No se usa `railway.json`.** Railway lo deja de leer el [1 de enero de 2027](https://docs.railway.com/config-as-code). Su reemplazo todavía no documenta los programas con horario, así que los ajustes se ponen a mano en el panel, una sola vez.

## 1. La base de datos (Neon)

En **SQL Editor**, una sola vez, con dos contraseñas largas y distintas:

```sql
create role escena_api login password '...';
create role escena_copias login password '...';
```

Créalos así y no con el botón de roles, que da permisos de administrador.

En `apps/api/.env` de tu computador pon `URL_BASE_DATOS_MIGRACIONES` (el usuario dueño, conexión directa) y corre:

```
pnpm --filter "@escena/api..." build
pnpm --filter @escena/api migrar
```

Eso crea las tablas y da a cada usuario solo lo que necesita. **Se repite antes de publicar cada versión que traiga migraciones nuevas.**

## 2. Los archivos (Cloudflare R2)

| Bucket | Para qué | Clave |
| --- | --- | --- |
| `escena-archivos` | Música y fotos | Una, con permiso solo sobre este bucket |
| `escena-copias` | Copias de seguridad | Otra distinta, solo sobre este |

- `escena-archivos` > Settings > CORS: solo `GET` y `PUT`, y solo desde la dirección de la web.
- `escena-copias`: sigue `docs/copias-de-seguridad.md`.

Los dos quedan privados: no actives la dirección pública.

## 3. Los cuatro servicios (Railway)

En un solo proyecto, crea cuatro servicios desde el mismo repositorio. En todos, deja **Root Directory vacío**: la receta necesita ver todo el proyecto.

| Servicio | Receta | Otros ajustes |
| --- | --- | --- |
| `api` | `apps/api/Dockerfile` | Healthcheck: `/salud`. **Sin** dirección pública |
| `worker` | `apps/worker/Dockerfile` | **Sin** dirección pública |
| `web` | `apps/web/Dockerfile` | El único con dirección pública |
| `copias` | `apps/api/Dockerfile` | Comando: `node dist/copias/comando.js hacer` · Horario: `5 6 * * *` · Reinicio: nunca · **Sin** dirección pública |

- La receta se elige en Settings > Build, o con la variable `RAILWAY_DOCKERFILE_PATH`.
- El horario va en [hora UTC](https://docs.railway.com/guides/cron-workers-queues): `5 6` es la 1:05 a. m. en Colombia. Coincide con la revisión de la API, así la base despierta una vez y no dos.
- No actives la opción de dormir los servicios ("Serverless"): el worker les pregunta todo el tiempo.

Las variables de cada servicio están en `docs/hito-5.md`, punto 3. Publica en este orden: `api`, `worker`, `web`, `copias`.

## 4. Comprobar

- [ ] La web abre y muestra "Muy pronto".
- [ ] La dirección de la API **no** abre desde internet.
- [ ] El registro del worker dice "Listo para trabajar".
- [ ] Con "Run now", `copias` termina bien, y `pnpm copias probar` también.
- [ ] Neon > Monitoring: tras 10 minutos sin que nadie entre, la base aparece dormida. Repítelo al día siguiente: el gasto debe ir muy por debajo de 3 horas de cómputo al día.
- [ ] Una cuenta de prueba ve su IP real en "Descargar mis datos".

## 5. Invitar

1. Crea tu cuenta de administración. Como el registro pide código, primero uno para ti: `pnpm creadores codigo "Administración"`. Después de confirmar el correo: `pnpm moderadores administrador tu-correo`. **No crees un perfil de creador con ella:** una cuenta de creador no puede moderar.
2. Los demás códigos se crean en `/moderacion/creadores`.
3. Envía a cada artista `docs/guia-para-artistas.md` con su enlace personal: `https://tu-dominio/registro#SU-CODIGO`. Lo que va después de `#` no llega a los registros del servidor.

Los comandos del paso 1 se corren en tu computador con las variables de producción de la API en `apps/api/.env`. Al terminar, bórralas de ahí.

## Si algo sale mal

- **Una versión nueva falla:** Railway > Deployments > la anterior > Redeploy. Las migraciones solo agregan, así que la versión anterior sigue funcionando.
- **Un servicio no arranca:** el registro dice qué variable falta, nunca su valor.
- **Se dañaron los datos:** `docs/copias-de-seguridad.md`.
