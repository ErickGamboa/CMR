import { clienteServidor } from "@/lib/supabase/servidor";

/**
 * Quién puede atender una cita: la lista que el doctor mantiene en
 * /doctores. No confundir con `doctores`, que son las cuentas del panel.
 */
export type Profesional = {
  id: string;
  nombres: string;
  apellidos: string;
  activo: boolean;
};

export function nombreCompleto(p: Pick<Profesional, "nombres" | "apellidos">) {
  return `${p.nombres} ${p.apellidos}`.replace(/\s+/g, " ").trim();
}

/** Todos, activos e inactivos, ordenados por apellido. */
export async function listarProfesionales(): Promise<Profesional[]> {
  const supabase = await clienteServidor();
  const { data } = await supabase
    .from("profesionales")
    .select("id, nombres, apellidos, activo")
    .order("apellidos", { ascending: true })
    .order("nombres", { ascending: true });

  return (data ?? []) as Profesional[];
}
