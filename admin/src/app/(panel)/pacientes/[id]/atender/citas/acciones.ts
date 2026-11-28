"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { clienteServidor } from "@/lib/supabase/servidor";

export type Resultado = { error: string | null; guardado: boolean };

/** Hasta cuántas semanas seguidas se puede repetir una cita de una vez. */
const MAXIMO_SEMANAS = 52;

/** Cuántos días hay que sumarle a "aaaa-mm-dd". Sin zonas: a mediodía UTC. */
function sumarDias(fecha: string, dias: number) {
  const [a, m, d] = fecha.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d + dias, 12));
  return f.toISOString().slice(0, 10);
}

/** Días entre dos fechas "aaaa-mm-dd" (b − a). */
function diasEntre(a: string, b: string) {
  const ms = (f: string) => {
    const [y, m, d] = f.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((ms(b) - ms(a)) / 86_400_000);
}

/** Lo común a agendar y a editar: lee el formulario y lo valida. */
function leer(datos: FormData) {
  const campos = {
    paciente: String(datos.get("paciente") ?? ""),
    fecha: String(datos.get("fecha") ?? "").trim(),
    hora: String(datos.get("hora") ?? "").trim(),
    tipo: String(datos.get("tipo") ?? "medica"),
    profesional: String(datos.get("profesional") ?? "").trim(),
    especialidad: String(datos.get("especialidad") ?? "").trim(),
    lugar: String(datos.get("lugar") ?? "").trim(),
  };

  let error: string | null = null;
  if (!campos.paciente) error = "Falta el paciente.";
  else if (!campos.fecha) error = "Elegí la fecha.";
  else if (!campos.hora) error = "Elegí la hora.";
  else if (!campos.profesional) error = "Elegí quién la atiende.";
  else if (!campos.especialidad) error = "Escribí de qué es la cita.";
  else if (!campos.lugar) error = "Escribí el lugar.";

  return { campos, error };
}

/**
 * Agenda una cita, o la misma cita N semanas seguidas (mismo día de la
 * semana, misma hora). Las N comparten `serie_id` para poder editarlas o
 * borrarlas juntas después.
 */
export async function guardarCita(
  _anterior: Resultado,
  datos: FormData,
): Promise<Resultado> {
  const { campos, error } = leer(datos);
  if (error) return { error, guardado: false };

  const semanas = Number(datos.get("semanas") ?? 1);
  if (!Number.isInteger(semanas) || semanas < 1 || semanas > MAXIMO_SEMANAS) {
    return {
      error: `Las semanas van de 1 a ${MAXIMO_SEMANAS}.`,
      guardado: false,
    };
  }

  const { paciente, fecha, hora, ...resto } = campos;
  const serie = semanas > 1 ? crypto.randomUUID() : null;

  const filas = Array.from({ length: semanas }, (_, i) => ({
    paciente_id: paciente,
    // Sin zona horaria: la columna es `timestamp` y guarda la hora del reloj
    // de la clínica. Mandar un ISO con Z la correría seis horas.
    fecha: `${sumarDias(fecha, i * 7)}T${hora}:00`,
    serie_id: serie,
    ...resto,
  }));

  const supabase = await clienteServidor();
  const { data, error: fallo } = await supabase
    .from("citas")
    .insert(filas)
    .select("id");

  if (fallo || !data || data.length !== filas.length) {
    return {
      error: "No pudimos guardar la cita. Intenta de nuevo.",
      guardado: false,
    };
  }

  revalidatePath(`/pacientes/${paciente}/atender/citas`);
  return { error: null, guardado: true };
}

/**
 * Corrige una cita. Con `alcance = "serie"` el cambio cae en todas las de su
 * serie: lo de texto se copia igual, la hora también, y si se movió el día,
 * todas se corren la misma cantidad de días para seguir una por semana.
 */
export async function editarCita(
  _anterior: Resultado,
  datos: FormData,
): Promise<Resultado> {
  const { campos, error } = leer(datos);
  if (error) return { error, guardado: false };

  const id = String(datos.get("id") ?? "");
  const alcance = String(datos.get("alcance") ?? "una");
  if (!id) return { error: "Falta la cita.", guardado: false };

  const { paciente, fecha, hora, tipo, profesional, especialidad, lugar } =
    campos;
  const supabase = await clienteServidor();

  const { data: original } = await supabase
    .from("citas")
    .select("id, fecha, serie_id")
    .eq("id", id)
    .single();

  if (!original) return { error: "Esa cita ya no existe.", guardado: false };

  const comun = { tipo, profesional, especialidad, lugar };

  if (alcance !== "serie" || !original.serie_id) {
    const { error: fallo } = await supabase
      .from("citas")
      .update({ ...comun, fecha: `${fecha}T${hora}:00` })
      .eq("id", id);
    if (fallo) {
      return { error: "No pudimos guardar el cambio.", guardado: false };
    }
  } else {
    const corrimiento = diasEntre(original.fecha.slice(0, 10), fecha);

    const { data: serie } = await supabase
      .from("citas")
      .select("id, fecha")
      .eq("serie_id", original.serie_id);

    const resultados = await Promise.all(
      (serie ?? []).map((c) =>
        supabase
          .from("citas")
          .update({
            ...comun,
            fecha: `${sumarDias(c.fecha.slice(0, 10), corrimiento)}T${hora}:00`,
          })
          .eq("id", c.id),
      ),
    );
    if (resultados.some((r) => r.error)) {
      return {
        error: "Algunas citas de la serie no se pudieron cambiar.",
        guardado: false,
      };
    }
  }

  revalidatePath(`/pacientes/${paciente}/atender/citas`);
  // Terminada la corrección, el formulario vuelve a "Agendar".
  redirect(`/pacientes/${paciente}/atender/citas`);
}

/** Borra esa cita, o con `alcance = "serie"` todas las de su serie. */
export async function borrarCita(
  paciente: string,
  id: string,
  alcance: "una" | "serie" = "una",
  serie: string | null = null,
) {
  const supabase = await clienteServidor();
  const consulta = supabase.from("citas").delete();
  const { error } =
    alcance === "serie" && serie
      ? await consulta.eq("serie_id", serie)
      : await consulta.eq("id", id);

  if (error) return { error: "No pudimos borrar la cita." };

  revalidatePath(`/pacientes/${paciente}/atender/citas`);
  return { error: null };
}

/** Vacía la agenda del paciente, las pasadas y las que vienen. */
export async function limpiarCitas(paciente: string) {
  const supabase = await clienteServidor();
  const { error } = await supabase
    .from("citas")
    .delete()
    .eq("paciente_id", paciente);

  if (error) return { error: "No pudimos limpiarlas." };

  revalidatePath(`/pacientes/${paciente}/atender/citas`);
  return { error: null };
}
