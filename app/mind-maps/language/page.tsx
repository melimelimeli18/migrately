import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { MindMapPage } from "@/components/mind-map";

export default function Page(props: PageProps<"/mind-maps/language">) {
  return (
    <Suspense fallback={<Loading />}>
      <MindMapPage kind="language" searchParams={props.searchParams} />
    </Suspense>
  );
}
