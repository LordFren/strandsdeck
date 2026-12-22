import "@/lib/zod-setup";
import { mount } from "svelte";
import "@/lib/styles.css";
import Popup from "./Popup.svelte";

mount(Popup, { target: document.getElementById("app")! });
