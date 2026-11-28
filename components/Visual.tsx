import { liveFor } from "@/lib/visuals";
import LiveScreen from "./LiveScreen";

/** A content picture: a live demo screen where we have one, the picture itself everywhere else. */
export default function Visual({ src, alt = "", className = "", eager = false, flat = false }: { src: string; alt?: string; className?: string; eager?: boolean; flat?: boolean }) {
  const live = liveFor(src);
  if (live) return <LiveScreen live={live} alt={alt} className={className} flat={flat} />;
  return <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} className={className} />;
}
