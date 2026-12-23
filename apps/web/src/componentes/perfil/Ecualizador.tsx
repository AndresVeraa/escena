/**
 * Ecualizador pequeño junto a la canción que suena (amarillo de acción).
 * Decorativo: el estado "Sonando" o "En pausa" se dice con texto para lectores de pantalla.
 * En pausa, o con "reducir movimiento", las barras quedan quietas.
 */
export function Ecualizador({ activo }: { activo: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`ecualizador inline-flex h-4 w-4 items-end gap-[2px] text-accion ${activo ? 'ecualizador-activo' : ''}`}
    >
      <span />
      <span />
      <span />
    </span>
  );
}
