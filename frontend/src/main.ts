import "./style.css";
import { puzzle } from "./puzzle";
import { startApp } from "./app";

const app = startApp(document.querySelector<HTMLDivElement>("#app")!, puzzle);

if (import.meta.hot) import.meta.hot.dispose(() => app.dispose());
