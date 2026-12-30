/** Live static application: shared screens, rules and documented providers. */
import { createRoot } from "react-dom/client";
import { BRAND } from "../config/brand.ts";
import VeyentraApp from "../ui/App.tsx";
import "../ui/veyentra.css";
import "../ui/reference.css";
import { previewHost } from "./host.ts";

const el = document.getElementById("root");
if (el) {
  createRoot(el).render(<VeyentraApp host={previewHost()} brand={{ displayName: BRAND.displayName, tagline: BRAND.tagline, descriptor: BRAND.descriptor }} />);
}
