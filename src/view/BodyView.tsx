import {
  Component,
  lazy,
  Suspense,
  useMemo,
  type ComponentProps,
  type ReactNode,
} from "react";
import { StudioEntrance } from "./StudioEntrance";
const Studio = lazy(() =>
  import("./AthleteStudio").then((m) => ({ default: m.BodyView })),
);
class ModuleError extends Component<
  { children: ReactNode },
  { error: boolean }
> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="studio-placeholder" role="status">
        <p>3D表示を準備できませんでした。数値と今日の操作は使えます。</p>
        <button onClick={() => location.reload()}>表示を再読み込み</button>
      </div>
    ) : (
      this.props.children
    );
  }
}
export function BodyView(props: Omit<ComponentProps<typeof Studio>, "entranceStart">) {
  // Keep the same deadline while the lazy module hands off to the WebGL scene.
  const entranceStart = useMemo(() => performance.now(), [props.model, props.stage, props.presentation]);
  return (
    <ModuleError>
      <Suspense
        fallback={
          <div className={`body-studio presentation-${props.presentation ?? "inspection"}${props.preview ? " studio-preview" : ""}${props.stage ? " studio-competition" : ""}`}>
            <div className="body-view"><StudioEntrance startedAt={entranceStart} stage={props.stage} title={props.title} /></div>
          </div>
        }
      >
        <Studio {...props} entranceStart={entranceStart} />
      </Suspense>
    </ModuleError>
  );
}
