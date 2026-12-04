import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { MindMapPage } from "@/components/mind-map";

export default function Page(props: PageProps<"/mind-maps/visa">) {
  return (
    <Suspense fallback={<Loading />}>
      <MindMapPage kind="visa" searchParams={props.searchParams} />
    </Suspense>
  );
}
