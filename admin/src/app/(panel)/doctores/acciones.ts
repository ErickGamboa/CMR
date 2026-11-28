"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { clienteServidor } from "@/lib/supabase/servidor";

export type Resultado = { error: string | null; guardado: boolean };

/** Agrega uno nuevo, o corrige el nombre de uno que ya existe si viene `id`. */
export async function guardarProfesional(
  _anterior: Resultado,
  datos: FormData,
): Promise<Resultado> {
  const id = String(datos.get("id") ?? "").trim();
  const nombres = String(datos.get("nombres") ?? "").trim();
  const apellidos = String(datos.get("apellidos") ?? "").trim();
  const activo = datos.get("activo") === "on";

  if (!nombres) return { error: "Escribí los nombres.", guardado: false };
  if (!apellidos) return { error: "Escribí los apellidos.", guardado: false };

  const supabase = await clienteServidor();
  const consulta = id
    ? supabase
        .from("profesionales")
        .update({ nombres, apellidos, activo })
        .eq("id", id)
        .select("id")
    : supabase
        .from("profesionales")
        .insert({ nombres, apellidos, activo })
        .select("id");

  const { data, error } = await consulta;
  if (error || !data || data.length === 0) {
    return {
      error: "No pudimos guardarlo. Intenta de nuevo.",
      guardado: false,
    };
  }

  revalidatePath("/doctores");
  // Al terminar de corregir se vuelve a "Agregar", que es lo más común.
  if (id) redirect("/doctores");
  return { error: null, guardado: true };
}

export async function cambiarActivo(id: string, activo: boolean) {
  const supabase = await clienteServidor();
  const { error } = await supabase
    .from("profesionales")
    .update({ activo })
    .eq("id", id);

  if (error) return { error: "No pudimos cambiarlo." };

  revalidatePath("/doctores");
  return { error: null };
}

/**
 * Lo saca de la lista. Las citas que ya tenía no se tocan: guardan el nombre
 * como texto y siguen diciendo quién las atendió.
 */
export async function borrarProfesional(id: string) {
  const supabase = await clienteServidor();
  const { error } = await supabase.from("profesionales").delete().eq("id", id);

  if (error) return { error: "No pudimos borrarlo." };

  revalidatePath("/doctores");
  return { error: null };
}
