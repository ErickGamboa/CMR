"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { Campo } from "@/components/campo";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Profesional } from "@/lib/profesionales";

import { guardarProfesional, type Resultado } from "./acciones";

const SIN_ENVIAR: Resultado = { error: null, guardado: false };

/** Agregar uno nuevo o, si viene `profesional`, corregir ese. */
export function FormularioProfesional({
  profesional,
}: {
  profesional?: Profesional;
}) {
  const [estado, enviar] = useActionState(guardarProfesional, SIN_ENVIAR);
  const editando = Boolean(profesional);

  return (
    <form action={enviar} className="space-y-5">
      {profesional && <input type="hidden" name="id" value={profesional.id} />}

      <Campo
        id="nombres"
        etiqueta="Nombres"
        placeholder="Roy"
        defaultValue={profesional?.nombres}
        requerido
      />
      <Campo
        id="apellidos"
        etiqueta="Apellidos"
        placeholder="Jiménez Mora"
        defaultValue={profesional?.apellidos}
        requerido
      />

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="activo"
          defaultChecked={profesional?.activo ?? true}
          className="size-4 accent-primary"
        />
        Activo
        <span className="text-muted-foreground">
          (solo los activos aparecen al agendar)
        </span>
      </label>

      {estado.error && (
        <Alert variant="destructive" className="animate-in fade-in">
          <AlertDescription>{estado.error}</AlertDescription>
        </Alert>
      )}
      {estado.guardado && !estado.error && !editando && (
        <p
          role="status"
          className="animate-in fade-in text-sm text-muted-foreground"
        >
          Agregado.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Guardar editando={editando} />
        {editando && (
          <Link
            href="/doctores"
            className={buttonVariants({ variant: "outline" })}
          >
            Cancelar
          </Link>
        )}
      </div>
    </form>
  );
}

function Guardar({ editando }: { editando: boolean }) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Guardando…" : editando ? "Guardar cambios" : "Agregar"}
    </Button>
  );
}
