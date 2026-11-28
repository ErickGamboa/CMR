import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { BorrarFila } from "@/components/borrar-fila";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listarProfesionales, nombreCompleto } from "@/lib/profesionales";

import { borrarProfesional } from "./acciones";
import { BotonActivo } from "./activo";
import { FormularioProfesional } from "./formulario";

export const metadata: Metadata = { title: "Doctores · CMR" };

/**
 * Mantenimiento de quién atiende las citas. Lo que se agrega acá es lo que
 * sale en "Quién la atiende" al agendar (solo los activos).
 */
export default async function PaginaDoctores({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string }>;
}) {
  const { editar } = await searchParams;
  const profesionales = await listarProfesionales();
  const enEdicion = profesionales.find((p) => p.id === editar);

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Doctores</h1>
        <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
          Quién atiende las citas. Los activos aparecen en &ldquo;Quién la
          atiende&rdquo; al agendar.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-start">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {enEdicion ? "Editar" : "Agregar"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {/* La llave remonta el formulario al cambiar de a quién se edita,
                para que tome los valores nuevos. */}
            <FormularioProfesional
              key={enEdicion?.id ?? "nuevo"}
              profesional={enEdicion}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Lista
              {profesionales.length > 0 && (
                <span className="ml-2 font-normal text-muted-foreground">
                  {profesionales.length}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {profesionales.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                Todavía no hay nadie. Agregá al primero a la izquierda.
              </p>
            ) : (
              <ul className="divide-y">
                {profesionales.map((p) => (
                  <li
                    key={p.id}
                    className={`flex items-center gap-2 py-3 first:pt-0 last:pb-0 ${
                      p.id === enEdicion?.id ? "font-medium" : ""
                    }`}
                  >
                    <p
                      className={`min-w-0 flex-1 truncate text-sm ${p.activo ? "" : "text-muted-foreground"}`}
                    >
                      {nombreCompleto(p)}
                    </p>

                    <BotonActivo id={p.id} activo={p.activo} />

                    <Link
                      href={`/doctores?editar=${p.id}`}
                      aria-label={`Editar a ${nombreCompleto(p)}`}
                      className={buttonVariants({
                        variant: "ghost",
                        size: "icon",
                        className: "text-muted-foreground hover:text-primary",
                      })}
                    >
                      <Pencil className="size-4" />
                    </Link>

                    <BorrarFila
                      que="a este doctor"
                      detalle={nombreCompleto(p)}
                      consecuencia="Deja de salir al agendar. Las citas que ya tiene siguen mostrando su nombre."
                      onBorrar={async () => {
                        "use server";
                        return borrarProfesional(p.id);
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
