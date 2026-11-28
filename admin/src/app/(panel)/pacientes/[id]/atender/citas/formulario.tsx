"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { Campo } from "@/components/campo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { TIPOS_CITA } from "@/lib/catalogos";

import { editarCita, guardarCita, type Resultado } from "./acciones";

const SIN_ENVIAR: Resultado = { error: null, guardado: false };

const CLASE_SELECT =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

const MESES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "set",
  "oct",
  "nov",
  "dic",
];

/** La cita que se está corrigiendo, ya partida en lo que pide el formulario. */
export type CitaEnEdicion = {
  id: string;
  fecha: string; // aaaa-mm-dd
  hora: string; // hh:mm
  tipo: string;
  profesional: string;
  especialidad: string;
  lugar: string;
  /** Cuántas tiene su serie; 1 si es suelta. */
  enSerie: number;
};

/** "2026-10-23" + 7 → "30 oct". */
function diaMas(fecha: string, dias: number) {
  const [a, m, d] = fecha.split("-").map(Number);
  const f = new Date(Date.UTC(a, m - 1, d + dias, 12));
  return `${f.getUTCDate()} ${MESES[f.getUTCMonth()]}`;
}

export function FormularioCita({
  paciente,
  lugar,
  profesionales,
  cita,
}: {
  paciente: string;
  lugar: string;
  /** Nombres de los activos, para "Quién la atiende". */
  profesionales: string[];
  cita?: CitaEnEdicion;
}) {
  const editando = Boolean(cita);
  const [fecha, setFecha] = useState(cita?.fecha ?? "");
  const [semanas, setSemanas] = useState(1);

  // Al agendar, React vacía los campos del formulario; la fecha y las semanas
  // viven en el estado y hay que vaciarlas a mano para que no queden colgadas.
  const [estado, enviar] = useActionState(
    async (anterior: Resultado, datos: FormData) => {
      const r = await (editando ? editarCita : guardarCita)(anterior, datos);
      if (r.guardado) {
        setFecha("");
        setSemanas(1);
      }
      return r;
    },
    SIN_ENVIAR,
  );

  // Si la cita que se corrige es de alguien que ya no está activo (o se
  // escribió a mano antes de que existiera la lista), igual tiene que salir.
  const opciones =
    cita && !profesionales.includes(cita.profesional)
      ? [cita.profesional, ...profesionales]
      : profesionales;

  const vistaPrevia =
    !editando && fecha && semanas > 1
      ? Array.from({ length: Math.min(semanas, 6) }, (_, i) =>
          diaMas(fecha, i * 7),
        ).join(", ") + (semanas > 6 ? "…" : "")
      : null;

  return (
    <form action={enviar} className="space-y-6">
      <input type="hidden" name="paciente" value={paciente} />
      {cita && <input type="hidden" name="id" value={cita.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          id="fecha"
          etiqueta="Fecha"
          tipo="date"
          requerido
          defaultValue={cita?.fecha}
          onChange={(e) => setFecha(e.target.value)}
        />
        <Campo
          id="hora"
          etiqueta="Hora"
          tipo="time"
          requerido
          defaultValue={cita?.hora}
          ayuda="La hora del reloj de la clínica."
        />
      </div>

      {!editando && (
        <div className="space-y-2">
          <Campo
            id="semanas"
            etiqueta="Repetir cuántas semanas"
            tipo="number"
            min={1}
            max={52}
            step={1}
            value={semanas}
            onChange={(e) =>
              setSemanas(Math.max(1, Math.min(52, Number(e.target.value) || 1)))
            }
            ayuda="1 = solo esta fecha. Con más, se agenda el mismo día de la semana y a la misma hora, una por semana."
          />
          {vistaPrevia && (
            <p className="rounded-md bg-accent px-3 py-2 text-xs text-accent-foreground">
              Se agendan {semanas} citas: {vistaPrevia}
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="tipo">Tipo</Label>
        <select
          id="tipo"
          name="tipo"
          defaultValue={cita?.tipo ?? "medica"}
          className={CLASE_SELECT}
        >
          {TIPOS_CITA.map((t) => (
            <option key={t.valor} value={t.valor}>
              {t.titulo}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="profesional">Quién la atiende</Label>
        <select
          id="profesional"
          name="profesional"
          required
          defaultValue={cita?.profesional ?? ""}
          className={CLASE_SELECT}
        >
          <option value="" disabled>
            Elegí de la lista
          </option>
          {opciones.map((nombre) => (
            <option key={nombre} value={nombre}>
              {nombre}
            </option>
          ))}
        </select>
        {profesionales.length === 0 && (
          <p className="text-xs text-muted-foreground">
            No hay doctores activos.{" "}
            <Link href="/doctores" className="text-primary underline">
              Agregalos en Doctores
            </Link>
            .
          </p>
        )}
      </div>

      <Campo
        id="especialidad"
        etiqueta="De qué es"
        placeholder="Control metabólico"
        defaultValue={cita?.especialidad}
        requerido
      />
      <Campo
        id="lugar"
        etiqueta="Lugar"
        defaultValue={cita?.lugar ?? lugar}
        requerido
      />

      {cita && cita.enSerie > 1 && (
        <fieldset className="space-y-2 rounded-md border p-3">
          <legend className="px-1 text-sm font-medium">
            Esta cita es parte de una serie de {cita.enSerie}
          </legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="alcance"
              value="una"
              defaultChecked
              className="accent-primary"
            />
            Cambiar solo esta
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="alcance"
              value="serie"
              className="accent-primary"
            />
            Cambiar las {cita.enSerie} de la serie
          </label>
          <p className="text-xs text-muted-foreground">
            En toda la serie: si movés el día, todas se corren igual.
          </p>
        </fieldset>
      )}

      {estado.error && (
        <Alert variant="destructive" className="animate-in fade-in">
          <AlertDescription>{estado.error}</AlertDescription>
        </Alert>
      )}
      {estado.guardado && !estado.error && (
        <p
          role="status"
          className="animate-in fade-in text-sm text-muted-foreground"
        >
          Cita agendada.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Guardar editando={editando} semanas={semanas} />
        {editando && (
          <Link
            href={`/pacientes/${paciente}/atender/citas`}
            className={buttonVariants({ variant: "outline" })}
          >
            Cancelar
          </Link>
        )}
      </div>
    </form>
  );
}

function Guardar({
  editando,
  semanas,
}: {
  editando: boolean;
  semanas: number;
}) {
  const { pending } = useFormStatus();

  const texto = editando
    ? "Guardar cambios"
    : semanas > 1
      ? `Agendar ${semanas} citas`
      : "Agendar cita";

  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Guardando…" : texto}
    </Button>
  );
}
