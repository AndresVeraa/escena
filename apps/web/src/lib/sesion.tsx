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
import { usePathname, useRouter } from 'next/navigation';
import {
  sinLeerSchema,
  type Bloqueo,
  type Marcas,
  type MiEstudio,
} from '@escena/tipos';
import { DialogoExplicito } from '@/componentes/social/DialogoExplicito';
import { llamarApi } from './api';
import { guardarIntencion, tomarIntencion, type Marca } from './intencion';

export type SesionInicial = {
  cuenta: {
    nombreUsuario: string;
    activa: boolean;
    esMenor: boolean;
    mostrarExplicito: boolean;
    /** Si modera. La API lo comprueba siempre: aquí solo decide qué enlaces se ven. */
    equipo: { rol: 'moderador' | 'administrador'; dosPasos: boolean } | null;
  } | null;
  marcas: Marcas;
  sinLeer: number;
  /** Su perfil de creador, si tiene. */
  estudio: MiEstudio | null;
};

type Sesion = {
  /** null sin sesión, o si la cuenta todavía no está activa. */
  cuenta: SesionInicial['cuenta'];
  /** Hay sesión, aunque la cuenta espere al acudiente. */
  conSesion: boolean;
  estudio: MiEstudio | null;
  sinLeer: number;
  fijarSinLeer: (n: number) => void;
  tiene: (tipo: Marca, id: string) => boolean;
  /** Sigue o deja de seguir; guarda o quita. Sin sesión, lleva a entrar y lo hace al volver. */
  alternarMarca: (tipo: Marca, id: string) => void;
  /** Con cuenta, true. Sin ella, lleva a entrar y luego vuelve a esta página. */
  exigirCuenta: () => boolean;
  /** Muestra un mensaje corto que se va solo. */
  avisar: (mensaje: string) => void;
  /** Explica por qué algo explícito no se ve y cómo verlo. */
  explicarBloqueo: (bloqueo: Bloqueo) => void;
};

const Contexto = createContext<Sesion | null>(null);

export function useSesion(): Sesion {
  const contexto = useContext(Contexto);
  if (!contexto)
    throw new Error('useSesion debe usarse dentro de SesionProvider');
  return contexto;
}

const RUTAS: Record<Marca, string> = {
  artistas: '/seguidos',
  canciones: '/coleccion/canciones',
};
const HECHO: Record<Marca, [puesta: string, quitada: string]> = {
  artistas: ['Ahora sigues a este artista', 'Dejaste de seguir a este artista'],
  canciones: ['Guardada en Mi colección', 'La quitaste de Mi colección'],
};

export function SesionProvider({
  inicial,
  children,
}: {
  inicial: SesionInicial;
  children: ReactNode;
}) {
  const router = useRouter();
  const ruta = usePathname();
  const [previa, setPrevia] = useState(inicial);
  const [marcas, setMarcas] = useState(inicial.marcas);
  const [sinLeer, fijarSinLeer] = useState(inicial.sinLeer);
  const [aviso, setAviso] = useState<string | null>(null);
  const [bloqueo, setBloqueo] = useState<Bloqueo | null>(null);
  const enCurso = useRef(new Set<string>());

  // Al entrar, salir o refrescar, el servidor manda datos nuevos.
  if (previa !== inicial) {
    setPrevia(inicial);
    setMarcas(inicial.marcas);
    fijarSinLeer(inicial.sinLeer);
  }
  const cuenta = inicial.cuenta?.activa ? inicial.cuenta : null;

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 3500);
    return () => clearTimeout(t);
  }, [aviso]);

  const irAEntrar = useCallback(() => {
    // La dirección real, no usePathname: los botones viven también en el reproductor.
    router.push(
      `/entrar?volver=${encodeURIComponent(window.location.pathname)}`,
    );
  }, [router]);

  const exigirCuenta = useCallback(() => {
    if (cuenta) return true;
    irAEntrar();
    return false;
  }, [cuenta, irAEntrar]);

  const poner = useCallback((tipo: Marca, id: string, puesta: boolean) => {
    setMarcas((m) => {
      const otras = m[tipo].filter((x) => x !== id);
      return { ...m, [tipo]: puesta ? [id, ...otras] : otras };
    });
  }, []);

  /** Se ve al instante y se deshace si la API no lo acepta. */
  const marcar = useCallback(
    async (tipo: Marca, id: string, puesta: boolean) => {
      const clave = `${tipo}:${id}`;
      if (enCurso.current.has(clave)) return;
      enCurso.current.add(clave);
      poner(tipo, id, puesta);
      const r = await llamarApi(
        puesta ? 'POST' : 'DELETE',
        `${RUTAS[tipo]}/${id}`,
      );
      enCurso.current.delete(clave);
      if (r.ok) setAviso(HECHO[tipo][puesta ? 0 : 1]);
      else {
        poner(tipo, id, !puesta);
        setAviso(r.mensaje);
      }
    },
    [poner],
  );

  const alternarMarca = useCallback(
    (tipo: Marca, id: string) => {
      if (!cuenta) {
        guardarIntencion({ tipo, id });
        irAEntrar();
        return;
      }
      void marcar(tipo, id, !marcas[tipo].includes(id));
    },
    [cuenta, irAEntrar, marcar, marcas],
  );

  // Lo que quiso hacer antes de entrar se hace al volver.
  useEffect(() => {
    if (!cuenta) return;
    const pendiente = tomarIntencion();
    if (pendiente && !inicial.marcas[pendiente.tipo].includes(pendiente.id))
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void marcar(pendiente.tipo, pendiente.id, true);
  }, [cuenta, inicial, marcar]);

  // El número de avisos se pone al día al cambiar de página.
  const conCuenta = cuenta !== null;
  useEffect(() => {
    if (!conCuenta) return;
    let vigente = true;
    void llamarApi('GET', '/notificaciones/sin-leer', {
      esquema: sinLeerSchema,
    }).then((r) => {
      if (vigente && r.ok) fijarSinLeer(r.datos.sinLeer);
    });
    return () => {
      vigente = false;
    };
  }, [conCuenta, ruta]);

  const valor = useMemo<Sesion>(
    () => ({
      cuenta,
      conSesion: inicial.cuenta !== null,
      estudio: inicial.estudio,
      sinLeer,
      fijarSinLeer,
      tiene: (tipo, id) => marcas[tipo].includes(id),
      alternarMarca,
      exigirCuenta,
      avisar: setAviso,
      explicarBloqueo: setBloqueo,
    }),
    [cuenta, inicial, sinLeer, marcas, alternarMarca, exigirCuenta],
  );

  return (
    <Contexto.Provider value={valor}>
      {children}
      <DialogoExplicito bloqueo={bloqueo} alCerrar={() => setBloqueo(null)} />
      {/* En la capa superior (popover), para que se vea también sobre los diálogos. */}
      <Mensaje texto={aviso} />
    </Contexto.Provider>
  );
}

function Mensaje({ texto }: { texto: string | null }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    if (texto) el.showPopover();
  }, [texto]);
  return (
    <>
      <p role="status" className="sr-only">
        {texto}
      </p>
      <p
        ref={ref}
        popover="manual"
        aria-hidden="true"
        className="mensaje-flotante rounded-full bg-texto px-5 py-3 font-semibold text-fondo shadow-md"
      >
        {texto}
      </p>
    </>
  );
}
