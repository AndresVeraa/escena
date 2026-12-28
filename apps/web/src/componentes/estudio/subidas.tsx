'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { PropositoMedio, Subida } from '@escena/tipos';
import {
  abrirSubida,
  enviarArchivo,
  ErrorSubida,
  problemaDelArchivo,
} from '@/lib/subida';

export type EnSubida = {
  clave: string;
  /** Id del archivo en Escena; llega apenas se pide permiso. */
  id: string | null;
  proposito: PropositoMedio;
  nombre: string;
  tamano: number;
  enviado: number;
  estado: 'esperando' | 'subiendo' | 'lista' | 'error';
  mensaje: string | null;
};

type Contexto = {
  subidas: EnSubida[];
  agregar: (archivos: File[], proposito: PropositoMedio) => void;
  reintentar: (clave: string) => void;
  /** Cancela y quita de la lista. */
  quitar: (clave: string) => void;
};
const ContextoSubidas = createContext<Contexto | null>(null);
export function useSubidas(): Contexto {
  const c = useContext(ContextoSubidas);
  if (!c) throw new Error('useSubidas debe usarse dentro de SubidasProvider');
  return c;
}

/** Archivos subiendo a la vez: más, en un celular, se estorban. */
const A_LA_VEZ = 2;
type Tarea = {
  archivo: File;
  proposito: PropositoMedio;
  control: AbortController;
  abierta: Subida | null;
};

/**
 * Las subidas viven aquí, no en una pantalla: siguen mientras la persona completa los
 * datos o visita otra parte del estudio.
 */
export function SubidasProvider({ children }: { children: ReactNode }) {
  const [subidas, setSubidas] = useState<EnSubida[]>([]);
  const tareas = useRef(new Map<string, Tarea>());
  const cola = useRef<string[]>([]);
  const activas = useRef(0);
  const seguir = useRef<() => void>(() => undefined);

  const poner = useCallback((clave: string, cambio: Partial<EnSubida>) => {
    setSubidas((s) =>
      s.map((x) => (x.clave === clave ? { ...x, ...cambio } : x)),
    );
  }, []);

  const avanzarCola = useCallback(() => {
    const correr = async (clave: string, t: Tarea) => {
      try {
        t.abierta ??= await abrirSubida(t.archivo, t.proposito);
        poner(clave, { id: t.abierta.id, estado: 'subiendo', mensaje: null });
        t.control.signal.throwIfAborted();
        await enviarArchivo(
          t.archivo,
          t.proposito,
          t.abierta,
          t.control.signal,
          (enviado) => poner(clave, { enviado }),
        );
        poner(clave, { estado: 'lista', enviado: t.archivo.size });
        tareas.current.delete(clave);
      } catch (e) {
        if (!t.control.signal.aborted) {
          // Al reintentar se vuelve a preguntar qué falta.
          t.abierta = null;
          poner(clave, {
            estado: 'error',
            mensaje:
              e instanceof ErrorSubida
                ? e.message
                : 'No pudimos subir el archivo. Inténtalo de nuevo.',
          });
        }
      }
    };
    while (activas.current < A_LA_VEZ) {
      const clave = cola.current.shift();
      if (!clave) return;
      const t = tareas.current.get(clave);
      if (!t) continue;
      activas.current += 1;
      void correr(clave, t).finally(() => {
        activas.current -= 1;
        seguir.current();
      });
    }
  }, [poner]);
  useEffect(() => {
    seguir.current = avanzarCola;
  }, [avanzarCola]);

  const agregar = useCallback(
    (archivos: File[], proposito: PropositoMedio) => {
      const nuevas = archivos.map((archivo): EnSubida => {
        const clave = crypto.randomUUID();
        const problema = problemaDelArchivo(archivo, proposito);
        if (!problema) {
          tareas.current.set(clave, {
            archivo,
            proposito,
            control: new AbortController(),
            abierta: null,
          });
        }
        return {
          clave,
          id: null,
          proposito,
          nombre: archivo.name,
          tamano: archivo.size,
          enviado: 0,
          estado: problema ? 'error' : 'esperando',
          mensaje: problema,
        };
      });
      setSubidas((s) => [...s, ...nuevas]);
      // Primero el permiso de todas: con su id ya se pueden completar los datos,
      // aunque el archivo siga esperando su turno.
      void (async () => {
        for (const { clave } of nuevas) {
          const t = tareas.current.get(clave);
          if (!t) continue;
          t.abierta = await abrirSubida(t.archivo, proposito).catch(() => null);
          if (t.control.signal.aborted) continue;
          if (t.abierta) poner(clave, { id: t.abierta.id });
          // Si no hubo permiso, al llegar su turno se pide otra vez y se explica.
          cola.current.push(clave);
          avanzarCola();
        }
      })();
    },
    [avanzarCola, poner],
  );

  const reintentar = useCallback(
    (clave: string) => {
      if (!tareas.current.has(clave) || cola.current.includes(clave)) return;
      poner(clave, { estado: 'esperando', mensaje: null });
      cola.current.push(clave);
      avanzarCola();
    },
    [avanzarCola, poner],
  );

  const quitar = useCallback((clave: string) => {
    tareas.current.get(clave)?.control.abort();
    tareas.current.delete(clave);
    setSubidas((s) => s.filter((x) => x.clave !== clave));
  }, []);

  // Cerrar la pestaña a mitad de una subida: el navegador pregunta antes.
  const enCurso = subidas.some(
    (s) => s.estado === 'subiendo' || s.estado === 'esperando',
  );
  useEffect(() => {
    if (!enCurso) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [enCurso]);

  const valor = useMemo(
    () => ({ subidas, agregar, reintentar, quitar }),
    [subidas, agregar, reintentar, quitar],
  );
  return (
    <ContextoSubidas.Provider value={valor}>
      {children}
    </ContextoSubidas.Provider>
  );
}
