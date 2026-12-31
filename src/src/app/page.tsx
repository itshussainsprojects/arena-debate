import Arena from "./Arena";
import { demo, live, serviceNames } from "@/lib/providers";
export const dynamic = "force-dynamic";
export default function Page() {
  return <Arena demo={demo} live={live} names={serviceNames} />;
}
