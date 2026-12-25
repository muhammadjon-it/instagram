import { cn } from "cn";

// Ҳошияи сафеди 4 нуқта лозим аст, вагарна телефон кодро намешиносад.
export const QR_BORDER = 4;

export function QrCode({
  matrix,
  label,
  className,
}: {
  matrix: boolean[][];
  label: string;
  className?: string;
}) {
  const side = matrix.length + QR_BORDER * 2;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${side} ${side}`}
      shapeRendering="crispEdges"
      className={cn("w-full bg-white text-[#0c1014]", className)}
    >
      <path
        fill="currentColor"
        d={matrix
          .flatMap((row, y) =>
            row.map((dark, x) =>
              dark ? `M${x + QR_BORDER} ${y + QR_BORDER}h1v1h-1z` : "",
            ),
          )
          .join("")}
      />
    </svg>
  );
}
