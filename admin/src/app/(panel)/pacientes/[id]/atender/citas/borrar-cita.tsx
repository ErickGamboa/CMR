"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/**
 * Borrar una cita. Si es parte de una serie, pregunta si va solo esa o la
 * serie entera; si es suelta, es la misma confirmación de siempre.
 */
export function BorrarCita({
  detalle,
  enSerie,
  onBorrar,
}: {
  detalle: string;
  /** Cuántas tiene su serie; 1 si es suelta. */
  enSerie: number;
  onBorrar: (alcance: "una" | "serie") => Promise<{ error: string | null }>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [enCurso, empezar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function borrar(alcance: "una" | "serie") {
    setError(null);
    empezar(async () => {
      const r = await onBorrar(alcance);
      if (r.error) setError(r.error);
      setAbierto(false);
    });
  }

  const borrarClase = "bg-destructive text-white hover:bg-destructive/90";

  return (
    <>
      <AlertDialog open={abierto} onOpenChange={setAbierto}>
        <AlertDialogTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              disabled={enCurso}
              aria-label="Borrar esta cita"
              className="text-muted-foreground transition-colors hover:text-destructive"
            />
          }
        >
          <Trash2 className="size-4" />
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar esta cita?</AlertDialogTitle>
            <AlertDialogDescription className="leading-relaxed">
              {/* La fecha termina en "a.m."/"p.m.": sin esto queda "a.m..". */}
              {detalle.endsWith(".") ? detalle : `${detalle}.`}{" "}
              {enSerie > 1 &&
                `Es parte de una serie de ${enSerie} citas, una por semana. `}
              No se puede deshacer, y el paciente deja de verla en la app.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={enCurso}>Cancelar</AlertDialogCancel>
            {enSerie > 1 && (
              <Button
                variant="outline"
                disabled={enCurso}
                onClick={() => borrar("una")}
              >
                Solo esta
              </Button>
            )}
            <Button
              disabled={enCurso}
              onClick={() => borrar(enSerie > 1 ? "serie" : "una")}
              className={borrarClase}
            >
              {enCurso
                ? "Borrando…"
                : enSerie > 1
                  ? `Las ${enSerie} de la serie`
                  : "Borrar"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </>
  );
}
