import { Marco } from '@/componentes/navegacion/Marco';

export default function EscenaLayout({ children }: LayoutProps<'/'>) {
  return <Marco>{children}</Marco>;
}
