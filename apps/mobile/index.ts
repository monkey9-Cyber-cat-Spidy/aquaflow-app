import { registerRootComponent } from "expo";
import App from "./App";

// Own entry point instead of "expo/AppEntry": npm workspaces hoist expo to the
// repo root, where AppEntry's hard-coded "../../App" import cannot find this app.
registerRootComponent(App);
