import { Compass } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Empty } from "@/components/ui/states";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto max-w-4xl px-5 pt-16">
      <Empty icon={Compass} title="There is no page at this address" body="The link may be old or mistyped.">
        <ButtonLink href="/app/">Open DataPulse</ButtonLink>
        <ButtonLink look="outline" href="/">Go to the homepage</ButtonLink>
      </Empty>
    </main>
  );
}
