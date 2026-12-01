// Injected into the Page when the button is pressed. The build wraps it so the
// script's last value, which the button reads, is what takeText found.
import { takeText } from "./take-text";

export default takeText(document, window.getSelection());
