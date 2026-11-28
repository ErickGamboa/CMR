import { Pencil, Repeat } from "lucide-react";
import Link from "next/link";

import { LimpiarTodo } from "@/components/limpiar-todo";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LUGAR_POR_DEFECTO, TIPOS_CITA } from "@/lib/catalogos";
import { formatearFechaHora } from "@/lib/fechas";
import { listarProfesionales, nombreCompleto } from "@/lib/profesionales";
import { clienteServidor } from "@/lib/supabase/servidor";

import { Paso } from "../paso";
import { borrarCita, limpiarCitas } from "./acciones";
import { BorrarCita } from "./borrar-cita";
import { FormularioCita, type CitaEnEdicion } from "./formulario";

type Fila = {
  id: string;
  fecha: string;
  tipo: string;
  profesional: string;
  especialidad: string;
  lugar: string;
  serie_id: string | null;
};

export default async function PasoCitas({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ editar?: string }>;
}) {
  const { id } = await params;
  const { editar } = await searchParams;
  const supabase = await clienteServidor();

  const [{ data }, profesionales] = await Promise.all([
    supabase
      .from("citas")
      .select("id, fecha, tipo, profesional, especialidad, lugar, serie_id")
      .eq("paciente_id", id)
      .order("fecha", { ascending: false }),
    listarProfesionales(),
  ]);

  const citas = (data ?? []) as Fila[];
  const ahora = new Date();

  // Cuántas citas tiene cada serie, para decirlo al borrar y al editar.
  const porSerie = new Map<string, number>();
  for (const c of citas) {
    if (c.serie_id)
      porSerie.set(c.serie_id, (porSerie.get(c.serie_id) ?? 0) + 1);
  }
  const tamanoSerie = (c: Fila) =>
    c.serie_id ? (porSerie.get(c.serie_id) ?? 1) : 1;

  const activos = profesionales.filter((p) => p.activo).map(nombreCompleto);

  const fila = citas.find((c) => c.id === editar);
  const enEdicion: CitaEnEdicion | undefined = fila && {
    id: fila.id,
    fecha: fila.fecha.slice(0, 10),
    hora: fila.fecha.slice(11, 16),
    tipo: fila.tipo,
    profesional: fila.profesional,
    especialidad: fila.especialidad,
    lugar: fila.lugar,
    enSerie: tamanoSerie(fila),
  };

  // `fecha` viene sin zona: se compara armando la fecha local a partir del
  // texto, no con `new Date(texto)`, que la leería como UTC.
  const esFutura = (f: string) => {
    const [dia, hora = "00:00:00"] = f.split("T");
    const [a, m, d] = dia.split("-").map(Number);
    const [hh, mm] = hora.split(":").map(Number);
    return new Date(a, m - 1, d, hh, mm) > ahora;
  };

  // Las pendientes, de la más próxima a la más lejana; las pasadas, al revés.
  const pendientes = citas.filter((c) => esFutura(c.fecha)).reverse();
  const pasadas = citas.filter((c) => !esFutura(c.fecha));
  const titulo = (t: string) =>
    TIPOS_CITA.find((x) => x.valor === t)?.titulo ?? t;

  return (
    <Paso clave="citas" id={id}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-start">
        <Card className={enEdicion ? "ring-2 ring-primary/40" : undefined}>
          <CardHeader>
            <CardTitle className="text-base">
              {enEdicion ? "Editar cita" : "Agendar"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {/* La llave remonta el formulario al pasar de agendar a editar (o
                de una cita a otra), para que tome los valores nuevos. */}
            <FormularioCita
              key={enEdicion?.id ?? "nueva"}
              paciente={id}
              lugar={LUGAR_POR_DEFECTO}
              profesionales={activos}
              cita={enEdicion}
            />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Pendientes
                {pendientes.length > 0 && (
                  <span className="ml-2 font-normal text-muted-foreground">
                    {pendientes.length}
                  </span>
                )}
              </CardTitle>
              {/* Vacía la agenda entera, no solo lo pendiente: el botón está
                  acá porque es la tarjeta que el doctor mira, pero la
                  confirmación dice cuántas se lleva en total. */}
              <CardAction>
                <LimpiarTodo
                  que="la agenda"
                  cuantos={citas.length}
                  advertencia={
                    pasadas.length > 0
                      ? `Incluye ${pasadas.length === 1 ? "la anterior" : `las ${pasadas.length} anteriores`}.`
                      : undefined
                  }
                  onLimpiar={async () => {
                    "use server";
                    return limpiarCitas(id);
                  }}
                />
              </CardAction>
            </CardHeader>
            <CardContent>
              {pendientes.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No tiene citas agendadas.
                </p>
              ) : (
                <Lista
                  citas={pendientes}
                  id={id}
                  titulo={titulo}
                  tamanoSerie={tamanoSerie}
                  editando={enEdicion?.id}
                />
              )}
            </CardContent>
          </Card>

          {pasadas.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Anteriores
                  <span className="ml-2 font-normal text-muted-foreground">
                    {pasadas.length}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Lista
                  citas={pasadas}
                  id={id}
                  titulo={titulo}
                  tamanoSerie={tamanoSerie}
                  editando={enEdicion?.id}
                  atenuadas
                />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </Paso>
  );
}

function Lista({
  citas,
  id,
  titulo,
  tamanoSerie,
  editando,
  atenuadas = false,
}: {
  citas: Fila[];
  id: string;
  titulo: (t: string) => string;
  tamanoSerie: (c: Fila) => number;
  editando?: string;
  atenuadas?: boolean;
}) {
  return (
    <ul className="divide-y">
      {citas.map((c) => {
        const enSerie = tamanoSerie(c);

        return (
          <li
            key={c.id}
            className={`flex items-start gap-1 py-3 first:pt-0 last:pb-0 ${
              c.id === editando ? "rounded-md bg-accent/60" : ""
            }`}
          >
            <div
              className={`min-w-0 flex-1 space-y-0.5 ${atenuadas ? "opacity-60" : ""}`}
            >
              <p className="flex items-center gap-2 text-sm font-medium">
                {formatearFechaHora(c.fecha)}
                {enSerie > 1 && (
                  <span
                    title={`Serie de ${enSerie} citas, una por semana`}
                    className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground"
                  >
                    <Repeat className="size-3" />
                    Serie de {enSerie}
                  </span>
                )}
              </p>
              <p className="text-sm text-muted-foreground">
                {titulo(c.tipo)} · {c.profesional} · {c.especialidad}
              </p>
              <p className="text-xs text-muted-foreground/80">{c.lugar}</p>
            </div>

            <Link
              href={`/pacientes/${id}/atender/citas?editar=${c.id}`}
              aria-label="Editar esta cita"
              className={buttonVariants({
                variant: "ghost",
                size: "icon",
                className: "text-muted-foreground hover:text-primary",
              })}
            >
              <Pencil className="size-4" />
            </Link>

            <BorrarCita
              detalle={formatearFechaHora(c.fecha)}
              enSerie={enSerie}
              onBorrar={async (alcance) => {
                "use server";
                return borrarCita(id, c.id, alcance, c.serie_id);
              }}
            />
          </li>
        );
      })}
    </ul>
  );
}
