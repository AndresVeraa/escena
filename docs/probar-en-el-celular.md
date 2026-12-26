# Probar la web en el celular (misma wifi)

Sirve para probar Escena en tu teléfono mientras programas. Solo funciona en desarrollo: la API
se niega a arrancar en producción con estas opciones.

## 1. Averigua la IP de tu computador

En una terminal de Windows:

```
ipconfig
```

Busca el adaptador **Wi-Fi** y copia la **Dirección IPv4**, por ejemplo `192.168.1.50`.
En los pasos siguientes, cambia `192.168.1.50` por tu IP.

> La IP la reparte el router y puede cambiar otro día. Si deja de funcionar, repite este paso.

## 2. Configura la API: `apps/api/.env`

Abre el archivo y agrega (o cambia) esta línea, **con** `http://` y **con** el puerto 3000:

```
ORIGENES_DESARROLLO=http://192.168.1.50:3000
```

Deja `WEB_ORIGIN=http://localhost:3000` como está. Así la web funciona en el computador y en el celular.

## 3. Configura la web: `apps/web/.env.local`

Si no existe, cópialo desde `apps/web/.env.example`. Deja esta línea así, **sin** `http://` y **sin** puerto:

```
HOSTS_DESARROLLO=192.168.1.50
```

Permite abrir el servidor de desarrollo con esa IP. La API no necesita nada más: la web le reenvía
todo por el mismo puerto 3000 (la dirección `/api`).

## 4. Arranca todo

Desde la carpeta del proyecto (`Escena.co`):

```
pnpm dev
```

Si ya estaba corriendo, detenlo con `Ctrl + C` y vuelve a arrancarlo: los cambios de `.env`
solo se leen al arrancar.

## 5. Permite el acceso en el firewall de Windows

La primera vez, Windows pregunta si Node.js puede usar la red. Marca **Redes privadas** y
pulsa **Permitir**. No marques "Redes públicas".

Si la ventana no salió o la cerraste:

1. Menú Inicio → **Firewall de Windows Defender** → **Permitir una aplicación a través del Firewall**.
2. **Cambiar la configuración** → busca **Node.js JavaScript Runtime** → marca **Privada**.

Revisa también que tu wifi esté como **red privada**: Configuración → Red e Internet → Wi-Fi →
tu red → Tipo de perfil de red → **Privada**.

## 6. Abre la web en el celular

Con el celular en la **misma wifi**, abre en el navegador:

```
http://192.168.1.50:3000/artista-de-ejemplo
```

## 7. Qué revisar

- [ ] El perfil se ve completo, sin desbordes a los lados.
- [ ] "Escuchar" suena (sube el volumen; en iPhone, quita el modo silencio).
- [ ] La barra del reproductor sigue abajo al bajar por la página.
- [ ] Al tocar la barra se abre el tocadiscos; el disco gira y se detiene con Pausa.
- [ ] Arrastrar el brazo con el dedo salta a otro momento de la canción.
- [ ] "Ver historia" muestra la historia; desde ahí se puede pausar.
- [ ] "Seguir" y el corazón piden entrar y, al volver, ya quedaron marcados.
- [ ] En una playlist tuya, arrastrar una canción por las dos rayitas la cambia de lugar.
- [ ] "Compartir" abre el menú de compartir del teléfono.
- [ ] Con la pantalla bloqueada, los controles del sistema pausan y cambian de canción.
- [ ] La página "Muy pronto" (`http://192.168.1.50:3000/muy-pronto`) acepta un correo de prueba.
- [ ] En `/registro` puedes crear una cuenta de prueba. Los enlaces de la bandeja (`/dev/correos`) dicen
      `localhost`: ábrelos en el computador, o cambia `localhost` por tu IP en el celular.

## Si algo falla

| Qué pasa                                           | Qué revisar                                                                                         |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| El celular no abre la página                       | Misma wifi, firewall (paso 5), IP correcta. Algunas redes de invitados aíslan los equipos entre sí. |
| La página abre pero no carga el perfil             | Que la API esté encendida: `pnpm dev` arranca las dos.                                              |
| "Muy pronto" dice que no se pudo enviar            | `ORIGENES_DESARROLLO` en `apps/api/.env`, con `http://` y `:3000`.                                  |
| La API no arranca y menciona `ORIGENES_DESARROLLO` | Debe ser una IP privada (192.168.…, 10.…, 172.16–31.…) con puerto, sin barra final.                 |

## Al terminar

No hace falta borrar nada: estas opciones solo funcionan en desarrollo. Si quieres volver a lo
de antes, vacía `HOSTS_DESARROLLO` y
`ORIGENES_DESARROLLO`.
