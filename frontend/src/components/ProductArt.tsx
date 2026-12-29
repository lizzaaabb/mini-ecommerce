import type { ReactElement } from "react";
import type { Product } from "../api";

/**
 * The sample products have no photos, so each one gets a small line illustration
 * on a soft gradient (picked by the SKU prefix). A real image_url always wins.
 */
const S = { fill: "none", stroke: "#1f2937", strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const W = "rgba(255,255,255,.9)";

const ART: Record<string, { hue: number; draw: ReactElement }> = {
  MUG: { hue: 168, draw: <g {...S}><path d="M38 40h38v38a10 10 0 0 1-10 10H48a10 10 0 0 1-10-10V40Z" fill={W} /><path d="M76 48h6a9 9 0 0 1 0 18h-6" /><path d="M48 26c0 4 4 4 4 8M60 26c0 4 4 4 4 8" opacity=".55" /></g> },
  TEE: { hue: 250, draw: <g {...S}><path d="M44 30 30 38l6 12 8-4v42h32V46l8 4 6-12-14-8c-2 6-7 9-12 9s-10-3-12-9Z" fill={W} /></g> },
  BAG: { hue: 300, draw: <g {...S}><path d="M34 44h52l-4 48H38l-4-48Z" fill={W} /><path d="M48 44v-6a12 12 0 0 1 24 0v6" /></g> },
  NB: { hue: 12, draw: <g {...S}><rect x="38" y="26" width="44" height="66" rx="6" fill={W} /><path d="M48 26v66" />{[40, 50, 60, 70, 80].map((y) => <circle key={y} cx="62" cy={y} r=".6" strokeWidth="3.4" />)}{[40, 50, 60, 70, 80].map((y) => <circle key={y} cx="72" cy={y} r=".6" strokeWidth="3.4" />)}</g> },
  BTL: { hue: 80, draw: <g {...S}><rect x="50" y="20" width="20" height="10" rx="3" /><path d="M48 30h24v6l4 6v44a8 8 0 0 1-8 8H52a8 8 0 0 1-8-8V42l4-6v-6Z" fill={W} /><path d="M44 58h32" opacity=".5" /></g> },
  CDL: { hue: 200, draw: <g {...S}><path d="M40 52h40v34a6 6 0 0 1-6 6H46a6 6 0 0 1-6-6V52Z" fill={W} /><path d="M60 52v-8" /><path d="M60 26c5 6 6 10 0 14-6-4-5-8 0-14Z" fill="#fbbf24" /></g> },
  CAP: { hue: 330, draw: <g {...S}><path d="M32 74c0-20 12-34 28-34s28 14 28 34H32Z" fill={W} /><path d="M28 74h64" /><circle cx="60" cy="36" r="4" fill={W} /><path d="M44 74c0-14 6-24 16-30M76 74c0-14-6-24-16-30" opacity=".45" /></g> },
  PEN: { hue: 40, draw: <g {...S}><path d="m40 86 6-18 40-40 12 12-40 40-18 6Z" fill={W} /><path d="m80 34 12 12M46 68l12 12" /></g> },
};

export default function ProductArt({ product, size = "card" }: { product: Pick<Product, "id" | "name" | "sku" | "imageUrl">; size?: "card" | "thumb" }) {
  if (product.imageUrl) return <img className={`art art-${size}`} src={product.imageUrl} alt="" />;
  const key = (product.sku ?? "").split("-")[0]!.toUpperCase();
  const a = ART[key];
  const hue = a?.hue ?? (product.id * 47) % 360;
  return (
    <div className={`art art-${size}`} style={{ background: `radial-gradient(120% 90% at 30% 20%, hsl(${hue} 80% 96%), hsl(${(hue + 30) % 360} 60% 86%))` }} aria-hidden="true">
      {a ? (
        <svg viewBox="0 0 120 120">{a.draw}</svg>
      ) : (
        <span>{product.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span>
      )}
    </div>
  );
}
