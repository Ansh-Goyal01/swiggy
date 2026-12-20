import { createRoot } from "react-dom/client";
import Stage from "@/components/Stage";
import Welcome from "@/components/Welcome";
import { replayStart } from "./platform";
const root = createRoot(document.getElementById("app")!);
function render() {
  root.render(
    location.hash === replayStart ? (
      <Stage live={false} ordering={false} recording={false} />
    ) : (
      <Welcome authenticated liveEnabled={false} />
    ),
  );
}
window.addEventListener("hashchange", render);
render();
