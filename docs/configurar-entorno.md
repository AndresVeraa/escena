# Configurar el entorno en Windows

Pasos para trabajar en Escena desde la terminal con Claude Code. Usa **PowerShell** (el indicador empieza con `PS C:\`).

## 1. Instalar las herramientas

Abre PowerShell y ejecuta, una por una:

```powershell
winget install Git.Git
winget install OpenJS.NodeJS.LTS
```

Cierra PowerShell, ábrelo de nuevo y comprueba:

```powershell
git --version
node --version
```

Luego instala pnpm (el gestor de paquetes del proyecto):

```powershell
npm install -g pnpm
pnpm --version
```

Opcional pero recomendado: un editor como Visual Studio Code (`winget install Microsoft.VisualStudioCode`).

## 2. Instalar Claude Code

```powershell
irm https://claude.ai/install.ps1 | iex
```

Abre una terminal nueva y comprueba con `claude --version`. Si dice que no encuentra `claude`, revisa https://code.claude.com/docs/en/troubleshoot-install.

Necesitas una cuenta Pro, Max, Team o Enterprise de Claude. El plan gratis no incluye Claude Code. Guía oficial: https://code.claude.com/docs/en/setup

## 3. Preparar la carpeta del proyecto

```powershell
cd C:\Users\DELL\Escena.co
git init
git config user.name "Tu nombre"
git config user.email "tu@correo.com"
```

## 4. Abrir Claude Code

```powershell
claude
```

La primera vez abre el navegador para iniciar sesión. Claude Code lee solo el archivo `CLAUDE.md` de la carpeta, así que ya conoce el proyecto, las decisiones y el diseño.

## 5. Primer mensaje sugerido

> Lee CLAUDE.md, docs/decisiones.md y los archivos de diseno/. Luego propón un plan para arrancar la fase de lanzamiento, empezando por armar el monorepo, el sistema de diseño con los tokens y la página "Muy pronto". No escribas código todavía: primero muéstrame el plan.

## Cuentas que vas a necesitar más adelante

No hace falta crearlas hoy; Claude Code te avisará cuándo:

- GitHub (para guardar el código en la nube)
- Neon (base de datos PostgreSQL)
- Cloudflare (R2 para el audio, CDN y dominio)
- Railway (para publicar la web y el backend)
