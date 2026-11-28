"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

import { cambiarActivo } from "./acciones";

/** La pastilla de estado, que al tocarla lo prende o lo apaga. */
export function BotonActivo({ id, activo }: { id: string; activo: boolean }) {
  const [enCurso, empezar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function cambiar() {
    setError(null);
    empezar(async () => {
      const r = await cambiarActivo(id, !activo);
      if (r.error) setError(r.error);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="ghost"
        size="sm"
        onClick={cambiar}
        disabled={enCurso}
        title={activo ? "Marcar como inactivo" : "Marcar como activo"}
        className={`gap-2 rounded-full ${
          activo
            ? "bg-accent text-accent-foreground hover:bg-accent/80"
            : "bg-muted text-muted-foreground"
        }`}
      >
        <span
          aria-hidden
          className={`size-2 rounded-full ${activo ? "bg-primary" : "bg-muted-foreground/40"}`}
        />
        {enCurso ? "Guardando…" : activo ? "Activo" : "Inactivo"}
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
