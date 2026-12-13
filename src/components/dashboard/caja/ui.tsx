import type { ButtonHTMLAttributes, ReactNode } from "react";

export const inputCls =
  "w-full rounded-lg bg-surface-container-lowest border border-outline-variant px-3 py-2 " +
  "font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant/50 " +
  "focus:outline-none focus:border-primary transition-colors";

export function PageHeader({
  titulo,
  subtitulo,
  acciones,
}: {
  titulo: string;
  subtitulo?: string;
  acciones?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-space-lg">
      <div>
        <h1 className="font-headline-md text-headline-md text-on-surface">{titulo}</h1>
        {subtitulo && (
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">{subtitulo}</p>
        )}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-space-sm">{acciones}</div>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-xl bg-surface-container border border-outline-variant/40 p-space-lg ${className}`}
    >
      {children}
    </div>
  );
}

export function Kpi({
  label,
  valor,
  nota,
  acento = false,
}: {
  label: string;
  valor: string;
  nota?: string;
  acento?: boolean;
}) {
  return (
    <div className="rounded-xl bg-surface-container border border-outline-variant/40 p-space-md">
      <p className="font-label-md text-label-md uppercase text-on-surface-variant">{label}</p>
      <p
        className={`font-headline-sm text-headline-sm mt-1 ${acento ? "text-primary" : "text-on-surface"}`}
      >
        {valor}
      </p>
      {nota && <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">{nota}</p>}
    </div>
  );
}

type Variante = "primary" | "ghost" | "danger";
export function Btn({
  variant = "primary",
  className = "",
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variante }) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 font-label-lg text-label-lg " +
    "uppercase transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
  const v: Record<Variante, string> = {
    primary: "bg-primary text-on-primary hover:bg-primary-container",
    ghost: "border border-outline-variant text-on-surface hover:border-primary hover:text-primary",
    danger: "bg-error-container text-on-error-container hover:bg-error/30",
  };
  return <button {...p} className={`${base} ${v[variant]} ${className}`} />;
}

export function Field({ label, children, nota }: { label: string; children: ReactNode; nota?: string }) {
  return (
    <label className="block">
      <span className="block font-label-md text-label-md uppercase text-on-surface-variant mb-1">
        {label}
      </span>
      {children}
      {nota && <span className="block font-body-sm text-body-sm text-on-surface-variant mt-1">{nota}</span>}
    </label>
  );
}

export function Badge({
  tono = "neutro",
  children,
}: {
  tono?: "ok" | "alerta" | "neutro";
  children: ReactNode;
}) {
  const t = {
    ok: "bg-secondary-container text-on-secondary-container",
    alerta: "bg-primary/15 text-primary",
    neutro: "bg-surface-container-high text-on-surface-variant",
  }[tono];
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 font-label-sm text-label-sm uppercase ${t}`}>
      {children}
    </span>
  );
}

export function Aviso({
  tipo = "error",
  children,
}: {
  tipo?: "error" | "ok";
  children: ReactNode;
}) {
  const t =
    tipo === "error"
      ? "bg-error-container text-on-error-container"
      : "bg-secondary-container text-on-secondary-container";
  return <div className={`rounded-lg px-4 py-3 font-body-md text-body-md ${t}`}>{children}</div>;
}

export function Vacio({ children }: { children: ReactNode }) {
  return (
    <p className="py-space-xl text-center font-body-md text-body-md text-on-surface-variant">
      {children}
    </p>
  );
}

export const thCls =
  "px-3 py-2 text-left font-label-md text-label-md uppercase text-on-surface-variant whitespace-nowrap";
export const tdCls = "px-3 py-2.5 font-body-md text-body-md text-on-surface";